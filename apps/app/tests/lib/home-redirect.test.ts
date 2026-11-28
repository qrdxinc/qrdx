// The home page is the same page for everyone (proxy.ts, with
// lib/home-path.ts): a signed-in visitor on / gets the page, not a redirect
// to the dashboard, and nobody pays for a session lookup there.
//
// The home page is English only: /es, /pt-br and the other languages' roots
// redirect to / in next.config.ts before the proxy runs
// (tests/lib/home-rewrite.test.ts). The two halves are tested in separate
// files: loading next.config.ts and proxy.ts in one module graph leaves
// Next's AsyncLocalStorage invariant failing as an unhandled rejection.

import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { isHomePath, isLandingPath, LANDING_PATH } from "@/lib/home-path";

describe("isHomePath", () => {
  // "/en" is the route the home page prerenders as (and redirects to /).
  it.each(["/", "/en"])("is the home page: %s", (path) => {
    expect(isHomePath(path)).toBe(true);
  });

  it.each([
    // The languages' roots redirect to / before anything reads them.
    "/es",
    "/es/",
    "/pt-br",
    "/zh-hans",
    "/pricing",
    "/es/pricing",
    "/dashboard",
    "/blog",
    "/esx",
    "/community",
  ])("isn't the home page: %s", (path) => {
    expect(isHomePath(path)).toBe(false);
  });
});

describe("the /home address", () => {
  it.each(["/home", "/home/"])(
    "is the home page for Featurebase, at its older address: %s",
    (path) => {
      expect(isLandingPath(path)).toBe(true);
      expect(isHomePath(path)).toBe(false);
    },
  );

  it("isn't where the logo links: that's the home page itself", () => {
    expect(LANDING_PATH).toBe("/");
    // /es/home redirects to /home (tests/lib/home-rewrite.test.ts).
    expect(isLandingPath("/es/home")).toBe(false);
  });
});

describe("the proxy's matcher", () => {
  it("covers the home page, and no language roots: they redirect first", async () => {
    vi.resetModules();
    const { config } = await import("@/proxy");
    const entries = config.matcher.filter(
      (entry): entry is string => typeof entry === "string",
    );
    expect(entries).toContain("/");
    expect(entries.some((entry) => entry.startsWith("/:locale("))).toBe(false);
  });
});

describe("signed-in visitors on the home page", () => {
  const state = { lookups: 0, signedIn: true };
  let proxy: (request: NextRequest) => Promise<Response>;

  beforeAll(async () => {
    vi.resetModules();
    vi.doMock("@/lib/account/session-origin-server", () => ({
      getSessionAllowingHold: async () => {
        state.lookups++;
        return state.signedIn
          ? { session: { id: "s" }, user: { id: "u" } }
          : null;
      },
      isSessionHeld: async () => false,
    }));
    vi.doMock("next/headers", () => ({ headers: async () => new Headers() }));
    vi.doMock("@/app/(app)/dashboard/domains/_lib/host-routing", () => ({
      routeCustomDomain: async () => null,
    }));
    proxy = (await import("@/proxy")).default;
  });

  afterAll(() => {
    vi.doUnmock("@/lib/account/session-origin-server");
    vi.doUnmock("next/headers");
    vi.doUnmock("@/app/(app)/dashboard/domains/_lib/host-routing");
  });

  const request = (path: string, cookie?: string) =>
    new NextRequest(`https://qrdx.dev${path}`, {
      headers: { host: "qrdx.dev", ...(cookie ? { cookie } : {}) },
    });
  const SESSION = "__Secure-better-auth.session_token=abc.def";
  const SPANISH = `${SESSION}; NEXT_LOCALE=es`;

  it("get the home page on /, with no redirect and no session lookup", async () => {
    state.signedIn = true;
    state.lookups = 0;
    for (const cookie of [SESSION, SPANISH]) {
      const response = await proxy(request("/", cookie));
      expect(response.status, cookie).toBe(200);
      expect(response.headers.get("location"), cookie).toBeNull();
      // The app's language (lib/i18n/app-locale.ts) stays what it was.
      expect(response.headers.get("set-cookie"), cookie).toBeNull();
    }
    expect(state.lookups).toBe(0);
  });

  it("cost signed-out visitors no session lookup", async () => {
    state.lookups = 0;
    const response = await proxy(request("/", "theme=dark"));
    expect(response.headers.get("location")).toBeNull();
    expect(state.lookups).toBe(0);
  });

  it("leave a stale session cookie on the page", async () => {
    state.signedIn = false;
    const response = await proxy(request("/", SESSION));
    expect(response.headers.get("location")).toBeNull();
    state.signedIn = true;
  });

  it("get the home page at /home too", async () => {
    state.lookups = 0;
    const response = await proxy(request("/home", SESSION));
    expect(response.headers.get("location")).toBeNull();
    expect(state.lookups).toBe(0);
  });

  it("leave other marketing pages alone", async () => {
    state.lookups = 0;
    const response = await proxy(request("/pricing", SESSION));
    expect(response.headers.get("location")).toBeNull();
    expect(state.lookups).toBe(0);
  });
});
