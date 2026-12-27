// The data-out worker and Klaviyo:
// - a batch of form responses becomes one profile upsert each, at the pinned
//   API revision, and the people who ticked the consent checkbox are then
//   subscribed to the saved list; a response that leaves the mapped consent
//   checkbox unticked sends nothing, and one from a form without a consent
//   checkbox mapped updates the profile and subscribes nobody;
// - the record of responses already subscribed (metadata.klaviyoSubscribed)
//   is written after each subscribe call, kept when the batch fails, read
//   when a run starts and cleared once a batch is delivered, so "Retry now"
//   never subscribes someone twice (a double opt-in list would email them a
//   second confirmation);
// - a connection whose refresh Klaviyo refused sends nothing and asks for a
//   reconnect, and so does a 401.
// The database, the connection and the response loader are fakes, and
// Klaviyo is a stubbed fetch with the documented shapes of revision
// 2026-10-15; the worker loop, the Klaviyo client and its sink are the real
// ones. The fake `sql` keeps each statement's text and values, so the test
// can tell the writes apart.
import { initialSyncState } from "@repo/integrations/src/sinks/state";
import { beforeEach, describe, expect, it, vi } from "vitest";

interface SqlFragment {
  text: string;
  values: unknown[];
}

interface KlaviyoRequest {
  method: string;
  url: URL;
  body: unknown;
  auth: string | null;
  revision: string | null;
}

const state = vi.hoisted(() => ({
  batches: [] as unknown[][],
  metadata: {} as Record<string, unknown>,
  connection: { status: "active", accessToken: "kl-token" } as {
    status: string;
    accessToken: string;
  } | null,
  writes: [] as Array<Record<string, unknown>>,
  requests: [] as KlaviyoRequest[],
  /** Answer the request to this path (and method) with this instead */
  fail: null as null | {
    method: string;
    path: string;
    /** Only the n-th such request (0-based); every one when unset */
    nth?: number;
    response: () => Response;
  },
}));

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: (task: () => unknown) => task() }));
vi.mock("drizzle-orm", () => {
  const sql = Object.assign(
    (strings: TemplateStringsArray, ...values: unknown[]): SqlFragment => ({
      text: strings.join("?"),
      values,
    }),
    { raw: () => ({ text: "", values: [] }) },
  );
  return {
    and: () => ({}),
    eq: () => ({}),
    inArray: () => ({}),
    or: () => ({}),
    sql,
  };
});
vi.mock("@repo/database", () => {
  const database = {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => [
            {
              id: "int_1",
              userId: "user_1",
              provider: "klaviyo",
              metadata: structuredClone(state.metadata),
            },
          ],
        }),
      }),
    }),
    update: () => ({
      set: (values: Record<string, unknown>) => ({
        where: () => {
          state.writes.push(values);
          const done = Promise.resolve(undefined);
          return {
            // biome-ignore lint/suspicious/noThenProperty: an awaited query builder
            then: done.then.bind(done),
            // The stream is on throughout (a run's write reads its switch back)
            returning: async () => [{ id: "int_1", enabled: "true" }],
          };
        },
      }),
    }),
  };
  return { database, integration: {} };
});
vi.mock("@/lib/connected-accounts/server", () => ({
  getConnection: async () => state.connection,
}));
// Streams leave codes frozen over a Free limit out (lib/freeze); none here.
vi.mock("@/lib/freeze/server", () => ({ leavesFrozenOut: async () => false }));
vi.mock("@/lib/events/worker-due", () => ({
  scheduleWorkerRun: async () => undefined,
}));
vi.mock("@/lib/data-connections/server", () => ({
  dataCallsAllowed: () => true,
  getFreshConnection: async () => state.connection,
}));
vi.mock("@/lib/data-connections/data", () => ({
  loadScans: async () => [],
  syncPauseReason: async () => null,
  loadResponses: async () => state.batches.shift() ?? [],
}));

const { runIntegrationSyncs, readKlaviyoSubscribed } = await import(
  "@/lib/data-connections/sync"
);

const LIST = "Y6nRLr";

/**
 * A response to form_1 (its consent checkbox is mapped), ticked or not, or
 * with `ticked` undefined, to form_2 (no consent checkbox mapped).
 */
