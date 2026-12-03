// The integration API routes' errors in the language of the page that called
// them (lib/integrations-api-text.ts): a SaidError's sentence, the generic
// text of a connected tool's error code and the request guards' limits, in
// the language the page sends (X-QRdx-Locale), else the app's (the saved
// language, else the cookie). A tool's own wording stays as written, and an
// unexpected error never shows its message.
import {
  errorCodeForStatus,
  genericErrorProvider,
  IntegrationApiError,
} from "@repo/integrations/src/core/http-client";
import { createTranslator } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http-error";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import { ValidationError } from "@/types/errors";

const request = vi.hoisted(() => ({
  headers: new Headers(),
  /** What the app's rule (saved language, else cookie) answers */
  appLocale: "en",
  sessionUser: null as string | null,
}));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => request.headers }));
vi.mock("@/lib/i18n/app-locale", () => ({
  getAppLocale: async () => request.appLocale,
}));
vi.mock("@/lib/i18n/user-locale", () => ({
  cookieLocale: async () => null,
  savedUserLocale: async () => null,
}));
vi.mock("@/lib/connected-accounts/server", () => ({
  connectLimiter: {},
  providerReadLimiter: {},
  getSessionUserId: async () => request.sessionUser,
  providerErrorResponse: () => new Response(null, { status: 502 }),
}));

const { apiText, SaidError, saidJson, sayError } = await import(
  "@/lib/integrations-api-text"
);
const { dataErrorResponse, requireUser } = await import(
  "@/lib/data-connections/http"
);
const options = await import(
  "@/app/api/integrations/sync/[provider]/options/route"
);

const english = en.integrationsApi;
const spanish = es.integrationsApi;
/** Spanish with its arguments filled in, as the catalog formats it */
const inSpanish = createTranslator({
  locale: "es",
  messages: es as unknown as typeof en,
  namespace: "integrationsApi",
}) as unknown as (key: string, values?: Record<string, unknown>) => string;

const context = { userId: "user_1", provider: "bitly", action: "list" };

beforeEach(() => {
  request.headers = new Headers({ "X-QRdx-Locale": "es" });
  request.appLocale = "en";
  request.sessionUser = null;
});

describe("the catalog", () => {
  it("has Spanish for every sentence", () => {
    const keys = (catalog: object) => Object.keys(catalog).sort();
    expect(keys(spanish)).toEqual(keys(english));
    expect(keys(spanish.provider)).toEqual(keys(english.provider));
    // A translation that is the English would prove nothing below
    for (const [key, text] of Object.entries(english)) {
      if (typeof text === "string")
        expect(spanish[key as never], key).not.toBe(text);
    }
  });

  it("words each tool error code as the integrations package does", () => {
    const codes = [
      ...new Set(
        [400, 401, 402, 403, 404, 409, 429, 500].map(errorCodeForStatus),
      ),
      "network" as const,
    ];
    expect(Object.keys(english.provider).sort()).toEqual([...codes].sort());
    for (const code of codes) {
      const message = english.provider[code].replace("{name}", "Bitly");
      const error = new IntegrationApiError({
        provider: "bitly",
        status: 0,
        code,
        message,
      });
      // The package's own generic sentence, so the app can reword it
      expect(genericErrorProvider(error), code).toBe("Bitly");
    }
  });
});

