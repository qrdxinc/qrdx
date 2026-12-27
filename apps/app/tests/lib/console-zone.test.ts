// What the back-office console's module (@repo/next-config/console-zone)
// shares with the rest of the app: which addresses count as a console, the
// dot-segment check proxy.ts makes, the sections only the console has (never
// a page here, and in the menu only where a console serves them), the
// platform hosts, and how proxy.ts treats this app's own admin pages. The
// redirects and the console's sign-in: admin-console.test.ts and
// admin-console-config.test.ts.
import { existsSync } from "node:fs";
import path from "node:path";
import {
  CONSOLE_ONLY_SECTIONS,
  hasDotSegment,
  isConsoleOrigin,
} from "@repo/next-config/console-zone";
import {
  hostMatcher,
  platformHostsPattern,
} from "@repo/next-config/platform-hosts";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { ADMIN_NAV_ITEMS, adminNavLinks } from "@/app/(app)/admin/_lib/nav";
import { WORKSPACE_HEADER } from "@/lib/workspace-paths";

const ORIGIN = "https://console.example.com";
const ADMIN_DIR = path.resolve(import.meta.dirname, "../../app/(app)/admin");

describe("isConsoleOrigin (what env.ts accepts as ADMIN_CONSOLE_URL)", () => {
  it.each([
    ORIGIN,
    `${ORIGIN}/`,
    `${ORIGIN}//`,
    "https://Console.example.com",
    "http://localhost:3002",
    "http://127.0.0.1:3002/",
  ])("accepts %s", (value) => {
    expect(isConsoleOrigin(value)).toBe(true);
  });

  it.each([
    "",
    "console.example.com",
    `${ORIGIN}?x=1`,
    `${ORIGIN}/base`,
    `${ORIGIN}#x`,
    "https://user:pass@console.example.com",
    "http://console.example.com",
    "ftp://console.example.com",
  ])("refuses %s", (value) => {
    expect(isConsoleOrigin(value)).toBe(false);
  });

  it("trims any number of trailing slashes, fast", () => {
    const start = performance.now();
    expect(isConsoleOrigin(`${ORIGIN}${"/".repeat(200_000)}`)).toBe(true);
    expect(performance.now() - start).toBeLessThan(200);
  });

  it("stops the app from starting with anything else, naming the variable", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      vi.resetModules();
      vi.stubEnv("ADMIN_CONSOLE_URL", `${ORIGIN}?x=1`);
      await expect(import("@/env")).rejects.toThrow("ADMIN_CONSOLE_URL");
      vi.resetModules();
      vi.stubEnv("ADMIN_CONSOLE_URL", `${ORIGIN}/`);
      expect((await import("@/env")).env.ADMIN_CONSOLE_URL).toBe(`${ORIGIN}/`);
    } finally {
      vi.unstubAllEnvs();
      errors.mockRestore();
    }
  });
});

describe("hasDotSegment", () => {
  it("finds dot segments, encoded or not", () => {
    for (const pathname of [
      "/site-static/../admin/users",
      "/site-static/%2e%2e/admin/users",
      "/site-static/%2E%2E/x",
      "/blog/x%2ey",
    ]) {
      expect(hasDotSegment(pathname), pathname).toBe(true);
    }
    expect(hasDotSegment("/site-static/_next/static/x.js")).toBe(false);
  });
});

describe("the console's own sections and the admin menu", () => {
  it("have no page in this app", () => {
    for (const section of CONSOLE_ONLY_SECTIONS) {
      expect(existsSync(path.join(ADMIN_DIR, section)), section).toBe(false);
    }
  });

  it("are exactly the menu's console entries", () => {
    expect(
      ADMIN_NAV_ITEMS.filter((item) => item.zone === "console")
        .map((item) => item.href)
        .sort(),
    ).toEqual(CONSOLE_ONLY_SECTIONS.map((name) => `/admin/${name}`).sort());
  });

  it("leaves them out of the menu without a console, and every other entry has a page", () => {
    const links = adminNavLinks();
    expect(links.map((link) => link.href)).toEqual([
      "/admin",
      "/admin/users",
      "/admin/themes",
      "/admin/community",
      "/admin/codes",
      "/admin/abuse",
      "/admin/integrations",
      "/admin/audit-log",
      "/admin/health",
    ]);
    for (const { href, crossZone } of links) {
      expect(crossZone, href).toBe(false);
      expect(
        existsSync(path.join(ADMIN_DIR, href.slice("/admin".length))),
        href,
      ).toBe(true);
    }
  });
});

