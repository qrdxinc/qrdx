// Klaviyo: connect, settings, an expired connection and disconnect through
// the real route handlers. Enable → Klaviyo's authorize page with a PKCE
// challenge → back to the callback → the code and its verifier go to
// Klaviyo's token endpoint with the app's credentials as Basic auth, and the
// row keeps only a name → the settings need a list → a refresh Klaviyo
// refuses marks the row for reconnecting → Disconnect revokes the refresh
// token. Tables live in memory (tests/support/fake-db.ts) and Klaviyo is a
// stubbed fetch with the shapes its OAuth guide and API reference (revision
// 2026-10-15) describe, so nothing reaches a database or Klaviyo.
import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "../support/fake-db";

const state = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
}));

// Obviously fake app credentials, so the OAuth flow can start. The app reads
// its environment once, at import.
function stubCredentials() {
  vi.stubEnv("KLAVIYO_CLIENT_ID", "klaviyo_client_test");
  vi.stubEnv("KLAVIYO_CLIENT_SECRET", "klaviyo_secret_test");
}
stubCredentials();

vi.mock(
  "drizzle-orm",
  async () => (await import("../support/fake-db")).drizzle,
);
vi.mock(
  "@repo/database",
  async () => (await import("../support/fake-db")).repoDatabase,
);
vi.mock("@repo/auth/server", () => ({
  auth: {
    api: {
      getSession: async () => ({
        user: { id: "user_klaviyo" },
        session: { activeOrganizationId: null },
      }),
    },
  },
}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "localhost:3000" }),
  cookies: async () => ({
    get: (name: string) =>
      state.cookies.has(name)
        ? { name, value: state.cookies.get(name) as string }
        : undefined,
    set: (name: string, value: string) => {
      state.cookies.set(name, value);
    },
    delete: (name: string) => {
      state.cookies.delete(name);
    },
  }),
}));
vi.mock("@repo/rate-limit", () => ({
  slidingWindow: () => ({}),
  fixedWindow: () => ({}),
  createRateLimiter: () => ({
    limit: async () => ({
      success: true,
      limit: 100,
      remaining: 99,
      reset: Date.now() + 60_000,
      pending: Promise.resolve(),
    }),
  }),
}));
vi.mock("@/lib/analytics/server", () => ({
  trackServer: () => {},
  hasAnalyticsConsent: async () => false,
}));
// "Confirm it's you" has its own suite (tests/lib/confirm-data-out-connect).
vi.mock("@/lib/data-connections/connect-confirmation", () => ({
  connectConfirmationNeeded: async () => null,
  connectSendsDataOut: () => true,
}));

const connect = await import("@/app/api/integrations/[provider]/route");
const callback = await import(
  "@/app/api/integrations/[provider]/callback/route"
);
const options = await import(
  "@/app/api/integrations/sync/[provider]/options/route"
);
const { getConnection } = await import("@/lib/connected-accounts/server");
const { saveResponseSink } = await import("@/lib/data-connections/settings");
const { database } = (await import("@repo/database")) as unknown as {
  database: { update: (...args: unknown[]) => unknown };
};

const ORIGIN = "http://localhost:3000";
const ACCESS_TOKEN = "klaviyo_access_token_test";
const REFRESH_TOKEN = "klaviyo_refresh_token_test";
const BASIC = `Basic ${Buffer.from("klaviyo_client_test:klaviyo_secret_test").toString("base64")}`;
const params = { params: Promise.resolve({ provider: "klaviyo" }) };

interface Call {
  method: string;
  url: URL;
  form: URLSearchParams;
  authorization: string | null;
  revision: string | null;
}
let calls: Call[] = [];
/** What Klaviyo's token endpoint answers a refresh with. */
let refreshAnswer: () => Response = () =>
  Response.json({
    access_token: "klaviyo_access_token_2",
    token_type: "Bearer",
    expires_in: 3600,
    refresh_token: REFRESH_TOKEN,
  });

