import "server-only";

import { database as db, generatedScene } from "@repo/database";
import cuid from "cuid";
import {
  and,
  asc,
  count,
  eq,
  gt,
  gte,
  inArray,
  isNull,
  lte,
  notInArray,
  or,
  type SQL,
  sum,
} from "drizzle-orm";
import { SCENE_SPEC_VERSION } from "@/components/scene/generated/spec";
import { env } from "@/env";
import { SCENE_GENERATE_PER_MONTH } from "@/lib/plan-allowances";
import { getPaidPlanForScope, getTrialPlanForScope } from "@/lib/plans";
import type { Plan } from "@/lib/pricing";
import {
  SCENE_CEILING_MICROS,
  SCENE_DAILY_ATTEMPTS,
  SCENE_DEFAULT_MONTHLY_USD,
  SCENE_FAILED_ATTEMPTS_FACTOR,
  SCENE_KIT,
  SCENE_PENDING_COUNTS_MS,
} from "@/lib/scenes/config";
import { newScenePublicId } from "@/lib/scenes/public-id";

// What a workspace may generate, and the caps around it. Per workspace and
// calendar month (UTC), like ready-made designs on paid plans: ready and
// deleted scenes count, and a pending one for 3 minutes; refused, rejected
// and failed tries never do. The plan is the paid one (getPaidPlanForScope),
// so Free, a Pro trial and a Pro preview have none until the first payment.
//
// Reservations are race-safe without a transaction (the driver has none):
// the try's row is written first, then the workspace's counted rows are
// read back in order, and the try goes ahead only when it is within the
// allowance in that order. Of six parallel tries for one remaining scene,
// the earliest goes ahead and the rest are refused. What's left: a try whose
// insert is still running while a later one reads (a few milliseconds) can
// rank first without being seen, so in that window one extra scene can be
// made; the spend cap still bounds the cost.

type Row = typeof generatedScene.$inferSelect;

export interface SceneScope {
  userId: string;
  organizationId: string;
}

export interface SceneAllowance {
  /** The paid plan (getPaidPlanForScope) */
  plan: Plan;
  limit: number;
  used: number;
  remaining: number;
  /** The 1st of next month, 00:00 UTC */
  resetsAt: string;
}

/** Why a try that wrote a row didn't reach the model: never an attempt. */
const NOT_ATTEMPTS = ["allowance", "paused"];

/** The calendar month (UTC) `now` falls in. */
export function sceneMonth(now = new Date()): { start: Date; resetsAt: Date } {
  return {
    start: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)),
    resetsAt: new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1),
    ),
  };
}

/** The UTC day `now` falls in. */
export function sceneDay(now = new Date()): Date {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
}

const pendingSince = (now: Date) =>
  new Date(now.getTime() - SCENE_PENDING_COUNTS_MS);

/** Rows that count against a workspace's month: kept, deleted, or pending for 3 minutes. */
function countedWhere(organizationId: string, now: Date): SQL {
  return and(
    eq(generatedScene.organizationId, organizationId),
    gte(generatedScene.createdAt, sceneMonth(now).start),
    or(
      inArray(generatedScene.status, ["ready", "deleted"]),
      and(
        eq(generatedScene.status, "pending"),
        gt(generatedScene.createdAt, pendingSince(now)),
      ),
    ),
  ) as SQL;
}

/** Rows that were real tries: everything but those stopped before the model. */
const wasAttempt = or(
  isNull(generatedScene.failure),
  notInArray(generatedScene.failure, NOT_ATTEMPTS),
) as SQL;

export function sceneLimit(plan: Plan): number {
  return SCENE_GENERATE_PER_MONTH[plan];
}

/** This month's allowance for the scope's workspace. */
export async function getSceneAllowance(
  scope: SceneScope,
  now = new Date(),
): Promise<SceneAllowance> {
  const plan = await getPaidPlanForScope(scope);
  const [row] = await db
    .select({ used: count() })
    .from(generatedScene)
    .where(countedWhere(scope.organizationId, now));
  return allowanceOf(plan, row?.used ?? 0, now);
}

