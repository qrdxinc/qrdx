import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/config";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleError } from "@/lib/error-response";
import { actionLocale } from "@/lib/i18n/action-locale";
import { logError } from "@/lib/log-error";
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
  // The page's language (next-intl's useLocale()): the scene's labels are
  // written in it. One QRdx doesn't have falls back as a server action's does.
  locale: z.string().max(16).optional(),
});

/**
 * The language the scene's labels are written in: the page's, when it sent
 * one of QRdx's; else the app's rule (the saved language, else the
 * language menu's cookie); English, logged, when that can't be read.
 */
async function sceneLocale(
  pageLocale: string | undefined,
  userId: string,
): Promise<Locale> {
  try {
    return await actionLocale(pageLocale, userId);
  } catch (error) {
    logError(error as Error, { route: "/api/scenes/generate", step: "locale" });
    return DEFAULT_LOCALE;
  }
}

/** One generated 3D scene from a description, for the active workspace. */
export async function POST(req: NextRequest) {
  closedUntilReleased();
  const startedAt = Date.now();
  try {
    // Before the session or the body: a server without it says so first.
    const check = await offeredSceneCheck();
    if (!check) throw sceneNotOffered();
    const scope = await getActiveScope(req.headers);
    const { prompt, locale } = parseWithSchema(
      bodySchema,
      await readJsonBody(req, SCENE_REQUEST_MAX_BYTES),
    );
    const result = await runSceneGenerate({
      scope,
      prompt,
      locale: await sceneLocale(locale, scope.userId),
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
