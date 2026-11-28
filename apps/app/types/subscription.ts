import type { Plan, PricingCurrency } from "@/lib/pricing";

export interface SubscriptionCheck extends SubscriptionStatus {
  canProceed: boolean;
  error?: string;
}

export interface SubscriptionStatus {
  isSubscribed: boolean;
  requestsUsed: number;
  requestsRemaining: number;
}

/**
 * The signed-in person's Pro preview (lib/pro-preview.ts), as the browser
 * needs it: whether they may start one now, and when a running one ends.
 */
export interface ProPreviewSummary {
  /** Never had a subscription or a preview, and this deployment sells Pro */
  eligible: boolean;
  /** A preview is running: when it ends (ISO string); else null */
  endsAt: string | null;
}

/** GET /api/subscription: the status, plus the visitor's own plan. */
export interface SubscriptionSummary extends SubscriptionStatus {
  /**
   * From their entitled subscription only (lib/plans.ts getPaidPlan): what
   * /pricing marks as theirs. A Pro preview leaves it at Free, so the
   * buttons to buy Pro stay.
   */
  plan: Plan;
  /**
   * The currency checkout would charge them (lib/region.ts chargedCurrency),
   * for the prices on in-app upgrade buttons.
   */
  currency: PricingCurrency;
  /**
   * Whether their purchase lifts the plan of the workspace the request
   * names (the open tab's, else their default): an owner or billing member.
   * Null when it couldn't be read.
   */
  canUpgradeWorkspace: boolean | null;
  /** Their Pro preview; absent when it couldn't be read */
  proPreview?: ProPreviewSummary;
}
