import "server-only";

import { isOwnWorkspaceOf } from "@repo/auth/own-workspace-id";
import { isMissingProPreviewTable } from "@repo/auth/pro-preview";
import { graceCutoff, graceEndsAt } from "@repo/auth/subscription-access";
import {
  database as db,
  member,
  organization,
  proPreview,
  qrCode,
  subscription,
} from "@repo/database";
import { createRateLimiter, slidingWindow } from "@repo/rate-limit";
import {
  and,
  count,
  desc,
  eq,
  gt,
  gte,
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
  canKeepAgainAt,
  FREEZE_EFFECTIVE_AT,
  FROZEN_CODE_MESSAGE,
  FROZEN_PAGE_MESSAGE,
  type FreezeCode,
  freezeApplies,
  KEPT_COOLDOWN_DAYS,
  splitKeptAndFrozen,
} from "./rule";

// Applies lib/freeze/rule.ts to a workspace's rows: which active codes are
// frozen (qr_code.frozen_at) is worked out here and nowhere else, from the
// plan, the limit, when the workspace moved to Free, its exemption, and
// the codes' scans, choices and cooldowns. The redirect (app/q/[slug]/
// resolve.ts, through ./read.ts) and every edit path read the column; they
// never decide. Called after billing changes (./billing.ts), after a member
// change (lib/plans.ts registers it with packages/auth), when codes are
// archived, trashed, restored, deleted or moved, when the owner chooses
// which codes to keep, and once more before a frozen row refuses an edit or
// drops a scan, so a row left stale by a plan change with no event heals
// itself. Page renders read readFreezeStatus, which never throws and reads
// nothing for a workspace on a paid plan.
//
// Two columns may not exist on an older database (their SQL in the pull
// request): the cooldown (qr_code.kept_left_at) and the exemption
// (organization.freeze_exempt_at). Every read and write of them here is
// guarded: a missing column reads as "no cooldown" / "not exempt" and a
// write is skipped (logged once), the way ./read.ts tolerates one.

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
  /** Active codes in the workspace (what the creation limit counts) */
  active: number;
  /** Of them, the ones the freeze applies to (an exempt workspace's pre-date codes never count) */
  counted: number;
  /** Of `counted`, the frozen ones */
  frozen: number;
  /** On Free and over the limit before the effective date: its pre-date codes are always kept */
  exempt: boolean;
}

/** Nothing applies: a paid or unlimited plan, or a status that couldn't be read. */
const NOTHING: FreezeStatus = {
  affected: false,
  limit: null,
  active: 0,
  counted: 0,
  frozen: 0,
  exempt: false,
};

/** 402 CODE_FROZEN: the one answer every edit path gives a frozen code. */
export function frozenError(): HttpError {
  return new HttpError(402, "CODE_FROZEN", FROZEN_CODE_MESSAGE);
}

/** The same code for a page whose only openers are frozen, said about the page. */
export function frozenPageError(): HttpError {
  return new HttpError(402, "CODE_FROZEN", FROZEN_PAGE_MESSAGE);
}

/** Postgres's undefined_column (42703), anywhere in the cause chain. */
function isMissingColumn(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current; depth += 1) {
    if ((current as { code?: unknown }).code === "42703") return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

const missingLogged = new Set<string>();

/** Runs a read or write of a column that may not exist yet; `fallback` when it doesn't. */
async function tolerating<T>(
  column: string,
  run: () => Promise<T>,
  fallback: T,
): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (!isMissingColumn(error)) throw error;
    if (!missingLogged.has(column)) {
      missingLogged.add(column);
      logError(error as Error, { action: "freeze.missing_column", column });
    }
    return fallback;
  }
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

/** The active codes the limit applies to: all of them, or, for an exempt workspace, those made on or after the date. */
const countedCodesOf = (
  scope: FreezeScope,
  exempt: boolean,
  effectiveAt: Date,
): SQL =>
  exempt
    ? (and(activeCodesOf(scope), gte(qrCode.createdAt, effectiveAt)) as SQL)
    : activeCodesOf(scope);

