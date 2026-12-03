// Klaviyo: form responses to profiles, and consenting people to a list.
// Klaviyo's API is a stubbed fetch built from the documented examples of the
// pinned revision (2026-10-15: profile-import, get_profiles, get_lists,
// bulk_subscribe_profiles, the OAuth guide); nothing here has met a real
// Klaviyo account.
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DATA_REVOCABLE_PROVIDERS,
  fetchDataAccountMetadata,
  revokeDataProviderToken,
} from "../src/capabilities/data-factory";
import { getCatalogEntry } from "../src/catalog";
import { IntegrationApiError } from "../src/core/http-client";
import {
  createKlaviyoClient,
  isMarketingRefused,
  KLAVIYO_REVISION,
  readEmailMarketing,
  revokeKlaviyoToken,
} from "../src/integrations/klaviyo/client";
import {
  KLAVIYO_SCOPES,
  klaviyoIntegration,
} from "../src/integrations/klaviyo/config";
import {
  customPropertyKey,
  KLAVIYO_CUSTOM_PROPERTY_TARGET,
  KLAVIYO_TARGETS,
  type KlaviyoSettings,
  klaviyoProfiles,
  syncResponsesToKlaviyo,
  toE164,
} from "../src/integrations/klaviyo/sink";
import {
  getIntegrationConfigWithEnv,
  INTEGRATION_ENV_VARS,
  registerAllIntegrations,
} from "../src/registry/loader";
import {
  describeSyncError,
  initialSyncState,
  isRetryableSyncError,
  nextSyncState,
  ONE_BY_ONE_BATCH_SIZE,
  SinkPartialDeliveryError,
  syncBatchSize,
} from "../src/sinks/state";
import {
  SINK_PROVIDERS,
  SINK_STREAMS,
  type SinkAnswer,
  type SinkFormResponse,
} from "../src/sinks/types";
import { bodyOf, json, mockFetch, type RecordedCall } from "./helpers";

const API = "https://a.klaviyo.com/api";
const LIST = "Y6nRLr";
const TOKEN = "kl-access-token-secret";
const SETTINGS: KlaviyoSettings = { pageIds: null, forms: {}, listId: LIST };

let seq = 0;
function answer(
  label: string,
  type: string,
  text: string,
  id = label.toLowerCase().replace(/\W+/g, "_")
): SinkAnswer {
  return { id, label, type, value: text, text };
}
const consent = (ticked: boolean): SinkAnswer => ({
  id: "consent",
  label: "Send me news",
  type: "consent",
  value: ticked,
  text: ticked ? "Yes" : "No",
});
function response(
  answers: SinkAnswer[],
  overrides: Partial<SinkFormResponse> = {}
): SinkFormResponse {
  seq++;
  return {
    id: `resp_${seq}`,
    createdAt: new Date(Date.UTC(2026, 11, 3, 9, 0, seq)).toISOString(),
    pageId: "page_1",
    pageTitle: "Spring open day",
    formId: "form_1",
    codeSlug: "spring",
    answers,
    ...overrides,
  };
}
const email = (value: string) => answer("Email", "email", value);

/** subscriptions.email.marketing, as Get Profiles documents it. */
type Marketing = Record<string, unknown>;
const neverSubscribed = (): Marketing => ({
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
});
const unsubscribed = (): Marketing => ({
  ...neverSubscribed(),
  can_receive_email_marketing: false,
  consent: "UNSUBSCRIBED",
  consent_timestamp: "2023-02-21T20:07:38+00:00",
  method: "PREFERENCE_PAGE",
  suppression: [
    { reason: "UNSUBSCRIBE", timestamp: "2023-02-21T20:07:38+00:00" },
  ],
});
const bounced = (): Marketing => ({
  ...neverSubscribed(),
  can_receive_email_marketing: false,
  suppression: [
    { reason: "HARD_BOUNCE", timestamp: "2023-02-21T20:07:38+00:00" },
  ],
});
const leftList = (listId: string): Marketing => ({
  ...neverSubscribed(),
  list_suppressions: [
    {
      list_id: listId,
      reason: "USER_SUPPRESSED",
      timestamp: "2023-02-21T20:07:38+00:00",
    },
  ],
});

/** A profile resource, from the documented example values. */
function profileResource(
  id: string,
  address: string,
  marketing: Marketing | null,
  attributes: Record<string, unknown> = {}
) {
  return {
    type: "profile",
    id,
    attributes: {
      email: address,
      phone_number: null,
      external_id: null,
      first_name: null,
      last_name: null,
      organization: null,
      locale: null,
      title: null,
      image: null,
      created: "2022-11-08T00:00:00+00:00",
      updated: "2022-11-08T00:00:00+00:00",
      last_event_date: null,
      location: null,
      properties: {},
      ...attributes,
      ...(marketing ? { subscriptions: { email: { marketing } } } : {}),
    },
    links: { self: `${API}/profiles/${id}/` },
  };
}

interface FakeOptions {
  /** Get Profiles doesn't see profiles created in this run yet */
  lookupLags?: boolean;
  /** profile-import answers without the subscriptions field */
  upsertWithoutSubscriptions?: boolean;
  /** Answer the n-th call (0-based) with this instead */
  failCall?: { index: number; response: () => Response };
}

/**
 * A Klaviyo account in memory: profiles by email with their email marketing
 * status. profile-import creates or updates (by email, case-insensitive),
 * Get Profiles reads `any(email,[…])`, Bulk Subscribe Profiles answers 202.
 */
