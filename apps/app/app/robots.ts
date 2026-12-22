import { SITE_GROUP_NAMES, SITE_SITEMAPS } from "@repo/next-config/site-zone";
import type { MetadataRoute } from "next";
import {
  AI_CRAWLERS,
  DISALLOW,
  SEARCH_CRAWLERS,
} from "@/lib/agents/robots-rules";
import { baseUrl } from "@/lib/metadata";
import { siteServes } from "@/lib/site-zone-on";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: ["*", ...SEARCH_CRAWLERS, ...AI_CRAWLERS].map((userAgent) => ({
      userAgent,
      allow: "/",
      disallow: DISALLOW,
    })),
    // The sitemap index first, while the site serves it (`agents`): search
    // engines that read robots.txt then find every child sitemap from one
    // URL. This app's own pages (app/sitemap.ts) and the community and
    // ready-art sitemaps follow, then the marketing site's sitemaps for
    // the groups it serves here (/sitemap-site.xml, in `agents`, has the
    // pages no group sitemap lists).
    sitemap: [
      ...(siteServes("agents")
        ? [new URL("/sitemap-index.xml", baseUrl).toString()]
        : []),
      new URL("/sitemap.xml", baseUrl).toString(),
      // The community's item pages and profiles
      // (app/(app)/(home)/community/sitemap.ts).
      new URL("/community/sitemap.xml", baseUrl).toString(),
      // The ready-made AI art gallery's designs, with their pictures
      // (app/ready-art/sitemap.ts).
      new URL("/ready-art/sitemap.xml", baseUrl).toString(),
      ...SITE_GROUP_NAMES.filter(siteServes).flatMap((group) => {
        const path = SITE_SITEMAPS[group];
        return path ? [new URL(path, baseUrl).toString()] : [];
      }),
    ],
  };
}
