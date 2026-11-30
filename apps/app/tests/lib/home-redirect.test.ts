// The home page sends signed-in visitors to their dashboard (proxy.ts, with
// lib/home-path.ts). Signed-out visitors and crawlers get the page without a
// session lookup; a stale cookie gets the page too.
//
// The home page is English only: /es, /pt-br and the other languages' roots
// redirect to / in next.config.ts before the proxy runs
// (tests/lib/home-rewrite.test.ts), so a signed-in visitor there still ends
// up on the dashboard, in the language the app already uses for them (their
// saved choice, else the language cookie, which no step on the way touches).
// The two halves are tested in separate files: loading next.config.ts and
// proxy.ts in one module graph leaves Next's AsyncLocalStorage invariant
// failing as an unhandled rejection.
//
// That's qrdx.dev, with the marketing site (SITE_ORIGIN set). Without it (a
// self-hosted copy) there's no home page: / and /home open the playground,
// / after the signed-in visitor's dashboard redirect.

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
    "is the home page for Featurebase but never redirects: %s",
    (path) => {
      expect(isLandingPath(path)).toBe(true);
      expect(isHomePath(path)).toBe(false);
    },
  );

  it("is where the logo links, in every language", () => {
    expect(LANDING_PATH).toBe("/home");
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

const state = { lookups: 0, signedIn: true };

/** proxy.ts with SITE_ORIGIN set (qrdx.dev) or unset (a self-hosted copy). */
async function loadProxy(
  siteOrigin: string | undefined,
): Promise<(request: NextRequest) => Promise<Response>> {
  if (siteOrigin) process.env.SITE_ORIGIN = siteOrigin;
  else delete process.env.SITE_ORIGIN;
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
  return (await import("@/proxy")).default;
}

function unmockProxy() {
  delete process.env.SITE_ORIGIN;
  vi.doUnmock("@/lib/account/session-origin-server");
  vi.doUnmock("next/headers");
  vi.doUnmock("@/app/(app)/dashboard/domains/_lib/host-routing");
}

const request = (
  path: string,
  cookie?: string,
  headers: Record<string, string> = {},
) =>
  new NextRequest(`https://qrdx.dev${path}`, {
    headers: { host: "qrdx.dev", ...(cookie ? { cookie } : {}), ...headers },
  });
const SESSION = "__Secure-better-auth.session_token=abc.def";
const SPANISH = `${SESSION}; NEXT_LOCALE=es`;

describe("signed-in visitors on the home page", () => {
  let proxy: (request: NextRequest) => Promise<Response>;

  beforeAll(async () => {
    proxy = await loadProxy("https://qrdx-site.vercel.app");
  });

  afterAll(unmockProxy);

  it("go to /dashboard from /", async () => {
    state.signedIn = true;
    const response = await proxy(request("/", SESSION));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://qrdx.dev/dashboard");
  });

  it("go to /dashboard from / after /es redirected there, language cookie untouched", async () => {
    state.signedIn = true;
    // /es → / is next.config.ts's step (tests/lib/home-rewrite.test.ts,
    // which checks it sets no cookie either); this is the proxy's on /.
    const response = await proxy(request("/", SPANISH));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://qrdx.dev/dashboard");
    // The app's language (lib/i18n/app-locale.ts: the saved choice, else
    // NEXT_LOCALE) stays what it was.
    expect(response.headers.get("set-cookie")).toBeNull();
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

  it("let them open the home page at /home", async () => {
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

describe("without the site (a self-hosted copy)", () => {
  let proxy: (request: NextRequest) => Promise<Response>;

  beforeAll(async () => {
    proxy = await loadProxy(undefined);
  });

  afterAll(unmockProxy);

  it("sends a signed-out visitor on / to the playground, without a session lookup", async () => {
    state.lookups = 0;
    for (const cookie of [undefined, "theme=dark"]) {
      const response = await proxy(request("/?ref=x", cookie));
      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(
        "https://qrdx.dev/playground",
      );
    }
    expect(state.lookups).toBe(0);
  });

  it("still sends a signed-in visitor on / to their dashboard", async () => {
    state.signedIn = true;
    const response = await proxy(request("/", SESSION));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://qrdx.dev/dashboard");
  });

  it("sends a stale session cookie on / to the playground", async () => {
    state.signedIn = false;
    const response = await proxy(request("/", SESSION));
    expect(response.headers.get("location")).toBe(
      "https://qrdx.dev/playground",
    );
    state.signedIn = true;
  });

  it("sends /home to the playground, signed in or not, without a session lookup", async () => {
    state.lookups = 0;
    for (const cookie of [undefined, SESSION]) {
      const response = await proxy(request("/home", cookie));
      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(
        "https://qrdx.dev/playground",
      );
    }
    expect(state.lookups).toBe(0);
  });

  it.each([
    "text/markdown",
    "text/html;q=0.5, text/markdown",
    "text/markdown;q=0.9",
  ])(
    "leaves / to next.config.ts's /index.md for an agent asking for Markdown: %s",
    async (accept) => {
      const response = await proxy(request("/", undefined, { accept }));
      expect(response.headers.get("location")).toBeNull();
    },
  );

  it("sends a browser on / to the playground: its Accept names no Markdown", async () => {
    const response = await proxy(
      request("/", undefined, {
        accept: "text/html,application/xhtml+xml,*/*;q=0.8",
      }),
    );
    expect(response.headers.get("location")).toBe(
      "https://qrdx.dev/playground",
    );
  });

  it("leaves the other marketing pages to next.config.ts's redirects", async () => {
    state.lookups = 0;
    const response = await proxy(request("/pricing", SESSION));
    expect(response.headers.get("location")).toBeNull();
    expect(state.lookups).toBe(0);
  });
});
