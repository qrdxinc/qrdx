// Which dynamic codes stay "kept" and which are "frozen" when a workspace is
// on Free with more active codes than Free includes (owner decision, 29 Nov
// 2026, bounding the Never-Hostage Guarantee).
//
// A code never stops redirecting because of billing. But from
// FREEZE_EFFECTIVE_DATE, a workspace whose paid plan ends with more active
// codes than its Free limit keeps only that many editable and measured:
// the ones the owner chose, then the ones with the most scans (the ones most
// likely in print), newest first on a tie. The rest are frozen: they keep
// redirecting to their current destination, but their destination, design
// and options can't be changed and their scans aren't recorded, until the
// workspace upgrades, archives down to the limit, or keeps other codes
// instead. A frozen code that is kept records scans from then on; nothing
// is back-filled.
//
// Only workspaces that move to Free on or after the effective date are
// affected (`movedToFreeAt`, stamped by lib/freeze/billing.ts). A workspace
// already on Free before it, or one never stamped, behaves exactly as
// before, however many codes it has. A refund is a move to Free like any
// other; a team follows the plan it resolves to (lib/plans.ts).
//
// Pure: no database and no "server-only", so copy (lib/product-facts.ts) and
// client code can read the date. lib/freeze/server.ts applies the outcome.

import type { Plan } from "@/lib/pricing";

/**
 * The day the rule starts, UTC. Workspaces whose paid plan ended before it
 * are never affected. Change it here before release; nothing else names it.
 */
export const FREEZE_EFFECTIVE_DATE = "2026-12-15";

/** FREEZE_EFFECTIVE_DATE as an instant (midnight UTC). */
export const FREEZE_EFFECTIVE_AT = new Date(
  `${FREEZE_EFFECTIVE_DATE}T00:00:00.000Z`,
);

/** "15 December 2026": how copy writes the date. */
export const FREEZE_EFFECTIVE_DATE_LABEL = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
}).format(FREEZE_EFFECTIVE_AT);

/**
 * The one answer every edit path gives a frozen code (402 CODE_FROZEN):
 * why, and the two ways out. The action files translate it
 * (lib/code-actions/messages.ts); the REST API and the MCP server send it
 * as is.
 */
export const FROZEN_CODE_MESSAGE =
  "This code is frozen: the workspace is on Free with more active codes than Free includes, so its destination, design and options can't be changed. Upgrade the workspace, or choose this as one of the codes to keep (Codes → Choose which codes to keep). Archiving, exporting, downloading and deleting still work.";

/** What the rule needs to know about one active code. */
export interface FreezeCode {
  id: string;
  scanCount: number;
  createdAt: Date;
  /** When the owner chose it as one to keep; null for no choice */
  keptOnFreeAt: Date | null;
}

export interface FreezeInput {
  /** The plan the workspace resolves to (lib/plans.ts getPlanForScope) */
  plan: Plan;
  /** Active dynamic codes the workspace may keep: its plan's number plus invites' (lib/code-limit.ts); Infinity = unlimited */
  limit: number;
  /** When its paid plan last ended (organization.moved_to_free_at); null = never stamped */
  movedToFreeAt: Date | null;
  /** Tests pass another day; everything else uses FREEZE_EFFECTIVE_AT */
  effectiveAt?: Date;
}

export interface FreezeOutcome {
  /** The rule applies to this workspace (see freezeApplies) */
  affected: boolean;
  /** Ids that stay editable and measured */
  kept: string[];
  /** Ids that redirect but are frozen */
  frozen: string[];
}

/**
 * Whether the rule applies to a workspace at all: it is on Free, Free caps
 * its codes, and its paid plan ended on or after the effective date. Not
 * whether it is over the limit: that is the codes' count against `limit`.
 */
export function freezeApplies({
  plan,
  limit,
  movedToFreeAt,
  effectiveAt = FREEZE_EFFECTIVE_AT,
}: FreezeInput): boolean {
  if (plan !== "free") return false;
  if (!Number.isFinite(limit)) return false;
  if (!movedToFreeAt) return false;
  return movedToFreeAt.getTime() >= effectiveAt.getTime();
}

/** Most scans first, then newest, then by id, so the order is total. */
function byMostScans(a: FreezeCode, b: FreezeCode): number {
  if (b.scanCount !== a.scanCount) return b.scanCount - a.scanCount;
  const created = b.createdAt.getTime() - a.createdAt.getTime();
  if (created !== 0) return created;
  return b.id < a.id ? -1 : b.id > a.id ? 1 : 0;
}

/**
 * Splits a workspace's active codes into kept and frozen. When the rule
 * doesn't apply, or the codes fit the limit, every code is kept. Otherwise
 * the owner's choices fill the slots first (most scans first if they chose
 * more than fit), then the codes with the most scans, newest first on a tie.
 */
export function splitKeptAndFrozen(
  input: FreezeInput & { codes: readonly FreezeCode[] },
): FreezeOutcome {
  const affected = freezeApplies(input);
  const ids = (codes: readonly FreezeCode[]) => codes.map((code) => code.id);
  if (!affected || input.codes.length <= input.limit) {
    return { affected, kept: ids(input.codes), frozen: [] };
  }
  const slots = Math.max(0, Math.floor(input.limit));
  const chosen = input.codes.filter((code) => code.keptOnFreeAt !== null);
  const rest = input.codes.filter((code) => code.keptOnFreeAt === null);
  const kept = [
    ...[...chosen].sort(byMostScans),
    ...[...rest].sort(byMostScans),
  ].slice(0, slots);
  const keptIds = new Set(ids(kept));
  return {
    affected,
    kept: ids(kept),
    frozen: ids(input.codes.filter((code) => !keptIds.has(code.id))),
  };
}