function formResponse(
  index: number,
  address: string,
  name: string,
  ticked?: boolean,
) {
  return {
    id: `resp_${index}`,
    createdAt: new Date(Date.UTC(2026, 11, 3, 9, 0, index)).toISOString(),
    pageId: "page_1",
    pageTitle: "Open day",
    formId: ticked === undefined ? "form_2" : "form_1",
    codeSlug: null,
    answers: [
      {
        id: "email",
        label: "Email",
        type: "email",
        value: address,
        text: address,
      },
      { id: "name", label: "Your name", type: "text", value: name, text: name },
      {
        id: "visit",
        label: "Which day?",
        type: "text",
        value: "Saturday",
        text: "Saturday",
      },
      ...(ticked === undefined
        ? []
        : [
            {
              id: "consent",
              label: "Send me news",
              type: "consent",
              value: ticked,
              text: ticked ? "Yes" : "No",
            },
          ]),
    ],
  };
}

/** subscriptions.email.marketing of a profile that never subscribed. */
const neverSubscribed = {
  can_receive_email_marketing: true,
  consent: "NEVER_SUBSCRIBED",
  consent_timestamp: null,
  last_updated: null,
  method: null,
  method_detail: "",
  custom_method_detail: null,
  double_optin: null,
  suppression: [],
  list_suppressions: [],
};

function profile(id: string, address: string) {
  return {
    type: "profile",
    id,
    attributes: {
      email: address,
      subscriptions: { email: { marketing: neverSubscribed } },
    },
    links: { self: `https://a.klaviyo.com/api/profiles/${id}/` },
  };
}

/** Every value in a statement, its nested fragments included. */
function valuesOf(value: unknown): unknown[] {
  const fragment = value as SqlFragment | undefined;
  return Array.isArray(fragment?.values)
    ? fragment.values.flatMap(valuesOf)
    : [value];
}

/** What each database write was, in order (the lease claims left out). */
function kinds(): string[] {
  return state.writes.flatMap((values) => {
    const metadata = values.metadata as SqlFragment | undefined;
    if (!metadata) return values.status === "error" ? ["row-error"] : [];
    const all = valuesOf(metadata);
    if (all.includes("{sync,leaseUntil}")) return [];
    if (all.includes("{klaviyoSubscribed}")) return ["record-subscribed"];
    if (metadata.text.includes(" - ?::text")) {
      return all.includes("klaviyoSubscribed") ? ["clear-subscribed"] : [];
    }
    return ["sync-state"];
  });
}

/** The response ids each record write appended. */
const recorded = () =>
  state.writes.flatMap((values) => {
    const all = valuesOf(values.metadata);
    return all.includes("{klaviyoSubscribed}")
      ? [JSON.parse(String(all.at(-1))) as string[]]
      : [];
  });

/** The sync states the worker wrote, as JSON it merged into metadata.sync. */
const syncWrites = () =>
  state.writes.flatMap((values) =>
    valuesOf(values.metadata).flatMap((value) =>
      typeof value === "string" && value.includes('"lastAttemptAt"')
        ? [JSON.parse(value) as Record<string, unknown>]
        : [],
    ),
  );

const calls = () =>
  state.requests.map((request) => `${request.method} ${request.url.pathname}`);

beforeEach(() => {
  state.batches = [];
  state.writes = [];
  state.requests = [];
  state.fail = null;
  state.connection = { status: "active", accessToken: "kl-token" };
  state.metadata = {
    name: "Klaviyo",
    settings: {
      listId: LIST,
      pageIds: null,
      forms: {
        "page_1:form_1": {
          fields: { email: "email", name: "__fullname", visit: "__custom" },
          consentFieldId: "consent",
        },
        "page_1:form_2": {
          fields: { email: "email", name: "__fullname", visit: "__custom" },
        },
      },
    },
    sync: initialSyncState(null),
  };
  const seen = new Map<string, number>();
  vi.stubGlobal(
    "fetch",
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input));
      const method = (init?.method ?? "GET").toUpperCase();
      const headers = new Headers(init?.headers);
      state.requests.push({
        method,
        url,
        body: typeof init?.body === "string" ? JSON.parse(init.body) : null,
        auth: headers.get("authorization"),
        revision: headers.get("revision"),
      });
      const key = `${method} ${url.pathname}`;
      const nth = seen.get(key) ?? 0;
      seen.set(key, nth + 1);
      const fail = state.fail;
      if (
        fail &&
        fail.method === method &&
        fail.path === url.pathname &&
        (fail.nth === undefined || fail.nth === nth)
      ) {
        return fail.response();
      }
      if (method === "POST" && url.pathname === "/api/profile-import") {
        const body = state.requests.at(-1)?.body as {
          data: { attributes: { email: string } };
        };
        const address = body.data.attributes.email;
        return Response.json(
          { data: profile(`01GDDKASAP8TKDDA2GRZDSVP${nth}`, address) },
          { status: 201 },
        );
      }
      if (method === "GET" && url.pathname === "/api/profiles") {
        // Not created yet as far as Get Profiles knows: Klaviyo's search can
        // lag behind a create, which is the "no profile yet" case
        return Response.json({
          data: [],
          links: { self: url.href, next: null, prev: null },
        });
      }
      if (
        method === "POST" &&
        url.pathname === "/api/profile-subscription-bulk-create-jobs"
      ) {
        return new Response(null, { status: 202 });
      }
      throw new Error(`Unexpected Klaviyo call: ${key}`);
    },
  );
});