async function frozenAtOf(id: string): Promise<Date | null> {
  const [row] = await db
    .select({ frozenAt: qrCode.frozenAt })
    .from(qrCode)
    .where(eq(qrCode.id, id))
    .limit(1);
  return row?.frozenAt ?? null;
}

/**
 * Throws CODE_FROZEN for a frozen code. A frozen row can be stale when the
 * plan changed with no event (a new paying owner, an invite bonus, a thaw
 * that failed): the workspace is brought in line first, and only a code
 * still frozen after that is refused. A row read without the column passes.
 */
export async function assertNotFrozen(
  scope: FreezeScope,
  code: { id: string; frozenAt?: Date | null },
): Promise<void> {
  if (!code.frozenAt) return;
  await syncFreeze(scope);
  if (await frozenAtOf(code.id)) throw frozenError();
}

/**
 * The same for a hosted page: a page opened only by frozen codes can't be
 * republished, since the page is what those codes open (landing-pages.ts
 * publishPage). A page that a kept code opens too stays editable: that
 * code's content must stay editable, and no new code can be made to share
 * a page while the workspace is over its limit.
 */
export async function assertPageNotFrozen(
  scope: FreezeScope,
  pageId: string,
): Promise<void> {
  const openers = () =>
    db
      .select({ id: qrCode.id, frozenAt: qrCode.frozenAt })
      .from(qrCode)
      .where(
        and(
          eq(qrCode.pageId, pageId),
          isNull(qrCode.archivedAt),
          isNull(qrCode.deletedAt),
        ),
      );
  const onlyFrozen = (rows: { frozenAt: Date | null }[]) =>
    rows.length > 0 && rows.every((row) => row.frozenAt);
  if (!onlyFrozen(await openers())) return;
  await syncFreeze(scope);
  if (onlyFrozen(await openers())) throw frozenPageError();
}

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
 * did before the stamp existed). The latest of exact times: the stamp the
 * billing webhook or a member change wrote (organization.moved_to_free_at,
 * ./billing.ts), the end of a payer's grace after a failed payment, and
 * the end of a payer's Pro preview (lib/pro-preview.ts); the last two pass
 * by the clock, with no event, and are read from their rows.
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
    // Until the preview's table exists, nobody has one.
    try {
      const previews = await db
        .select({ endsAt: proPreview.endsAt })
        .from(proPreview)
        .where(
          and(inArray(proPreview.userId, payers), lte(proPreview.endsAt, now)),
        );
      for (const { endsAt } of previews) {
        if (!latest || endsAt > latest) latest = endsAt;
      }
    } catch (error) {
      if (!isMissingProPreviewTable(error)) throw error;
    }
  }
  return latest;
}

/** On Free and over the limit before the effective date (the owner's one-time statement). */
async function isExempt(scope: FreezeScope): Promise<boolean> {
  if (!scope.organizationId) return false;
  const organizationId = scope.organizationId;
  return tolerating(
    "organization.freeze_exempt_at",
    async () => {
      const [row] = await db
        .select({ exemptAt: organization.freezeExemptAt })
        .from(organization)
        .where(eq(organization.id, organizationId))
        .limit(1);
      return Boolean(row?.exemptAt);
    },
    false,
  );
}

/** When each of `ids` last left the kept set by the owner's change. */
async function keptLeftAtOf(ids: string[]): Promise<Map<string, Date | null>> {
  if (ids.length === 0) return new Map();
  return tolerating(
    "qr_code.kept_left_at",
    async () => {
      const rows = await db
        .select({ id: qrCode.id, keptLeftAt: qrCode.keptLeftAt })
        .from(qrCode)
        .where(inArray(qrCode.id, ids));
      return new Map(rows.map((row) => [row.id, row.keptLeftAt ?? null]));
    },
    new Map<string, Date | null>(),
  );
}

