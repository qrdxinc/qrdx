import "server-only";

import { DEFAULT_LOCALE, LOCALE_CONFIG, type Locale } from "@repo/i18n/config";
import { createRateLimiter, slidingWindow } from "@repo/rate-limit";
import type { GeneratedSceneCheck } from "@/components/scene/generated/check-types";
import type { SceneSpec, SpecRefusal } from "@/components/scene/generated/spec";
import { HttpError } from "@/lib/error-response";
import { isFeatureAvailable } from "@/lib/feature-availability";
import { assertCan } from "@/lib/permissions-server";
import { SCENE_GENERATE_PER_MONTH } from "@/lib/plan-allowances";
import { enforceRateLimits, getClientIp } from "@/lib/request-guards";
import {
  attemptCapReached,
  getSceneAllowance,
  reserveScene,
  type SceneAllowance,
  type SceneRowPatch,
  sceneDay,
  sceneMonth,
  sceneSpend,
  spendPaused,
  updateSceneRow,
} from "@/lib/scenes/allowance";
import {
  notOfferedWhenMissing,
  sceneNotOffered,
} from "@/lib/scenes/availability";
import {
  SCENE_CHECK_BUDGET_MS,
  SCENE_CHECK_MIN_MS,
  SCENE_REQUEST_BUDGET_MS,
} from "@/lib/scenes/config";
import { screenScenePrompt } from "@/lib/scenes/content-screen";
import {
  emptyTally,
  generateSceneSpec,
  SCENE_MODEL_ID,
  type SceneModel,
  SceneModelError,
  SceneModelTimeoutError,
  type SceneTally,
} from "@/lib/scenes/generate-model";
import { loadServerSceneCheck } from "@/lib/scenes/scene-check";
import type { ActiveScope } from "@/lib/scope";
import { logError } from "@/lib/shared";
import { SubscriptionRequiredError } from "@/types/errors";

// One Generate try, shared by every way in (the scenes page's route now; the
// REST API and MCP later): the content screen, the caps, the reservation,
// the model call (and at most one repair), the scan check and the row's
// outcome. Only a kept scene uses the allowance; every try that reached the
// model records what it cost. The caller authenticates and parses the body.

const userLimiter = createRateLimiter({ limiter: slidingWindow(3, "60 s") });
const ipLimiter = createRateLimiter({ limiter: slidingWindow(10, "60 s") });

/** A kept scene as the page and its share links see it: no prompt, workspace or cost. */
export interface GeneratedSceneView {
  /** The public id (share links carry it as ?gen=) */
  id: string;
  name: string;
  line: string;
  spec: SceneSpec;
  createdAt: string;
}

export interface SceneGenerateResult {
  scene: GeneratedSceneView;
  allowance: SceneAllowance;
}

export interface RunSceneGenerateOptions {
  scope: Pick<ActiveScope, "userId" | "organizationId" | "role">;
  /** The description, trimmed and within its length */
  prompt: string;
  /** The page's language: the scene's name, line and palette names are written in it (default English) */
  locale?: Locale;
  /** The incoming request, for the per-IP rate limit */
  req: Request;
  signal: AbortSignal;
  /** The scene model (tests pass a fake; default: the gateway) */
  model?: SceneModel;
  /** The scan check (tests pass a fake; default: the server's, lib/scenes/scene-check.ts) */
  check?: GeneratedSceneCheck;
  /** When the request started, for its time budget (default: now) */
  startedAt?: number;
}

const day = (iso: string | Date) =>
  new Date(iso).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });

const NOTHING_USED = "Nothing was used from your allowance.";

export function sceneContentError(reason: SpecRefusal): HttpError {
  // Not against the rules: no ground builds it well yet (generate-prompt.ts)
  if (reason === "unsupported") {
    return new HttpError(
      422,
      "SCENE_NOT_DRAWABLE",
      `We can't build that yet. Try a pizza, a cake, a tray of chai, a town square, a flower garden, a village, a coast, a city park or a rocket launch. ${NOTHING_USED}`,
      undefined,
      undefined,
      { reason },
    );
  }
  return new HttpError(
    422,
    "SCENE_CONTENT_NOT_ALLOWED",
    `We can't build that. Scenes can't show religious figures or places of worship, flags, logos or brand names, text, real people, maps or skulls. ${NOTHING_USED}`,
    undefined,
    undefined,
    { reason },
  );
}

