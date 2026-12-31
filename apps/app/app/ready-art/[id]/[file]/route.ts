import { auth } from "@repo/auth/server";
import { database as db, member, readyArtDesign } from "@repo/database";
import { createRateLimiter, slidingWindow } from "@repo/rate-limit";
import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { localStoreDir, readLocalImage } from "@/lib/ready-art/images";
import { isClaimedBy } from "@/lib/ready-art/server";
import { getClientIp } from "@/lib/request-guards";
import { isStorageConfigured, presignDownload } from "@/lib/storage/r2";

// A ready-made design's images (lib/ready-art/images.ts), at
// /ready-art/<id>/<file> rather than under /api/ so crawlers may fetch the
// pictures (robots.txt disallows /api/): the page's tagged pictures, which
// don't scan, in any state, and the clean full PNG only for members of the
// workspace that claimed it. A redirect to a short-lived signed URL, or
// in development the bytes from READY_ART_LOCAL_DIR.

const ipLimiter = createRateLimiter({
  limiter: slidingWindow(300, "60 s"),
  instance: true,
});
const SIGNED_URL_SECONDS = 60 * 60;
const FILES = new Set(["full", "display", "thumb"]);
const MIME: Record<string, string> = {
  full: "image/png",
  display: "image/webp",
  thumb: "image/webp",
};

const notFound = () => new Response("Not found", { status: 404 });

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; file: string }> },
) {
  const { id, file } = await params;
  if (!(FILES.has(file) && /^[A-Za-z0-9_-]{1,40}$/.test(id))) return notFound();
  if (!(isStorageConfigured || localStoreDir())) return notFound();
  const { success } = await ipLimiter.limit(
    `ready-art:${getClientIp(request)}`,
  );
  if (!success) return new Response("Too many requests", { status: 429 });

  const [design] = await db
    .select()
    .from(readyArtDesign)
    .where(eq(readyArtDesign.id, id))
    .limit(1);
  if (!design || design.status === "retired") return notFound();
  const name = file as "full" | "display" | "thumb";
  let filename: string | undefined;
  if (name === "full") {
    // Only the workspace that claimed it.
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user?.id) return notFound();
    const memberships = await db
      .select({ organizationId: member.organizationId })
      .from(member)
      .where(eq(member.userId, session.user.id));
    if (
      !isClaimedBy(
        design,
        memberships.map((m) => m.organizationId),
      )
    ) {
      return notFound();
    }
    filename = `qrdx-ready-art-${design.slug}.png`;
  }
  // display and thumb carry the Preview tag (they don't scan): public in any state.

  const key = design.images[name].key;
  const local = await readLocalImage(key);
  if (local) {
    return new Response(local as BodyInit, {
      headers: {
        "Content-Type": MIME[name] as string,
        "Cache-Control":
          name === "full" ? "private, no-store" : "public, max-age=300",
        ...(filename && {
          "Content-Disposition": `attachment; filename="${filename}"`,
        }),
      },
    });
  }
  if (!isStorageConfigured) return notFound();
  const location = await presignDownload(key, {
    expiresIn: SIGNED_URL_SECONDS,
    ...(filename && { filename }),
  });
  return new Response(null, {
    status: 302,
    headers: {
      Location: location,
      "Cache-Control":
        name === "full" ? "private, no-store" : "public, max-age=1800",
      "Referrer-Policy": "no-referrer",
    },
  });
}
