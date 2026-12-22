// What this app lists for search engines and agents, with and without the
// marketing site (lib/site-zone-on.ts). Its sitemap holds only its own
// pages (the playground, /ai, the community, /mcp, /scan, /qr-scenes,
// /report-abuse, the docs, and the legal pages unless the site serves them),
// whatever the site serves. robots.txt names the site's own sitemaps for the groups it
// serves: /sitemap-site.xml (in `agents`) lists the home page, pricing, the
// tools and its other pages no group sitemap lists. While `agents` is on,
// robots.txt names /sitemap-index.xml first. llms.txt describes this
// app and never asks the site for anything.
import {
  isSiteOnlyPagePath,
  SITE_GROUP_NAMES,
  SITE_SITEMAPS,
  type SiteGroup,
} from "@repo/next-config/site-zone";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const zone = vi.hoisted(() => ({ groups: new Set<string>() }));
// The site's origin and key, as SITE_ORIGIN and SITE_ZONE_KEY would set them.
const site = vi.hoisted(() => ({ origin: undefined as string | undefined }));

vi.mock("@/env", async (importOriginal) => {
  const { env } = await importOriginal<typeof import("@/env")>();
  return {
    env: new Proxy(env, {
      get: (target, key) => {
        if (key === "SITE_ORIGIN") return site.origin;
        if (key === "SITE_ZONE_KEY") return site.origin && "test-zone-key";
        return Reflect.get(target, key);
      },
    }),
  };
});

vi.mock("@/lib/site-zone-on", () => ({
  siteServes: (group: string) => zone.groups.has(group),
}));
vi.mock("@/lib/docs-zone-manifest", () => ({
  docsZoneManifest: async () => null,
}));
vi.mock("@/lib/npm-version", () => ({ getPublishedVersion: async () => null }));
// One legal page.
vi.mock("@/lib/content-source", () => {
  const empty = { getPages: () => [], pageTree: { children: [] } };
  const privacy = {
    url: "/legal/privacy-policy",
    path: "privacy-policy.mdx",
    slugs: ["privacy-policy"],
    data: { title: "Privacy Policy", lastModified: undefined },
  };
  return { legalSource: { ...empty, getPages: () => [privacy] } };
});

const { default: sitemap } = await import("@/app/sitemap");
const { default: robots } = await import("@/app/robots");
const { llmsTxt } = await import("@/lib/agents/llms-content");

const paths = async () =>
  (await sitemap()).map((entry) => new URL(entry.url).pathname);
const sitemaps = (): string[] => {
  const { sitemap: value } = robots();
  if (value === undefined) return [];
  return (Array.isArray(value) ? value : [value]).map(
    (url) => new URL(url).pathname,
  );
};

/** This app's own pages: the only paths its sitemap may list. */
const isAppPage = (path: string) =>
  [
    "/playground",
    "/affiliates",
    "/ai",
    "/ai/art",
    "/mcp",
    "/scan",
    "/qr-scenes",
    "/report-abuse",
  ].includes(path) || /^\/(?:community|legal)(?:\/|$)/.test(path);

/** Every group but those named. */
const allBut = (...left: SiteGroup[]) =>
  SITE_GROUP_NAMES.filter((group) => !left.includes(group));

beforeEach(() => {
  zone.groups = new Set();
});

afterEach(() => {
  site.origin = undefined;
  vi.unstubAllGlobals();
});

describe("the sitemap", () => {
  it("lists this app's own pages only", async () => {
    const listed = await paths();
    for (const path of [
      "/playground",
      "/community",
      "/community/all",
      "/community/made-with-qrdx",
      "/mcp",
      "/scan",
      "/qr-scenes",
      "/legal/privacy-policy",
      "/report-abuse",
    ]) {
      expect(listed, path).toContain(path);
    }
    expect(listed.filter((path) => !isAppPage(path))).toEqual([]);
    // Nothing a deployment without the site sends to qrdx.dev
    // (siteOriginRedirects): the legal pages stay here.
    expect(listed.filter(isSiteOnlyPagePath)).toEqual([]);
    for (const entry of await sitemap()) {
      expect(entry.lastModified, entry.url).toBeDefined();
    }
    // Not the home page, pricing or any other marketing page.
    for (const path of ["/", "/pricing", "/tools", "/blog", "/customers"]) {
      expect(listed, path).not.toContain(path);
    }
  });

  it("lists the same pages whatever the site serves, the legal pages aside", async () => {
    const without = await paths();
    zone.groups = new Set(allBut("legal"));
    expect(await paths()).toEqual(without);
    zone.groups = new Set(SITE_GROUP_NAMES);
    expect(await paths()).toEqual(
      without.filter((path) => !path.startsWith("/legal/")),
    );
  });

  it("leaves the legal pages to the site while it serves them", async () => {
    zone.groups = new Set(["legal"]);
    expect((await paths()).filter((path) => path.startsWith("/legal"))).toEqual(
      [],
    );
  });
});

describe("robots.txt", () => {
  it("names this app's sitemaps only, without the site", () => {
    expect(sitemaps()).toEqual([
      "/sitemap.xml",
      "/community/sitemap.xml",
      "/ready-art/sitemap.xml",
    ]);
  });

  it("names the site's sitemap of each group it serves, in group order", () => {
    zone.groups = new Set(["blog"]);
    expect(sitemaps()).toEqual([
      "/sitemap.xml",
      "/community/sitemap.xml",
      "/ready-art/sitemap.xml",
      "/blog/sitemap.xml",
    ]);
    zone.groups = new Set(SITE_GROUP_NAMES);
    expect(sitemaps()).toEqual([
      "/sitemap-index.xml",
      "/sitemap.xml",
      "/community/sitemap.xml",
      "/ready-art/sitemap.xml",
      ...SITE_GROUP_NAMES.flatMap((group) => SITE_SITEMAPS[group] ?? []),
    ]);
    expect(sitemaps()).toContain("/sitemap-site.xml");
  });

  it("names /sitemap-index.xml and /sitemap-site.xml while the site serves agents, and only then", () => {
    expect(SITE_SITEMAPS.agents).toBe("/sitemap-site.xml");
    zone.groups = new Set(["agents"]);
    expect(sitemaps()).toEqual([
      "/sitemap-index.xml",
      "/sitemap.xml",
      "/community/sitemap.xml",
      "/ready-art/sitemap.xml",
      "/sitemap-site.xml",
    ]);
    zone.groups = new Set(allBut("agents"));
    expect(sitemaps()).not.toContain("/sitemap-site.xml");
    expect(sitemaps()).not.toContain("/sitemap-index.xml");
  });

  it("names no sitemap for a group that has none of its own", () => {
    const without = allBut(...(Object.keys(SITE_SITEMAPS) as SiteGroup[]));
    expect(without).toEqual(
      expect.arrayContaining(["home", "pricing", "tools", "customers", "bots"]),
    );
    zone.groups = new Set(without);
    expect(sitemaps()).toEqual([
      "/sitemap.xml",
      "/community/sitemap.xml",
      "/ready-art/sitemap.xml",
    ]);
  });
});

describe("llms.txt", () => {
  it("is the same whatever the site serves, and never asks the site", async () => {
    const without = await llmsTxt();
    site.origin = "https://site.example";
    zone.groups = new Set(SITE_GROUP_NAMES);
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    expect(await llmsTxt()).toBe(without);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("lists none of the site's pages", async () => {
    const text = await llmsTxt();
    for (const path of ["/pricing", "/blog", "/compare", "/press", "/tools"]) {
      expect(text, path).not.toContain(`${path})`);
    }
  });
});
