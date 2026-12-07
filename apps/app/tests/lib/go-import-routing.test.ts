// qrdx.dev/go (app/(app)/go/[[...path]]/route.ts) must reach its route
// handler as it is: no language redirect or rewrite (packages/i18n), no
// other zone's rewrite, with the marketing site or without it. /es/go isn't
// a page in any language, so nothing sends it to /go either; it's this
// app's 404, and the go command never asks for it. The route itself is
// tested in tests/api/go-import.test.ts; this file loads only
// next.config.ts (with proxy.ts in the same module graph, Next's
// AsyncLocalStorage check fails).

import type { NextConfig } from "next";
import {
  getRedirectUrl,
  getRewrittenUrl,
  unstable_getResponseFromNextConfig,
} from "next/experimental/testing/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/** The real next.config.ts with SITE_ORIGIN set to `siteOrigin`, or unset. */
async function loadConfig(siteOrigin: string | undefined): Promise<NextConfig> {
  for (const name of ["SITE_ORIGIN", "SITE_ZONE_KEY", "SITE_ZONE_GROUPS"]) {
    delete process.env[name];
  }
  if (siteOrigin) {
    process.env.SITE_ORIGIN = siteOrigin;
    process.env.SITE_ZONE_KEY =
      "test-site-key-0123456789abcdef0123456789abcdef";
  }
  vi.resetModules();
  // createMDX() rewrites .source/*.ts in the background; the routes don't
  // depend on MDX (tests/lib/csp.test.ts explains the race).
  vi.doMock("fumadocs-mdx/next", () => ({
    createMDX: () => (config: unknown) => config,
  }));
  return (await import("@/next.config")).default as unknown as NextConfig;
}

describe("next.config.ts and /go", () => {
  const saved = { ...process.env };
  let withSite: NextConfig;
  let withoutSite: NextConfig;

  beforeAll(async () => {
    withSite = await loadConfig("https://qrdx-site.vercel.app");
    withoutSite = await loadConfig(undefined);
  }, 120_000);

  afterAll(() => {
    process.env = saved;
    vi.doUnmock("fumadocs-mdx/next");
  });

  const configs = () =>
    [
      ["with the site", withSite],
      ["without the site", withoutSite],
    ] as const;

  it.each([
    "/go",
    "/go?go-get=1",
    "/go/webhook",
    "/go/webhook?go-get=1",
    "/es/go",
    "/es/go?go-get=1",
  ])("leaves %s alone", async (path) => {
    for (const [name, nextConfig] of configs()) {
      const response = await unstable_getResponseFromNextConfig({
        url: `https://qrdx.dev${path}`,
        nextConfig,
      });
      expect(getRedirectUrl(response), name).toBeNull();
      expect(getRewrittenUrl(response), name).toBeNull();
    }
  });

  // A control: the language rules are loaded, and they do move other paths.
  it("still redirects /es/pricing", async () => {
    for (const [name, nextConfig] of configs()) {
      const response = await unstable_getResponseFromNextConfig({
        url: "https://qrdx.dev/es/pricing",
        nextConfig,
      });
      expect(getRedirectUrl(response), name).not.toBeNull();
    }
  });

  it("sends /go/ to /go, query kept", async () => {
    for (const [name, nextConfig] of configs()) {
      const response = await unstable_getResponseFromNextConfig({
        url: "https://qrdx.dev/go/?go-get=1",
        nextConfig,
      });
      expect(getRedirectUrl(response), name).toBe(
        "https://qrdx.dev/go?go-get=1",
      );
    }
  });
});
