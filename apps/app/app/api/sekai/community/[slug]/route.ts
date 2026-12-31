import { createRateLimiter, slidingWindow } from "@repo/rate-limit";
import { unstable_cache } from "next/cache";
import { type NextRequest, NextResponse } from "next/server";
import { COMMUNITY_API_TTL } from "@/lib/community/limits";
import { memberSceneEntries } from "@/lib/community/queries";
import {
  type CommunitySceneEntry,
  SCENE_SLUG_PATTERN,
} from "@/lib/community/scene-items";
import { COMMUNITY_TAG } from "@/lib/community/store";
import { CARD_CACHE_KEY } from "@/lib/community/types";
import { HttpError, handleError } from "@/lib/error-response";
import { enforceRateLimits, getClientIp } from "@/lib/request-guards";

// One member's scene for /sekai (its share links, `?c=<slug>`, and its
// embed): the item's look and, for a copy of a generated scene, its spec,
// seed and safety level. A 404 once it's out of the community: the page
// says so and shows the built-in castle.

const limiter = createRateLimiter({
  limiter: slidingWindow(120, "60 s"),
  instance: true,
});

const entry = unstable_cache(
  async (slug: string): Promise<CommunitySceneEntry | null> =>
    (await memberSceneEntries({ slug, limit: 1 }))[0] ?? null,
  ["sekai-community-scene", CARD_CACHE_KEY],
  { revalidate: COMMUNITY_API_TTL, tags: [COMMUNITY_TAG] },
);

type Params = { params: Promise<{ slug: string }> };

export async function GET(req: NextRequest, { params }: Params) {
  try {
    await enforceRateLimits([
      { limiter, key: `sekai-community:ip:${getClientIp(req)}` },
    ]);
    const { slug } = await params;
    const found = SCENE_SLUG_PATTERN.test(slug) ? await entry(slug) : null;
    if (!found) {
      throw new HttpError(
        404,
        "NOT_FOUND",
        "This scene isn't in the community any more.",
      );
    }
    return NextResponse.json(found, {
      headers: { "Cache-Control": "public, max-age=60, s-maxage=300" },
    });
  } catch (error) {
    return handleError(error, { route: "/api/sekai/community/[slug]" });
  }
}
