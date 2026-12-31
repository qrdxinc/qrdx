import { createRateLimiter, slidingWindow } from "@repo/rate-limit";
import { unstable_cache } from "next/cache";
import { type NextRequest, NextResponse } from "next/server";
import { COMMUNITY_API_TTL } from "@/lib/community/limits";
import { memberSceneEntries } from "@/lib/community/queries";
import type { CommunitySceneShelf } from "@/lib/community/scene-items";
import { COMMUNITY_TAG } from "@/lib/community/store";
import { CARD_CACHE_KEY } from "@/lib/community/types";
import { handleError } from "@/lib/error-response";
import { enforceRateLimits, getClientIp } from "@/lib/request-guards";

// /sekai's "From the community" shelf: the members' scenes people like and
// use most (the official ones are the page's own built-in scenes). Public,
// cached a few minutes like the community's other reads.

/** How many scenes the shelf shows. */
const SHELF_SIZE = 6;

const limiter = createRateLimiter({
  limiter: slidingWindow(120, "60 s"),
  instance: true,
});

const shelf = unstable_cache(
  async (): Promise<CommunitySceneShelf> => ({
    items: await memberSceneEntries({ limit: SHELF_SIZE }),
  }),
  ["sekai-community-shelf", CARD_CACHE_KEY],
  { revalidate: COMMUNITY_API_TTL, tags: [COMMUNITY_TAG] },
);

export async function GET(req: NextRequest) {
  try {
    await enforceRateLimits([
      { limiter, key: `sekai-community:ip:${getClientIp(req)}` },
    ]);
    return NextResponse.json(await shelf(), {
      headers: { "Cache-Control": "public, max-age=60, s-maxage=300" },
    });
  } catch (error) {
    return handleError(error, { route: "/api/sekai/community" });
  }
}
