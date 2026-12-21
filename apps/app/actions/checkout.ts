"use server";

import { isIP } from "node:net";
import { PRO_PREVIEW_DAYS } from "@repo/config";
import { createRateLimiter, slidingWindow } from "@repo/rate-limit";
import type { CountryCode } from "dodopayments/resources/misc";
import { headers } from "next/headers";
import { z } from "zod";
import { recordCheckout } from "@/lib/analytics/checkouts";
import { hasAnalyticsConsent } from "@/lib/analytics/server";
import {
  checkoutBillingProvider,
  checkoutProductId,
} from "@/lib/billing-provider";
import {
  type CheckoutSurface,
  parseCheckoutSurface,
} from "@/lib/checkout-surface";
import { dodo } from "@/lib/dodo";
import { getOrCreateDodoCustomer } from "@/lib/dodo-customer";
import { baseUrl } from "@/lib/metadata";
import {
  BILLING_NOT_CONFIGURED_MESSAGE,
  isBillingConfigured,
  polar,
} from "@/lib/polar";
import { isTrialAlreadyRedeemed } from "@/lib/polar-trial";
import type { BillingInterval, PaidPlan } from "@/lib/pricing";
import { getProPreviewState } from "@/lib/pro-preview";
import { checkoutCurrency, countryFromHeaders } from "@/lib/region";
import { getCurrentUser, logError } from "@/lib/shared";
import { getMyActiveSubscription } from "@/lib/subscription";
import {
  polarWinter30DiscountId,
  winter30DodoCodes,
} from "@/lib/winter30-checkout";
import type { CheckoutResult } from "@/types/action-results";
import { UnauthorizedError } from "@/types/errors";
import { getOrCreateCustomer } from "./customer";

// The pricing page's paid plan buttons, through POST /api/subscription/checkout
// (app/api/subscription/checkout/route.ts), so any zone on this origin can
// start one. The result type lives in types/action-results.ts.
export type { CheckoutResult } from "@/types/action-results";

const checkoutSchema = z.object({
  plan: z.enum(["pro", "business"]),
  interval: z.enum(["month", "year"]),
  // Strict: anything but a boolean is refused, so a trial button can never
  // fall through to a checkout charged today.
  trial: z.boolean().optional(),
});

const TRIAL_USED =
  "Your account has had a free trial, a Pro preview or a subscription before, so there's no free trial for it. You can still upgrade to Pro.";

/** ISO-3166 alpha-2 the geo header (or the currency fallback) named. */
function dodoBillingCountry(
  visitorCountry: string | null,
  currency: string,
): CountryCode {
  if (visitorCountry && /^[A-Z]{2}$/.test(visitorCountry)) {
    return visitorCountry as CountryCode;
  }
  return currency === "inr" ? "IN" : "US";
}

// Each attempt creates a Polar checkout session.
const checkoutLimiter = createRateLimiter({
  limiter: slidingWindow(10, "10 m"),
});

/**
 * Creates a Polar checkout. If WINTER30's discount id is rejected, retries
 * without it so a missing sale never blocks the list-price checkout.
 */
async function createPolarCheckout(
  body: Parameters<typeof polar.checkouts.create>[0],
): Promise<{ id: string; url: string }> {
  try {
    return await polar.checkouts.create(body);
  } catch (error) {
    if (!body.discount_id) throw error;
    logError(error as Error, {
      action: "createCheckout",
      discount: "WINTER30",
    });
    const { discount_id: _discountId, ...withoutDiscount } = body;
    return await polar.checkouts.create(withoutDiscount);
  }
}

/**
 * Creates a Dodo checkout. If WINTER30 isn't set up there, retries without
 * the code so a missing sale never blocks the list-price checkout.
 */
async function createDodoSession(
  body: Parameters<typeof dodo.checkoutSessions.create>[0],
): Promise<{ session_id: string; checkout_url?: string | null }> {
  try {
    return await dodo.checkoutSessions.create(body);
  } catch (error) {
    if (!body.discount_codes?.length) throw error;
    logError(error as Error, {
      action: "createCheckout",
      provider: "dodo",
      discount: "WINTER30",
    });
    const { discount_codes: _discountCodes, ...withoutDiscount } = body;
    return await dodo.checkoutSessions.create(withoutDiscount);
  }
}

