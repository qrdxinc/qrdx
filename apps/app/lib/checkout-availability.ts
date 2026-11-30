import "server-only";

import type { CheckoutOpen } from "@/app/(app)/settings/usage/_lib/meters";
import { env } from "@/env";
import { isBillingConfigured } from "@/lib/polar";
import { BILLING_INTERVALS, type PaidPlan, PRICING } from "@/lib/pricing";

/**
 * Paid plans checkout can sell on this deployment right now: Polar is
 * configured and the plan has a product for at least one billing period.
 * The pricing page (the marketing site's) shows "Coming soon" for the
 * others, so in-app upgrade buttons leave them out too.
 */
export function getCheckoutOpen(): CheckoutOpen {
  const open = (plan: PaidPlan) =>
    isBillingConfigured &&
    BILLING_INTERVALS.some((interval) =>
      Boolean(PRICING[plan][interval].productId),
    );
  return { pro: open("pro"), business: open("business") };
}

/**
 * Whether upgrade links to /pricing belong here: plans are sold (Polar is
 * configured) and /pricing is this deployment's page (the marketing site
 * serves it once SITE_ORIGIN is set). Without the site, /pricing redirects
 * to qrdx.dev, whose plans aren't sold here, so the links are left out
 * (useAvailability().showsPricing in client components).
 */
export function isPricingLinked(): boolean {
  return isBillingConfigured && Boolean(env.SITE_ORIGIN);
}