async function countWhere(where: SQL): Promise<number> {
  const [row] = await db.select({ total: count() }).from(qrCode).where(where);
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
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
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

async function setKeptLeftAt(ids: string[], at: Date | null): Promise<void> {
  for (const part of chunks(ids)) {
    await tolerating(
      "qr_code.kept_left_at",
      () =>
        db
          .update(qrCode)
          .set({ keptLeftAt: at, ...keepUpdatedAt() })
          .where(inArray(qrCode.id, part)),
      undefined,
    );
  }
}

/**
 * Resets everything the rule wrote on these codes: the freeze, the choice
 * and the cooldown. For a code moved to another workspace, whose rule then
 * applies afresh (dashboard/codes/_lib/move-workspace.ts).
 */
export async function clearFreezeMarks(ids: string[]): Promise<void> {
  for (const part of chunks(ids)) {
    await db
      .update(qrCode)
      .set({ frozenAt: null, keptOnFreeAt: null, ...keepUpdatedAt() })
      .where(inArray(qrCode.id, part));
  }
  await setKeptLeftAt(ids, null);
}

async function thawAll(scope: FreezeScope): Promise<void> {
  await db
    .update(qrCode)
    .set({ frozenAt: null, ...keepUpdatedAt() })
    .where(and(codesOf(scope), isNotNull(qrCode.frozenAt)));
}

/**
 * Paying again clears everything the owner set while on Free: the choices
 * and the cooldowns. The billing webhook runs it after a thaw
 * (./billing.ts); a paid workspace's sync runs it when it still had a
 * frozen row.
 */
export async function clearFreezeChoices(scope: FreezeScope): Promise<void> {
  await db
    .update(qrCode)
    .set({ keptOnFreeAt: null, ...keepUpdatedAt() })
    .where(and(codesOf(scope), isNotNull(qrCode.keptOnFreeAt)));
  await tolerating(
    "qr_code.kept_left_at",
    () =>
      db
        .update(qrCode)
        .set({ keptLeftAt: null, ...keepUpdatedAt() })
        .where(and(codesOf(scope), isNotNull(qrCode.keptLeftAt))),
    undefined,
  );
}

/** A workspace back on a paid plan that still has a frozen row: thaw it all and clear what was set on Free. */
async function thawWorkspace(scope: FreezeScope): Promise<void> {
  await thawAll(scope);
  await clearFreezeChoices(scope);
}

/**
 * Brings the workspace's rows in line with the rule, and says where it
 * stands. A workspace on a paid or unlimited plan reads one row at most
 * (is anything frozen?) and writes only to thaw what an earlier move to
 * Free left behind. A Free workspace under its limit, or from before the
 * effective date, reads a count and a stamp and writes nothing (unless rows
 * were frozen earlier, which it thaws). An affected workspace whose frozen
 * count already matches is left as it is without reading its codes (frozen
 * codes gain no scans, so the ranking can't change); `force` re-splits
 * anyway, after a choice. Pass `plan` when it's already known. Page renders
 * use readFreezeStatus instead.
 */
export async function syncFreeze(
  scope: FreezeScope,
  {
    plan: known,
    now = new Date(),
    effectiveAt = FREEZE_EFFECTIVE_AT,
    force = false,
  }: { plan?: Plan; now?: Date; effectiveAt?: Date; force?: boolean } = {},
): Promise<FreezeStatus> {
  const plan = known ?? (await getPlanForScope(scope));
  if (plan !== "free") {
    // A paid workspace never stays frozen.
    if (await anyFrozen(scope)) await thawWorkspace(scope);
    return NOTHING;
  }
  const { limit } = await dynamicCodeLimit(
    { userId: scope.userId, organizationId: scope.organizationId ?? "" },
    plan,
  );
  if (!Number.isFinite(limit)) {
    if (await anyFrozen(scope)) await thawWorkspace(scope);
    return NOTHING;
  }
  const moved = await movedToFreeAt(scope, now);
  const applies = freezeApplies({
    plan,
    limit,
    movedToFreeAt: moved,
    effectiveAt,
  });
  const exempt = applies ? await isExempt(scope) : false;
  // An exempt workspace's codes from before the date never count.
  const active = await countWhere(activeCodesOf(scope));
  const counted = exempt
    ? await countWhere(countedCodesOf(scope, exempt, effectiveAt))
    : active;
  const affected = applies && counted > limit;
  const status = { limit, active, counted, exempt };
  if (!affected) {
    if (await anyFrozen(scope)) await thawAll(scope);
    return { ...status, affected: false, frozen: 0 };
  }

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

  const expected = counted - limit;
  if (!force) {
    const frozenNow = await countWhere(
      and(activeCodesOf(scope), isNotNull(qrCode.frozenAt)) as SQL,
    );
    if (frozenNow === expected) {
      return { ...status, affected: true, frozen: frozenNow };
    }
  }

  const rows = await db
    .select({
      id: qrCode.id,
      scanCount: qrCode.scanCount,
      createdAt: qrCode.createdAt,
      keptOnFreeAt: qrCode.keptOnFreeAt,
      frozenAt: qrCode.frozenAt,
    })
    .from(qrCode)
    .where(activeCodesOf(scope));
  const cooldowns = await keptLeftAtOf(rows.map((row) => row.id));
  const codes: (FreezeCode & { frozenAt: Date | null })[] = rows.map((row) => ({
    ...row,
    keptLeftAt: cooldowns.get(row.id) ?? null,
  }));
  const outcome = splitKeptAndFrozen({
    plan,
    limit,
    movedToFreeAt: moved,
    exempt,
    effectiveAt,
    now,
    codes,
  });
  const byId = new Map(codes.map((code) => [code.id, code]));
  const toFreeze = outcome.frozen.filter((id) => !byId.get(id)?.frozenAt);
  const toThaw = outcome.kept.filter((id) => byId.get(id)?.frozenAt);
  if (toFreeze.length > 0) await setFrozen(toFreeze, now);
  if (toThaw.length > 0) await setFrozen(toThaw, null);
  return { ...status, affected: true, frozen: outcome.frozen.length };
}

/**
 * The status a page shows (the codes list, a code's page, Plan & usage,
 * "Choose which codes to keep"). A workspace on a paid plan reads nothing:
 * the rule can't apply to it, and a row left frozen heals where it matters
 * (an edit, a scan, the webhook, a member change). A Free workspace is
 * brought in line, and a failure never fails the page: it's logged and
 * reads as "nothing frozen".
 */
export async function readFreezeStatus(
  scope: FreezeScope,
  plan?: Plan,
): Promise<FreezeStatus> {
  const known = plan ?? (await getPlanForScope(scope));
  if (known !== "free") return NOTHING;
  try {
    return await syncFreeze(scope, { plan: known });
  } catch (error) {
    logError(error as Error, {
      action: "freeze.render",
      organizationId: scope.organizationId,
    });
    return NOTHING;
  }
}

/**
 * syncFreeze after a change that can move codes in or out of the active
 * set (archive, trash, restore, delete, a move between workspaces) or
 * change the plan (a member change): a failure is logged, never thrown, so
 * the change itself still answers.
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

// A scan of a frozen code re-checks its workspace after the response, at
// most once in a while per workspace, so a row left frozen by a plan change
// with no event thaws by itself and the next scan counts.
const scanResyncLimiter = createRateLimiter({
  limiter: slidingWindow(1, "5 m"),
});

export async function resyncAfterFrozenScan(scope: FreezeScope): Promise<void> {
  try {
    const key = `freeze:scan:${scope.organizationId ?? scope.userId}`;
    if (!(await scanResyncLimiter.limit(key)).success) return;
  } catch {
    // The limiter being down is no reason to skip the check.
  }
  await resyncFreeze(scope);
}

/** One active code of the workspace, as "Choose which codes to keep" lists it. */
export interface KeepableCode {
  id: string;
  title: string | null;
  destinationUrl: string;
  shortSlug: string;
  scanCount: number;
  frozen: boolean;
  /** Chosen by the owner */
  chosen: boolean;
  /** In its cooldown: may be kept again from then (ISO); null when it may now */
  canKeepAgainAt: string | null;
}

export interface KeepableCodesPage {
  codes: KeepableCode[];
  /** Active codes the limit applies to */
  total: number;
  /** Of them, kept (editable and measured) now */
  kept: number;
}

/**
 * A page of the codes the limit applies to, most scans first, newest on a
 * tie (the rule's own order), so a large workspace never loads every code.
 * An exempt workspace's pre-date codes are always kept and aren't listed.
 */
export async function listKeepableCodes(
  scope: FreezeScope,
  {
    limit = 50,
    offset = 0,
    now = new Date(),
    exempt = false,
    effectiveAt = FREEZE_EFFECTIVE_AT,
  }: {
    limit?: number;
    offset?: number;
    now?: Date;
    exempt?: boolean;
    effectiveAt?: Date;
  } = {},
): Promise<KeepableCodesPage> {
  const where = countedCodesOf(scope, exempt, effectiveAt);
  const [rows, total, kept] = await Promise.all([
    db
      .select({
        id: qrCode.id,
        title: qrCode.title,
        destinationUrl: qrCode.destinationUrl,
        slug: qrCode.slug,
        scanCount: qrCode.scanCount,
        frozenAt: qrCode.frozenAt,
        keptOnFreeAt: qrCode.keptOnFreeAt,
      })
      .from(qrCode)
      .where(where)
      .orderBy(desc(qrCode.scanCount), desc(qrCode.createdAt), desc(qrCode.id))
      .limit(limit)
      .offset(offset),
    countWhere(where),
    countWhere(and(where, isNull(qrCode.frozenAt)) as SQL),
  ]);
  const cooldowns = await keptLeftAtOf(rows.map((row) => row.id));
  return {
    codes: rows.map((row) => ({
      id: row.id,
      title: row.title,
      destinationUrl: row.destinationUrl,
      shortSlug: row.slug,
      scanCount: row.scanCount,
      frozen: Boolean(row.frozenAt),
      chosen: Boolean(row.keptOnFreeAt),
      canKeepAgainAt:
        canKeepAgainAt(cooldowns.get(row.id), now)?.toISOString() ?? null,
    })),
    total,
    kept,
  };
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** How many more codes the owner may drop from the kept set now, and when the count resets. */
export interface KeptChangeBudget {
  /** Drops left in the current KEPT_COOLDOWN_DAYS */
  dropsLeft: number;
  /** When the oldest recent drop stops counting (ISO); null when none counts */
  resetAt: string | null;
}

/**
 * The owner may drop at most `limit` codes from the kept set every
 * KEPT_COOLDOWN_DAYS (the ones that left by their change carry
 * kept_left_at), and a code can only be kept once another was dropped, so
 * this bounds how many codes can be made editable by rotating them through.
 */
export async function keptChangeBudget(
  scope: FreezeScope,
  limit: number,
  now = new Date(),
): Promise<KeptChangeBudget> {
  const cutoff = new Date(now.getTime() - KEPT_COOLDOWN_DAYS * DAY_MS);
  const recent = await tolerating(
    "qr_code.kept_left_at",
    () =>
      db
        .select({ keptLeftAt: qrCode.keptLeftAt })
        .from(qrCode)
        .where(and(activeCodesOf(scope), gt(qrCode.keptLeftAt, cutoff))),
    [] as { keptLeftAt: Date | null }[],
  );
  const times = recent.flatMap((row) =>
    row.keptLeftAt ? [row.keptLeftAt.getTime()] : [],
  );
  return {
    dropsLeft: Math.max(0, Math.floor(limit) - times.length),
    resetAt:
      times.length > 0
        ? new Date(
            Math.min(...times) + KEPT_COOLDOWN_DAYS * DAY_MS,
          ).toISOString()
        : null,
  };
}

// Dates in refusals read like every other date in the dashboard
// (dashboard/codes/_components/format.ts formatDate): "Dec 4, 2026".
const SHORT_DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

/**
 * Saves the owner's choice a page at a time: `keep` are codes to keep
 * editable and measured, `drop` codes to stop keeping; codes on other
 * pages keep their place. Every id must be an active code the limit
 * applies to. The kept set never grows past the limit: a code can only be
 * kept once another was dropped, so nothing is displaced unseen. A code
 * still in its cooldown can't be kept, and at most the limit's worth of
 * codes may be dropped every KEPT_COOLDOWN_DAYS. Only the owner's drops
 * start a cooldown; the set the system picks never does. While nothing is
 * frozen there is no kept set to change: the choice is a no-op. The caller
 * checks the role (content.write).
 */
export async function chooseKeptCodes(
  scope: FreezeScope,
  { keep, drop }: { keep: readonly string[]; drop: readonly string[] },
  now = new Date(),
): Promise<FreezeStatus> {
  const keepIds = [...new Set(keep)];
  const dropIds = [...new Set(drop)].filter((id) => !keepIds.includes(id));
  const ids = [...keepIds, ...dropIds];
  const plan = await getPlanForScope(scope);
  const { limit } = await dynamicCodeLimit(
    { userId: scope.userId, organizationId: scope.organizationId ?? "" },
    plan,
  );
  if (!Number.isFinite(limit)) return syncFreeze(scope, { plan, now });
  // The workspace as it stands (a stale row isn't "kept").
  const status = await syncFreeze(scope, { plan, now });
  if (ids.length > 0) {
    const found = await db
      .select({ id: qrCode.id, createdAt: qrCode.createdAt })
      .from(qrCode)
      .where(and(activeCodesOf(scope), inArray(qrCode.id, ids)));
    if (found.length !== ids.length) {
      throw new HttpError(
        404,
        "NOT_FOUND",
        "One of the codes isn't an active code of this workspace.",
      );
    }
    if (
      status.exempt &&
      found.some(
        (row) => row.createdAt.getTime() < FREEZE_EFFECTIVE_AT.getTime(),
      )
    ) {
      throw new ValidationError(
        `A code made before ${SHORT_DAY.format(FREEZE_EFFECTIVE_AT)} is always kept in this workspace: it can't be chosen or dropped.`,
      );
    }
  }
  if (!status.affected) return status;

  const counted = countedCodesOf(scope, status.exempt, FREEZE_EFFECTIVE_AT);
  const keptBefore = new Set(
    (
      await db
        .select({ id: qrCode.id })
        .from(qrCode)
        .where(and(counted, isNull(qrCode.frozenAt)))
    ).map((row) => row.id),
  );
  const keptElsewhere = [...keptBefore].filter((id) => !ids.includes(id));
  if (keptElsewhere.length + keepIds.length > limit) {
    throw new ValidationError(
      `Choose up to ${limit} codes to keep. Drop a kept code before keeping another.`,
    );
  }
  const cooldowns = await keptLeftAtOf(keepIds);
  for (const id of keepIds) {
    const until = canKeepAgainAt(cooldowns.get(id), now);
    if (until) {
      throw new ValidationError(
        `A code that left the kept set can't be kept again for ${KEPT_COOLDOWN_DAYS} days: this one can be kept again on ${SHORT_DAY.format(until)}.`,
      );
    }
  }
  // A kept code the owner drops leaves the set now, whatever its scans.
  const leaving = dropIds.filter((id) => keptBefore.has(id));
  if (leaving.length > 0) {
    const budget = await keptChangeBudget(scope, limit, now);
    if (leaving.length > budget.dropsLeft) {
      const used = limit - budget.dropsLeft;
      const when = SHORT_DAY.format(
        budget.resetAt
          ? new Date(budget.resetAt)
          : new Date(now.getTime() + KEPT_COOLDOWN_DAYS * DAY_MS),
      );
      throw new ValidationError(
        `You can drop at most ${limit} codes from the kept set every ${KEPT_COOLDOWN_DAYS} days, and ${used} ${used === 1 ? "has" : "have"} left it in the last ${KEPT_COOLDOWN_DAYS} days. ${budget.dropsLeft > 0 ? `Drop at most ${budget.dropsLeft} now, or try again` : "Try again"} on ${when}.`,
      );
    }
  }
  if (dropIds.length > 0) {
    for (const part of chunks(dropIds)) {
      await db
        .update(qrCode)
        .set({ keptOnFreeAt: null, ...keepUpdatedAt() })
        .where(and(codesOf(scope), inArray(qrCode.id, part)));
    }
    if (leaving.length > 0) await setKeptLeftAt(leaving, now);
  }
  if (keepIds.length > 0) {
    for (const part of chunks(keepIds)) {
      await db
        .update(qrCode)
        .set({ keptOnFreeAt: now, ...keepUpdatedAt() })
        .where(
          and(
            codesOf(scope),
            inArray(qrCode.id, part),
            isNull(qrCode.keptOnFreeAt),
          ),
        );
    }
  }
  return syncFreeze(scope, { plan, now, force: true });
}
