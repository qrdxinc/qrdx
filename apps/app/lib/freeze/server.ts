import "server-only";

import { isOwnWorkspaceOf } from "@repo/auth/own-workspace-id";
import { graceCutoff, graceEndsAt } from "@repo/auth/subscription-access";
import {
  database as db,
  member,
  organization,
  qrCode,
  subscription,
} from "@repo/database";
import {
  and,
  count,
  eq,
  inArray,
  isNotNull,
  isNull,
  like,
  lte,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import { dynamicCodeLimit } from "@/lib/code-limit";
import { HttpError } from "@/lib/error-response";
import { logError } from "@/lib/log-error";
import { holdsPlanRole } from "@/lib/permissions";
import { getPlanForScope, type Plan } from "@/lib/plans";
import { ValidationError } from "@/types/errors";
import {
  FREEZE_EFFECTIVE_AT,
  FROZEN_CODE_MESSAGE,
  freezeApplies,
  splitKeptAndFrozen,
} from "./rule";

// Applies lib/freeze/rule.ts to a workspace's rows: which active codes are
// frozen (qr_code.frozen_at) is worked out here and nowhere else, from the
// plan, the limit, when the workspace moved to Free and the codes' scans
// and choices. The redirect (app/q/[slug]/resolve.ts) and every edit path
// read the column; they never decide. Called after billing changes
// (./billing.ts), when codes are archived, trashed, restored or deleted,
// when the owner chooses which codes to keep, and when the dashboard shows
// the codes, so a stale row is corrected at the next look.

/** A workspace, as lib/scope's ActiveScope names it (the organization may be null on old rows). */
export interface FreezeScope {
  userId: string;
  organizationId: string | null;
}

export interface FreezeStatus {
  /** The rule applies and the workspace is over its limit */
  affected: boolean;
  /** Active codes the workspace may keep; null = unlimited */
  limit: number | null;
  /** Active codes it has (archived and trashed ones don't count) */
  used: number;
  /** Of `used`, the frozen ones */
  frozen: number;
}

/** 402 CODE_FROZEN: the one answer every edit path gives a frozen code. */
export function frozenError(): HttpError {
  return new HttpError(402, "CODE_FROZEN", FROZEN_CODE_MESSAGE);
}

/** Throws CODE_FROZEN for a frozen code; a row read without the column passes. */
export function assertNotFrozen(code: { frozenAt?: Date | null }): void {
  if (code.frozenAt) throw frozenError();
}

function codesOf(scope: FreezeScope): SQL {
  return scope.organizationId
    ? eq(qrCode.organizationId, scope.organizationId)
    : (and(
        eq(qrCode.userId, scope.userId),
        isNull(qrCode.organizationId),
      ) as SQL);
}

const activeCodesOf = (scope: FreezeScope): SQL =>
  and(
    codesOf(scope),
    isNull(qrCode.archivedAt),
    isNull(qrCode.deletedAt),
  ) as SQL;

/** The people whose subscriptions set the workspace's plan (lib/plans.ts). */
async function payersOf(scope: FreezeScope): Promise<string[]> {
  if (!scope.organizationId) return [scope.userId];
  if (isOwnWorkspaceOf(scope.organizationId, scope.userId)) {
    return [scope.userId];
  }
  const rows = await db
    .select({ userId: member.userId, role: member.role })
    .from(member)
    .where(
      and(
        eq(member.organizationId, scope.organizationId),
        or(like(member.role, "%owner%"), like(member.role, "%billing%")),
      ),
    );
  return rows.filter((row) => holdsPlanRole(row.role)).map((row) => row.userId);
}

/**
 * When the workspace's paid plan last ended, or null when it never did (or
 * did before the stamp existed). The later of two exact times: the stamp
 * the billing webhook wrote (organization.moved_to_free_at, ./billing.ts),
 * and the end of a payer's grace after a failed payment, which passes
 * without any webhook (packages/auth/subscription-access.ts: past_due_since
 * plus the grace days), for the days until Polar's next event stamps it.
 */
export async function movedToFreeAt(
  scope: FreezeScope,
  now = new Date(),
): Promise<Date | null> {
  if (!scope.organizationId) return null;
  const [row] = await db
    .select({ movedToFreeAt: organization.movedToFreeAt })
    .from(organization)
    .where(eq(organization.id, scope.organizationId))
    .limit(1);
  let latest: Date | null = row?.movedToFreeAt ?? null;
  const payers = await payersOf(scope);
  if (payers.length > 0) {
    const lapsed = await db
      .select({ pastDueSince: subscription.pastDueSince })
      .from(subscription)
      .where(
        and(
          inArray(subscription.userId, payers),
          eq(subscription.status, "past_due"),
          isNotNull(subscription.pastDueSince),
          lte(subscription.pastDueSince, graceCutoff(now)),
        ),
      );
    for (const { pastDueSince } of lapsed) {
      if (!pastDueSince) continue;
      const ended = graceEndsAt(pastDueSince);
      if (!latest || ended > latest) latest = ended;
    }
  }
  return latest;
}

async function countActive(scope: FreezeScope): Promise<number> {
  const [row] = await db
    .select({ total: count() })
    .from(qrCode)
    .where(activeCodesOf(scope));
  return row?.total ?? 0;
}

async function anyFrozen(scope: FreezeScope): Promise<boolean> {
  const [row] = await db
    .select({ id: qrCode.id })
    .from(qrCode)
    .where(and(codesOf(scope), isNotNull(qrCode.frozenAt)))
    .limit(1);
  return Boolean(row);
}

// Freezing and thawing aren't edits: updated_at stays as it was.
const keepUpdatedAt = () => ({ updatedAt: sql`${qrCode.updatedAt}` });

function chunks<T>(items: T[], size = 500): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size)
    out.push(items.slice(i, i + size));
  return out;
}