function fakeKlaviyo(
  existing: Record<string, Marketing> = {},
  options: FakeOptions = {}
) {
  const profiles = new Map<
    string,
    { id: string; email: string; marketing: Marketing; created: boolean }
  >();
  for (const [address, marketing] of Object.entries(existing)) {
    profiles.set(address.toLowerCase(), {
      id: `01GDDKASAP8TKDDA2GRZDSVP${profiles.size}`,
      email: address,
      marketing,
      created: false,
    });
  }
  const upserts: Record<string, unknown>[] = [];
  const lookups: string[][] = [];
  const subscribes: { listId: string; emails: string[]; body: unknown }[] = [];
  let index = 0;
  const handler = (call: RecordedCall): Response => {
    const current = index++;
    if (options.failCall?.index === current) return options.failCall.response();
    const url = new URL(call.url);
    if (call.method === "POST" && url.pathname === "/api/profile-import") {
      const { data } = bodyOf(call) as {
        data: { attributes: Record<string, unknown> };
      };
      upserts.push(data.attributes);
      const key = String(data.attributes.email).toLowerCase();
      const known = profiles.get(key);
      const profile = known ?? {
        id: `01GDDKASAP8TKDDA2GRZDSV${profiles.size}N`,
        email: String(data.attributes.email),
        marketing: neverSubscribed(),
        created: true,
      };
      profiles.set(key, profile);
      return json(
        {
          data: profileResource(
            profile.id,
            profile.email,
            options.upsertWithoutSubscriptions ? null : profile.marketing
          ),
        },
        known ? 200 : 201
      );
    }
    if (call.method === "GET" && url.pathname === "/api/profiles") {
      const filter = url.searchParams.get("filter") ?? "";
      const inner = /^any\(email,\[(.*)\]\)$/.exec(filter)?.[1] ?? "";
      const emails = JSON.parse(`[${inner}]`) as string[];
      lookups.push(emails);
      const data = emails.flatMap((address) => {
        const profile = profiles.get(address.toLowerCase());
        if (!profile || (options.lookupLags && profile.created)) return [];
        return [profileResource(profile.id, profile.email, profile.marketing)];
      });
      return json({
        data,
        links: { self: call.url, next: null, prev: null },
      });
    }
    if (
      call.method === "POST" &&
      url.pathname === "/api/profile-subscription-bulk-create-jobs"
    ) {
      const body = bodyOf(call) as {
        data: {
          attributes: {
            profiles: { data: { attributes: { email: string } }[] };
          };
          relationships: { list: { data: { id: string } } };
        };
      };
      subscribes.push({
        listId: body.data.relationships.list.data.id,
        emails: body.data.attributes.profiles.data.map(
          (profile) => profile.attributes.email
        ),
        body,
      });
      return new Response(null, { status: 202 });
    }
    throw new Error(`Unexpected Klaviyo call: ${call.method} ${call.url}`);
  };
  const fetch = mockFetch(...Array.from({ length: 200 }, () => handler));
  return { ...fetch, upserts, lookups, subscribes, profiles };
}

const noSleep = vi.fn(async (_ms: number) => undefined);
const client = () => createKlaviyoClient(TOKEN, { sleep: noSleep });

/** A Klaviyo error body: codes and pointers, with a detail quoting the value. */
const klaviyoError = (status: number, code: string, pointer?: string) =>
  json(
    {
      errors: [
        {
          id: "67ed6dbb-1f1c-4a8c-a5b6-7ac2d6e6a0f3",
          status,
          code,
          title: "Invalid input.",
          detail: "The value ada@example.com +15005550006 is not valid.",
          ...(pointer ? { source: { pointer } } : {}),
        },
      ],
    },
    status
  );

async function rejection(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error("expected a rejection");
}

beforeAll(() => {
  registerAllIntegrations();
});

beforeEach(() => {
  vi.unstubAllGlobals();
  noSleep.mockClear();
});

describe("Klaviyo app", () => {
  it("connects with OAuth, PKCE and Basic auth at Klaviyo's documented URLs", () => {
    expect(klaviyoIntegration.oauth).toEqual({
      authUrl: "https://www.klaviyo.com/oauth/authorize",
      tokenUrl: "https://a.klaviyo.com/oauth/token",
      scopes: KLAVIYO_SCOPES,
      pkce: true,
      responseType: "code",
      tokenAuth: "basic",
    });
  });

  it("asks for exactly the owner's five scopes", () => {
    expect(KLAVIYO_SCOPES).toEqual([
      "profiles:read",
      "profiles:write",
      "lists:read",
      "lists:write",
      "subscriptions:write",
    ]);
  });

  it("reads its app credentials from KLAVIYO_CLIENT_ID and KLAVIYO_CLIENT_SECRET", () => {
    expect(INTEGRATION_ENV_VARS.klaviyo).toEqual({
      clientId: "KLAVIYO_CLIENT_ID",
      clientSecret: "KLAVIYO_CLIENT_SECRET",
    });
    const config = getIntegrationConfigWithEnv("klaviyo", {
      KLAVIYO_CLIENT_ID: "kl-id",
      KLAVIYO_CLIENT_SECRET: "kl-secret",
    });
    expect(config.clientId).toBe("kl-id");
    expect(config.clientSecret).toBe("kl-secret");
    expect(config.redirectUri).toMatch(
      /\/api\/integrations\/klaviyo\/callback$/
    );
  });

  it("is a responses sink, one profile per request, ten responses a run", () => {
    expect(SINK_PROVIDERS).toContain("klaviyo");
    expect(SINK_STREAMS.klaviyo).toEqual([
      { stream: "responses", key: "sync" },
    ]);
    expect(syncBatchSize("klaviyo")).toBe(ONE_BY_ONE_BATCH_SIZE);
  });

  it("shows a neutral icon in the catalogue, never a Klaviyo logo file", () => {
    const entry = getCatalogEntry("klaviyo");
    expect(entry?.logo).toEqual({ type: "feature", icon: "Sms" });
    expect(klaviyoIntegration.logos).toEqual({ light: "", dark: "" });
    // The setup steps say what renaming a custom-property question does
    expect(JSON.stringify(entry?.steps)).toContain(
      "renaming the question later starts a new property in Klaviyo"
    );
  });

  it("names the connection without an API call (no accounts:read scope)", async () => {
    const { calls } = mockFetch();
    await expect(fetchDataAccountMetadata("klaviyo", TOKEN)).resolves.toEqual({
      name: "Klaviyo",
    });
    expect(calls).toEqual([]);
  });
});

