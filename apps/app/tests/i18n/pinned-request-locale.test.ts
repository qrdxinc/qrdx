// A public page that decides its own language (/stats/<token> from
// Accept-Language, the client portal in English) pins it, and getAppLocale()
// then answers with it instead of the visitor's saved language or cookie.

import { beforeEach, describe, expect, it, vi } from "vitest";

const getSession = vi.fn(async () => ({ user: { id: "user_1" } }));

// One request: React's cache() keeps its value, as it does per request on
// the server (outside one, as here, it would hand out a fresh object).
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  cache: <A extends unknown[], R>(fn: (...args: A) => R) => {
    let stored: { value: R } | undefined;
    return (...args: A): R => {
      stored ??= { value: fn(...args) };
      return stored.value;
    };
  },
}));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@repo/auth/server", () => ({ auth: { api: { getSession } } }));
vi.mock("@/lib/i18n/user-locale", () => ({
  savedUserLocale: async () => "de",
  cookieLocale: async () => "fr",
}));

describe("a pinned request locale", () => {
  beforeEach(() => {
    vi.resetModules();
    getSession.mockClear();
  });

  it("is what getAppLocale returns, without reading the session", async () => {
    const { pinRequestLocale } = await import("@/lib/i18n/request-locale");
    const { getAppLocale } = await import("@/lib/i18n/app-locale");
    pinRequestLocale("ar");
    expect(await getAppLocale()).toBe("ar");
    expect(getSession).not.toHaveBeenCalled();
  });

  it("leaves the saved language in charge when nothing is pinned", async () => {
    const { getAppLocale } = await import("@/lib/i18n/app-locale");
    expect(await getAppLocale()).toBe("de");
  });
});