function stubKlaviyo() {
  vi.stubGlobal(
    "fetch",
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      const method = (init?.method ?? "GET").toUpperCase();
      const headers = new Headers(init?.headers);
      const form = new URLSearchParams(
        typeof init?.body === "string" ? init.body : "",
      );
      calls.push({
        method,
        url,
        form,
        authorization: headers.get("authorization"),
        revision: headers.get("revision"),
      });
      if (url.origin !== "https://a.klaviyo.com") {
        throw new Error(`Unexpected request to ${url.origin}`);
      }
      if (method === "POST" && url.pathname === "/oauth/token") {
        if (form.get("grant_type") === "refresh_token") return refreshAnswer();
        return Response.json({
          access_token: ACCESS_TOKEN,
          token_type: "Bearer",
          expires_in: 3600,
          refresh_token: REFRESH_TOKEN,
          scope:
            "lists:read lists:write profiles:read profiles:write subscriptions:write",
        });
      }
      if (method === "POST" && url.pathname === "/oauth/revoke") {
        return new Response(null, { status: 200 });
      }
      if (method === "GET" && url.pathname === "/api/lists") {
        return Response.json({
          data: [
            {
              type: "list",
              id: "Y6nRLr",
              attributes: {
                name: "Newsletter",
                opt_in_process: "double_opt_in",
              },
            },
          ],
          links: { self: url.href, next: null, prev: null },
        });
      }
      throw new Error(`Unexpected Klaviyo call ${method} ${url.pathname}`);
    },
  );
}

beforeEach(() => {
  fakeDb.reset();
  state.cookies.clear();
  calls = [];
  refreshAnswer = () =>
    Response.json({
      access_token: "klaviyo_access_token_2",
      token_type: "Bearer",
      expires_in: 3600,
      refresh_token: REFRESH_TOKEN,
    });
  stubKlaviyo();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  stubCredentials();
});

/** Enable → Klaviyo's authorize page → back to the callback. */
async function connectKlaviyo() {
  const start = await connect.GET(
    new Request(`${ORIGIN}/api/integrations/klaviyo?action=connect`),
    params,
  );
  expect(start.status).toBe(200);
  const authUrl = new URL((await start.json()).url);
  const query = new URLSearchParams({
    code: "klaviyo_code_test",
    state: authUrl.searchParams.get("state") ?? "",
  });
  const response = await callback.GET(
    new Request(`${ORIGIN}/api/integrations/klaviyo/callback?${query}`),
    params,
  );
  return { authUrl, response };
}

/** Every JSON value spliced into a (fake) sql`` expression, nested ones too. */
function jsonValues(expr: unknown): unknown[] {
  if (!(expr && typeof expr === "object" && "values" in expr)) return [];
  return (expr as { values: unknown[] }).values.flatMap((value) => {
    if (typeof value !== "string") return jsonValues(value);
    try {
      return [JSON.parse(value)];
    } catch {
      return [];
    }
  });
}

const locationOf = (response: Response) =>
  new URL(response.headers.get("location") as string);

const scope: Parameters<typeof saveResponseSink>[0] = {
  userId: "user_klaviyo",
  organizationId: "org_klaviyo",
  role: "owner",
};

