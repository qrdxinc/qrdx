// QR Sekai's address, /sekai (owner, 23 Dec 2026), through the real
// next.config.ts: the old addresses (/playground/scenes, /qr-scenes and their
// embeds, in every language) answer a 308 to the new one with the query
// kept, so a shared ?scene=pizza&light=night still opens that look; /sekai
// and /sekai/embed are this app's pages in every language, and the marketing
// site never takes them, whichever of its groups are on.
import { SITE_GROUP_NAMES } from "@repo/next-config/site-zone";
import type { NextConfig } from "next";
import {
  getRedirectUrl,
  getRewrittenUrl,
  unstable_getResponseFromNextConfig,
} from "next/experimental/testing/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const SITE = "https://qrdx-site.vercel.app";
const SITE_KEY = "test-site-key-0123456789abcdef0123456789abcdef";
const saved = { ...process.env };

/** The app's config with these variables set (the site's unset unless named). */
async function loadConfig(
  values: Record<string, string> = {},
): Promise<NextConfig> {
  for (const name of ["SITE_ORIGIN", "SITE_ZONE_KEY", "SITE_ZONE_GROUPS"]) {
    delete process.env[name];
  }
  Object.assign(process.env, values);
  process.env.CSP_DEV = "1";
  vi.resetModules();
  // createMDX() rewrites .source/*.ts in the background; the routes don't
  // depend on MDX (tests/lib/csp.test.ts explains the race).
  vi.doMock("fumadocs-mdx/next", () => ({
    createMDX: () => (config: unknown) => config,
  }));
  return (await import("@/next.config")).default as unknown as NextConfig;
}

let alone: NextConfig;
let withSite: NextConfig;

beforeAll(async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  alone = await loadConfig();
  withSite = await loadConfig({
    SITE_ORIGIN: SITE,
    SITE_ZONE_KEY: SITE_KEY,
    SITE_ZONE_GROUPS: SITE_GROUP_NAMES.join(","),
  });
  warn.mockRestore();
}, 60_000);

afterAll(() => {
  process.env = saved;
  vi.doUnmock("fumadocs-mdx/next");
});

const respond = (nextConfig: NextConfig, url: string) =>
  unstable_getResponseFromNextConfig({ url, nextConfig, headers: {} });

describe("QR Sekai's old addresses", () => {
  it.each([
    ["/playground/scenes", "/sekai"],
    [
      "/playground/scenes?scene=pizza&light=night",
      "/sekai?scene=pizza&light=night",
    ],
    ["/playground/scenes?scene=diwali", "/sekai?scene=diwali"],
    [
      "/playground/scenes/embed?scene=diwali&colour=peacock",
      "/sekai/embed?scene=diwali&colour=peacock",
    ],
    ["/qr-scenes?scene=village", "/sekai?scene=village"],
    ["/qr-scenes/embed?scene=castle", "/sekai/embed?scene=castle"],
    [
      "/es/playground/scenes?scene=pizza&light=night",
      "/es/sekai?scene=pizza&light=night",
    ],
    ["/hi/playground/scenes", "/hi/sekai"],
    [
      "/ja/playground/scenes/embed?scene=castle",
      "/ja/sekai/embed?scene=castle",
    ],
    ["/pt-br/qr-scenes?scene=diwali", "/pt-br/sekai?scene=diwali"],
  ])("%s answers 308 to %s", async (from, to) => {
    for (const nextConfig of [alone, withSite]) {
      const response = await respond(nextConfig, `https://qrdx.dev${from}`);
      expect(response.status, from).toBe(308);
      const target = new URL(
        String(getRedirectUrl(response)),
        "https://qrdx.dev",
      );
      expect(`${target.pathname}${target.search}`, from).toBe(to);
    }
  });

  it("leaves a custom domain's short links with those paths alone", async () => {
    for (const path of ["/playground/scenes", "/qr-scenes", "/sekai"]) {
      const response = await respond(alone, `https://go.example.com${path}`);
      expect(getRedirectUrl(response), path).toBeNull();
    }
  });
});

describe("/sekai and its embed", () => {
  it.each([
    ["/sekai", "/en/sekai"],
    ["/sekai?scene=pizza", "/en/sekai"],
    ["/sekai/embed", "/en/sekai/embed"],
    ["/es/sekai", null],
    ["/es/sekai/embed", null],
    ["/ja/sekai", null],
    ["/hi/sekai/embed", null],
  ])("%s is served here, in its language", async (path, english) => {
    for (const nextConfig of [alone, withSite]) {
      const response = await respond(nextConfig, `https://qrdx.dev${path}`);
      expect(getRedirectUrl(response), path).toBeNull();
      const rewritten = getRewrittenUrl(response);
      const target = rewritten
        ? new URL(String(rewritten), "https://qrdx.dev")
        : null;
      // Never the marketing site's
      expect(target?.origin ?? "https://qrdx.dev", path).toBe(
        "https://qrdx.dev",
      );
      // English is served from /en/… without showing it; the others as they are
      expect(target?.pathname ?? null, path).toBe(english);
    }
  });

  it("gives English one address: /en/sekai answers 308 to /sekai", async () => {
    const response = await respond(alone, "https://qrdx.dev/en/sekai");
    expect(response.status).toBe(308);
    expect(
      new URL(String(getRedirectUrl(response)), "https://qrdx.dev").pathname,
    ).toBe("/sekai");
  });

  it("lets any site frame the embed in every language, and nothing else", async () => {
    for (const path of ["/sekai/embed", "/es/sekai/embed", "/ja/sekai/embed"]) {
      const response = await respond(alone, `https://qrdx.dev${path}`);
      expect(response.headers.get("x-frame-options"), path).toBeNull();
      expect(response.headers.get("content-security-policy"), path).toContain(
        "frame-ancestors *",
      );
    }
    for (const path of ["/sekai", "/es/sekai"]) {
      const response = await respond(alone, `https://qrdx.dev${path}`);
      expect(response.headers.get("x-frame-options"), path).toBe("SAMEORIGIN");
      expect(
        response.headers.get("content-security-policy") ?? "",
        path,
      ).not.toContain("frame-ancestors *");
    }
  });
});
