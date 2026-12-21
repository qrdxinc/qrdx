import DodoPayments from "dodopayments";
import { env } from "@/env";
import { isDodoConfigured } from "@/lib/billing-provider";
import { isFeatureAvailable } from "@/lib/feature-availability";

export { isDodoConfigured };

function dodoEnvironment(): "test_mode" | "live_mode" {
  if (env.DODO_PAYMENTS_ENVIRONMENT) return env.DODO_PAYMENTS_ENVIRONMENT;
  return env.NODE_ENV === "production" ? "live_mode" : "test_mode";
}

// Every call is gated on isDodoBillingConfigured / isDodoConfigured, so the
// empty fallback token is never sent.
export const dodo: DodoPayments = new DodoPayments({
  bearerToken: env.DODO_PAYMENTS_API_KEY ?? "",
  webhookKey: env.DODO_PAYMENTS_WEBHOOK_SECRET ?? "",
  environment: dodoEnvironment(),
});

/**
 * New checkouts go through Dodo when BILLING_PROVIDER=dodo and the API key
 * is set (the "billing" feature in @repo/availability). Polar stays
 * configured independently so existing Polar subscriptions keep working.
 */
export const isDodoBillingConfigured =
  isFeatureAvailable("billing") && isDodoConfigured();

export const DODO_BILLING_NOT_CONFIGURED_MESSAGE = "Billing is not configured";
