// What a limit card says, for every place that shows one: the app shell's
// compact notice, Plan & usage and the card shown when the server answers
// LIMIT_REACHED. Pure, so the copy is tested for every plan; the words are
// limits.meters.copy in messages/en.json, in the language of the
// translator passed in (MeterIntl).

import { PLAN_NAMES, type Plan } from "@/lib/pricing";
import {
  type CheckoutOpen,
  formatSize,
  type Meter,
  type MeterCap,
  type MeterId,
  type MeterIntl,
  meterGate,
  meterLeft,
  meterLevel,
  meterValue,
  shortDay,
  type UpgradeAction,
  upgradeTo,
} from "./meters";

/** Monthly counts start over (and say when). */
const MONTHLY: ReadonlySet<MeterId> = new Set([
  "formResponses",
  "aiArt",
  "aiThemes",
]);

/** Meters whose allowance is the person's own, whatever workspace is open. */
const PERSONAL: ReadonlySet<MeterId> = new Set(["aiThemes"]);

export interface LimitContext {
  /** The workspace's plan */
  plan: Plan;
  /** May change the workspace's plan (its owners) */
  canUpgrade: boolean;
  /** Paid plans checkout can sell right now */
  checkoutOpen: CheckoutOpen;
  /** The meter's cap here and the plan that lifts it */
  cap: MeterCap | undefined;
}

export interface LimitCopy {
  level: "near" | "full";
  /** "9 of 10" */
  value: string;
  /** "Almost full", "Limit reached" */
  status: string;
  /** The status as a sentence of its own ("Limit reached."), before `reason` */
  statusSentence: string;
  /** One or two short sentences naming the plan */
  reason: string;
  upgrade: UpgradeAction | null;
  /** The server refuses new ones now, so the UI blocks too */
  blocked: boolean;
}

/** "10 active dynamic codes", "50 MB of file storage" */
function amountOf(
  id: MeterId,
  value: number,
  { t, locale }: MeterIntl,
): string {
  if (id === "storage") {
    return t("copy.storageAmount", { size: formatSize(value, locale) });
  }
  return t("copy.amount", { meter: id, count: value });
}

/** "unlimited codes", "25 domains", "5 GB", "1,000 responses a month" */
function liftText(
  id: MeterId,
  { limit, shared }: { limit: number | null; shared?: true },
  { t, locale }: MeterIntl,
): string {
  if (id === "storage") {
    return limit === null
      ? t("copy.liftUnlimited", { meter: id })
      : formatSize(limit, locale);
  }
  const lift =
    limit === null
      ? t("copy.liftUnlimited", { meter: id })
      : t("copy.liftCount", { meter: id, count: limit });
  return shared ? t("copy.liftShared", { lift }) : lift;
}

/** "Archive one or upgrade to Pro for unlimited codes." and its variants. */
function remedy(
  meter: Meter,
  ctx: LimitContext,
  upgrade: UpgradeAction | null,
  intl: MeterIntl,
): string {
  const { t } = intl;
  const lift = ctx.cap?.lift ?? null;
  if (lift && upgrade) {
    return t("copy.upgrade", {
      meter: meter.id,
      plan: PLAN_NAMES[lift.plan],
      lift: liftText(meter.id, lift, intl),
    });
  }
  const canUpgrade = ctx.canUpgrade || PERSONAL.has(meter.id);
  if (lift && !canUpgrade) {
    return t("copy.askOwner", { meter: meter.id, plan: PLAN_NAMES[lift.plan] });
  }
  return t("copy.makeRoom", { meter: meter.id });
}

/**
 * The card for a meter at 90% or more, or null below that, without a cap
 * (unlimited, never a card) or when the plan doesn't include it.
 */
export function limitCopy(
  meter: Meter,
  ctx: LimitContext,
  intl: MeterIntl,
): LimitCopy | null {
  const level = meterLevel(meter);
  if (level !== "near" && level !== "full") return null;
  const { t, locale } = intl;
  const limit = meter.limit as number;
  const monthly = MONTHLY.has(meter.id) ? "yes" : "no";
  // The cap's own plan when it isn't the workspace's (AI art in a Pro preview).
  const capPlan = ctx.cap?.plan ?? ctx.plan;
  const plan = PLAN_NAMES[capPlan];
  const canUpgrade = ctx.canUpgrade || PERSONAL.has(meter.id);
  const upgrade = upgradeTo(
    ctx.cap?.lift?.plan ?? null,
    canUpgrade,
    ctx.checkoutOpen,
  );
  const day = monthly === "yes" ? shortDay(meter.resetsAt, locale) : null;
  const resets = day ? t("copy.resets", { date: day }) : null;
  const sentences: string[] = [];

  if (level === "near") {
    const left =
      meter.unit === "bytes"
        ? t("copy.storageLeft", { size: meterLeft(meter, locale) ?? "" })
        : t("copy.amountLeft", {
            meter: meter.id,
            count: Math.max(0, limit - meter.used),
          });
    sentences.push(t("copy.left", { monthly, left, plan }));
    if (resets) sentences.push(resets);
  } else {
    // Dynamic codes invites added to the owner's own workspace.
    const bonus = ctx.cap?.bonus ?? 0;
    sentences.push(
      bonus > 0 && bonus < limit
        ? t("copy.includesBonus", {
            plan,
            amount: amountOf(meter.id, limit - bonus, intl),
            bonus,
          })
        : t("copy.includes", {
            monthly,
            plan,
            amount: amountOf(meter.id, limit, intl),
          }),
    );
    const fix = remedy(meter, ctx, upgrade, intl);
    if (fix) sentences.push(fix);
    if (resets) sentences.push(resets);
    const keeps = t("copy.keeps", { meter: meter.id });
    if (keeps) sentences.push(keeps);
  }

  return {
    level,
    value: meterValue(meter, capPlan, intl),
    status: t("status", { level }),
    statusSentence: t("statusSentence", { level }),
    reason: sentences.join(" "),
    upgrade,
    blocked: meterGate(meter) === "block",
  };
}