describe("platform hosts (next.config's host conditions and proxy.ts)", () => {
  const matches = hostMatcher(platformHostsPattern("https://qr.example.org"));

  it.each([
    "qrdx.dev",
    "www.qrdx.dev",
    "qrdx-git-x.vercel.app",
    "localhost:3000",
    "127.0.0.1:3000",
    "QRDX.DEV",
    "qr.example.org",
  ])("%s is QRdx's (or this deployment's)", (host) => {
    expect(matches(host)).toBe(true);
  });

  it.each([
    null,
    "",
    "links.customer.com",
    "qrdx.dev.evil.example",
    "evilqrdx.dev",
    "example.org",
  ])("%s isn't", (host) => {
    expect(matches(host)).toBe(false);
  });
});

describe("proxy.ts on this app's own admin pages", () => {
  const saved = { ...process.env };
  const session = { held: false, holdChecks: 0 };
  let proxy: (request: NextRequest) => Promise<Response>;

  beforeAll(async () => {
    process.env.CSP_DEV = "1";
    vi.resetModules();
    vi.doMock("@/lib/account/session-origin-server", () => ({
      getSessionAllowingHold: async () => ({
        user: { id: "admin_1" },
        session: { id: "s1" },
      }),
      isSessionHeld: async () => {
        session.holdChecks++;
        return session.held;
      },
    }));
    vi.doMock("next/headers", () => ({ headers: async () => new Headers() }));
    vi.doMock("@/app/(app)/dashboard/domains/_lib/host-routing", () => ({
      routeCustomDomain: async () => null,
    }));
    proxy = (await import("@/proxy")).default;
  });

  afterAll(() => {
    process.env = saved;
    vi.doUnmock("@/lib/account/session-origin-server");
    vi.doUnmock("next/headers");
    vi.doUnmock("@/app/(app)/dashboard/domains/_lib/host-routing");
  });

  const request = (url: string, headers: Record<string, string> = {}) =>
    new NextRequest(url, {
      headers: { host: new URL(url).host, ...headers },
    });

  /** The request headers Next renders with, as the proxy set them. */
  const overridden = (response: Response) =>
    response.headers.get("x-middleware-override-headers")?.split(",") ?? [];

  it("puts the nonce policy on every one", async () => {
    for (const url of [
      "https://qrdx.dev/admin",
      "https://qrdx.dev/admin/users/u1",
      "https://qr.example.org/admin/health",
    ]) {
      const response = await proxy(
        request(url, { [WORKSPACE_HEADER]: "acme" }),
      );
      expect(response.headers.get("content-security-policy"), url).toMatch(
        /'nonce-/,
      );
      // A workspace the browser named goes no further.
      expect(overridden(response).length, url).toBeGreaterThan(0);
      expect(overridden(response), url).not.toContain(WORKSPACE_HEADER);
    }
  });

  it("sends a held session to the check page, but not its server actions", async () => {
    session.held = true;
    session.holdChecks = 0;
    try {
      const url = "https://qrdx.dev/admin/users/u1";
      const action = await proxy(
        request(url, {
          "next-action": "abc123",
          cookie: "__Secure-better-auth.session_token=abc.sig",
        }),
      );
      // The action's own session read sees the hold; it isn't checked here.
      expect(action.status).toBe(200);
      expect(session.holdChecks).toBe(0);
      expect(overridden(action)).toContain("cookie");

      const page = await proxy(request(url));
      expect(page.status).toBe(307);
      expect(page.headers.get("location")).toMatch(/\/session-check\?/);
    } finally {
      session.held = false;
    }
  });
});