describe("Klaviyo: connect", () => {
  it("authorizes with PKCE, exchanges the code with its verifier and Basic auth, and keeps no token in metadata", async () => {
    const { authUrl, response } = await connectKlaviyo();

    // https://developers.klaviyo.com/en/docs/set_up_oauth
    expect(authUrl.origin + authUrl.pathname).toBe(
      "https://www.klaviyo.com/oauth/authorize",
    );
    expect(authUrl.searchParams.get("response_type")).toBe("code");
    expect(authUrl.searchParams.get("client_id")).toBe("klaviyo_client_test");
    expect(authUrl.searchParams.get("scope")).toBe(
      "profiles:read profiles:write lists:read lists:write subscriptions:write",
    );
    expect(authUrl.searchParams.get("redirect_uri")).toBe(
      `${ORIGIN}/api/integrations/klaviyo/callback`,
    );
    expect(authUrl.searchParams.get("code_challenge_method")).toBe("S256");
    const challenge = authUrl.searchParams.get("code_challenge");

    const back = locationOf(response);
    expect(back.pathname).toBe("/settings/integrations/klaviyo");
    expect(back.search).toBe("?success=klaviyo_connected");

    // One call: the code exchange. No API call for the account's details.
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.href).toBe("https://a.klaviyo.com/oauth/token");
    expect(calls[0]?.authorization).toBe(BASIC);
    const form = Object.fromEntries(calls[0]?.form ?? []);
    expect(form).toEqual({
      grant_type: "authorization_code",
      code: "klaviyo_code_test",
      code_verifier: expect.any(String),
      redirect_uri: `${ORIGIN}/api/integrations/klaviyo/callback`,
    });
    // The verifier is the one the challenge was made from
    expect(
      createHash("sha256").update(form.code_verifier).digest("base64url"),
    ).toBe(challenge);
    expect([...state.cookies.keys()]).toEqual([]);

    const [row] = fakeDb.rows("integration");
    expect(row).toMatchObject({
      userId: "user_klaviyo",
      provider: "klaviyo",
      status: "active",
      metadata: { name: "Klaviyo" },
    });
    expect(row?.expiresAt).toBeInstanceOf(Date);
    expect(row?.accessToken).not.toContain(ACCESS_TOKEN);
    expect(row?.refreshToken).not.toContain(REFRESH_TOKEN);
    expect(JSON.stringify(row?.metadata)).not.toContain("token_test");
  });

  it("saves nothing when Klaviyo refuses the code", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubGlobal("fetch", async () =>
      Response.json({ error: "invalid_grant" }, { status: 400 }),
    );
    const { response } = await connectKlaviyo();
    expect(locationOf(response).searchParams.get("error")).toBeTruthy();
    expect(fakeDb.rows("integration")).toEqual([]);
  });
});

describe("Klaviyo: settings", () => {
  it("needs a list, and keeps the one picked", async () => {
    await connectKlaviyo();
    await expect(
      saveResponseSink(scope, "klaviyo", {
        enabled: true,
        pageIds: null,
        forms: {},
      }),
    ).rejects.toThrow("Pick a list.");
    await expect(
      saveResponseSink(scope, "klaviyo", {
        enabled: true,
        pageIds: null,
        forms: {},
        listId: "../lists",
      }),
    ).rejects.toThrow("Pick a list.");

    // The settings are merged into the row in SQL (jsonb_set), which the
    // in-memory tables don't evaluate: catch the JSON handed to that update.
    const writes: unknown[] = [];
    const update = vi.spyOn(database, "update").mockImplementation((() => ({
      set: (values: Record<string, unknown>) => {
        writes.push(...jsonValues(values.metadata));
        return { where: async () => [] };
      },
    })) as unknown as typeof database.update);
    await saveResponseSink(scope, "klaviyo", {
      enabled: true,
      pageIds: null,
      forms: {
        "page_1:form_1": {
          fields: { f1: "email", f2: "__custom" },
          consentFieldId: "f3",
        },
      },
      listId: "Y6nRLr",
    });
    update.mockRestore();
    expect(writes).toContainEqual({
      pageIds: null,
      forms: {
        "page_1:form_1": {
          fields: { f1: "email", f2: "__custom" },
          consentFieldId: "f3",
        },
      },
      listId: "Y6nRLr",
    });
    // Switched on: the stream starts from now
    expect(writes).toContainEqual(
      expect.objectContaining({ enabled: true, status: "idle" }),
    );
    // Saving makes no call to Klaviyo
    expect(calls.map((call) => call.url.pathname)).toEqual(["/oauth/token"]);
  });

  it("lists the account's lists for the picker, with no token in the answer", async () => {
    await connectKlaviyo();
    calls = [];
    // Calls to connected tools are off outside production unless allowed.
    vi.stubEnv("QRDX_ALLOW_DEV_DELIVERY", "1");
    const response = await options.GET(
      new Request(`${ORIGIN}/api/integrations/sync/klaviyo/options`),
      params,
    );
    expect(response.status).toBe(200);
    const body = await response.text();
    expect(JSON.parse(body)).toEqual({
      lists: [
        { id: "Y6nRLr", name: "Newsletter", optInProcess: "double_opt_in" },
      ],
    });
    expect(body).not.toContain("token");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.pathname).toBe("/api/lists");
    expect(calls[0]?.authorization).toBe(`Bearer ${ACCESS_TOKEN}`);
    expect(calls[0]?.revision).toBe("2026-10-15");
  });
});