describe("the data-out worker and Klaviyo", () => {
  it("upserts each profile and subscribes only the people who consented to the saved list", async () => {
    state.batches = [
      [
        formResponse(1, "ada@example.com", "Ada Lovelace", true),
        // Left the consent checkbox unticked: nothing is sent
        formResponse(2, "grace@example.com", "Grace Hopper", false),
        // A form without a consent checkbox: a profile, no subscription
        formResponse(3, "alan@example.com", "Alan Turing"),
      ],
    ];

    const summary = await runIntegrationSyncs();

    expect(summary).toMatchObject({ streams: 1, ok: 1, failed: 0 });
    expect(calls()).toEqual([
      "POST /api/profile-import",
      "POST /api/profile-import",
      "GET /api/profiles",
      "POST /api/profile-subscription-bulk-create-jobs",
    ]);
    expect(
      state.requests
        .slice(0, 2)
        .map(
          (r) =>
            (r.body as { data: { attributes: { email: string } } }).data
              .attributes.email,
        ),
    ).toEqual(["ada@example.com", "alan@example.com"]);
    for (const request of state.requests) {
      expect(request.url.origin).toBe("https://a.klaviyo.com");
      expect(request.auth).toBe("Bearer kl-token");
      expect(request.revision).toBe("2026-10-15");
    }
    expect(state.requests[0]?.body).toEqual({
      data: {
        type: "profile",
        attributes: {
          email: "ada@example.com",
          first_name: "Ada",
          last_name: "Lovelace",
          properties: { "Which day?": "Saturday" },
        },
      },
    });
    // The never-re-subscribe check asks about Ada only
    expect(state.requests[2]?.url.searchParams.get("filter")).toBe(
      'any(email,["ada@example.com"])',
    );
    const subscribe = state.requests[3]?.body as {
      data: {
        attributes: {
          custom_source: string;
          profiles: { data: Array<{ attributes: Record<string, unknown> }> };
        };
        relationships: { list: { data: { type: string; id: string } } };
      };
    };
    expect(subscribe.data.relationships.list.data).toEqual({
      type: "list",
      id: LIST,
    });
    expect(
      subscribe.data.attributes.profiles.data.map((p) => p.attributes.email),
    ).toEqual(["ada@example.com"]);
    expect(JSON.stringify(subscribe)).not.toContain("historical_import");

    expect(syncWrites().at(-1)).toMatchObject({
      status: "ok",
      delivered: 2,
      skipped: 1,
      lastError: null,
      cursor: { id: "resp_3" },
    });
  });

  it("records the subscribed responses before the cursor moves, and clears the record after", async () => {
    state.batches = [
      [
        formResponse(1, "ada@example.com", "Ada Lovelace", true),
        formResponse(2, "alan@example.com", "Alan Turing"),
      ],
    ];

    await runIntegrationSyncs();

    expect(recorded()).toEqual([["resp_1"]]);
    expect(kinds()).toEqual([
      "record-subscribed",
      "sync-state",
      "clear-subscribed",
      "sync-state",
    ]);
  });

  it("doesn't subscribe again the people an earlier attempt at the batch subscribed", async () => {
    // As left by an attempt that subscribed Ada, then failed
    state.metadata.klaviyoSubscribed = ["resp_1"];
    state.batches = [
      [
        formResponse(1, "ada@example.com", "Ada Lovelace", true),
        formResponse(2, "alan@example.com", "Alan Turing"),
      ],
    ];

    const summary = await runIntegrationSyncs();

    expect(summary).toMatchObject({ ok: 1, failed: 0 });
    // Both profiles are upserted again (an upsert changes nothing twice),
    // but nobody is looked up or subscribed
    expect(calls()).toEqual([
      "POST /api/profile-import",
      "POST /api/profile-import",
    ]);
    expect(recorded()).toEqual([]);
    // The record goes once the batch is delivered
    expect(kinds()).toContain("clear-subscribed");
  });

  it("keeps the record when a later profile fails, and moves the cursor past only what was delivered", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    state.batches = [
      [
        formResponse(1, "ada@example.com", "Ada Lovelace", true),
        formResponse(2, "alan@example.com", "Alan Turing"),
        formResponse(3, "grace@example.com", "Grace Hopper", true),
      ],
    ];
    state.fail = {
      method: "POST",
      path: "/api/profile-import",
      nth: 2,
      response: () =>
        Response.json(
          {
            errors: [
              {
                id: "e4eebb08-b055-4a6f-bb13-c8cb69c9eb94",
                status: 503,
                code: "service_unavailable",
                title: "Service unavailable.",
                detail: "Please try again later.",
              },
            ],
          },
          { status: 503 },
        ),
    };

    const summary = await runIntegrationSyncs();

    expect(summary).toMatchObject({ failed: 1 });
    // Ada, who was saved before the failure, is subscribed; Grace isn't
    const subscribes = state.requests.filter(
      (r) => r.url.pathname === "/api/profile-subscription-bulk-create-jobs",
    );
    expect(subscribes).toHaveLength(1);
    expect(recorded()).toEqual([["resp_1"]]);
    expect(kinds()).not.toContain("clear-subscribed");
    // A server error: tried again later, from after Alan
    expect(syncWrites().at(-1)).toMatchObject({
      status: "retrying",
      cursor: { id: "resp_2" },
    });
  });

  it("keeps the record when the subscribe call itself fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    state.metadata.klaviyoSubscribed = ["resp_9"];
    state.batches = [
      [formResponse(1, "ada@example.com", "Ada Lovelace", true)],
    ];
    state.fail = {
      method: "POST",
      path: "/api/profile-subscription-bulk-create-jobs",
      response: () => new Response(null, { status: 500 }),
    };

    const summary = await runIntegrationSyncs();

    expect(summary).toMatchObject({ failed: 1 });
    expect(recorded()).toEqual([]);
    expect(kinds()).not.toContain("clear-subscribed");
    expect(syncWrites().at(-1)).toMatchObject({ status: "retrying" });
  });
});

