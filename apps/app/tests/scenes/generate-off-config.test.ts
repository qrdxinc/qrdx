// Generate's routes in the real next.config.ts with its release switch
// (SCENE_GENERATE_RELEASED in packages/availability/releases.ts) both ways.
// Off, the rollback: a beforeFiles rewrite sends every /api/scenes/... to a
// path nothing serves, so they answer exactly as a route that doesn't exist
// does, before their code loads. (Each handler answers 404 on its own as
// well: tests/scenes/generate-off.test.ts.) Other API routes are left alone.
// On, as released: no rewrite, the routes are served.
import { existsSync } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";
import {
  getRewrittenUrl,
  unstable_getResponseFromNextConfig,
} from "next/experimental/testing/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const app = path.resolve(import.meta.dirname, "../..");
const saved = { ...process.env };
/** next.config.ts with the switch off (the rollback) and as it ships (on). */
let offConfig: NextConfig;
let shippedConfig: NextConfig;
let released: boolean;

const loadConfig = async () =>
  (await import("@/next.config")).default as unknown as NextConfig;

beforeAll(async () => {
  process.env.CSP_DEV = "1";
  // Generate configured as fully as a deployment can make it
  process.env.AI_GATEWAY_API_KEY = "test-gateway-key-not-real";
  process.env.SCENE_GENERATE_ENABLED = "1";
  // createMDX() rewrites .source/*.ts in the background; the routes don't
  // depend on MDX (tests/lib/csp.test.ts explains the race).
  vi.doMock("fumadocs-mdx/next", () => ({
    createMDX: () => (config: unknown) => config,
  }));
  vi.resetModules();
  vi.doMock("@repo/availability/releases", () => ({
    SCENE_GENERATE_RELEASED: false,
  }));
  offConfig = await loadConfig();
  vi.doUnmock("@repo/availability/releases");
  vi.resetModules();
  shippedConfig = await loadConfig();
  ({ SCENE_GENERATE_RELEASED: released } = await import(
    "@repo/availability/releases"
  ));
}, 120_000);

afterAll(() => {
  process.env = saved;
  vi.doUnmock("fumadocs-mdx/next");
});

// Rewrites match on the path alone, whatever the method
const rewrittenTo = async (url: string, nextConfig = offConfig) =>
  getRewrittenUrl(
    await unstable_getResponseFromNextConfig({ url, nextConfig, headers: {} }),
  );

/** Whether the app has a route or page under `pathname` (app/ only). */
const served = (pathname: string) =>
  existsSync(path.join(app, "app", ...pathname.split("/").filter(Boolean)));

const ROUTES = [
  ["GET", "/api/scenes/a1B2c3D4e5F6"],
  ["DELETE", "/api/scenes/a1B2c3D4e5F6"],
  ["GET", "/api/scenes/allowance"],
  ["POST", "/api/scenes/generate"],
  ["GET", "/api/scenes/mine"],
  ["GET", "/api/scenes/mine?cursor=x"],
] as const;

describe("Generate's routes in next.config.ts while it's off", () => {
  it.each(ROUTES)(
    "%s %s goes to a path nothing serves",
    async (_method, url) => {
      const target = await rewrittenTo(`https://qrdx.dev${url}`);
      expect(target, url).toBeTruthy();
      const pathname = new URL(String(target), "https://qrdx.dev").pathname;
      expect(pathname).toMatch(/^\/api\/not-released\/scenes\//);
      expect(served(pathname), pathname).toBe(false);
      expect(served("/api/not-released"), "/api/not-released").toBe(false);
    },
  );

  it("leaves the other API routes and the scenes page alone", async () => {
    for (const url of [
      "/api/v1/qr",
      "/api/mcp",
      "/api/scenes-elsewhere",
      "/sekai",
    ]) {
      const target = await rewrittenTo(`https://qrdx.dev${url}`);
      const pathname = target
        ? new URL(String(target), "https://qrdx.dev").pathname
        : url;
      expect(pathname, url).not.toMatch(/not-released/);
    }
  });
});

describe("Generate's routes in next.config.ts as released", () => {
  it("ships with the switch on", () => {
    expect(released).toBe(true);
  });

  it.each(ROUTES)(
    "%s %s reaches its route, not rewritten",
    async (_method, url) => {
      const target = await rewrittenTo(`https://qrdx.dev${url}`, shippedConfig);
      const pathname = target
        ? new URL(String(target), "https://qrdx.dev").pathname
        : new URL(url, "https://qrdx.dev").pathname;
      expect(pathname, url).not.toMatch(/not-released/);
      expect(pathname, url).toMatch(/^\/api\/scenes\//);
    },
  );
});