async function setFrozen(ids: string[], frozenAt: Date | null): Promise<void> {
  for (const part of chunks(ids)) {
    await db
      .update(qrCode)
      .set({ frozenAt, ...keepUpdatedAt() })
      .where(inArray(qrCode.id, part));
  }
}

async function thawAll(scope: FreezeScope): Promise<void> {
  if (!(await anyFrozen(scope))) return;
  await db
    .update(qrCode)
    .set({ frozenAt: null, ...keepUpdatedAt() })
    .where(and(codesOf(scope), isNotNull(qrCode.frozenAt)));
}

/**
 * Brings the workspace's rows in line with the rule, and says where it
 * stands. Cheap when nothing applies: a workspace on a paid plan, under its
 * limit, or on Free from before the effective date reads a count and a
 * stamp and writes nothing (unless rows were frozen earlier, which it
 * thaws). Pass `plan` when it's already known. Never throws into a page or
 * a mutation: callers that can't fail on it use resyncFreeze.
 */
export async function syncFreeze(
  scope: FreezeScope,
  {
    plan: known,
    now = new Date(),
    effectiveAt = FREEZE_EFFECTIVE_AT,
  }: { plan?: Plan; now?: Date; effectiveAt?: Date } = {},
): Promise<FreezeStatus> {
  const plan = known ?? (await getPlanForScope(scope));
  const { limit } = await dynamicCodeLimit(
    { userId: scope.userId, organizationId: scope.organizationId ?? "" },
    plan,
  );
  const capped = plan === "free" && Number.isFinite(limit);
  const used = await countActive(scope);
  const moved = capped ? await movedToFreeAt(scope, now) : null;
  const affected =
    freezeApplies({ plan, limit, movedToFreeAt: moved, effectiveAt }) &&
    used > limit;
  const status = { limit: capped ? limit : null, used };
  if (!affected) {
    await thawAll(scope);
    return { ...status, affected: false, frozen: 0 };
  }

  const codes = await db
    .select({
      id: qrCode.id,
      scanCount: qrCode.scanCount,
      createdAt: qrCode.createdAt,
      keptOnFreeAt: qrCode.keptOnFreeAt,
      frozenAt: qrCode.frozenAt,
    })
    .from(qrCode)
    .where(activeCodesOf(scope));
  const outcome = splitKeptAndFrozen({
    plan,
    limit,
    movedToFreeAt: moved,
    effectiveAt,
    codes,
  });
  const byId = new Map(codes.map((code) => [code.id, code]));
  const toFreeze = outcome.frozen.filter((id) => !byId.get(id)?.frozenAt);
  const toThaw = outcome.kept.filter((id) => byId.get(id)?.frozenAt);
  if (toFreeze.length > 0) await setFrozen(toFreeze, now);
  if (toThaw.length > 0) await setFrozen(toThaw, null);
  // Archived and trashed codes are out of the running: never left frozen.
  await db
    .update(qrCode)
    .set({ frozenAt: null, ...keepUpdatedAt() })
    .where(
      and(
        codesOf(scope),
        isNotNull(qrCode.frozenAt),
        or(isNotNull(qrCode.archivedAt), isNotNull(qrCode.deletedAt)),
      ),
    );
  return { ...status, affected: true, frozen: outcome.frozen.length };
}