describe("Klaviyo: an expired connection", () => {
  it("refreshes with the refresh token and Basic auth", async () => {
    await connectKlaviyo();
    const [row] = fakeDb.rows("integration");
    if (!row) throw new Error("no row");
    row.expiresAt = new Date(Date.now() - 60_000);
    calls = [];

    const connection = await getConnection("user_klaviyo", "klaviyo");
    expect(connection?.status).toBe("active");
    expect(connection?.accessToken).toBe("klaviyo_access_token_2");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.authorization).toBe(BASIC);
    expect(Object.fromEntries(calls[0]?.form ?? [])).toEqual({
      grant_type: "refresh_token",
      refresh_token: REFRESH_TOKEN,
    });
  });

  it("needs reconnecting when Klaviyo refuses the refresh (uninstalled, or unused for 90 days)", async () => {
    await connectKlaviyo();
    const [row] = fakeDb.rows("integration");
    if (!row) throw new Error("no row");
    row.expiresAt = new Date(Date.now() - 60_000);
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    refreshAnswer = () =>
      Response.json({ error: "invalid_grant" }, { status: 400 });

    const connection = await getConnection("user_klaviyo", "klaviyo");
    // The sync worker stops on this with "reconnect the account", and the
    // settings page offers Reconnect
    expect(connection?.status).toBe("error");
    expect(fakeDb.rows("integration")[0]?.status).toBe("error");
    const logged = log.mock.calls.map((args) => String(args)).join("\n");
    expect(logged).not.toContain(REFRESH_TOKEN);
  });
});

describe("Klaviyo: disconnect", () => {
  it("revokes the refresh token with Basic auth, then deletes the row", async () => {
    await connectKlaviyo();
    calls = [];
    vi.stubEnv("QRDX_ALLOW_DEV_DELIVERY", "1");
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);

    const res = await connect.DELETE(
      new Request(`${ORIGIN}/api/integrations/klaviyo`, { method: "DELETE" }),
      params,
    );
    expect(res.status).toBe(200);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.href).toBe("https://a.klaviyo.com/oauth/revoke");
    expect(calls[0]?.authorization).toBe(BASIC);
    expect(Object.fromEntries(calls[0]?.form ?? [])).toEqual({
      token_type_hint: "refresh_token",
      token: REFRESH_TOKEN,
    });
    expect(fakeDb.rows("integration")).toEqual([]);
    const logged = info.mock.calls.map((args) => String(args[0])).join("\n");
    expect(logged).toContain('"event":"integrations.disconnect_revoke"');
    expect(logged).toContain('"revoked":true');
    expect(logged).not.toContain(REFRESH_TOKEN);
  });

  it("logs the failure, and still disconnects, when Klaviyo refuses the revoke", async () => {
    await connectKlaviyo();
    vi.stubEnv("QRDX_ALLOW_DEV_DELIVERY", "1");
    const error = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const klaviyo = globalThis.fetch;
    vi.stubGlobal(
      "fetch",
      async (input: RequestInfo | URL, init?: RequestInit) =>
        String(input).includes("/oauth/revoke")
          ? Response.json({ error: "invalid_client" }, { status: 401 })
          : klaviyo(input, init),
    );

    const res = await connect.DELETE(
      new Request(`${ORIGIN}/api/integrations/klaviyo`, { method: "DELETE" }),
      params,
    );
    expect(res.status).toBe(200);
    expect(fakeDb.rows("integration")).toEqual([]);
    const logged = error.mock.calls.map((args) => String(args[0])).join("\n");
    expect(logged).toContain('"event":"integrations.revoke_failed"');
    expect(logged).toContain('"provider":"klaviyo"');
    expect(logged).not.toContain(REFRESH_TOKEN);
  });

  it("revokes nothing in development unless delivery is allowed", async () => {
    await connectKlaviyo();
    calls = [];
    vi.spyOn(console, "info").mockImplementation(() => undefined);
    const res = await connect.DELETE(
      new Request(`${ORIGIN}/api/integrations/klaviyo`, { method: "DELETE" }),
      params,
    );
    expect(res.status).toBe(200);
    expect(calls).toEqual([]);
    expect(fakeDb.rows("integration")).toEqual([]);
  });
});
