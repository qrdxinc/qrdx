// The files that hold each TypeScript-written page's content, for the
// sitemap's lastmod (git dates, lib/seo-dates.ts). List the copy, not the
// layout: a page counts as modified when its words change. Paths are
// relative to apps/app. tests/lib/seo-dates.test.ts checks they exist.
//
// Only this app's own pages (app/sitemap.ts); the marketing site dates the
// pages it serves. Pages built from many components (community, the
// playground) have no entry and no lastmod; a guessed date would be worse
// than none.

export const PAGE_SOURCES: Readonly<Record<string, readonly string[]>> = {
  "/affiliates": [
    "app/(app)/(home)/affiliates/page.tsx",
    "lib/affiliates/terms.ts",
  ],
  "/mcp": [
    "app/[lang]/(home)/mcp/page.tsx",
    "app/[lang]/(home)/mcp/content.ts",
  ],
  "/scan": ["app/[lang]/(home)/scan/page.tsx"],
  "/report-abuse": ["app/(app)/(home)/report-abuse/page.tsx"],
};
