// Plan & usage: how each limit is shown. Pure (no server imports), so the
// page, its client parts and the tests share it. The words come from
// limits.meters in messages/en.json, in the language of the translator
// passed in (MeterIntl): useTranslations and useLocale in a client
// component, getMeterIntl() (./meter-intl.ts) on the server.

import { formatBytes } from "@/lib/files/types";
import type { Translator } from "@/lib/i18n/translator";
import type { PlanLimits } from "@/lib/plans";
import { type PaidPlan, PLAN_NAMES, type Plan } from "@/lib/pricing";

/** The meters' translator (limits.meters) and the language it writes in. */
export interface MeterIntl {
  t: Translator<"limits.meters">;
  /** For numbers, sizes and dates */
  locale: string;
}

export type MeterId =
  | "dynamicCodes"
  | "landingPages"
  | "formResponses"
  | "storage"
  | "teamSeats"
  | "customDomains"
  | "savedThemes"
  | "oauthApps"
  | "aiArt"
  | "aiThemes";

/** A meter's name; a team's saved themes are the ones it shares. */
export function meterLabel(
  id: MeterId,
  t: MeterIntl["t"],
  { isTeam = false } = {},
): string {
  return id === "savedThemes" && isTeam
    ? t("sharedThemes")
    : t("label", { meter: id });
}

export interface Meter {
  id: MeterId;
  label: string;
  used: number;
  /** null = unlimited; 0 = not on this plan */
  limit: number | null;
  unit: "count" | "bytes";
  /** When a monthly count starts over (ISO string) */
  resetsAt?: string;
  /** One short line under the meter */
  note?: string;
  /** A sentence of its own under that line (why a count reads as it does) */
  detail?: string;
}

/** A meter, or why it couldn't be read this time. */
export type MeterResult = Meter | { id: MeterId; label: string; failed: true };

export const isReadMeter = (meter: MeterResult): meter is Meter =>
  !("failed" in meter);

export type MeterLevel = "ok" | "near" | "full" | "unlimited" | "excluded";

/** At or above this share of a limit the meter warns. */
export const NEAR_LIMIT = 0.9;

export function meterLevel(meter: Pick<Meter, "used" | "limit">): MeterLevel {
  if (meter.limit === null) return "unlimited";
  if (meter.limit <= 0) return "excluded";
  if (meter.used >= meter.limit) return "full";
  return meter.used / meter.limit >= NEAR_LIMIT ? "near" : "ok";
}

/** 0–100 for the bar (100 when over the limit, 0 without a cap). */
export function meterPercent(meter: Pick<Meter, "used" | "limit">): number {
  if (meter.limit === null || meter.limit <= 0) return 0;
  return Math.min(100, Math.round((meter.used / meter.limit) * 1000) / 10);
}

/** A count the locale's way: "1,200" in English, "1.200" in German. */
export function formatCount(value: number, locale: string): string {
  return new Intl.NumberFormat(locale).format(value);
}

/** formatBytes's size with its number written the locale's way: "1,5 MB". */
export function formatSize(bytes: number, locale: string): string {
  const text = formatBytes(bytes);
  const [number, unit] = text.split(" ");
  const value = Number(number);
  if (!(unit && Number.isFinite(value))) return text;
  const formatted = new Intl.NumberFormat(locale, {
    useGrouping: false,
    maximumFractionDigits: 1,
  }).format(value);
  return `${formatted} ${unit}`;
}

/** A meter's amount: a count, or a size for storage. */
export function meterAmount(
  meter: Pick<Meter, "unit">,
  value: number,
  locale: string,
): string {
  return meter.unit === "bytes"
    ? formatSize(value, locale)
    : formatCount(value, locale);
}

/** "3 of 10", "1.2 MB of 50 MB", "12 · Unlimited", "Not on Free". */
export function meterValue(
  meter: Meter,
  plan: Plan,
  { t, locale }: MeterIntl,
): string {
  const used = meterAmount(meter, meter.used, locale);
  if (meter.limit === null) return t("valueUnlimited", { used });
  if (meter.limit <= 0) {
    return meter.used > 0
      ? t("usedNotOnPlan", { used, plan: PLAN_NAMES[plan] })
      : t("notOnPlan", { plan: PLAN_NAMES[plan] });
  }
  return t("value", { used, limit: meterAmount(meter, meter.limit, locale) });
}