describe("Klaviyo client", () => {
  it("sends every call with the Bearer token and the pinned revision", async () => {
    const fake = fakeKlaviyo();
    await client().upsertProfile({ email: "ada@example.com" });
    await client().emailMarketingByEmail(["ada@example.com"]);
    await client().subscribeToList(LIST, ["ada@example.com"]);
    expect(KLAVIYO_REVISION).toBe("2026-10-15");
    for (const call of fake.calls) {
      expect(call.headers.authorization).toBe(`Bearer ${TOKEN}`);
      expect(call.headers.revision).toBe("2026-10-15");
      expect(call.headers.accept).toBe("application/vnd.api+json");
    }
    expect(fake.calls[0]?.headers["content-type"]).toBe(
      "application/vnd.api+json"
    );
  });

  it("creates or updates a profile at profile-import, asking for its subscriptions", async () => {
    const fake = fakeKlaviyo();
    const result = await client().upsertProfile({
      email: "sarah.mason@klaviyo-demo.com",
      first_name: "Sarah",
      last_name: "Mason",
      phone_number: "+15005550006",
      organization: "Example Corporation",
      title: "Regional Manager",
      location: { city: "New York", region: "NY", zip: "10017" },
      properties: { pseudonym: "Dr. Octopus" },
    });
    const url = new URL(fake.calls[0]?.url ?? "");
    expect(fake.calls[0]?.method).toBe("POST");
    expect(url.origin + url.pathname).toBe(`${API}/profile-import`);
    expect(url.searchParams.get("additional-fields[profile]")).toBe(
      "subscriptions"
    );
    expect(bodyOf(fake.calls[0])).toEqual({
      data: {
        type: "profile",
        attributes: {
          email: "sarah.mason@klaviyo-demo.com",
          first_name: "Sarah",
          last_name: "Mason",
          phone_number: "+15005550006",
          organization: "Example Corporation",
          title: "Regional Manager",
          location: { city: "New York", region: "NY", zip: "10017" },
          properties: { pseudonym: "Dr. Octopus" },
        },
      },
    });
    expect(result).toEqual({
      email: "sarah.mason@klaviyo-demo.com",
      marketing: {
        canReceive: true,
        consent: "NEVER_SUBSCRIBED",
        suppressedLists: [],
      },
    });
  });

  it("never sends null or an empty field, so nothing on the profile is cleared", async () => {
    const fake = fakeKlaviyo();
    await client().upsertProfile({
      email: "ada@example.com",
      first_name: "",
      location: {},
      properties: {},
    });
    expect(bodyOf(fake.calls[0])).toEqual({
      data: { type: "profile", attributes: { email: "ada@example.com" } },
    });
  });

  it("reads profiles by email with Get Profiles, quoting and escaping each email", async () => {
    const fake = fakeKlaviyo({ "ada@example.com": unsubscribed() });
    const found = await client().emailMarketingByEmail([
      "ada@example.com",
      'o"neil\\x@example.com',
    ]);
    const url = new URL(fake.calls[0]?.url ?? "");
    expect(url.origin + url.pathname).toBe(`${API}/profiles`);
    expect(url.searchParams.get("filter")).toBe(
      'any(email,["ada@example.com","o\\"neil\\\\x@example.com"])'
    );
    expect(url.searchParams.get("additional-fields[profile]")).toBe(
      "subscriptions"
    );
    expect(url.searchParams.get("page[size]")).toBe("100");
    expect(found.get("ada@example.com")).toEqual([
      {
        canReceive: false,
        consent: "UNSUBSCRIBED",
        suppressedLists: [],
      },
    ]);
    expect(found.has('o"neil\\x@example.com')).toBe(false);
  });

  it("follows Get Profiles' next page only on Klaviyo's own endpoint", async () => {
    const next = `${API}/profiles?page%5Bcursor%5D=bWF4X3RzPTE2Njc5`;
    const { calls } = mockFetch(
      json({
        data: [profileResource("01A", "a@example.com", neverSubscribed())],
        links: { self: `${API}/profiles`, next, prev: null },
      }),
      json({
        data: [profileResource("01B", "B@Example.com", unsubscribed())],
        links: { self: next, next: null, prev: null },
      })
    );
    const found = await client().emailMarketingByEmail([
      "a@example.com",
      "b@example.com",
    ]);
    expect(calls[1]?.url).toBe(next);
    // Keyed lowercased
    expect(found.get("b@example.com")?.[0]?.consent).toBe("UNSUBSCRIBED");

    // A next link anywhere else is never followed with the token
    const elsewhere = mockFetch(
      json({
        data: [],
        links: { next: "https://evil.example/api/profiles?page=2" },
      })
    );
    const error = await rejection(
      client().emailMarketingByEmail(["a@example.com"])
    );
    expect(error).toBeInstanceOf(IntegrationApiError);
    expect(elsewhere.calls).toHaveLength(1);
  });

  it("refuses to guess when a found profile comes without its email marketing status", async () => {
    mockFetch(
      json({
        data: [profileResource("01A", "ada@example.com", null)],
        links: { next: null },
      })
    );
    const error = (await rejection(
      client().emailMarketingByEmail(["ada@example.com"])
    )) as IntegrationApiError;
    expect(error.message).toBe("Klaviyo sent a profile QRdx didn't expect.");
  });

  it("lists the account's lists by name, following the pages", async () => {
    const next = `${API}/lists?page%5Bcursor%5D=abc`;
    const { calls } = mockFetch(
      json({
        data: [
          {
            type: "list",
            id: "Y6nRLr",
            attributes: { name: "Newsletter", opt_in_process: "double_opt_in" },
          },
          { type: "list", id: "not a list id", attributes: { name: "Bad" } },
        ],
        links: { self: `${API}/lists`, next },
      }),
      json({
        data: [
          {
            type: "list",
            id: "XyZ123",
            attributes: { name: "VIP", opt_in_process: "single_opt_in" },
          },
        ],
        links: { self: next, next: null },
      })
    );
    await expect(client().listLists()).resolves.toEqual([
      { id: "Y6nRLr", name: "Newsletter", optInProcess: "double_opt_in" },
      { id: "XyZ123", name: "VIP", optInProcess: "single_opt_in" },
    ]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/lists");
    expect(url.searchParams.get("fields[list]")).toBe("name,opt_in_process");
    expect(url.searchParams.get("sort")).toBe("name");
  });

  it("subscribes with Bulk Subscribe Profiles and the list relationship, never as a historical import", async () => {
    const fake = fakeKlaviyo();
    await client().subscribeToList(LIST, ["ada@example.com", "bo@example.com"]);
    expect(fake.calls[0]?.url).toBe(
      `${API}/profile-subscription-bulk-create-jobs`
    );
    expect(fake.calls[0]?.method).toBe("POST");
    expect(bodyOf(fake.calls[0])).toEqual({
      data: {
        type: "profile-subscription-bulk-create-job",
        attributes: {
          custom_source: "QRdx form",
          profiles: {
            data: [
              {
                type: "profile",
                attributes: {
                  email: "ada@example.com",
                  subscriptions: {
                    email: { marketing: { consent: "SUBSCRIBED" } },
                  },
                },
              },
              {
                type: "profile",
                attributes: {
                  email: "bo@example.com",
                  subscriptions: {
                    email: { marketing: { consent: "SUBSCRIBED" } },
                  },
                },
              },
            ],
          },
        },
        relationships: { list: { data: { type: "list", id: LIST } } },
      },
    });
    const sent = fake.calls[0]?.body ?? "";
    expect(sent).not.toContain("historical_import");
    expect(sent).not.toContain("consented_at");
  });

  it("refuses a list id that isn't Klaviyo's, without a call", async () => {
    const { calls } = mockFetch();
    const error = (await rejection(
      client().subscribeToList("../lists", ["ada@example.com"])
    )) as IntegrationApiError;
    expect(error.code).toBe("bad_request");
    expect(calls).toEqual([]);
  });

  it("says when the list is gone", async () => {
    mockFetch(klaviyoError(404, "not_found"));
    const error = (await rejection(
      client().subscribeToList(LIST, ["ada@example.com"])
    )) as IntegrationApiError;
    expect(describeSyncError(error)).toBe(
      "Klaviyo: the list QRdx subscribes people to no longer exists; pick another list, then retry"
    );
  });

  describe("a 400 from Bulk Subscribe (Klaviyo's answer for a deleted list, seen live)", () => {
    const LIST_GONE =
      "Klaviyo: the list QRdx subscribes people to no longer exists; pick another list, then retry";
    /** A 400 from Klaviyo whose error objects name the list's id. */
    const listError = (status: number) =>
      json(
        {
          errors: [
            {
              id: "1f3c8f6e-2b7a-4d41-9c55-0d8e4f3a7b21",
              status,
              code: "invalid",
              title: "Invalid input.",
              detail: `A list with id ${LIST} does not exist.`,
              source: { parameter: "id" },
            },
          ],
        },
        status
      );
    const quiet = () =>
      vi.spyOn(console, "error").mockImplementation(() => undefined);

    it("asks Get List, and says the list is gone when it answers 404", async () => {
      quiet();
      const { calls } = mockFetch(
        klaviyoError(400, "invalid", "/data/relationships/list/data/id"),
        klaviyoError(404, "not_found")
      );
      const error = (await rejection(
        client().subscribeToList(LIST, ["ada@example.com"])
      )) as IntegrationApiError;
      expect(describeSyncError(error)).toBe(LIST_GONE);
      expect(error.code).toBe("not_found");
      // Needs the person: not retried on its own
      expect(isRetryableSyncError(error)).toBe(false);
      expect(calls).toHaveLength(2);
      const lookup = new URL(calls[1]?.url ?? "");
      expect(calls[1]?.method).toBe("GET");
      expect(lookup.origin + lookup.pathname).toBe(`${API}/lists/${LIST}`);
      expect(lookup.searchParams.get("fields[list]")).toBe("name");
      expect(calls[1]?.headers.revision).toBe(KLAVIYO_REVISION);
      expect(calls[1]?.headers.authorization).toBe(`Bearer ${TOKEN}`);
    });

    it("also when Get List answers 400 about the list's id", async () => {
      quiet();
      mockFetch(klaviyoError(400, "invalid"), listError(400));
      const error = (await rejection(
        client().subscribeToList(LIST, ["ada@example.com"])
      )) as IntegrationApiError;
      expect(describeSyncError(error)).toBe(LIST_GONE);
    });

    it("also when Get List answers 410", async () => {
      quiet();
      mockFetch(klaviyoError(400, "invalid"), klaviyoError(410, "gone"));
      const error = (await rejection(
        client().subscribeToList(LIST, ["ada@example.com"])
      )) as IntegrationApiError;
      expect(describeSyncError(error)).toBe(LIST_GONE);
    });

    it("keeps the generic error when the list is still there", async () => {
      quiet();
      mockFetch(
        klaviyoError(400, "invalid", "/data/attributes/profiles"),
        json({
          data: {
            type: "list",
            id: LIST,
            attributes: { name: "Newsletter" },
          },
        })
      );
      const error = (await rejection(
        client().subscribeToList(LIST, ["ada@example.com"])
      )) as IntegrationApiError;
      expect(error.code).toBe("bad_request");
      expect(error.status).toBe(400);
      expect(describeSyncError(error)).not.toBe(LIST_GONE);
    });

    it.each([
      ["another 400", () => klaviyoError(400, "invalid")],
      ["a 401", () => klaviyoError(401, "not_authenticated")],
      ["a 403", () => klaviyoError(403, "permission_denied")],
      ["a 500", () => klaviyoError(500, "error")],
      ["a network failure", () => new TypeError("fetch failed")],
    ])(
      "keeps the generic error when Get List answers with %s",
      async (_case, answer) => {
        quiet();
        mockFetch(klaviyoError(400, "invalid"), answer());
        const error = (await rejection(
          client().subscribeToList(LIST, ["ada@example.com"])
        )) as IntegrationApiError;
        expect(error.code).toBe("bad_request");
        expect(describeSyncError(error)).not.toBe(LIST_GONE);
      }
    );

    it("doesn't ask Get List after other refusals", async () => {
      const { calls } = mockFetch(klaviyoError(403, "permission_denied"));
      await rejection(client().subscribeToList(LIST, ["ada@example.com"]));
      expect(calls).toHaveLength(1);
    });

    it("logs Klaviyo's error objects without emails, numbers, profiles or the token", async () => {
      const log = quiet();
      mockFetch(
        json(
          {
            errors: [
              {
                id: "67ed6dbb-1f1c-4a8c-a5b6-7ac2d6e6a0f3",
                status: 400,
                code: "invalid",
                title: "Invalid input for ada@example.com.",
                detail:
                  "The value ada@example.com +15005550006 is not valid for list Y6nRLr.",
                source: { pointer: "/data/relationships/list/data/id" },
                meta: { email: "ada@example.com" },
              },
              {
                status: 400,
                code: "invalid",
                title: "Unknown handle @ada",
                detail: "Profile ADA@Example.COM is not valid.",
              },
            ],
          },
          400
        ),
        json({ data: { type: "list", id: LIST, attributes: {} } })
      );
      await rejection(client().subscribeToList(LIST, ["ada@example.com"]));
      expect(log).toHaveBeenCalledTimes(1);
      const line = String(log.mock.calls[0]?.[0]);
      expect(JSON.parse(line)).toEqual({
        event: "integrations.klaviyo_subscribe_refused",
        status: 400,
        errors: [
          {
            code: "invalid",
            title: "Invalid input for [email].",
            detail: "The value [email] [number] is not valid for list Y6nRLr.",
            pointer: "/data/relationships/list/data/id",
          },
          {
            code: "invalid",
            title: "[removed]",
            detail: "Profile [email] is not valid.",
            pointer: null,
          },
        ],
      });
      expect(line).not.toContain("@");
      expect(line).not.toContain("15005550006");
      expect(line).not.toContain(TOKEN);
    });
  });

  it("waits out a short 429 once, as Retry-After says", async () => {
    const { calls } = mockFetch(
      klaviyoError(429, "throttled"),
      json({ errors: [] }, 429, { "Retry-After": "2" }),
      json({ data: profileResource("01A", "ada@example.com", null) })
    );
    // No Retry-After: not retried here
    const first = (await rejection(
      client().upsertProfile({ email: "ada@example.com" })
    )) as IntegrationApiError;
    expect(first.code).toBe("rate_limited");
    expect(noSleep).not.toHaveBeenCalled();
    // Retry-After: 2 → one wait of 2 s, then the same call again
    await client().upsertProfile({ email: "ada@example.com" });
    expect(noSleep).toHaveBeenCalledWith(2000);
    expect(calls).toHaveLength(3);
    expect(calls[2]?.body).toBe(calls[1]?.body);
  });

  it("leaves a long or repeated 429 to the stream's backoff", async () => {
    const { calls } = mockFetch(
      json({ errors: [] }, 429, { "Retry-After": "60" }),
      json({ errors: [] }, 429, { "Retry-After": "1" }),
      json({ errors: [] }, 429, { "Retry-After": "1" })
    );
    const long = (await rejection(
      client().upsertProfile({ email: "ada@example.com" })
    )) as IntegrationApiError;
    expect(long.retryAfterSeconds).toBe(60);
    expect(isRetryableSyncError(long)).toBe(true);
    expect(noSleep).not.toHaveBeenCalled();
    const repeated = (await rejection(
      client().upsertProfile({ email: "ada@example.com" })
    )) as IntegrationApiError;
    expect(repeated.code).toBe("rate_limited");
    expect(noSleep).toHaveBeenCalledTimes(1);
    expect(calls).toHaveLength(3);
  });

  it("keeps Klaviyo's error code, never its detail (it can quote what was sent)", async () => {
    mockFetch(klaviyoError(400, "invalid", "/data/attributes/email"));
    const error = (await rejection(
      client().upsertProfile({ email: "ada@example.com" })
    )) as IntegrationApiError;
    expect(error.message).toBe("Klaviyo: request failed (invalid).");
    expect(describeSyncError(error)).toBe(
      "the request was rejected (HTTP 400)"
    );
    expect(error.message).not.toContain(TOKEN);
  });

  it("asks for reconnecting when Klaviyo rejects the token", async () => {
    mockFetch(klaviyoError(401, "not_authenticated"));
    const error = await rejection(
      client().upsertProfile({ email: "ada@example.com" })
    );
    expect(describeSyncError(error)).toBe(
      "the connection was rejected; reconnect the account (HTTP 401)"
    );
  });

  it("reads email marketing statuses as Klaviyo documents them", () => {
    const status = readEmailMarketing(
      profileResource("01A", "a@example.com", leftList("Y6nRLr"))
    );
    expect(status).toEqual({
      canReceive: true,
      consent: "NEVER_SUBSCRIBED",
      suppressedLists: ["Y6nRLr"],
    });
    expect(
      readEmailMarketing(
        profileResource("01A", "a@example.com", { consent: "SUBSCRIBED" })
      )
    ).toBeNull();
    const refused = (marketing: Marketing) => {
      const read = readEmailMarketing(
        profileResource("01A", "a@example.com", marketing)
      );
      if (!read) throw new Error("no status");
      return isMarketingRefused(read, LIST);
    };
    expect(refused(unsubscribed())).toBe(true);
    expect(refused(bounced())).toBe(true);
    expect(refused(leftList(LIST))).toBe(true);
    expect(refused(leftList("Other1"))).toBe(false);
    expect(refused(neverSubscribed())).toBe(false);
    expect(refused({ ...neverSubscribed(), consent: "SUBSCRIBED" })).toBe(
      false
    );
  });
});

describe("Klaviyo revoke", () => {
  it("revokes the refresh token at Klaviyo's revoke endpoint with Basic auth", async () => {
    const { calls } = mockFetch(new Response(null, { status: 200 }));
    await revokeKlaviyoToken({
      token: "kl-refresh",
      clientId: "kl-id",
      clientSecret: "kl-secret",
    });
    expect(calls[0]?.url).toBe("https://a.klaviyo.com/oauth/revoke");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.authorization).toBe(
      `Basic ${Buffer.from("kl-id:kl-secret").toString("base64")}`
    );
    expect(calls[0]?.headers["content-type"]).toBe(
      "application/x-www-form-urlencoded"
    );
    expect(Object.fromEntries(new URLSearchParams(calls[0]?.body))).toEqual({
      token_type_hint: "refresh_token",
      token: "kl-refresh",
    });
  });

  it("revokes on disconnect only with the refresh token and the app's credentials", async () => {
    expect(DATA_REVOCABLE_PROVIDERS).toContain("klaviyo");
    const app = { clientId: "kl-id", clientSecret: "kl-secret" };
    const none = mockFetch();
    await expect(
      revokeDataProviderToken("klaviyo", { accessToken: TOKEN }, app)
    ).resolves.toBe(false);
    await expect(
      revokeDataProviderToken("klaviyo", {
        accessToken: TOKEN,
        refreshToken: "kl-refresh",
      })
    ).resolves.toBe(false);
    expect(none.calls).toEqual([]);

    const { calls } = mockFetch(new Response(null, { status: 200 }));
    await expect(
      revokeDataProviderToken(
        "klaviyo",
        { accessToken: TOKEN, refreshToken: "kl-refresh" },
        app
      )
    ).resolves.toBe(true);
    // The access token is never sent to the revoke endpoint
    expect(calls[0]?.body).not.toContain(TOKEN);
  });

  it("throws on a refused revoke, for the caller's best-effort handling", async () => {
    mockFetch(json({ error: "invalid_client" }, 401));
    const error = (await rejection(
      revokeKlaviyoToken({
        token: "kl-refresh",
        clientId: "kl-id",
        clientSecret: "kl-secret",
      })
    )) as IntegrationApiError;
    expect(error.code).toBe("unauthorized");
    expect(error.message).not.toContain("kl-refresh");
    expect(error.message).not.toContain("kl-secret");
  });
});