/**
 * syncFreeze after a change that can move codes in or out of the active
 * set (archive, trash, restore, delete, a move between workspaces): a
 * failure is logged, never thrown, so the change itself still answers.
 */
export async function resyncFreeze(scope: FreezeScope): Promise<void> {
  try {
    await syncFreeze(scope);
  } catch (error) {
    logError(error as Error, {
      action: "freeze.resync",
      organizationId: scope.organizationId,
    });
  }
}

/** One active code of the workspace, as "Choose which codes to keep" lists it. */
export interface KeepableCode {
  id: string;
  title: string | null;
  destinationUrl: string;
  shortSlug: string;
  scanCount: number;
  createdAt: Date;
  frozen: boolean;
  /** Chosen by the owner */
  chosen: boolean;
}

/** The workspace's active codes, most scans first (the rule's own order). */
export async function listKeepableCodes(
  scope: FreezeScope,
): Promise<KeepableCode[]> {
  const rows = await db
    .select({
      id: qrCode.id,
      title: qrCode.title,
      destinationUrl: qrCode.destinationUrl,
      slug: qrCode.slug,
      scanCount: qrCode.scanCount,
      createdAt: qrCode.createdAt,
      frozenAt: qrCode.frozenAt,
      keptOnFreeAt: qrCode.keptOnFreeAt,
    })
    .from(qrCode)
    .where(activeCodesOf(scope));
  return rows
    .map((row) => ({
      id: row.id,
      title: row.title,
      destinationUrl: row.destinationUrl,
      shortSlug: row.slug,
      scanCount: row.scanCount,
      createdAt: row.createdAt,
      frozen: Boolean(row.frozenAt),
      chosen: Boolean(row.keptOnFreeAt),
    }))
    .sort((a, b) => {
      if (b.scanCount !== a.scanCount) return b.scanCount - a.scanCount;
      const created = b.createdAt.getTime() - a.createdAt.getTime();
      if (created !== 0) return created;
      return b.id < a.id ? -1 : b.id > a.id ? 1 : 0;
    });
}

/**
 * Saves the owner's choice: `ids` are the codes to keep editable and
 * measured (at most the limit, every one an active code of the workspace);
 * every other code's choice is cleared. Then the rows are brought in line.
 * The caller checks the role (content.write).
 */
export async function chooseKeptCodes(
  scope: FreezeScope,
  ids: readonly string[],
  now = new Date(),
): Promise<FreezeStatus> {
  const chosen = [...new Set(ids)];
  const plan = await getPlanForScope(scope);
  const { limit } = await dynamicCodeLimit(
    { userId: scope.userId, organizationId: scope.organizationId ?? "" },
    plan,
  );
  if (Number.isFinite(limit) && chosen.length > limit) {
    throw new ValidationError(`Choose up to ${limit} codes to keep.`);
  }
  if (chosen.length > 0) {
    const found = await db
      .select({ id: qrCode.id })
      .from(qrCode)
      .where(and(activeCodesOf(scope), inArray(qrCode.id, chosen)));
    if (found.length !== chosen.length) {
      throw new HttpError(
        404,
        "NOT_FOUND",
        "One of the codes isn't an active code of this workspace.",
      );
    }
  }
  await db
    .update(qrCode)
    .set({ keptOnFreeAt: null, ...keepUpdatedAt() })
    .where(and(codesOf(scope), isNotNull(qrCode.keptOnFreeAt)));
  if (chosen.length > 0) {
    for (const part of chunks(chosen)) {
      await db
        .update(qrCode)
        .set({ keptOnFreeAt: now, ...keepUpdatedAt() })
        .where(and(codesOf(scope), inArray(qrCode.id, part)));
    }
  }
  return syncFreeze(scope, { plan, now });
}
