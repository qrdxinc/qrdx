// The marketing site serves the home page at / and at /home (its home group,
// tests/lib/site-zone.test.ts): the logo links to /home, which never sends a
// signed-in visitor to the dashboard (tests/lib/home-redirect.test.ts covers
// the redirect at /). This app has no home page of its own, so neither
// address is rewritten here: with the site's home group off they're this
// app's 404, and without the site (a self-hosted copy) proxy.ts sends both
// to the playground. The home page is English only: /<language> redirects
// to / and /<language>/home to /home.

import { LOCALE_INFO, TRANSLATED_LOCALES } from "@repo/i18n/config";
import type { NextConfig } from "next";
import {
  getRedirectUrl,
  getRewrittenUrl,
  unstable_getResponseFromNextConfig,
} from "next/experimental/testing/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const SEGMENTS = TRANSLATED_LOCALES.map(
  (locale) => LOCALE_INFO[locale].segment,
);

/** The real next.config.ts with SITE_ORIGIN set to `siteOrigin`, or unset. */
async function loadConfig(
  siteOrigin: string | undefined,
  groups?: string,
): Promise<NextConfig> {
  for (const name of ["SITE_ORIGIN", "SITE_ZONE_KEY", "SITE_ZONE_GROUPS"]) {
    delete process.env[name];
  }
  if (siteOrigin) {
    process.env.SITE_ORIGIN = siteOrigin;
    process.env.SITE_ZONE_KEY =
      "test-site-key-0123456789abcdef0123456789abcdef";
    if (groups) process.env.SITE_ZONE_GROUPS = groups;
  }
  process.env.CSP_DEV = "1";
  vi.resetModules();
  // createMDX() rewrites .source/*.ts in the background; the routes don't
  // depend on MDX (tests/lib/csp.test.ts explains the race).
  vi.doMock("fumadocs-mdx/next", () => ({
    createMDX: () => (config: unknown) => config,
  }));
  return (await import("@/next.config")).default as unknown as NextConfig;
}

// The real next.config.ts.
describe("next.config.ts", () => {
  const saved = { ...process.env };
  /** No site: a self-hosted copy. */
  let nextConfig: NextConfig;
  /** qrdx.dev with the site's home group off. */
  let siteHomeOff: NextConfig;

  beforeAll(async () => {
    siteHomeOff = await loadConfig("https://qrdx-site.vercel.app", "blog");
    nextConfig = await loadConfig(undefined);
  }, 120_000);

  afterAll(() => {
    process.env = saved;
    vi.doUnmock("fumadocs-mdx/next");
  });

  const respond = (url: string) =>
    unstable_getResponseFromNextConfig({ url, nextConfig });

  it.each(["/", "/home"])(
    "rewrites %s nowhere with the site's home group off: this app has no home page",
    async (path) => {
      const response = await unstable_getResponseFromNextConfig({
        url: `https://qrdx.dev${path}`,
        nextConfig: siteHomeOff,
      });
      expect(getRedirectUrl(response)).toBeNull();
      expect(getRewrittenUrl(response)).toBeNull();
    },
  );

  it.each(["/", "/home"])(
    "has no %s rule without the site: the proxy opens the playground",
    async (path) => {
      const response = await respond(`https://qrdx.dev${path}`);
      expect(getRedirectUrl(response)).toBeNull();
      expect(getRewrittenUrl(response)).toBeNull();
    },
  );

  it.each([
    "text/markdown",
    "text/html;q=0.5, text/markdown",
    "text/markdown;q=0.9",
  ])(
    "answers an agent asking for / in Markdown with /index.md, with the site or without: %s",
    async (accept) => {
      for (const config of [nextConfig, siteHomeOff]) {
        const response = await unstable_getResponseFromNextConfig({
          url: "https://qrdx.dev/",
          nextConfig: config,
          headers: { accept },
        });
        expect(new URL(getRewrittenUrl(response) ?? "").pathname).toBe(
          "/index.md",
        );
      }
    },
  );

  it.each(SEGMENTS)("redirects /%s/home to /home", async (segment) => {
    const response = await respond(`https://qrdx.dev/${segment}/home`);
    expect(response.status).toBe(308);
    expect(getRedirectUrl(response)).toBe("https://qrdx.dev/home");
  });

  it.each(SEGMENTS)("redirects /%s to /", async (segment) => {
    // A signed-in visitor goes on from / to the dashboard (proxy.ts,
    // tests/lib/home-redirect.test.ts); this step leaves their language
    // cookie alone, so the app keeps its language.
    const response = await unstable_getResponseFromNextConfig({
      url: `https://qrdx.dev/${segment}`,
      nextConfig,
      cookies: { NEXT_LOCALE: "es" },
    });
    expect(response.status).toBe(308);
    expect(getRedirectUrl(response)).toBe("https://qrdx.dev/");
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("redirects /en and /en/home permanently, as before", async () => {
    for (const [path, location] of [
      ["/en", "https://qrdx.dev/"],
      ["/en/home", "https://qrdx.dev/home"],
    ] as const) {
      const response = await respond(`https://qrdx.dev${path}`);
      expect(response.status, path).toBe(308);
      expect(getRedirectUrl(response), path).toBe(location);
    }
  });
});