describe("Klaviyo profiles from responses", () => {
  it("suggests email, name and phone; any question can be a custom property by its label", () => {
    const { plans } = klaviyoProfiles(
      [
        response([
          email(" Ada@Example.com "),
          answer("Your name", "text", "Ada King Lovelace"),
          answer("Phone", "phone", "+44 20 7946 0958"),
          answer("Company", "text", "Analytical Engines"),
          answer("Favourite engine", "text", "Difference"),
        ]),
      ],
      SETTINGS
    );
    expect(plans).toHaveLength(1);
    expect(plans[0]).toMatchObject({
      email: "ada@example.com",
      fields: {
        first_name: "Ada",
        last_name: "King Lovelace",
        organization: "Analytical Engines",
      },
      phone: { e164: "+442079460958" },
      // Not mapped by default
      properties: {},
    });
  });

  it("sends custom properties under each question's label", () => {
    const settings: KlaviyoSettings = {
      ...SETTINGS,
      forms: {
        "page_1:form_1": {
          fields: {
            email: "email",
            engine: KLAVIYO_CUSTOM_PROPERTY_TARGET,
            visit: KLAVIYO_CUSTOM_PROPERTY_TARGET,
            dollar: KLAVIYO_CUSTOM_PROPERTY_TARGET,
            blank: KLAVIYO_CUSTOM_PROPERTY_TARGET,
          },
        },
      },
    };
    const { plans } = klaviyoProfiles(
      [
        response([
          email("ada@example.com"),
          answer("Favourite engine", "text", "Difference", "engine"),
          answer(" How did you hear about us? ", "choice", "A poster", "visit"),
          answer("$email", "text", "not Klaviyo's own", "dollar"),
          answer("   ", "text", "no label", "blank"),
        ]),
      ],
      settings
    );
    expect(plans[0]?.properties).toEqual({
      "Favourite engine": "Difference",
      "How did you hear about us?": "A poster",
      email: "not Klaviyo's own",
    });
    expect(customPropertyKey("$$ Ref ")).toBe("Ref");
    expect(customPropertyKey("$")).toBeNull();
  });

  it("offers one custom-property target and Klaviyo's own profile fields", () => {
    expect(KLAVIYO_TARGETS.map((target) => target.id)).toEqual([
      "email",
      "__fullname",
      "first_name",
      "last_name",
      "phone_number",
      "organization",
      "title",
      "city",
      "region",
      "country",
      "zip",
      "__custom",
    ]);
  });

  it("sends a phone number only in E.164, keeping any other as a custom property", () => {
    expect(toE164("+1 (500) 555-0006")).toBe("+15005550006");
    expect(toE164("+44.20.7946.0958")).toBe("+442079460958");
    expect(toE164("020 7946 0958")).toBeNull();
    expect(toE164("+0 123 456 789")).toBeNull();
    expect(toE164("+1234")).toBeNull();
    expect(toE164("+1234567890123456")).toBeNull();
    expect(toE164("call me")).toBeNull();

    const { plans } = klaviyoProfiles(
      [
        response([
          email("ada@example.com"),
          answer("Mobile", "phone", "07700 900123"),
        ]),
      ],
      SETTINGS
    );
    expect(plans[0]?.phone).toBeNull();
    expect(plans[0]?.properties).toEqual({ Mobile: "07700 900123" });
  });

  it("puts city, region, country and zip in the profile's location", () => {
    const { plans } = klaviyoProfiles(
      [
        response([
          email("ada@example.com"),
          answer("City", "text", "New York"),
          answer("State", "text", "NY"),
          answer("Country", "text", "United States"),
          answer("Zip code", "text", "10017"),
        ]),
      ],
      SETTINGS
    );
    expect(plans[0]?.location).toEqual({
      city: "New York",
      region: "NY",
      country: "United States",
      zip: "10017",
    });
  });

  it("groups a batch by email, later answers winning, in order of first appearance", () => {
    const responses = [
      response([email("ada@example.com"), answer("First name", "text", "Ada")]),
      response([email("bo@example.com")]),
      response([
        email("ADA@example.com"),
        answer("First name", "text", "Augusta"),
        answer("Last name", "text", "King"),
      ]),
    ];
    const { plans, skipped } = klaviyoProfiles(responses, SETTINGS);
    expect(skipped).toBe(0);
    expect(plans.map((plan) => plan.email)).toEqual([
      "ada@example.com",
      "bo@example.com",
    ]);
    expect(plans[0]?.fields).toEqual({
      first_name: "Augusta",
      last_name: "King",
    });
    expect(plans[0]?.entries.map((entry) => entry.index)).toEqual([0, 2]);
  });

  it("skips responses from pages left out and responses without a valid email", () => {
    const { plans, skipped } = klaviyoProfiles(
      [
        response([email("ada@example.com")], { pageId: "page_2" }),
        response([email("not an email")]),
        response([answer("Name", "text", "No email")]),
        response([email("bo@example.com")]),
      ],
      { ...SETTINGS, pageIds: ["page_1"] }
    );
    expect(skipped).toBe(3);
    expect(plans.map((plan) => plan.email)).toEqual(["bo@example.com"]);
  });
});