describe("an error in the page's language", () => {
  it("says a SaidError's sentence in Spanish, its message stays English", async () => {
    const error = new SaidError(404, "NOT_CONNECTED", "notConnected", {
      name: "Bitly",
    });
    expect(error.message).toBe("Bitly isn't connected.");
    expect(sayError(await apiText(), error)).toBe(
      inSpanish("notConnected", { name: "Bitly" }),
    );
    expect(sayError(await apiText(), error)).toContain("Bitly");
  });

  it("formats a sentence's number in Spanish", async () => {
    const error = new SaidError(400, "VALIDATION_ERROR", "eventNames", {
      max: 2000,
    });
    expect(sayError(await apiText(), error)).toBe(
      inSpanish("eventNames", { max: 2000 }),
    );
    expect(sayError(await apiText(), error)).toContain(
      (2000).toLocaleString("es"),
    );
  });

  it("follows the app's language without a header, or with one that isn't a language", async () => {
    request.appLocale = "es";
    request.headers = new Headers();
    const error = new SaidError(400, "VALIDATION_ERROR", "pickList");
    expect(sayError(await apiText(), error)).toBe(spanish.pickList);
    request.headers = new Headers({ "X-QRdx-Locale": "xx-NOPE" });
    expect(sayError(await apiText(), error)).toBe(spanish.pickList);
    request.appLocale = "en";
    expect(sayError(await apiText(), error)).toBe(english.pickList);
  });

  it("rewords a tool's generic error by its code, with the tool's name", async () => {
    const error = new IntegrationApiError({
      provider: "bitly",
      status: 429,
      code: "rate_limited",
      message: "Bitly is rate limiting requests. Try again in a minute.",
    });
    expect(sayError(await apiText(), error)).toBe(
      inSpanish("provider.rate_limited", { name: "Bitly" }),
    );
  });

  it("keeps a tool's own wording as written", async () => {
    const t = await apiText();
    const detailed = new IntegrationApiError({
      provider: "zoho-crm",
      status: 400,
      code: "bad_request",
      message: "Zoho CRM: a new lead needs a value for Company",
      detail: "a new lead needs a value for Company",
    });
    const ownSentence = new IntegrationApiError({
      provider: "klaviyo",
      status: 400,
      code: "not_found",
      message:
        "Klaviyo: the list QRdx subscribes people to no longer exists; pick another list, then retry",
    });
    expect(sayError(t, detailed)).toBe(detailed.message);
    expect(sayError(t, ownSentence)).toBe(ownSentence.message);
  });

  it("says the request guards' limits, and keeps another HttpError's text", async () => {
    const t = await apiText();
    expect(
      sayError(t, new HttpError(429, "RATE_LIMITED", "Rate limit exceeded.")),
    ).toBe(spanish.rateLimited);
    expect(
      sayError(t, new HttpError(413, "PAYLOAD_TOO_LARGE", "Too large.")),
    ).toBe(spanish.tooLarge);
    expect(sayError(t, new HttpError(402, "PLAN", "As written."))).toBe(
      "As written.",
    );
  });

  it("never shows an unexpected error's message", async () => {
    expect(
      sayError(await apiText(), new Error("connection to db-7 refused")),
    ).toBe(spanish.unknown);
  });
});

describe("the responses", () => {
  it("keep the shape each client reads", async () => {
    const withCode = await saidJson(409, "reconnect", "reconnect", {
      name: "Dropbox",
    });
    expect(withCode.status).toBe(409);
    expect(await withCode.json()).toEqual({
      error: inSpanish("reconnect", { name: "Dropbox" }),
      code: "reconnect",
    });
    const withoutCode = await saidJson(404, undefined, "notShortLink");
    expect(await withoutCode.json()).toEqual({ error: spanish.notShortLink });
    const limited = await saidJson(
      429,
      "RATE_LIMITED",
      "rateLimited",
      undefined,
      {
        "Retry-After": "30",
      },
    );
    expect(limited.headers.get("Retry-After")).toBe("30");
  });

  it("answer a data-connection route's errors in Spanish", async () => {
    const said = await dataErrorResponse(
      new SaidError(409, "OTHER_WORKSPACE", "otherWorkspace"),
      context,
    );
    expect(said.status).toBe(409);
    expect(await said.json()).toEqual({
      error: spanish.otherWorkspace,
      code: "OTHER_WORKSPACE",
    });

    const invalid = await dataErrorResponse(
      new ValidationError("Invalid request body"),
      context,
    );
    expect(await invalid.json()).toEqual({
      error: spanish.invalidRequest,
      code: "VALIDATION_ERROR",
    });

    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const unexpected = await dataErrorResponse(new Error("db-7 down"), context);
    log.mockRestore();
    expect(unexpected.status).toBe(500);
    expect(await unexpected.json()).toEqual({
      error: spanish.unknown,
      code: "INTERNAL",
    });
  });

  it("say signed out in Spanish", async () => {
    const result = await requireUser({} as never, "integrations:test");
    if (!("response" in result)) throw new Error("expected a response");
    expect(result.response.status).toBe(401);
    expect(await result.response.json()).toEqual({
      error: spanish.signedOut,
      code: "UNAUTHORIZED",
    });
  });

  it("come from a route in the page's language", async () => {
    const response = await options.GET(
      new Request("http://localhost/api/integrations/sync/bitly/options", {
        headers: { "X-QRdx-Locale": "es" },
      }),
      { params: Promise.resolve({ provider: "bitly" }) },
    );
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: spanish.noOptions,
      code: "NOT_FOUND",
    });
  });
});
