import { type NextRequest, NextResponse } from "next/server";
import { handleError } from "@/lib/error-response";
import { closedUntilReleased } from "@/lib/scenes/release-gate";
import { listWorkspaceScenes } from "@/lib/scenes/scenes";
import { getActiveScope } from "@/lib/scope";

/** The active workspace's generated scenes, newest first, 24 a page. */
export async function GET(req: NextRequest) {
  closedUntilReleased();
  try {
    const scope = await getActiveScope(req.headers);
    const list = await listWorkspaceScenes(
      scope.organizationId,
      req.nextUrl.searchParams.get("cursor"),
    );
    return NextResponse.json(list, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return handleError(error, { route: "/api/scenes/mine" });
  }
}