function allowanceError(allowance: SceneAllowance): Error {
  const data = {
    plan: allowance.plan,
    limit: allowance.limit,
    used: allowance.used,
    resetsAt: allowance.resetsAt,
  };
  if (allowance.limit === 0) {
    return new SubscriptionRequiredError(
      `Generating 3D scenes comes with Pro (${SCENE_GENERATE_PER_MONTH.pro} a month) and Business (${SCENE_GENERATE_PER_MONTH.business} a month). On a trial it starts with your first payment.`,
      data,
    );
  }
  const used = `You've used all ${allowance.limit} scenes this month. More on ${day(allowance.resetsAt)}.`;
  // Business is the top plan: nothing to upgrade to.
  return allowance.plan === "business"
    ? new HttpError(
        429,
        "SCENE_GENERATE_USED",
        used,
        undefined,
        undefined,
        data,
      )
    : new SubscriptionRequiredError(
        `${used} Business includes ${SCENE_GENERATE_PER_MONTH.business} a month.`,
        data,
      );
}

function attemptsError(cap: "daily" | "failed", now: Date): HttpError {
  return cap === "daily"
    ? new HttpError(
        429,
        "SCENE_GENERATE_ATTEMPTS",
        "That's a lot of tries today. Try again tomorrow.",
        undefined,
        undefined,
        {
          cap,
          resetsAt: new Date(
            sceneDay(now).getTime() + 24 * 60 * 60 * 1000,
          ).toISOString(),
        },
      )
    : new HttpError(
        429,
        "SCENE_GENERATE_ATTEMPTS",
        `That's a lot of tries this month that didn't work out. Try again on ${day(sceneMonth(now).resetsAt)}.`,
        undefined,
        undefined,
        { cap, resetsAt: sceneMonth(now).resetsAt.toISOString() },
      );
}

function pausedError(now: Date): HttpError {
  const resetsAt = sceneMonth(now).resetsAt;
  return new HttpError(
    503,
    "SCENE_GENERATE_PAUSED",
    `Generate is paused until ${day(resetsAt)}. The built-in scenes work as always.`,
    undefined,
    undefined,
    { resetsAt: resetsAt.toISOString() },
  );
}

const failedError = () =>
  new HttpError(
    502,
    "SCENE_GENERATE_FAILED",
    `That one didn't come out right, so it wasn't kept. ${NOTHING_USED} Try again or describe it another way.`,
  );

const notScannableError = () =>
  new HttpError(
    422,
    "SCENE_NOT_SCANNABLE",
    `That one didn't come out right, so it wasn't kept. ${NOTHING_USED} Try again or describe it another way.`,
  );

const timeoutError = () =>
  new HttpError(
    504,
    "SCENE_GENERATE_TIMEOUT",
    `It took too long, so it wasn't kept. ${NOTHING_USED} Try again.`,
  );

/**
 * One line per try that got a row (Vercel's logs): how it ended, how long
 * the model and the check took, the safety level and the cost. Never the
 * description or the scene.
 */
function logRun(fields: {
  outcome: string;
  modelMs: number;
  checkMs?: number;
  safety?: number;
  costMicros: number;
  calls: number;
}) {
  console.info(JSON.stringify({ event: "scene_generate.run", ...fields }));
}

const costFields = (tally: SceneTally): SceneRowPatch => ({
  modelId: tally.calls > 0 ? SCENE_MODEL_ID : null,
  inputTokens: tally.inputTokens,
  outputTokens: tally.outputTokens,
  costMicros: tally.costMicros,
});