describe("the data-out worker and Klaviyo: the connection", () => {
  it("sends nothing, and asks for a reconnect, when Klaviyo refused the token refresh", async () => {
    // getConnection reports a refresh Klaviyo refused as status "error"
    state.connection = { status: "error", accessToken: "kl-token" };
    state.batches = [
      [formResponse(1, "ada@example.com", "Ada Lovelace", true)],
    ];

    const summary = await runIntegrationSyncs();

    expect(summary).toMatchObject({ failed: 1 });
    expect(state.requests).toEqual([]);
    expect(syncWrites().at(-1)).toMatchObject({
      status: "failed",
      lastError: "the connection was rejected; reconnect the account",
    });
  });

  it("marks the connection for reconnecting when Klaviyo answers 401", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    state.batches = [
      [formResponse(1, "ada@example.com", "Ada Lovelace", true)],
    ];
    state.fail = {
      method: "POST",
      path: "/api/profile-import",
      response: () =>
        Response.json(
          {
            errors: [
              {
                id: "9a2c6f2e-8d71-4b0a-9b1e-2f7a3c1d5e40",
                status: 401,
                code: "not_authenticated",
                title: "Authentication credentials were not provided.",
                detail: "Missing or invalid access token.",
              },
            ],
          },
          { status: 401 },
        ),
    };

    const summary = await runIntegrationSyncs();

    expect(summary).toMatchObject({ failed: 1 });
    expect(kinds()).toContain("row-error");
    expect(syncWrites().at(-1)).toMatchObject({
      status: "failed",
      lastError:
        "the connection was rejected; reconnect the account (HTTP 401)",
    });
    // Klaviyo's error detail is never stored
    expect(JSON.stringify(syncWrites())).not.toContain("access token");
  });

  it("stops before sending anything when someone consented and no list is saved", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    (state.metadata.settings as Record<string, unknown>).listId = undefined;
    state.batches = [
      [formResponse(1, "ada@example.com", "Ada Lovelace", true)],
    ];

    const summary = await runIntegrationSyncs();

    expect(summary).toMatchObject({ failed: 1 });
    expect(state.requests).toEqual([]);
    expect(syncWrites().at(-1)).toMatchObject({
      status: "failed",
      lastError:
        "Klaviyo: no list is picked for people who consent; pick a list, then retry",
    });
  });
});

describe("readKlaviyoSubscribed", () => {
  it("reads the recorded response ids, ignoring anything else", () => {
    expect([
      ...readKlaviyoSubscribed({ klaviyoSubscribed: ["a", 1, null, "b"] }),
    ]).toEqual(["a", "b"]);
    expect(readKlaviyoSubscribed({}).size).toBe(0);
    expect(readKlaviyoSubscribed({ klaviyoSubscribed: "a" }).size).toBe(0);
  });
});