/** Stands in for the used amount while "{used} of {limit}" is translated. */
const USED_MARK = "\uE000";

/**
 * A capped meter's value in three parts, so the used amount can be drawn
 * large while the words around it stay the translation's ("3" and " of 10",
 * "12,4 GB" and " of 50 GB", in the language's own order). Null for a meter
 * with no cap to count against (unlimited, not on the plan): meterValue says
 * those in words.
 */
export function meterValueParts(
  meter: Meter,
  { t, locale }: MeterIntl,
): { before: string; used: string; after: string } | null {
  if (meter.limit === null || meter.limit <= 0) return null;
  const text = t("value", {
    used: USED_MARK,
    limit: meterAmount(meter, meter.limit, locale),
  });
  const at = text.indexOf(USED_MARK);
  if (at === -1) return null;
  return {
    before: text.slice(0, at),
    used: meterAmount(meter, meter.used, locale),
    after: text.slice(at + USED_MARK.length),
  };
}

/** "Dec 1" in the locale's words; null for a missing or bad date. */
export function shortDay(
  iso: string | undefined,
  locale: string,
): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

const longDay = (date: Date, locale: string) =>
  new Intl.DateTimeFormat(locale, {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);

/** "Resets Dec 1" for monthly counts. */
export function resetLine(
  resetsAt: string | undefined,
  { t, locale }: MeterIntl,
): string | null {
  const date = shortDay(resetsAt, locale);
  return date ? t("resets", { date }) : null;
}

/** The signed-in person's own subscription, as the page needs it. */
export interface SubscriptionSummary {
  plan: Plan;
  status: string;
  interval: string;
  /** End of the current period (ISO string) */
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  /** Set when Polar has scheduled the end (ISO string) */
  endsAt: string | null;
  /**
   * A failed payment (past_due): when the plan's features stop (ISO
   * string; packages/auth/subscription-access.ts). Unset otherwise.
   */
  graceEndsAt?: string | null;
}

/** "Renews on December 2, 2026 · billed yearly", or when it ends. */
export function renewalLine(
  subscription: SubscriptionSummary,
  { t, locale }: MeterIntl,
): string {
  const ends = subscription.endsAt ?? subscription.currentPeriodEnd;
  const periodEnd = new Date(subscription.currentPeriodEnd);
  const endDate = new Date(ends);
  if (subscription.cancelAtPeriodEnd || subscription.endsAt) {
    return Number.isNaN(endDate.getTime())
      ? t("renewal.canceled")
      : t("renewal.ends", { date: longDay(endDate, locale) });
  }
  if (subscription.status === "past_due") {
    const graceEnd = new Date(subscription.graceEndsAt ?? "");
    return Number.isNaN(graceEnd.getTime())
      ? t("renewal.paymentFailed")
      : t("renewal.paymentFailedUntil", {
          plan: PLAN_NAMES[subscription.plan],
          date: longDay(graceEnd, locale),
        });
  }
  if (Number.isNaN(periodEnd.getTime())) return t("renewal.active");
  const date = longDay(periodEnd, locale);
  if (subscription.status === "trialing") {
    return t("renewal.trialEnds", { date });
  }
  return t("renewal.renews", { interval: subscription.interval, date });
}

/** Where an upgrade goes; its button says "Upgrade to <plan>" (limits.meters.upgradeTo). */
export interface UpgradeAction {
  href: string;
  /** The plan it upgrades to */
  plan: PaidPlan;
}

/**
 * Where "upgrade" goes for this workspace, or null: Business is the top
 * plan, and only team owners can change a team's plan.
 */
export function upgradeAction(
  plan: Plan,
  canChangePlan: boolean,
  checkoutOpen?: CheckoutOpen,
): UpgradeAction | null {
  if (!canChangePlan || plan === "business") return null;
  const next: PaidPlan = plan === "free" ? "pro" : "business";
  return upgradeTo(next, canChangePlan, checkoutOpen);
}

/** Paid plans this deployment can sell right now (lib/checkout-availability). */
export type CheckoutOpen = Record<PaidPlan, boolean>;

/**
 * "Upgrade to <plan>", or null: only owners change a workspace's plan, and
 * a plan checkout can't sell (no Polar product or token here) isn't offered.
 * Without `checkoutOpen` the plan is assumed to be on sale.
 */
export function upgradeTo(
  plan: Plan | null,
  canChangePlan: boolean,
  checkoutOpen?: CheckoutOpen,
): UpgradeAction | null {
  if (!plan || plan === "free" || !canChangePlan) return null;
  if (checkoutOpen && !checkoutOpen[plan]) return null;
  return { href: "/pricing", plan };
}

// ---------------------------------------------------------------------------
// Caps per plan, what lifts them, and where the UI may block. The plans'
// numbers come in as an argument (lib/plans.ts is server-only):
// app/settings/usage/_lib/meter-caps.ts passes PLAN_LIMITS.

/** A meter's cap on the workspace's plan and the next plan that raises it. */
export interface MeterCap {
  /** null = unlimited; 0 = not on this plan */
  limit: number | null;
  /**
   * The plan this cap comes from when it isn't the workspace's: AI art
   * during a Pro preview stays at the paid plan's (lib/pro-preview.ts)
   */
  plan?: Plan;
  /**
   * Of `limit`, what invites added (dynamic codes in the owner's own
   * workspace, lib/code-limit.ts); absent or 0 when nothing
   */
  bonus?: number;
  /** The cheapest higher plan with more (limit null = unlimited); null = none */
  lift: {
    plan: Plan;
    limit: number | null;
    /** The lifted allowance is the workspace's, not each person's (AI art) */
    shared?: true;
  } | null;
}

export type MeterCaps = Partial<Record<MeterId, MeterCap>>;

const PLAN_ORDER: readonly Plan[] = ["free", "pro", "business"];

/** The plan field behind each meter; savedThemes in a team needs team themes. */
const CAP_OF: Partial<
  Record<MeterId, (limits: PlanLimits, isTeam: boolean) => number>
> = {
  dynamicCodes: (l) => l.dynamicCodes,
  landingPages: (l) => l.landingPages,
  formResponses: (l) => l.formResponsesPerMonth,
  storage: (l) => l.storageBytes,
  teamSeats: (l) => l.teamMembers,
  customDomains: (l) => l.customDomains,
  savedThemes: (l, isTeam) => (isTeam && !l.teamThemes ? 0 : l.savedThemes),
  oauthApps: (l) => l.oauthApps,
  aiArt: (l) => l.aiArtPerMonth,
};

const asCap = (value: number) => (Number.isFinite(value) ? value : null);

/** More room: unlimited beats any number. */
const raises = (next: number | null, current: number | null) =>
  current !== null && (next === null || next > current);

/**
 * Every plan-set meter's cap on `plan`, and which higher plan lifts it.
 * AI theme requests aren't a plan field (any subscription removes Free's
 * monthly allowance), so plan-usage.ts gives that meter its own cap.
 */
export function resolveMeterCaps(
  limitsByPlan: Record<Plan, PlanLimits>,
  plan: Plan,
  { isTeam }: { isTeam: boolean },
): MeterCaps {
  const caps: MeterCaps = {};
  const higher = PLAN_ORDER.slice(PLAN_ORDER.indexOf(plan) + 1);
  for (const [id, capOf] of Object.entries(CAP_OF) as [
    MeterId,
    (limits: PlanLimits, isTeam: boolean) => number,
  ][]) {
    const limit = asCap(capOf(limitsByPlan[plan], isTeam));
    let lift: MeterCap["lift"] = null;
    for (const next of higher) {
      const nextLimit = asCap(capOf(limitsByPlan[next], isTeam));
      if (raises(nextLimit, limit)) {
        lift = {
          plan: next,
          limit: nextLimit,
          ...(id === "aiArt" && limitsByPlan[next].aiArtPooled
            ? { shared: true as const }
            : {}),
        };
        break;
      }
    }
    caps[id] = { limit, lift };
  }
  return caps;
}

/**
 * `caps` with the dynamic codes invites added (lib/code-limit.ts) on top of
 * a capped plan's number; unchanged without a bonus or without a cap.
 */
export function withCodeBonus(caps: MeterCaps, bonus: number): MeterCaps {
  const codes = caps.dynamicCodes;
  if (!(bonus > 0 && codes && codes.limit !== null && codes.limit > 0)) {
    return caps;
  }
  return {
    ...caps,
    dynamicCodes: { ...codes, limit: codes.limit + bonus, bonus },
  };
}

/**
 * Limits the server refuses past when something new is created, so the UI
 * may block there too ("gate where it bites"). Form responses are refused
 * on the public form, never in the app, so the app only warns about them.
 */
export const ENFORCED_ON_CREATE: Record<MeterId, boolean> = {
  // createCodes and restoring archived codes (codes/_lib/qr-codes.ts, organize.ts)
  dynamicCodes: true,
  // createLandingPage (pages/_lib/landing-pages.ts)
  landingPages: true,
  // The public form endpoint stops accepting; pages stay live
  formResponses: false,
  // Upload checks (lib/files/quota.ts)
  storage: true,
  // Better Auth membershipLimit and invitationLimit (packages/auth)
  teamSeats: true,
  // addCustomDomain (domains/_lib/domains.ts)
  customDomains: true,
  // Saving or copying a theme (actions/qr-themes.ts)
  savedThemes: true,
  // createOAuthApp (lib/oauth-apps/service.ts)
  oauthApps: true,
  // Art credits are reserved before a run (lib/ai/art.ts)
  aiArt: true,
  // AI requests on Free (lib/subscription.ts)
  aiThemes: true,
};

export type MeterGate = "block" | "warn" | "none";

/** Block at a full, server-enforced cap; warn from 90%; nothing otherwise. */
export function meterGate(
  meter: Pick<Meter, "id" | "used" | "limit">,
): MeterGate {
  const level = meterLevel(meter);
  if (level === "full") return ENFORCED_ON_CREATE[meter.id] ? "block" : "warn";
  return level === "near" ? "warn" : "none";
}

/** Meters at 90% or more of a cap, full ones first, then the fullest. */
export function attentionMeters(meters: readonly MeterResult[]): Meter[] {
  return meters
    .filter(isReadMeter)
    .filter((meter) => {
      const level = meterLevel(meter);
      return level === "near" || level === "full";
    })
    .sort((a, b) => {
      const full =
        Number(meterLevel(b) === "full") - Number(meterLevel(a) === "full");
      return full || meterPercent(b) - meterPercent(a);
    });
}

/**
 * Meters with a cap (or not on the plan, or unreadable), and the unlimited
 * ones apart: those get no bar, just one "Unlimited on <plan>" line.
 */
export function splitUnlimited(meters: readonly MeterResult[]): {
  capped: MeterResult[];
  unlimited: Meter[];
} {
  const capped: MeterResult[] = [];
  const unlimited: Meter[] = [];
  for (const meter of meters) {
    if (isReadMeter(meter) && meter.limit === null) unlimited.push(meter);
    else capped.push(meter);
  }
  return { capped, unlimited };
}

/** How much is left under a cap ("1", "4.2 MB"); null without one. */
export function meterLeft(meter: Meter, locale: string): string | null {
  if (meter.limit === null || meter.limit <= 0) return null;
  return meterAmount(meter, Math.max(0, meter.limit - meter.used), locale);
}

/**
 * The AI art meter's line: a pooled allowance is the workspace's, a
 * per-person one in someone else's workspace is still yours.
 */
export function aiArtNote(
  {
    pooled,
    isTeam,
  }: {
    pooled: boolean;
    isTeam: boolean;
  },
  t: MeterIntl["t"],
): string | undefined {
  if (pooled) return t("notes.sharedByWorkspace");
  return isTeam ? t("notes.countedForYou") : undefined;
}
