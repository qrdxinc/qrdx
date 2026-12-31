// Free-account upgrade offer on the dashboard codes page and Plan & usage.
// Client-safe. Storage reads and writes are wrapped so a private window
// never breaks the page.

import type { KnownCheckoutSurface } from "@/lib/checkout-surface";
import type { Plan } from "@/lib/pricing";

/** Where the offer sits: next to the codes meter, or Plan & usage. */
export const DASHBOARD_UPGRADE_PLACEMENTS = ["codes", "usage"] as const;
export type DashboardUpgradePlacement =
  (typeof DASHBOARD_UPGRADE_PLACEMENTS)[number];

/**
 * Checkout surface the codes meter already uses, and Plan & usage's own.
 * Payments from this offer are recorded the same way as those pages.
 */
export function checkoutSurfaceForPlacement(
  placement: DashboardUpgradePlacement,
): KnownCheckoutSurface {
  if (placement === "usage") return "plan_usage";
  return "codes_meter";
}

const DISMISSED_PREFIX = "qrdx:dashboard-upgrade-offer:";
/** Shown in this tab already: once per visit is enough. */
const SHOWN_PREFIX = "qrdx:dashboard-upgrade-offer-shown:";

type StorageLike = Pick<Storage, "getItem" | "setItem">;

function browserStorage(kind: "local" | "session"): StorageLike | null {
  try {
    if (typeof window === "undefined") return null;
    return kind === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

function dismissedKey(placement: DashboardUpgradePlacement): string {
  return `${DISMISSED_PREFIX}${placement}`;
}

function shownKey(placement: DashboardUpgradePlacement): string {
  return `${SHOWN_PREFIX}${placement}`;
}

function readFlag(storage: StorageLike | null, key: string): boolean {
  try {
    return storage?.getItem(key) === "1";
  } catch {
    return false;
  }
}

function writeFlag(storage: StorageLike | null, key: string): void {
  try {
    storage?.setItem(key, "1");
  } catch {
    // Blocked or full: it just isn't remembered.
  }
}

const dismissedHere = new Set<string>();
const shownHere = new Set<string>();

export function isDashboardUpgradeOfferDismissed(
  placement: DashboardUpgradePlacement,
  storage: StorageLike | null = browserStorage("local"),
): boolean {
  const key = dismissedKey(placement);
  return dismissedHere.has(key) || readFlag(storage, key);
}

/** Waves the offer off for this placement in this browser. */
export function dismissDashboardUpgradeOffer(
  placement: DashboardUpgradePlacement,
  storage: StorageLike | null = browserStorage("local"),
): void {
  const key = dismissedKey(placement);
  dismissedHere.add(key);
  writeFlag(storage, key);
}

export function wasDashboardUpgradeOfferShown(
  placement: DashboardUpgradePlacement,
  storage: StorageLike | null = browserStorage("session"),
): boolean {
  const key = shownKey(placement);
  return shownHere.has(key) || readFlag(storage, key);
}

export function markDashboardUpgradeOfferShown(
  placement: DashboardUpgradePlacement,
  storage: StorageLike | null = browserStorage("session"),
): void {
  const key = shownKey(placement);
  shownHere.add(key);
  writeFlag(storage, key);
}

/**
 * Whether a signed-in Free account may see the dashboard upgrade offer.
 * Paid plans, signed-out visitors, people who cannot change the plan, and
 * deployments that don't sell plans stay hidden. Unknown plan (still
 * loading) stays hidden so a Pro account never flashes the offer.
 */
export function shouldOfferDashboardUpgrade({
  signedIn,
  sessionPending,
  plan,
  accountPlan,
  subscriptionPending,
  showsPricing,
  canUpgrade,
  dismissed,
}: {
  signedIn: boolean;
  sessionPending: boolean;
  plan: Plan | null;
  accountPlan: Plan | null;
  subscriptionPending: boolean;
  showsPricing: boolean;
  canUpgrade: boolean;
  dismissed: boolean;
}): boolean {
  if (typeof signedIn !== "boolean" || typeof sessionPending !== "boolean") {
    return false;
  }
  if (
    typeof subscriptionPending !== "boolean" ||
    typeof showsPricing !== "boolean"
  ) {
    return false;
  }
  if (typeof canUpgrade !== "boolean" || typeof dismissed !== "boolean") {
    return false;
  }
  if (sessionPending || subscriptionPending) return false;
  if (!signedIn || !showsPricing || !canUpgrade) return false;
  if (dismissed) return false;
  if (plan !== "free" || accountPlan !== "free") return false;
  return true;
}

/** Test hook. */
export function __resetDashboardUpgradeOfferForTests() {
  dismissedHere.clear();
  shownHere.clear();
}
