// The files that hold each TypeScript-written page's content, for the
// sitemap's lastmod (git dates, lib/seo-dates.ts). List the copy, not the
// layout: a page counts as modified when its words change. Paths are
// relative to apps/app. tests/lib/seo-dates.test.ts checks they exist.
//
// Only this app's own pages (app/sitemap.ts); the marketing site dates the
// pages it serves. Community galleries also change when items are published;
// those item pages have their own sitemap with database dates. The gallery
// URLs themselves are dated by the page files that hold their copy.

import { TYPE_SEGMENTS } from "@/lib/community/types";

const COMMUNITY_GALLERY =
  "app/(app)/(home)/community/[type]/(gallery)/page.tsx";

/** Sources shared by every AI art style and category page. */
export const STYLE_PAGE_SOURCES: readonly string[] = [
  "app/[lang]/(home)/ai/art/styles/[style]/page.tsx",
  "app/[lang]/(home)/ai/art/styles/category/[category]/page.tsx",
  "components/sections/ai-art-styles/catalogue.ts",
  "components/sections/ai-art-styles/copy.ts",
  "components/sections/ai-art/presets.ts",
];

export const PAGE_SOURCES: Readonly<Record<string, readonly string[]>> = {
  "/playground": [
    "app/[lang]/playground/(editor)/page.tsx",
    "app/[lang]/playground/(editor)/layout.tsx",
    "components/playground/playground-metadata.ts",
  ],
  "/affiliates": [
    "app/(app)/(home)/affiliates/page.tsx",
    "lib/affiliates/terms.ts",
  ],
  "/ai": ["app/[lang]/(home)/ai/(chat)/page.tsx"],
  "/ai/art": [
    "app/[lang]/(home)/ai/art/page.tsx",
    "app/[lang]/(home)/ai/art/content.ts",
  ],
  "/community": ["app/(app)/(home)/community/(overview)/page.tsx"],
  "/community/all": ["app/(app)/(home)/community/all/page.tsx"],
  ...Object.fromEntries(
    Object.values(TYPE_SEGMENTS).map((segment) => [
      `/community/${segment}`,
      [COMMUNITY_GALLERY],
    ]),
  ),
  "/community/made-with-qrdx": [
    "app/(app)/(home)/community/made-with-qrdx/page.tsx",
  ],
  "/mcp": [
    "app/[lang]/(home)/mcp/page.tsx",
    "app/[lang]/(home)/mcp/content.ts",
  ],
  "/scan": ["app/[lang]/(home)/scan/page.tsx"],
  "/qr-scenes": ["app/[lang]/(home)/qr-scenes/page.tsx"],
  "/report-abuse": ["app/(app)/(home)/report-abuse/page.tsx"],
};