export async function runSceneGenerate({
  scope,
  prompt,
  locale = DEFAULT_LOCALE,
  req,
  signal,
  model,
  check: checkOverride,
  startedAt = Date.now(),
}: RunSceneGenerateOptions): Promise<SceneGenerateResult> {
  if (!isFeatureAvailable("sceneGenerate")) throw sceneNotOffered();
  const check = checkOverride ?? (await loadServerSceneCheck());
  if (!check) throw sceneNotOffered();
  assertCan(scope, "content.write");
  await enforceRateLimits([
    { limiter: userLimiter, key: `scene-generate:user:${scope.userId}` },
    { limiter: ipLimiter, key: `scene-generate:ip:${getClientIp(req)}` },
  ]);
  // Free, and before anything is written or counted.
  const screened = screenScenePrompt(prompt);
  if (!screened.ok) throw sceneContentError(screened.reason);

  const now = new Date();
  let reservation: Awaited<ReturnType<typeof reserveScene>>;
  try {
    const allowance = await getSceneAllowance(scope, now);
    if (allowance.remaining < 1) throw allowanceError(allowance);
    const cap = await attemptCapReached(scope, allowance.limit, now);
    if (cap) throw attemptsError(cap, now);
    if (spendPaused(await sceneSpend(now), 1)) throw pausedError(now);
    reservation = await reserveScene(
      scope,
      { prompt, plan: allowance.plan },
      now,
    );
  } catch (error) {
    throw notOfferedWhenMissing(error);
  }
  if (!reservation.ok) {
    throw reservation.why === "allowance"
      ? allowanceError(reservation.allowance)
      : pausedError(now);
  }
  const { id, publicId, createdAt, allowance } = reservation.reservation;

  const tally = emptyTally();
  const deadline = startedAt + SCENE_REQUEST_BUDGET_MS;
  let outcome = "ready";
  let checkMs: number | undefined;
  let safety: number | undefined;
  let finished = false;
  /** Records how the try ended; a failure to record is logged, never hides the try's own error. */
  const finish = async (patch: SceneRowPatch) => {
    finished = true;
    try {
      await updateSceneRow(id, {
        ...costFields(tally),
        finishedAt: new Date(),
        ...patch,
      });
    } catch (recordError) {
      logError(recordError as Error, { action: "scene_generate.finish" });
    }
  };

  try {
    const result = await generateSceneSpec({
      prompt,
      language: LOCALE_CONFIG[locale].englishName,
      signal,
      deadline,
      tally,
      model,
    });
    if (result.kind === "refused") {
      outcome = "refused";
      await finish({ status: "refused", failure: `refused:${result.reason}` });
      throw sceneContentError(result.reason);
    }
    if (result.kind === "invalid") {
      outcome = "invalid";
      await finish({ status: "failed", failure: "invalid" });
      throw failedError();
    }

    const left = deadline - Date.now();
    if (left < SCENE_CHECK_MIN_MS) throw new SceneModelTimeoutError();
    const checking = Date.now();
    const checked = await check(result.spec, publicId, {
      deadlineMs: Date.now() + Math.min(SCENE_CHECK_BUDGET_MS, left),
      signal,
    }).finally(() => {
      checkMs = Date.now() - checking;
    });
    if (!checked.ok) {
      if (checked.reason === "timeout") throw new SceneModelTimeoutError();
      outcome = "not-scannable";
      await finish({
        status: "rejected",
        failure: "not-scannable",
        scores: checked.scores,
      });
      throw notScannableError();
    }

    safety = checked.safety;
    const spec: SceneSpec = { ...result.spec, safety: checked.safety };
    await updateSceneRow(id, {
      ...costFields(tally),
      status: "ready",
      name: spec.name,
      spec: spec as unknown as Record<string, unknown>,
      safety: checked.safety,
      scores: checked.scores,
      finishedAt: new Date(),
    });
    return {
      scene: {
        id: publicId,
        name: spec.name,
        line: spec.line,
        spec,
        createdAt: createdAt.toISOString(),
      },
      allowance,
    };
  } catch (error) {
    // The outcome is already recorded (refused, invalid, not scannable).
    if (finished) throw error;
    if (signal.aborted) {
      outcome = "aborted";
      await finish({ status: "failed", failure: "aborted" });
      throw error;
    }
    if (error instanceof SceneModelTimeoutError) {
      outcome = "timeout";
      await finish({ status: "failed", failure: "timeout" });
      throw timeoutError();
    }
    if (error instanceof SceneModelError) {
      outcome = "model";
      logError(error.cause as Error, { action: "scene_generate.model" });
      await finish({ status: "failed", failure: "model" });
      throw failedError();
    }
    if (error instanceof HttpError) throw error;
    // Anything else is a bug (the check, the database): the try isn't kept.
    outcome = "error";
    await finish({ status: "failed", failure: "error" });
    throw error;
  } finally {
    logRun({
      outcome,
      modelMs: tally.modelMs,
      checkMs,
      safety,
      costMicros: tally.costMicros,
      calls: tally.calls,
    });
  }
}
