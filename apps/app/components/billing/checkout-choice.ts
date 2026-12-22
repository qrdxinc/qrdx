// What an in-app upgrade button can do for this person (checkout-buttons.tsx).
// Pure and client-safe, so the tests cover every case.

import {
  annualizedMonthlyAmount,
  BILLING_INTERVALS,
  type BillingInterval,
  displayPlanAmount,
  formatPrice,
  type PaidPlan,
  type Plan,
  PRICING,
  type PricingCurrency,
  yearlySavingsPercent,
} from "@/lib/pricing";

export interface CheckoutOption {
  interval: BillingInterval;
  /** List price: "$7", "₹299", "€7"; null until the currency is known */
  price: string | null;
  /** WINTER30 first-cycle price, or null when the sale is off or the currency is unknown */
  salePrice: string | null;
  /**
   * Twelve months of the monthly price, struck through on Yearly: "$84",
   * "₹3,588". Null on monthly, or until the currency is known.
   */
  compareAt: string | null;
  /** Whole percent Yearly saves versus monthly; null on monthly */
  savingsPercent: number | null;
}

export type CheckoutChoice =
  /** Start a Polar checkout for one of these billing periods. */
  | { kind: "checkout"; options: CheckoutOption[] }
  /** Already paying: plan changes happen in the billing portal. */
  | { kind: "portal" }
  /** Nothing to offer here: the caller's own link (or nothing) stays. */
  | { kind: "none" };

/**
 * Whether this person's purchase lifts the plan behind a gate: "yes", "no"
 * (a member of someone else's workspace: its plan is its owners' and
 * billing members'), "waiting" for a fresh answer, or "unknown" (nobody
 * can say: signed out, or the read failed).
 */
export type UpgradeAnswer = "yes" | "no" | "waiting" | "unknown";

/**
 * A gate on the person's own plan is always theirs. For a workspace's: the
 * app shell's answer (the workspace this tab's page names, where its
 * requests go), else the server's, read since the gate opened
 * (freshUpgradeAnswer).
 */
export function payerCanUpgrade({
  payer,
  shell,
  server,
}: {
  payer: "workspace" | "self";
  shell: boolean | null | undefined;
  server: UpgradeAnswer;
}): UpgradeAnswer {
  if (payer === "self") return "yes";
  if (shell === true) return "yes";
  if (shell === false) return "no";
  return server;
}

/**
 * The server's canUpgradeWorkspace, counted only once it was read after
 * `since` (when the gate opened). Another tab may have switched the
 * session's workspace in the meantime, so an answer cached from before
 * proves nothing: until a new one arrives, "waiting". `since` null: not
 * asked ("unknown").
 */
export function freshUpgradeAnswer({
  since,
  dataUpdatedAt,
  errorUpdatedAt,
  fetching,
  answer,
}: {
  since: number | null;
  dataUpdatedAt: number;
  errorUpdatedAt: number;
  fetching: boolean;
  answer: boolean | null | undefined;
}): UpgradeAnswer {
  if (since === null) return "unknown";
  if (fetching) return "waiting";
  if (dataUpdatedAt >= since) {
    if (answer === true) return "yes";
    return answer === false ? "no" : "unknown";
  }
  return errorUpdatedAt >= since ? "unknown" : "waiting";
}

/** The words for a checkout the server refused (nav.checkoutButtons). */
export function checkoutErrorKey(
  reason: string | undefined,
): "subscribed" | "unavailable" | "rateLimited" | "failed" {
  switch (reason) {
    case "subscribed":
      return "subscribed";
    case "unavailable":
      return "unavailable";
    case "rate_limited":
      return "rateLimited";
    default:
      return "failed";
  }
}

function checkoutOption(
  plan: PaidPlan,
  interval: BillingInterval,
  currency: PricingCurrency | null,
  locale: string | undefined,
  now: Date,
): CheckoutOption {
  if (!currency) {
    return {
      interval,
      price: null,
      salePrice: null,
      compareAt: null,
      savingsPercent: null,
    };
  }
  const amounts = displayPlanAmount(plan, interval, currency, now);
  const price = formatPrice(amounts.list, currency, locale);
  const salePrice =
    amounts.sale === null ? null : formatPrice(amounts.sale, currency, locale);
  if (interval !== "year") {
    return {
      interval,
      price,
      salePrice,
      compareAt: null,
      savingsPercent: null,
    };
  }
  return {
    interval,
    price,
    salePrice,
    compareAt: formatPrice(
      annualizedMonthlyAmount(plan, currency),
      currency,
      locale,
    ),
    savingsPercent: yearlySavingsPercent(plan, currency),
  };
}

export function checkoutChoice({
  plan,
  billing,
  signedIn,
  currentPlan,
  currency,
  locale,
  now,
}: {
  /** The plan the button sells */
  plan: PaidPlan;
  /** Polar is set up on this deployment (the "billing" feature) */
  billing: boolean;
  signedIn: boolean;
  /** Their own plan (GET /api/subscription); null while unknown */
  currentPlan: Plan | null;
  /** The currency checkout would charge them; null while unknown */
  currency: PricingCurrency | null;
  locale?: string;
  /** Clock for the WINTER30 window; tests pass a fixed instant */
  now?: Date;
}): CheckoutChoice {
  if (!(billing && signedIn)) return { kind: "none" };
  if (currentPlan === plan || currentPlan === "business") {
    return { kind: "none" };
  }
  if (currentPlan === "pro") return { kind: "portal" };
  // Free, or not known yet (checkout itself refuses a second subscription).
  const at = now ?? new Date();
  const options = BILLING_INTERVALS.filter((interval) =>
    Boolean(PRICING[plan][interval].productId),
  ).map((interval) => checkoutOption(plan, interval, currency, locale, at));
  return options.length > 0 ? { kind: "checkout", options } : { kind: "none" };
}