export function allowanceOf(
  plan: Plan,
  used: number,
  now = new Date(),
): SceneAllowance {
  const limit = sceneLimit(plan);
  return {
    plan,
    limit,
    used,
    remaining: Math.max(0, limit - used),
    resetsAt: sceneMonth(now).resetsAt.toISOString(),
  };
}

/**
 * The plan a running trial gives the workspace, which Generate waits for
 * until the trial's first payment (the gate says "It starts with your first
 * payment."); null when no trial gives more than the paid plan. A Pro
 * preview isn't a trial: it has no payment coming, so it gets Free's gate
 * as it is (owner, 26 Dec 2026).
 */
export async function unpaidPlan(scope: SceneScope): Promise<Plan | null> {
  const [trial, paid] = await Promise.all([
    getTrialPlanForScope(scope),
    getPaidPlanForScope(scope),
  ]);
  return sceneLimit(trial) > sceneLimit(paid) ? trial : null;
}

// ── Attempt caps ───────────────────────────────────────────────────────────

/** Tries the person made today (UTC), whatever came of them. */
export async function attemptsToday(
  userId: string,
  now = new Date(),
): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(generatedScene)
    .where(
      and(
        eq(generatedScene.userId, userId),
        gte(generatedScene.createdAt, sceneDay(now)),
        wasAttempt,
      ),
    );
  return row?.n ?? 0;
}

/**
 * Tries this month that reached the model and kept nothing: refused,
 * rejected or failed (timed out, cancelled, the model's error), and pending
 * ones that never finished.
 */
export async function failedThisMonth(
  organizationId: string,
  now = new Date(),
): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(generatedScene)
    .where(
      and(
        eq(generatedScene.organizationId, organizationId),
        gte(generatedScene.createdAt, sceneMonth(now).start),
        or(
          and(
            inArray(generatedScene.status, ["refused", "rejected", "failed"]),
            wasAttempt,
          ),
          and(
            eq(generatedScene.status, "pending"),
            lte(generatedScene.createdAt, pendingSince(now)),
          ),
        ),
      ),
    );
  return row?.n ?? 0;
}

export type AttemptCap = "daily" | "failed" | null;

/** Which attempt cap the person or workspace has reached, if any. */
export async function attemptCapReached(
  scope: SceneScope,
  limit: number,
  now = new Date(),
): Promise<AttemptCap> {
  const [today, failed] = await Promise.all([
    attemptsToday(scope.userId, now),
    failedThisMonth(scope.organizationId, now),
  ]);
  if (today >= SCENE_DAILY_ATTEMPTS) return "daily";
  if (failed >= limit * SCENE_FAILED_ATTEMPTS_FACTOR) return "failed";
  return null;
}

// ── The month's spend cap (every workspace) ────────────────────────────────

/** SCENE_GENERATE_MONTHLY_USD in micro-dollars (default US$20). */
export function monthlySpendCapMicros(): number {
  const raw = env.SCENE_GENERATE_MONTHLY_USD;
  const usd = raw === undefined ? Number.NaN : Number(raw);
  return Math.round(
    (Number.isFinite(usd) && usd >= 0 ? usd : SCENE_DEFAULT_MONTHLY_USD) *
      1_000_000,
  );
}

export interface SpendState {
  /** Recorded cost this month, every workspace */
  spentMicros: number;
  /** Tries in flight (pending for under 3 minutes) */
  inFlight: number;
  capMicros: number;
}

export async function sceneSpend(now = new Date()): Promise<SpendState> {
  const { start } = sceneMonth(now);
  const [[spent], [flying]] = await Promise.all([
    db
      .select({ total: sum(generatedScene.costMicros) })
      .from(generatedScene)
      .where(gte(generatedScene.createdAt, start)),
    db
      .select({ n: count() })
      .from(generatedScene)
      .where(
        and(
          eq(generatedScene.status, "pending"),
          gt(generatedScene.createdAt, pendingSince(now)),
        ),
      ),
  ]);
  return {
    spentMicros: Number(spent?.total ?? 0),
    inFlight: flying?.n ?? 0,
    capMicros: monthlySpendCapMicros(),
  };
}