describe("Klaviyo consent", () => {
  it("consent ticked: upserts the profile, then subscribes it to the list", async () => {
    const fake = fakeKlaviyo();
    const responses = [response([email("ada@example.com"), consent(true)])];
    const recorded: string[][] = [];
    const result = await syncResponsesToKlaviyo(client(), SETTINGS, responses, {
      onSubscribed: (ids) => {
        recorded.push(ids);
        return Promise.resolve();
      },
    });
    expect(fake.upserts).toEqual([{ email: "ada@example.com" }]);
    expect(fake.lookups).toEqual([["ada@example.com"]]);
    expect(fake.subscribes).toEqual([
      expect.objectContaining({ listId: LIST, emails: ["ada@example.com"] }),
    ]);
    expect(recorded).toEqual([[responses[0]?.id]]);
    expect(result).toEqual({
      delivered: 1,
      skipped: 0,
      cursor: { at: responses[0]?.createdAt, id: responses[0]?.id },
    });
  });

  it("consent mapped and not ticked: skips the response entirely", async () => {
    const fake = fakeKlaviyo();
    const responses = [response([email("ada@example.com"), consent(false)])];
    const result = await syncResponsesToKlaviyo(client(), SETTINGS, responses);
    expect(fake.calls).toEqual([]);
    expect(result).toMatchObject({ delivered: 0, skipped: 1 });
  });

  it("no consent checkbox mapped: upserts the profile only, never subscribes", async () => {
    const fake = fakeKlaviyo();
    const settings: KlaviyoSettings = {
      ...SETTINGS,
      forms: {
        "page_1:form_1": { fields: { email: "email" }, consentFieldId: null },
      },
    };
    const responses = [
      // A form without a consent checkbox
      response([email("ada@example.com")], { formId: "form_2" }),
      // A consent checkbox on the form, but not mapped
      response([email("bo@example.com"), consent(true)]),
    ];
    const result = await syncResponsesToKlaviyo(client(), settings, responses);
    expect(fake.upserts.map((profile) => profile.email)).toEqual([
      "ada@example.com",
      "bo@example.com",
    ]);
    expect(fake.lookups).toEqual([]);
    expect(fake.subscribes).toEqual([]);
    expect(result).toMatchObject({ delivered: 2, skipped: 0 });
  });

  it("needs a list only when someone ticked the consent checkbox", async () => {
    const noList = { ...SETTINGS, listId: "" };
    const fake = fakeKlaviyo();
    const error = (await rejection(
      syncResponsesToKlaviyo(client(), noList, [
        response([email("ada@example.com"), consent(true)]),
      ])
    )) as IntegrationApiError;
    expect(fake.calls).toEqual([]);
    expect(describeSyncError(error)).toBe(
      "Klaviyo: no list is picked for people who consent; pick a list, then retry"
    );
    expect(isRetryableSyncError(error)).toBe(false);

    await expect(
      syncResponsesToKlaviyo(client(), noList, [
        response([email("ada@example.com")], { formId: "form_2" }),
      ])
    ).resolves.toMatchObject({ delivered: 1 });
  });
});

