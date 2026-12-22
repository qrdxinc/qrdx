import { isLocalizedPath } from "@repo/i18n/paths";
import type { MetadataRoute } from "next";
import { stylePageEntries } from "@/components/sections/ai-art-styles/catalogue";
import { isArtAvailable } from "@/lib/ai/art-availability";
import { TYPE_SEGMENTS } from "@/lib/community/types";
import { legalSource } from "@/lib/content-source";
import { docsZoneManifest } from "@/lib/docs-zone-manifest";
import { isPathAvailable } from "@/lib/feature-availability";
import { localizedEntries } from "@/lib/i18n/sitemap";
import { baseUrl } from "@/lib/metadata";
import {
  contentLastModified,
  fileLastModified,
  latestDate as latest,
} from "@/lib/seo-dates";
import { PAGE_SOURCES, STYLE_PAGE_SOURCES } from "@/lib/seo-page-sources";
import { siteServes } from "@/lib/site-zone-on";

export const revalidate = false;

type Entry = MetadataRoute.Sitemap[number];

// This app's own pages, and nothing the marketing site serves: robots.txt
// names the site's sitemaps for the groups it serves (SITE_SITEMAPS in
// @repo/next-config/site-zone; its /sitemap-site.xml lists the home page,
// pricing, the tools and the other pages no group sitemap does).
// lastmod is a real date or absent, never the build time (lib/seo-dates.ts).
/**
 * Every translated page (packages/i18n/localized-paths.json `paths`) as its
 * languages: one entry per indexable language, with hreflang alternates
 * (lib/i18n/sitemap.ts). Languages a native reviewer hasn't signed off stay
 * out. The English-only pages stay one English entry each.
 */
function withTranslations(entries: Entry[]): Entry[] {
  return entries.flatMap((entry) => {
    const path = new URL(entry.url).pathname;
    if (entry.alternates || !isLocalizedPath(path)) return [entry];
    const { url: _url, ...rest } = entry;
    return localizedEntries(path, rest);
  });
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return withTranslations(entries(await docsEntries()));
}

/**
 * The docs' entries, from the docs site's manifest when DOCS_ZONE_URL is set
 * (that fetch makes this sitemap regenerate hourly; lib/docs-zone-manifest.ts).
 * The docs site decides them: the pages this deployment offers, in English
 * (the docs' one language). Without a docs site there are
 * none: the docs URLs redirect to qrdx.dev, whose sitemap lists them.
 */
async function docsEntries(): Promise<Entry[]> {
  const manifest = await docsZoneManifest();
  return manifest?.sitemap ?? [];
}

function entries(docs: Entry[]): Entry[] {
  const url = (path: string): string => new URL(path, baseUrl).toString();

  // TypeScript-written pages: the last change to the file that holds the
  // copy (git, or the recorded date when the build's clone is shallow).
  const fileDates = fileLastModified([
    ...Object.values(PAGE_SOURCES).flat(),
    ...STYLE_PAGE_SOURCES,
  ]);
  const pageDate = (path: string) =>
    latest((PAGE_SOURCES[path] ?? []).map((file) => fileDates.get(file)));
  const styleDate = latest(
    STYLE_PAGE_SOURCES.map((file) => fileDates.get(file)),
  );

  // The legal pages' content stays here, so this app lists them unless the
  // marketing site serves them (its /sitemap-site.xml lists them then).
  const legal = siteServes("legal") ? [] : legalSource.getPages();

  return [
    {
      url: url("/playground"),
      lastModified: pageDate("/playground"),
      changeFrequency: "weekly",
      priority: 0.9,
    },
    ...(isPathAvailable("/affiliates")
      ? [
          {
            url: url("/affiliates"),
            lastModified: pageDate("/affiliates"),
            changeFrequency: "monthly",
            priority: 0.5,
          } satisfies Entry,
        ]
      : []),
    // AI themes and AI QR art are only listed where they can run
    // (packages/availability/rules.ts).
    ...(isPathAvailable("/ai")
      ? [
          {
            url: url("/ai"),
            lastModified: pageDate("/ai"),
            changeFrequency: "weekly",
            priority: 0.9,
          } satisfies Entry,
        ]
      : []),
    ...(isArtAvailable
      ? [
          {
            url: url("/ai/art"),
            lastModified: pageDate("/ai/art"),
            changeFrequency: "monthly",
            priority: 0.8,
          } satisfies Entry,
          // A page per style and per style category, each style's with its
          // preview (an image sitemap entry). Translated like /ai/art.
          ...stylePageEntries().map(
            ({ path, images }) =>
              ({
                url: url(path),
                lastModified: styleDate,
                changeFrequency: "monthly",
                priority: 0.6,
                ...(images.length > 0 && { images: images.map(url) }),
              }) satisfies Entry,
          ),
        ]
      : []),
    {
      url: url("/community"),
      lastModified: pageDate("/community"),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    // The community's galleries. Its item pages and profiles have a
    // sitemap of their own, read from the database when it's asked for
    // (/community/sitemap.xml, named in robots.txt).
    ...["all", ...Object.values(TYPE_SEGMENTS)].map(
      (segment) =>
        ({
          url: url(`/community/${segment}`),
          lastModified: pageDate(`/community/${segment}`),
          changeFrequency: "weekly",
          priority: 0.6,
        }) satisfies Entry,
    ),
    {
      url: url("/community/made-with-qrdx"),
      lastModified: pageDate("/community/made-with-qrdx"),
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: url("/mcp"),
      lastModified: pageDate("/mcp"),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    // The docs (docsEntries).
    ...docs,
    {
      url: url("/scan"),
      lastModified: pageDate("/scan"),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: url("/qr-scenes"),
      lastModified: pageDate("/qr-scenes"),
      changeFrequency: "monthly",
      priority: 0.6,
    },
    // The affiliate terms only where the program runs.
    ...legal
      .filter((page) => isPathAvailable(page.url))
      .map(
        (page) =>
          ({
            url: url(page.url),
            lastModified: contentLastModified(
              `content/legal/${page.path}`,
              page.data.lastModified,
            ),
            changeFrequency: "yearly",
            priority: 0.3,
          }) satisfies Entry,
      ),
    {
      url: url("/report-abuse"),
      lastModified: pageDate("/report-abuse"),
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];
}