/**
 * True when `extra` more generations, at their ceiling, plus the ones in
 * flight would pass the month's cap: Generate pauses until the 1st.
 */
export function spendPaused(state: SpendState, extra: number): boolean {
  return (
    state.spentMicros + (state.inFlight + extra) * SCENE_CEILING_MICROS >
    state.capMicros
  );
}

// ── Reservation ────────────────────────────────────────────────────────────

export interface Reservation {
  /** generated_scene.id */
  id: string;
  publicId: string;
  createdAt: Date;
  /** The allowance with this try counted */
  allowance: SceneAllowance;
}

export type ReserveOutcome =
  | { ok: true; reservation: Reservation }
  | { ok: false; why: "allowance"; allowance: SceneAllowance }
  | { ok: false; why: "paused"; spend: SpendState };

const UNIQUE_VIOLATION = "23505";

function isUniqueViolation(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current; depth += 1) {
    if ((current as { code?: unknown }).code === UNIQUE_VIOLATION) return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

/**
 * Writes the try's pending row, then checks the allowance and the spend cap
 * with it counted. When either is passed the row is marked failed
 * ("allowance" or "paused") and stops counting at once.
 */
export async function reserveScene(
  scope: SceneScope,
  { prompt, plan }: { prompt: string; plan: Plan },
  now = new Date(),
): Promise<ReserveOutcome> {
  const id = cuid();
  let publicId = newScenePublicId();
  // created_at comes from the database's clock at the insert, so a row
  // ranked before this one was, but for the insert statement's own few
  // milliseconds, already visible to the read below.
  let createdAt = now;
  for (let attempt = 0; ; attempt += 1) {
    try {
      const [inserted] = await db
        .insert(generatedScene)
        .values({
          id,
          publicId,
          organizationId: scope.organizationId,
          userId: scope.userId,
          status: "pending",
          prompt,
          plan,
          // The spec version and the kit that checks and draws it, written
          // from their constants rather than left to the columns' defaults
          specVersion: SCENE_SPEC_VERSION,
          kit: SCENE_KIT,
        })
        .returning({ createdAt: generatedScene.createdAt });
      createdAt = inserted?.createdAt ?? now;
      break;
    } catch (error) {
      // 71 random bits: a collision is a curiosity, retried with a new id.
      if (attempt < 2 && isUniqueViolation(error)) {
        publicId = newScenePublicId();
        continue;
      }
      throw error;
    }
  }

  const limit = sceneLimit(plan);
  const counted = await db
    .select({ id: generatedScene.id })
    .from(generatedScene)
    .where(countedWhere(scope.organizationId, now))
    .orderBy(asc(generatedScene.createdAt), asc(generatedScene.id));
  const position = counted.findIndex((row) => row.id === id);
  if (position < 0 || position >= limit) {
    await markFailed(id, "allowance", now);
    // What was left before this try, for the message.
    return {
      ok: false,
      why: "allowance",
      allowance: allowanceOf(plan, Math.min(counted.length, limit), now),
    };
  }

  const spend = await sceneSpend(now);
  if (spendPaused(spend, 0)) {
    await markFailed(id, "paused", now);
    return { ok: false, why: "paused", spend };
  }
  return {
    ok: true,
    reservation: {
      id,
      publicId,
      createdAt,
      allowance: allowanceOf(plan, position + 1, now),
    },
  };
}

async function markFailed(id: string, failure: string, now: Date) {
  await db
    .update(generatedScene)
    .set({ status: "failed", failure, finishedAt: now })
    .where(eq(generatedScene.id, id));
}

export type SceneRowPatch = Partial<
  Pick<
    Row,
    | "status"
    | "failure"
    | "name"
    | "spec"
    | "safety"
    | "scores"
    | "modelId"
    | "inputTokens"
    | "outputTokens"
    | "costMicros"
    | "finishedAt"
  >
>;

/** Updates a try's row (its outcome, cost, spec). */
export async function updateSceneRow(
  id: string,
  patch: SceneRowPatch,
): Promise<void> {
  await db.update(generatedScene).set(patch).where(eq(generatedScene.id, id));
}
