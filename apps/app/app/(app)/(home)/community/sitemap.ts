import type { MetadataRoute } from "next";
import { unstable_cache } from "next/cache";
import { OFFICIAL_FRAMES } from "qrdx";
import { RELEASED_SCENES } from "@/components/scene/catalog";
import { sitemapItems } from "@/lib/community/queries";
import {
  communityReadyArtFacets,
  newestReadyArt,
} from "@/lib/community/ready-art";
import { communitySitemapEntries } from "@/lib/community/sitemap";
import { COMMUNITY_TAG } from "@/lib/community/tables";
import { baseUrl } from "@/lib/metadata";

// /community/sitemap.xml: the community's item pages and creator profiles
// (lib/community/sitemap.ts), and the AI art tab while it has designs,
// named in robots.txt (app/robots.ts) beside the main sitemap, which lists
// the galleries. Read when it's asked for,
// since the app is built without a database; the list is kept for an hour
// and dropped whenever an item is published or removed (COMMUNITY_TAG).
export const dynamic = "force-dynamic";

const cachedEntries = unstable_cache(
  async () => {
    const [items, art, [newest]] = await Promise.all([
      sitemapItems(),
      communityReadyArtFacets(),
      newestReadyArt(1),
    ]);
    return communitySitemapEntries({
      items,
      officialFrameSlugs: OFFICIAL_FRAMES.map((frame) => frame.id),
      officialSceneSlugs: RELEASED_SCENES,
      aiArt: art.total > 0 ? { lastModified: newest?.createdAt } : null,
    });
  },
  ["community-sitemap"],
  { revalidate: 3600, tags: [COMMUNITY_TAG] },
);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return (await cachedEntries()).map(({ path, lastModified }) => ({
    url: new URL(path, baseUrl).toString(),
    ...(lastModified ? { lastModified } : {}),
  }));
}
