import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleError } from "@/lib/error-response";
import { parseWithSchema, readJsonBody } from "@/lib/request-guards";
import { offeredSceneCheck, sceneNotOffered } from "@/lib/scenes/availability";
import {
  SCENE_PROMPT_MAX,
  SCENE_PROMPT_MIN,
  SCENE_REQUEST_MAX_BYTES,
} from "@/lib/scenes/config";
import { runSceneGenerate } from "@/lib/scenes/generate-run";
import { closedUntilReleased } from "@/lib/scenes/release-gate";
import { getActiveScope } from "@/lib/scope";

// The model call and the scan check give up (and nothing is counted) before
// this limit.
export const maxDuration = 60;

const bodySchema = z.object({
  prompt: z.string().trim().min(SCENE_PROMPT_MIN).max(SCENE_PROMPT_MAX),
});

/** One generated 3D scene from a description, for the active workspace. */
export async function POST(req: NextRequest) {
  closedUntilReleased();
  const startedAt = Date.now();
  try {
    // Before the session or the body: a server without it says so first.
    const check = await offeredSceneCheck();
    if (!check) throw sceneNotOffered();
    const scope = await getActiveScope(req.headers);
    const { prompt } = parseWithSchema(
      bodySchema,
      await readJsonBody(req, SCENE_REQUEST_MAX_BYTES),
    );
    const result = await runSceneGenerate({
      scope,
      prompt,
      req,
      signal: req.signal,
      check,
      startedAt,
    });
    return NextResponse.json(result, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (req.signal.aborted) {
      return new Response("Request aborted by user", { status: 499 });
    }
    return handleError(error, { route: "/api/scenes/generate" });
  }
}
