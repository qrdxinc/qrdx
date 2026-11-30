// The sitemap lists this app's translated pages in every signed-off
// language (here Spanish: the playground, /ai, /mcp and /scan get /es
// entries) and its English-only pages (the legal pages, /affiliates) once,
// in English, with no hreflang alternates. The English-only marketing pages
// aren't in it at all: they're the marketing site's, listed in its own
// sitemaps (tests/lib/site-zone-lists.test.ts).
import { LOCALE_INFO, TRANSLATED_LOCALES } from "@repo/i18n/config";
import {
  ENGLISH_ONLY_OUTSIDE_PATHS,
  isEnglishOnlyPath,
  isLocalizedPath,
  routeMatcher,
} from "@repo/i18n/paths";
import { describe, expect, it, vi } from "vitest";

vi.mock("@repo/i18n/review", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@repo/i18n/review")>();
  return { ...actual, REVIEW: { ...actual.REVIEW, es: "reviewed" } };
});
vi.mock("@/lib/site-zone-on", () => ({ siteServes: () => false }));
vi.mock("@/lib/docs-zone-manifest", () => ({
  docsZoneManifest: async () => null,
}));
// One legal page; no changelog entries.
vi.mock("@/lib/content-source", () => {
  const empty = { getPages: () => [], pageTree: { children: [] } };
  const privacy = {
    url: "/legal/privacy-policy",
    path: "privacy-policy.mdx",
    slugs: ["privacy-policy"],
    data: { lastModified: undefined },
  };
  return {
    changelogSource: empty,
    legalSource: { ...empty, getPages: () => [privacy] },
  };
});

const { default: sitemap } = await import("@/app/sitemap");

const SEGMENTS = TRANSLATED_LOCALES.map(
  (locale) => LOCALE_INFO[locale].segment,
);
const OUTSIDE = ENGLISH_ONLY_OUTSIDE_PATHS.map(routeMatcher);

/** "/es/pricing" → "/pricing"; null when the path has no language prefix. */
function translatedPath(pathname: string): string | null {
  const match = /^\/([^/]+)(\/.*)?$/.exec(pathname);
  if (!(match && SEGMENTS.includes(match[1] ?? ""))) return null;
  return match[2] ?? "/";
}

describe("the sitemap with Spanish signed off", () => {
  it("lists translated pages in Spanish, so the review state took effect", async () => {
    const urls = (await sitemap()).map((entry) => new URL(entry.url).pathname);
    expect(urls).toContain("/playground");
    expect(urls).toContain("/es/playground");
  });

  it("has no translated URL for an English-only page", async () => {
    const translated = (await sitemap())
      .map((entry) => new URL(entry.url).pathname)
      .map(translatedPath)
      .filter((path): path is string => path !== null);
    expect(translated.length).toBeGreaterThan(0);
    for (const path of translated) {
      expect(isLocalizedPath(path), path).toBe(true);
    }
  });

  it("lists no English-only marketing page", async () => {
    const paths = (await sitemap()).map((entry) => new URL(entry.url).pathname);
    expect(paths.filter(isEnglishOnlyPath)).toEqual([]);
  });

  it("lists its English-only pages once each, in English, without alternates", async () => {
    const entries = (await sitemap()).filter((entry) =>
      OUTSIDE.some((matches) => matches(new URL(entry.url).pathname)),
    );
    const paths = entries.map((entry) => new URL(entry.url).pathname);
    expect(paths).toContain("/legal/privacy-policy");
    expect(new Set(paths).size).toBe(paths.length);
    for (const entry of entries) {
      expect(entry.alternates, entry.url).toBeUndefined();
    }
  });
});
