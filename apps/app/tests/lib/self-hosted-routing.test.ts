// A self-hosted copy (SITE_ORIGIN unset) has no marketing site: every page
// of its groups is read on qrdx.dev, at the same path, with a 307
// (@repo/next-config/site-zone siteOriginRedirects), on QRdx's own hosts
// and the copy's own address, never on a customer's domain (its paths are
// short links there). It keeps the legal pages (owner decision, 30 Nov
// 2026), its own /llms.txt and /index.md, and / and /home, which proxy.ts
// sends to the playground (tests/lib/home-redirect.test.ts). With
// SITE_ORIGIN set (qrdx.dev) none of these redirects exist: they'd send
// qrdx.dev to itself.
import { CANONICAL_ORIGIN } from "@repo/config";
import { corePathSamples } from "@repo/next-config/core-paths";
import {
  isSiteOnlyPagePath,
  isSitePagePath,
  SITE_ASSET_PREFIX,
  SITE_GROUP_NAMES,
  SITE_GROUPS,
  type SiteGroup,
  type SitePath,
  siteOriginRedirects,
  siteZoneRewrites,
} from "@repo/next-config/site-zone";
import type { NextConfig } from "next";
import {
  getRedirectUrl,
  getRewrittenUrl,
  unstable_getResponseFromNextConfig,
} from "next/experimental/testing/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const ORIGIN = "https://qrdx-site.vercel.app";
const KEY = "test-site-key-0123456789abcdef0123456789abcdef";
const HAS = [{ type: "host" as const, value: "(?:qrdx\\.dev|localhost)" }];

/** The groups a copy without the site keeps (or, home, hands to proxy.ts). */
const KEPT: readonly SiteGroup[] = ["home", "legal"];
/** The agents' files it keeps: its own description of itself. */
const KEPT_FILES = ["/llms.txt", "/index.md"];

/** A URL path at a SitePath, and one below it for a prefix. */
const samplesOf = (entry: SitePath): string[] =>
  typeof entry === "string"
    ? [entry, `${entry}/x`]
    : [
        entry.path
          .split("/")
          .map((segment) =>
            segment === "*"
              ? "x"
              : segment.endsWith("*")
                ? `${segment.slice(0, -1)}-1a2b3c`
                : segment,
          )
          .join("/") || "/",
      ];

const samplesOfGroup = (group: SiteGroup) =>
  (SITE_GROUPS[group] as readonly SitePath[]).flatMap(samplesOf);

/** Every group's pages a copy without the site sends to qrdx.dev. */
const ELSEWHERE = SITE_GROUP_NAMES.filter(
  (group) => !KEPT.includes(group),
).flatMap((group) =>
  samplesOfGroup(group)
    .filter((path) => !KEPT_FILES.includes(path))
    .map((path) => ({ group, path })),
);

/** What it keeps answering itself among the groups' paths. */
const KEPT_PATHS = [
  ...KEPT.flatMap(samplesOfGroup),
  "/legal/privacy-policy",
  "/legal/terms-of-service",
  ...KEPT_FILES,
];

/** This app's own paths, the docs' aside (they redirect on their own). */
const CORE = [
  ...corePathSamples().filter(
    (path) =>
      !/^\/(?:docs|og\/docs|llms-full\.txt|llms\.mdx)(?:\/|$)/.test(path),
  ),
  "/integrations/slack/link",
  "/integrations/slack.svg",
  "/templates/url",
  "/templates/url/menu",
  "/changelog/new-editor.png",
  "/opengraph-image",
  "/twitter-image-1a2b3c",
  "/robots.txt",
  "/sitemap.xml",
  "/community/sitemap.xml",
  "/mcp.md",
  "/zone/availability.json",
  "/blogx",
  "/pricingx",
  `${SITE_ASSET_PREFIX}/_next/static/x.js`,
];

