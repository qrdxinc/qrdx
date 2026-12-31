import { createRateLimiter, slidingWindow } from "@repo/rate-limit";
import { type NextRequest, NextResponse } from "next/server";
import { HttpError, handleError } from "@/lib/error-response";
import { assertCan } from "@/lib/permissions-server";
import { enforceRateLimits, getClientIp } from "@/lib/request-guards";
import { SCENE_PUBLIC_PER_MINUTE } from "@/lib/scenes/config";
import { closedUntilReleased } from "@/lib/scenes/release-gate";
import { deleteWorkspaceScene, getPublicScene } from "@/lib/scenes/scenes";
import { getActiveScope } from "@/lib/scope";

// A generated scene's share links and embeds load it from here: anyone with
// the id sees it (12 random characters, not listed anywhere). Works when
// Generate is switched off with SCENE_GENERATE_ENABLED (viewing needs no
// AI), but not before Generate is released: a 404 then (release-gate.ts).

const publicLimiter = createRateLimiter({
  limiter: slidingWindow(SCENE_PUBLIC_PER_MINUTE, "60 s"),
  instance: true,
});

const notFound = () =>
  new HttpError(404, "NOT_FOUND", "This scene doesn't exist or was deleted.");

type Params = { params: Promise<{ id: string }> };

/** A ready scene's public view: no prompt, workspace, person, scores or cost. */
export async function GET(req: NextRequest, { params }: Params) {
  closedUntilReleased();
  try {
    await enforceRateLimits([
      { limiter: publicLimiter, key: `scene-view:ip:${getClientIp(req)}` },
    ]);
    const scene = await getPublicScene((await params).id);
    if (!scene) throw notFound();
    return NextResponse.json(scene, {
      headers: { "Cache-Control": "public, max-age=300, s-maxage=3600" },
    });
  } catch (error) {
    return handleError(error, { route: "/api/scenes/[id]" });
  }
}

/**
 * Deletes a scene of the active workspace. It keeps counting for its month,
 * and its share links and embeds show the plain code from then on.
 */
export async function DELETE(req: NextRequest, { params }: Params) {
  closedUntilReleased();
  try {
    const scope = await getActiveScope(req.headers);
    assertCan(scope, "content.write");
    const deleted = await deleteWorkspaceScene(
      scope.organizationId,
      (await params).id,
    );
    if (!deleted) throw notFound();
    return new Response(null, {
      status: 204,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return handleError(error, { route: "/api/scenes/[id]" });
  }
}
