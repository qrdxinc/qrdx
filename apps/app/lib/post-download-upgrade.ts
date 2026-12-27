// After a signed-in Free account downloads a QR code: whether to offer an
// upgrade, and remembering a wave-off. Client-safe. Storage reads and writes
// are wrapped so a private window never breaks the page.

import type { Plan } from "@/lib/pricing";

/** Checkout surface recorded on /pricing?from= and pricing_opened. */
export const POST_DOWNLOAD_SURFACE = "post_download" as const;

const DISMISSED_KEY = "qrdx:post-download-upgrade";
/** Shown in this tab already: once per visit is enough. */
const SHOWN_KEY = "qrdx:post-download-upgrade-shown";

type StorageLike = Pick<Storage, "getItem" | "setItem">;

function browserStorage(kind: "local" | "session"): StorageLike | null {
  try {
    if (typeof window === "undefined") return null;
    return kind === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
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

export function isPostDownloadUpgradeDismissed(
  storage: StorageLike | null = browserStorage("local"),
): boolean {
  return dismissedHere.has(DISMISSED_KEY) || readFlag(storage, DISMISSED_KEY);
}

/** Waves the offer off for good in this browser. */
export function dismissPostDownloadUpgrade(
  storage: StorageLike | null = browserStorage("local"),
): void {
  dismissedHere.add(DISMISSED_KEY);
  writeFlag(storage, DISMISSED_KEY);
}

export function wasPostDownloadUpgradeShown(
  storage: StorageLike | null = browserStorage("session"),
): boolean {
  return shownHere.has(SHOWN_KEY) || readFlag(storage, SHOWN_KEY);
}

export function markPostDownloadUpgradeShown(
  storage: StorageLike | null = browserStorage("session"),
): void {
  shownHere.add(SHOWN_KEY);
  writeFlag(storage, SHOWN_KEY);
}

/**
 * Whether a signed-in Free account may see the post-download upgrade offer.
 * Paid plans, signed-out visitors, and deployments that don't sell plans
 * stay hidden. Unknown plan (still loading) stays hidden so a Pro account
 * never flashes the offer.
 */
export function shouldOfferPostDownloadUpgrade({
  signedIn,
  sessionPending,
  plan,
  subscriptionPending,
  showsPricing,
  dismissed,
  shownThisVisit,
}: {
  signedIn: boolean;
  sessionPending: boolean;
  plan: Plan | null;
  subscriptionPending: boolean;
  showsPricing: boolean;
  dismissed: boolean;
  shownThisVisit: boolean;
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
  if (typeof dismissed !== "boolean" || typeof shownThisVisit !== "boolean") {
    return false;
  }
  if (sessionPending || subscriptionPending) return false;
  if (!signedIn || !showsPricing) return false;
  if (dismissed || shownThisVisit) return false;
  if (plan !== "free") return false;
  return true;
}

/** Test hook. */
export function __resetPostDownloadUpgradeForTests() {
  dismissedHere.clear();
  shownHere.clear();
}
