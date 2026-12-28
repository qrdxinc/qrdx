import "server-only";

import {
  communityItem,
  communityProfile,
  communityUse,
  database as db,
  user as userTable,
} from "@repo/database";
import cuid from "cuid";
import { and, eq, sql } from "drizzle-orm";
import { guardedRead } from "./store";
import { authorNotBanned } from "./visibility";

// A QR Sekai scene item's use count: one each time someone puts it on the
// stage on /sekai (its shelf, or "Use this scene" on its page). A signed-in
// person counts once a day an item (community_use, kind "scene", the same
// once-a-day index as copies); a signed-out visitor once a day an item and
// address, by the caller's rate limit, as a row without a person. The
// official scenes have no row and aren't counted. Anyone may use a scene:
// Free included, and nothing comes out of Generate's allowance.

const DAY_MS = 24 * 60 * 60 * 1000;

export interface SceneUse {
  slug: string;
  /** The signed-in person, or null */
  userId: string | null;
  /** Signed out: whether this address already used the item today (the rate limit) */
  seenToday?: () => Promise<boolean>;
  now?: Date;
}

/** Records a use; true when it counted. */
export async function recordSceneUse(use: SceneUse): Promise<boolean> {
  const now = use.now ?? new Date();
  return guardedRead(async () => {
    const [item] = await db
      .select({ id: communityItem.id, version: communityItem.currentVersion })
      .from(communityItem)
      .innerJoin(
        communityProfile,
        eq(communityProfile.id, communityItem.profileId),
      )
      .leftJoin(userTable, eq(userTable.id, communityProfile.userId))
      .where(
        and(
          eq(communityItem.type, "scene"),
          eq(communityItem.slug, use.slug),
          eq(communityItem.status, "published"),
          eq(communityProfile.status, "active"),
          authorNotBanned(now),
        ),
      )
      .limit(1);
    if (!item) return false;
    if (!use.userId && (await use.seenToday?.())) return false;
    const counted = await db
      .insert(communityUse)
      .values({
        id: cuid(),
        itemId: item.id,
        version: item.version,
        userId: use.userId,
        kind: "scene",
        day: Math.floor(now.getTime() / DAY_MS),
        createdAt: now,
      })
      .onConflictDoNothing()
      .returning({ id: communityUse.id });
    if (counted.length === 0) return false;
    // The pages show the new count when their cache next refreshes.
    await db
      .update(communityItem)
      .set({ useCount: sql`${communityItem.useCount} + 1` })
      .where(eq(communityItem.id, item.id));
    return true;
  }, false);
}