describe("siteOriginRedirects", () => {
  const rules = siteOriginRedirects(CANONICAL_ORIGIN, { has: HAS });

  it("sends each page the site would serve to the same path on qrdx.dev, temporarily", () => {
    expect(rules.length).toBeGreaterThan(0);
    for (const rule of rules) {
      expect(rule.destination.startsWith(`${CANONICAL_ORIGIN}/`)).toBe(true);
      expect(rule.destination.slice(CANONICAL_ORIGIN.length)).toBe(
        rule.source.replace(/\([^)]*\)/g, ""),
      );
      expect(rule.permanent).toBe(false);
      expect(rule.has).toBe(HAS);
    }
  });

  it("is built from the groups themselves: the site's rules, less what a copy keeps", () => {
    const groups = SITE_GROUP_NAMES.filter((group) => !KEPT.includes(group));
    const expected = siteZoneRewrites(ORIGIN, { hosts: "x", groups })
      .map((rule) => rule.source)
      .filter(
        (source) =>
          !(
            source.startsWith(SITE_ASSET_PREFIX) || KEPT_FILES.includes(source)
          ),
      );
    expect(rules.map((rule) => rule.source)).toEqual(expected);
  });

  it("forgets no group but the kept ones", () => {
    const covered = new Set(ELSEWHERE.map(({ group }) => group));
    expect([...covered].sort()).toEqual(
      SITE_GROUP_NAMES.filter((group) => !KEPT.includes(group)).sort(),
    );
  });

  it("uses the origin alone", () => {
    expect(
      siteOriginRedirects(`${CANONICAL_ORIGIN}/x?y=1`, { has: HAS })[0]
        ?.destination,
    ).toBe(`${CANONICAL_ORIGIN}${rules[0]?.source}`);
  });
});

describe("isSiteOnlyPagePath (the menus' filter without the site)", () => {
  it.each([
    "/pricing",
    "/pricing?from=x#faq",
    "/blog",
    "/blog/do-qr-codes-expire",
    "/compare/x",
    "/tools/bulk",
    "/integrations",
    "/integrations/zapier",
    "/templates",
    "/customers",
    "/slack",
    "/press",
    "/es/qr-code-generator/wifi",
    "/pricing.md",
  ])("is a page a copy without the site sends to qrdx.dev: %s", (href) => {
    expect(isSiteOnlyPagePath(href)).toBe(true);
  });

  it.each([
    "/legal/privacy-policy",
    "/legal",
    "/llms.txt",
    "/index.md",
    "/",
    "/home",
    "/playground",
    "/ai/art",
    "/community",
    "/mcp",
    "/scan",
    "/affiliates",
    "/docs",
    "/integrations/slack/link",
    "/integrations/slack.svg",
    "/templates/url",
    "/site-static/x.js",
    "https://qrdx.dev/pricing",
    "//qrdx.dev/pricing",
    "pricing",
  ])("isn't: %s", (href) => {
    expect(isSiteOnlyPagePath(href)).toBe(false);
  });

  it("is a site page every time", () => {
    for (const { path } of ELSEWHERE) {
      expect(isSitePagePath(path), path).toBe(true);
      expect(isSiteOnlyPagePath(path), path).toBe(true);
    }
  });
});

