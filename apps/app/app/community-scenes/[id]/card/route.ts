import { communityItem, database as db } from "@repo/database";
import { createRateLimiter, slidingWindow } from "@repo/rate-limit";
import { and, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import {
  pictureOf,
  readLocalScenePicture,
  signedScenePictureUrl,
} from "@/lib/community/scene-pictures";
import { isMissingSchemaError } from "@/lib/community/tables";
import { getClientIp } from "@/lib/request-guards";
import { isStorageConfigured } from "@/lib/storage/r2";

// A QR Sekai community item's card picture (lib/community/scene-pictures.ts),
// at /community-scenes/<item id>/card rather than under /api/ so crawlers
// may fetch it (robots.txt disallows /api/): a published scene's still at
// an angle, carrying QRdx's own link. A redirect to a short-lived signed
// URL, or in development the bytes from READY_ART_LOCAL_DIR. Pages use the
// bucket's public URL instead when it has one.

const ipLimiter = createRateLimiter({
  limiter: slidingWindow(300, "60 s"),
  instance: true,
});
const SIGNED_URL_SECONDS = 60 * 60;

const notFound = () => new Response("Not found", { status: 404 });

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) return notFound();
  const { success } = await ipLimiter.limit(
    `community-scene-card:${getClientIp(request)}`,
  );
  if (!success) return new Response("Too many requests", { status: 429 });

  let row: { facets: Record<string, unknown> | null } | undefined;
  try {
    [row] = await db
      .select({ facets: communityItem.facets })
      .from(communityItem)
      .where(
        and(
          eq(communityItem.id, id),
          eq(communityItem.type, "scene"),
          eq(communityItem.status, "published"),
        ),
      )
      .limit(1);
  } catch (error) {
    if (isMissingSchemaError(error)) return notFound();
    throw error;
  }
  const picture = pictureOf(row?.facets);
  if (!picture) return notFound();

  const local = await readLocalScenePicture(picture.key);
  if (local) {
    return new Response(local as BodyInit, {
      headers: {
        "Content-Type": picture.type,
        "Cache-Control": "public, max-age=300",
      },
    });
  }
  if (!isStorageConfigured) return notFound();
  return new Response(null, {
    status: 302,
    headers: {
      Location: await signedScenePictureUrl(picture.key),
      "Cache-Control": `public, max-age=${SIGNED_URL_SECONDS / 2}`,
      "Referrer-Policy": "no-referrer",
    },
  });
}