/** The visitor's IP address as the host reports it, or undefined. */
function visitorIp(requestHeaders: Pick<Headers, "get">): string | undefined {
  const ip =
    requestHeaders.get("x-real-ip")?.trim() ||
    requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim();
  return ip && isIP(ip) ? ip : undefined;
}

/**
 * A Polar checkout for `plan`, paid from today, or with `trial` Pro's free
 * trial (owner decision, 13 Dec 2026): Polar takes a card, charges nothing
 * for PRO_PREVIEW_DAYS days, then charges the plan's price unless it's
 * cancelled before. Only Pro has one, and only for someone who never had a
 * subscription (any status) or a Pro preview, which this checks with the
 * preview's own reads (lib/pro-preview.ts getProPreviewState). Anyone else
 * is refused (trial_used), never sent to a paid checkout from a free-trial
 * button, and so is a customer Polar's "Prevent trial abuse" setting
 * recognises (TrialAlreadyRedeemed). The no-card Pro preview starts again
 * since 17 Dec 2026, only at the dynamic-code limit (POST /api/pro-preview):
 * someone who took it there, running or over, gets no trial here.
 */
export async function createCheckout(input: {
  plan: PaidPlan;
  interval: BillingInterval;
  /** The button or page that started it (lib/checkout-surface.ts) */
  surface?: CheckoutSurface;
  /** Pro's free trial ("Try Pro free"); absent for a checkout paid today */
  trial?: true;
}): Promise<CheckoutResult> {
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) {
    return { error: "Choose a plan and billing period.", reason: "invalid" };
  }
  const { plan, interval } = parsed.data;
  const trial = parsed.data.trial === true;
  if (trial && plan !== "pro") {
    return { error: "Only Pro has a free trial.", reason: "invalid" };
  }
  // Never the client's free text: a name off the list is "unknown", and
  // checkout goes ahead either way.
  const surface = parseCheckoutSurface(input.surface);

  // The same product for every region: each one has a USD and an INR price
  // (and a EUR one once euro prices are on). Dodo products carry those
  // prices too; BILLING_PROVIDER picks which catalogue checkout sells.
  const productId = checkoutProductId(plan, interval);
  if (!(isBillingConfigured && productId)) {
    return { error: BILLING_NOT_CONFIGURED_MESSAGE, reason: "unavailable" };
  }

  try {
    const user = await getCurrentUser();

    const { success } = await checkoutLimiter.limit(`checkout:${user.id}`);
    if (!success) {
      return {
        error: "Too many checkout attempts. Please try again in a few minutes.",
        reason: "rate_limited",
      };
    }

    // One subscription per account; upgrades and downgrades go through the
    // billing portal so nobody pays twice.
    if (await getMyActiveSubscription(user.id)) {
      return {
        error:
          "You already have a subscription. Change your plan in the billing portal.",
        reason: "subscribed",
      };
    }

    // The preview's rule: no subscription row of any status, no preview.
    if (trial) {
      const state = await getProPreviewState(user.id);
      if (state.status === "unavailable") {
        return {
          error: "The free trial isn't offered here.",
          reason: "unavailable",
        };
      }
      if (state.status !== "eligible") {
        return { error: TRIAL_USED, reason: "trial_used" };
      }
    }

    const requestHeaders = await headers();
    const metadata = {
      plan,
      interval,
      // Which button or page led here; the webhook stores it
      // (subscription.metadata).
      surface,
      // A trial's subscription says so, with no schema change.
      ...(trial ? { trial: "1" } : {}),
      // Lets the webhook attribute subscription_activated to this user in
      // PostHog; without analytics consent it is an anonymous count.
      ...((await hasAnalyticsConsent()) ? { analytics_consent: "1" } : {}),
    };
    // And the currency the pricing page showed for their country
    // (lib/region.ts), which the provider then charges.
    const currency = checkoutCurrency(requestHeaders);

    if (checkoutBillingProvider() === "dodo") {
      const customer = await getOrCreateDodoCustomer(user);
      if (!customer) {
        return { error: "Failed to create checkout", reason: "failed" };
      }
      // Our id, stored on the checkout row and in Dodo metadata, so the
      // webhook can write subscription.checkout_id to the same value.
      const checkoutSessionId = crypto.randomUUID();
      const billingCurrency = currency.toUpperCase() as "USD" | "INR" | "EUR";
      // Dodo would otherwise pick currency from this server's IP. Pass the
      // visitor's country (geo header) and the currency the pricing page
      // showed. One product id per plan carries USD, INR and EUR prices.
      const billingCountry = dodoBillingCountry(
        countryFromHeaders(requestHeaders),
        currency,
      );
      let session: { session_id: string; checkout_url?: string | null };
      let charged: string | undefined = currency;
      const dodoCodes = winter30DodoCodes();
      const dodoSession = {
        product_cart: [{ product_id: productId, quantity: 1 }],
        customer: { customer_id: customer.customer_id },
        // Dodo has no Polar-style customer external_id. The user account
        // id travels in metadata so the webhook writes subscription.user_id.
        metadata: {
          ...metadata,
          user_id: user.id,
          checkout_session_id: checkoutSessionId,
        },
        return_url: `${baseUrl.origin}/success`,
        billing_currency: billingCurrency,
        billing_address: { country: billingCountry },
        // Product-level trial is 0 days. Only a Pro trial checkout asks
        // for 14; every other checkout sends 0 so a product default
        // cannot start a trial.
        subscription_data: {
          trial_period_days: trial ? PRO_PREVIEW_DAYS : 0,
        },
        ...(dodoCodes ? { discount_codes: dodoCodes } : {}),
      };
      try {
        session = await createDodoSession(dodoSession);
      } catch (error) {
        if (currency === "usd") throw error;
        logError(error as Error, {
          action: "createCheckout",
          plan,
          interval,
          currency,
          provider: "dodo",
        });
        session = await createDodoSession({
          ...dodoSession,
          billing_currency: "USD",
        });
        charged = "usd";
      }
      if (!session.checkout_url) {
        return { error: "Failed to create checkout", reason: "failed" };
      }
      recordCheckout({
        id: checkoutSessionId,
        userId: user.id,
        plan,
        interval,
        surface,
        currency: charged,
        provider: "dodo",
      });
      return { url: session.checkout_url };
    }

    const customer = await getOrCreateCustomer(user);
    const session = {
      products: [productId],
      customer_id: customer?.id,
      // Polar reads the country (billing country, tax and currency) from the
      // IP address that creates the session, which is this server's. So pass
      // the visitor's IP.
      customer_ip_address: visitorIp(requestHeaders),
      metadata,
      success_url: `${baseUrl.origin}/success?checkout_id={CHECKOUT_ID}`,
      return_url: `${baseUrl.origin}/pricing`,
      // Set on the checkout, it overrides any trial on the product. Polar
      // takes a card for it either way: never trial_payment_setup_required.
      ...(trial && {
        trial_interval: "day" as const,
        trial_interval_count: PRO_PREVIEW_DAYS,
      }),
    };
    let checkout: { id: string; url: string };
    let charged: string | undefined = currency;
    const discountId = await polarWinter30DiscountId();
    const polarSession = discountId
      ? { ...session, discount_id: discountId }
      : session;
    try {
      checkout = await createPolarCheckout({ ...polarSession, currency });
    } catch (error) {
      if (currency === "usd" || isTrialAlreadyRedeemed(error)) throw error;
      // A product without a price in that currency (a self-hosted setup, or
      // the EUR flag set before the EUR prices exist): don't lose the sale.
      // Polar falls back to the default currency and its checkout shows the
      // amount before anyone pays.
      logError(error as Error, {
        action: "createCheckout",
        plan,
        interval,
        currency,
      });
      checkout = await createPolarCheckout(polarSession);
      charged = undefined;
    }

    // Who opened which checkout, from where (lib/analytics/checkouts.ts),
    // written after the response.
    recordCheckout({
      id: checkout.id,
      userId: user.id,
      plan,
      interval,
      surface,
      currency: charged,
      provider: "polar",
    });
    return { url: checkout.url };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return { error: "Sign in to upgrade.", reason: "sign_in" };
    }
    if (trial && isTrialAlreadyRedeemed(error)) {
      return { error: TRIAL_USED, reason: "trial_used" };
    }
    logError(error as Error, {
      action: "createCheckout",
      plan,
      interval,
      ...(trial && { trial }),
    });
    return { error: "Failed to create checkout", reason: "failed" };
  }
}