describe("Klaviyo never re-subscribes", () => {
  const ticked = (address: string) => response([email(address), consent(true)]);

  it("leaves out someone who unsubscribed", async () => {
    const fake = fakeKlaviyo({ "ada@example.com": unsubscribed() });
    const result = await syncResponsesToKlaviyo(client(), SETTINGS, [
      ticked("ada@example.com"),
    ]);
    // The profile is still updated; only the subscription is withheld
    expect(fake.upserts).toHaveLength(1);
    expect(fake.subscribes).toEqual([]);
    expect(result).toMatchObject({ delivered: 1, skipped: 0 });
  });

  it("leaves out someone who can't receive email marketing", async () => {
    const fake = fakeKlaviyo({ "ada@example.com": bounced() });
    await syncResponsesToKlaviyo(client(), SETTINGS, [
      ticked("ada@example.com"),
    ]);
    expect(fake.subscribes).toEqual([]);
  });

  it("leaves out someone who unsubscribed from this list", async () => {
    const fake = fakeKlaviyo({
      "ada@example.com": leftList(LIST),
      "bo@example.com": leftList("Other1"),
    });
    await syncResponsesToKlaviyo(client(), SETTINGS, [
      ticked("ada@example.com"),
      ticked("bo@example.com"),
    ]);
    expect(fake.subscribes.map((call) => call.emails)).toEqual([
      ["bo@example.com"],
    ]);
  });

  it("checks Get Profiles before subscribing, even when the upsert's answer says nothing", async () => {
    const fake = fakeKlaviyo(
      { "ada@example.com": unsubscribed() },
      { upsertWithoutSubscriptions: true }
    );
    await syncResponsesToKlaviyo(client(), SETTINGS, [
      ticked("ada@example.com"),
    ]);
    expect(fake.lookups).toEqual([["ada@example.com"]]);
    expect(fake.subscribes).toEqual([]);
  });

  it("matches Klaviyo's stored email whatever its case", async () => {
    // Klaviyo keeps "Ada@Example.com"; the form gave "ada@example.com"
    const fake = fakeKlaviyo(
      { "Ada@Example.com": unsubscribed() },
      { upsertWithoutSubscriptions: true }
    );
    await syncResponsesToKlaviyo(client(), SETTINGS, [
      ticked("ada@example.com"),
    ]);
    expect(fake.lookups).toEqual([["Ada@Example.com"]]);
    expect(fake.subscribes).toEqual([]);
  });

  it("subscribes an email with no profile yet", async () => {
    const fake = fakeKlaviyo({}, { lookupLags: true });
    await syncResponsesToKlaviyo(client(), SETTINGS, [
      ticked("new@example.com"),
    ]);
    expect(fake.lookups).toEqual([["new@example.com"]]);
    expect(fake.subscribes.map((call) => call.emails)).toEqual([
      ["new@example.com"],
    ]);
  });

  it("subscribes only the allowed people of a mixed batch", async () => {
    const fake = fakeKlaviyo(
      {
        "gone@example.com": unsubscribed(),
        "bounced@example.com": bounced(),
        "known@example.com": neverSubscribed(),
        "left@example.com": leftList(LIST),
      },
      { lookupLags: true }
    );
    const responses = [
      ticked("gone@example.com"),
      ticked("new@example.com"),
      ticked("bounced@example.com"),
      ticked("known@example.com"),
      ticked("left@example.com"),
      response([email("nope@example.com"), consent(false)]),
    ];
    const subscribed: string[] = [];
    const result = await syncResponsesToKlaviyo(client(), SETTINGS, responses, {
      onSubscribed: (ids) => {
        subscribed.push(...ids);
        return Promise.resolve();
      },
    });
    expect(fake.subscribes.map((call) => call.emails)).toEqual([
      ["new@example.com", "known@example.com"],
    ]);
    expect(subscribed).toEqual([responses[1]?.id, responses[3]?.id]);
    expect(result).toMatchObject({ delivered: 5, skipped: 1 });
  });

  it("never subscribes a response twice when a batch is sent again", async () => {
    const fake = fakeKlaviyo();
    const responses = [ticked("ada@example.com"), ticked("bo@example.com")];
    const record = new Set<string>();
    const options = {
      subscribed: record,
      onSubscribed: (ids: string[]) => {
        for (const id of ids) record.add(id);
        return Promise.resolve();
      },
    };
    await syncResponsesToKlaviyo(client(), SETTINGS, responses, options);
    await syncResponsesToKlaviyo(client(), SETTINGS, responses, options);
    expect(fake.upserts).toHaveLength(4);
    expect(fake.subscribes).toHaveLength(1);
  });
});