// The real next.config.ts, as Next resolves a request against it.
describe("next.config.ts", () => {
  const saved = { ...process.env };

  async function loadConfig(
    values: Record<string, string | undefined>,
  ): Promise<NextConfig> {
    for (const name of [
      "SITE_ORIGIN",
      "SITE_ZONE_KEY",
      "SITE_ZONE_GROUPS",
      "DOCS_ZONE_URL",
    ]) {
      delete process.env[name];
    }
    for (const [name, value] of Object.entries(values)) {
      if (value !== undefined) process.env[name] = value;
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

  /** No site: a self-hosted copy (its own address is localhost here). */
  let selfHosted: NextConfig;
  /** qrdx.dev's groups on 1 Dec 2026. */
  let production: NextConfig;
  /** The site with SITE_ZONE_GROUPS unset (its default groups). */
  let defaults: NextConfig;
  /** The site with the blog alone: this app answers the other groups. */
  let blogOnly: NextConfig;

  beforeAll(async () => {
    selfHosted = await loadConfig({});
    production = await loadConfig({
      SITE_ORIGIN: ORIGIN,
      SITE_ZONE_KEY: KEY,
      SITE_ZONE_GROUPS: SITE_GROUP_NAMES.join(","),
    });
    defaults = await loadConfig({ SITE_ORIGIN: ORIGIN, SITE_ZONE_KEY: KEY });
    blogOnly = await loadConfig({
      SITE_ORIGIN: ORIGIN,
      SITE_ZONE_KEY: KEY,
      SITE_ZONE_GROUPS: "blog",
    });
  }, 120_000);

  afterAll(() => {
    process.env = saved;
    vi.doUnmock("fumadocs-mdx/next");
  });

  const resolve = (nextConfig: NextConfig, url: string) =>
    unstable_getResponseFromNextConfig({ url, nextConfig });

  describe("without the site", () => {
    it.each(ELSEWHERE)(
      "sends $path ($group) to qrdx.dev, query kept",
      async ({ path }) => {
        for (const origin of [
          "http://localhost:3000",
          "https://qrdx.dev",
          "https://qrdx-git-x.vercel.app",
        ]) {
          const response = await resolve(selfHosted, `${origin}${path}?ref=x`);
          expect(response.status, origin).toBe(307);
          expect(getRedirectUrl(response), origin).toBe(
            `${CANONICAL_ORIGIN}${path}?ref=x`,
          );
        }
      },
    );

    it.each(ELSEWHERE)(
      "leaves $path alone on a customer's domain: it's a short link there",
      async ({ path }) => {
        const response = await resolve(
          selfHosted,
          `https://go.example.com${path}`,
        );
        expect(getRedirectUrl(response)).toBeNull();
      },
    );

    it.each(KEPT_PATHS)("keeps %s", async (path) => {
      const response = await resolve(
        selfHosted,
        `http://localhost:3000${path}`,
      );
      expect(getRedirectUrl(response)).toBeNull();
    });

    it.each(CORE)("never sends this app's %s to qrdx.dev", async (path) => {
      const location = getRedirectUrl(
        await resolve(selfHosted, `http://localhost:3000${path}`),
      );
      expect(location?.startsWith(CANONICAL_ORIGIN) ?? false).toBe(false);
    });

    it("keeps this app's own redirects ahead: moved pages, /en, trailing slashes", async () => {
      for (const [path, status, location] of [
        ["/blog/flam-branded-qr-codes", 308, "/customers/flam"],
        ["/en/pricing", 308, "/pricing"],
        ["/es/pricing?x=1", 308, "/pricing?x=1"],
        ["/pricing/", 308, "/pricing"],
      ] as const) {
        const response = await resolve(
          selfHosted,
          `http://localhost:3000${path}`,
        );
        expect(response.status, path).toBe(status);
        expect(getRedirectUrl(response), path).toBe(
          `http://localhost:3000${location}`,
        );
      }
    });

    it("sends an agent asking for /pricing in Markdown to qrdx.dev's too", async () => {
      const response = await unstable_getResponseFromNextConfig({
        url: "http://localhost:3000/pricing",
        nextConfig: selfHosted,
        headers: { accept: "text/markdown" },
      });
      expect(response.status).toBe(307);
      expect(getRedirectUrl(response)).toBe(`${CANONICAL_ORIGIN}/pricing`);
    });
  });

  describe("with the site (qrdx.dev)", () => {
    const configs = () => [production, defaults, blogOnly];

    it("has none of these redirects, so nothing loops back to qrdx.dev", async () => {
      const own = new Set(
        siteOriginRedirects(CANONICAL_ORIGIN, { has: HAS }).map(
          (rule) => `${rule.source} ${rule.destination}`,
        ),
      );
      for (const nextConfig of configs()) {
        const redirects = (await nextConfig.redirects?.()) ?? [];
        expect(
          redirects.filter((rule) =>
            own.has(`${rule.source} ${rule.destination}`),
          ),
        ).toEqual([]);
      }
    });

    it.each(ELSEWHERE)(
      "answers $path here or at the site, never with a redirect to qrdx.dev",
      async ({ path }) => {
        for (const nextConfig of configs()) {
          const response = await resolve(nextConfig, `https://qrdx.dev${path}`);
          expect(getRedirectUrl(response)).not.toBe(
            `${CANONICAL_ORIGIN}${path}`,
          );
        }
      },
    );

    it("redirects / and /home nowhere while the home group is off: this app has no home page", async () => {
      for (const path of ["/", "/home"]) {
        const response = await resolve(blogOnly, `https://qrdx.dev${path}`);
        expect(getRedirectUrl(response), path).toBeNull();
        expect(getRewrittenUrl(response), path).toBeNull();
      }
    });
  });
});
