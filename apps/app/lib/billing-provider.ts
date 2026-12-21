// Which billing provider opens new checkouts, and which product ids that
// provider sells. Existing subscriptions keep the provider stored on their
// row, so Polar and Dodo can run together during the switch.

import { env } from "@/env";
import {
  type BillingInterval,
  dodoProductIdFor,
  type PaidPlan,
  PRICING,
} from "@/lib/pricing";

export type BillingProvider = "polar" | "dodo";

export const BILLING_PROVIDERS: readonly BillingProvider[] = ["polar", "dodo"];

/** New checkouts: BILLING_PROVIDER, or Polar when unset. */
export function checkoutBillingProvider(): BillingProvider {
  return env.BILLING_PROVIDER === "dodo" ? "dodo" : "polar";
}

/** A stored subscription or checkout row's provider; missing means Polar. */
export function storedBillingProvider(
  value: string | null | undefined,
): BillingProvider {
  return value === "dodo" ? "dodo" : "polar";
}

/** Polar's access token is set, so Polar customers and webhooks still work. */
export function isPolarConfigured(): boolean {
  return Boolean(env.POLAR_ACCESS_TOKEN);
}

/** Dodo's API key is set. */
export function isDodoConfigured(): boolean {
  return Boolean(env.DODO_PAYMENTS_API_KEY);
}

/**
 * Product id checkout should sell for `plan`/`interval` on the provider
 * that opens new checkouts. Null when that id isn't configured.
 */
export function checkoutProductId(
  plan: PaidPlan,
  interval: BillingInterval,
): string | null {
  if (checkoutBillingProvider() === "dodo") {
    return dodoProductIdFor(plan, interval);
  }
  return PRICING[plan][interval].productId;
}