describe("Klaviyo delivery", () => {
  it("sends one profile per email with the mapped fields, location and custom properties", async () => {
    const fake = fakeKlaviyo();
    const settings: KlaviyoSettings = {
      ...SETTINGS,
      forms: {
        "page_1:form_1": {
          fields: {
            email: "email",
            name: "__fullname",
            phone: "phone_number",
            city: "city",
            engine: KLAVIYO_CUSTOM_PROPERTY_TARGET,
          },
          consentFieldId: null,
        },
      },
    };
    await syncResponsesToKlaviyo(client(), settings, [
      response([
        email("ada@example.com"),
        answer("Name", "text", "Ada Lovelace"),
        answer("Phone", "phone", "+44 20 7946 0958"),
        answer("City", "text", "London"),
        answer("Favourite engine", "text", "Difference", "engine"),
      ]),
    ]);
    expect(fake.upserts).toEqual([
      {
        email: "ada@example.com",
        first_name: "Ada",
        last_name: "Lovelace",
        phone_number: "+442079460958",
        location: { city: "London" },
        properties: { "Favourite engine": "Difference" },
      },
    ]);
  });

  it("keeps a number that isn't E.164 as a custom property, never failing the batch", async () => {
    const fake = fakeKlaviyo();
    const result = await syncResponsesToKlaviyo(client(), SETTINGS, [
      response([
        email("ada@example.com"),
        answer("Phone", "phone", "0161 496 0000"),
      ]),
      response([
        email("bo@example.com"),
        answer("Phone", "phone", "+15005550006"),
      ]),
    ]);
    expect(fake.upserts).toEqual([
      { email: "ada@example.com", properties: { Phone: "0161 496 0000" } },
      { email: "bo@example.com", phone_number: "+15005550006" },
    ]);
    expect(result).toMatchObject({ delivered: 2, skipped: 0 });
  });

  it("sends the profile again without a number Klaviyo refuses", async () => {
    const fake = fakeKlaviyo(
      {},
      {
        failCall: {
          index: 0,
          response: () =>
            klaviyoError(400, "invalid", "/data/attributes/phone_number"),
        },
      }
    );
    const result = await syncResponsesToKlaviyo(client(), SETTINGS, [
      response([
        email("ada@example.com"),
        answer("Phone", "phone", "+1 555 000 0000"),
      ]),
    ]);
    expect(bodyOf(fake.calls[0])).toMatchObject({
      data: { attributes: { phone_number: "+15550000000" } },
    });
    expect(fake.upserts).toEqual([
      { email: "ada@example.com", properties: { Phone: "+1 555 000 0000" } },
    ]);
    expect(result).toMatchObject({ delivered: 1, skipped: 0 });
  });

  it("sends the profile again without a number another profile has (409)", async () => {
    const fake = fakeKlaviyo(
      {},
      {
        failCall: {
          index: 0,
          response: () => klaviyoError(409, "duplicate_profile"),
        },
      }
    );
    await syncResponsesToKlaviyo(client(), SETTINGS, [
      response([
        email("ada@example.com"),
        answer("Phone", "phone", "+15005550006"),
      ]),
    ]);
    expect(fake.upserts).toEqual([
      { email: "ada@example.com", properties: { Phone: "+15005550006" } },
    ]);
  });

  it("skips a profile Klaviyo refuses for its values and carries on", async () => {
    const fake = fakeKlaviyo(
      {},
      {
        failCall: {
          index: 0,
          response: () =>
            klaviyoError(400, "invalid", "/data/attributes/email"),
        },
      }
    );
    const responses = [
      response([email("ada@example.invalid")]),
      response([email("bo@example.com")]),
    ];
    const result = await syncResponsesToKlaviyo(client(), SETTINGS, responses);
    expect(fake.upserts.map((profile) => profile.email)).toEqual([
      "bo@example.com",
    ]);
    expect(result).toEqual({
      delivered: 1,
      skipped: 1,
      cursor: { at: responses[1]?.createdAt, id: responses[1]?.id },
    });
  });

  it("stops on a refusal that isn't about one profile's values", async () => {
    fakeKlaviyo(
      {},
      { failCall: { index: 0, response: () => klaviyoError(400, "invalid") } }
    );
    const error = (await rejection(
      syncResponsesToKlaviyo(client(), SETTINGS, [
        response([email("ada@example.com")]),
        response([email("bo@example.com")]),
      ])
    )) as IntegrationApiError;
    expect(error).toBeInstanceOf(IntegrationApiError);
    expect(error).not.toBeInstanceOf(SinkPartialDeliveryError);
    expect(error.code).toBe("bad_request");
  });

  it("delivers what went through before a failure, subscribing it first, and retries the rest", async () => {
    // Calls: upsert ada, upsert bo, upsert cy (fails) → lookup, subscribe
    const fake = fakeKlaviyo(
      {},
      {
        failCall: {
          index: 2,
          response: () => json({ errors: [] }, 429, { "Retry-After": "120" }),
        },
      }
    );
    const responses = [
      response([email("ada@example.com"), consent(true)]),
      response([email("no-consent@example.com"), consent(false)]),
      response([email("bo@example.com"), consent(true)]),
      response([email("cy@example.com"), consent(true)]),
      response([email("ada@example.com"), consent(true)]),
    ];
    const recorded: string[] = [];
    const partial = (await rejection(
      syncResponsesToKlaviyo(client(), SETTINGS, responses, {
        onSubscribed: (ids) => {
          recorded.push(...ids);
          return Promise.resolve();
        },
      })
    )) as SinkPartialDeliveryError;

    expect(partial).toBeInstanceOf(SinkPartialDeliveryError);
    // ada and bo were subscribed before the error was thrown
    expect(fake.subscribes.map((call) => call.emails)).toEqual([
      ["ada@example.com", "bo@example.com"],
    ]);
    // ada's second response (index 4) is recorded too, so the retry, which
    // starts at cy, doesn't subscribe it again
    expect(recorded).toEqual([
      responses[0]?.id,
      responses[4]?.id,
      responses[2]?.id,
    ]);
    // Settled before cy: ada (0), the unticked one (1, skipped), bo (2)
    expect(partial.delivered).toEqual({
      delivered: 2,
      skipped: 1,
      cursor: { at: responses[2]?.createdAt, id: responses[2]?.id },
    });
    expect((partial.cause as IntegrationApiError).code).toBe("rate_limited");

    const state = nextSyncState(initialSyncState(null), {
      ok: false,
      error: partial,
    });
    expect(state).toMatchObject({
      delivered: 2,
      skipped: 1,
      status: "retrying",
      attempts: 1,
      cursor: { id: responses[2]?.id },
    });
  });

  it("throws the first profile's failure as is: nothing went through", async () => {
    const fake = fakeKlaviyo(
      {},
      {
        failCall: {
          index: 0,
          response: () => klaviyoError(503, "server_error"),
        },
      }
    );
    const error = await rejection(
      syncResponsesToKlaviyo(client(), SETTINGS, [
        response([email("ada@example.com"), consent(true)]),
        response([email("bo@example.com"), consent(true)]),
      ])
    );
    expect(error).not.toBeInstanceOf(SinkPartialDeliveryError);
    expect((error as IntegrationApiError).code).toBe("server");
    expect(fake.subscribes).toEqual([]);
  });

  it("fails the whole batch when the subscribe call fails, so nothing is skipped", async () => {
    // Calls: upsert ada, lookup, subscribe (fails)
    fakeKlaviyo(
      {},
      {
        failCall: { index: 2, response: () => klaviyoError(500, "error") },
      }
    );
    const recorded: string[] = [];
    const error = await rejection(
      syncResponsesToKlaviyo(
        client(),
        SETTINGS,
        [response([email("ada@example.com"), consent(true)])],
        {
          onSubscribed: (ids) => {
            recorded.push(...ids);
            return Promise.resolve();
          },
        }
      )
    );
    expect(error).not.toBeInstanceOf(SinkPartialDeliveryError);
    expect(isRetryableSyncError(error)).toBe(true);
    expect(recorded).toEqual([]);
  });

  it("never puts the token in an error", async () => {
    fakeKlaviyo(
      {},
      {
        failCall: {
          index: 0,
          response: () => klaviyoError(401, "not_authenticated"),
        },
      }
    );
    const error = (await rejection(
      syncResponsesToKlaviyo(client(), SETTINGS, [
        response([email("ada@example.com")]),
      ])
    )) as IntegrationApiError;
    expect(JSON.stringify({ ...error, message: error.message })).not.toContain(
      TOKEN
    );
    expect(describeSyncError(error)).toContain("reconnect the account");
  });
});
