// What /success says when Polar sends a buyer back with ?checkout_id=: the
// plan is "active" only once the subscription row the webhook writes says
// so; "processing" while it hasn't (Polar's checkout says the buyer paid or
// pressed Pay, or Polar can't be asked); and a plain answer for a checkout
// that wasn't finished, failed, ended or isn't this account's. No server-only
// imports, so every outcome is unit tested directly (the Polar client, the
// rows and the rate limit are passed in).

import type { PaidPlan } from "@/lib/pricing";

/**
 * A trial that is running (status "trialing"): when it ends, and what its
 * subscription charges then (`amount` in minor units, `currency` as Polar
 * names it: 500, "usd").
 */
export interface TrialTerms {
  endsAt: Date;
  amount: number;
  currency: string;
  interval: string;
}

export type CheckoutOutcome =
  /** `trial`: the plan is on as a free trial, charged when it ends */
  | { kind: "active"; plan: PaidPlan; trial?: TrialTerms }
  /** Not active yet: the webhook's row will switch the plan on */
  | { kind: "processing" }
  /** This checkout's subscription exists but no longer grants the plan */
  | { kind: "ended" }
  | { kind: "incomplete" }
  | { kind: "failed" }
  /** No checkout of this account to speak of */
  | { kind: "unknown" }
  | { kind: "signed-out" }
  /** This app couldn't read the person's plan (its database, not Polar) */
  | { kind: "error" };

/** The slice of the Polar SDK this page uses. */
export interface CheckoutClient {
  checkouts: {
    get(id: string): Promise<{
      status: string;
      customer_id: string | null;
      external_customer_id: string | null;
    }>;
  };
  customers: {
    getExternal(externalId: string): Promise<{ id: string }>;
  };
}

/** A `subscription` row of the signed-in person, as the webhook wrote it. */
export interface SubscriptionView {
  id?: string;
  checkoutId: string;
  customerId: string;
  productId: string;
  status: string;
  /** What a trial's terms are read from (the webhook stores the trial's end) */
  amount?: number;
  currency?: string;
  recurringInterval?: string;
  currentPeriodEnd?: Date;
}

/** The row's trial, while it is one and its terms were read. */
function trialOf(row: SubscriptionView): TrialTerms | undefined {
  if (row.status !== "trialing") return undefined;
  const { amount, currency, recurringInterval, currentPeriodEnd } = row;
  if (
    amount === undefined ||
    !currency ||
    !recurringInterval ||
    !currentPeriodEnd ||
    Number.isNaN(currentPeriodEnd.getTime())
  ) {
    return undefined;
  }
  return {
    endsAt: currentPeriodEnd,
    amount,
    currency,
    interval: recurringInterval,
  };
}

/** Statuses that grant the plan, as lib/subscription.ts counts them. */
const ENTITLED = new Set(["active", "trialing"]);

/**
 * A subscription Polar created while the first payment is still going
 * through: not ended, just not active yet.
 */
const STARTING = new Set(["incomplete"]);

const entitled = (row: SubscriptionView) => ENTITLED.has(row.status);

/** Polar checkout ids are UUIDs; anything else is ignored. */
const CHECKOUT_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function checkoutIdFrom(value: unknown): string | null {
  const id = Array.isArray(value) ? value[0] : value;
  return typeof id === "string" && CHECKOUT_ID.test(id) ? id : null;
}

/**
 * What Dodo's return URL says became of the payment (`status`). It never
 * switches a plan on or records a conversion (anyone can type it): only the
 * webhook's row does. It says when there's no use waiting for that row.
 */
export type DodoReturn = "ok" | "failed" | "incomplete";

const DODO_RETURNS: Record<string, DodoReturn> = {
  active: "ok",
  succeeded: "ok",
  trialing: "ok",
  failed: "failed",
  cancelled: "incomplete",
  canceled: "incomplete",
  expired: "incomplete",
};

/** Null when the link has no status, or one this page doesn't know. */
export function dodoReturnFrom(value: unknown): DodoReturn | null {
  const status = Array.isArray(value) ? value[0] : value;
  if (typeof status !== "string") return null;
  const key = status.trim().toLowerCase();
  return Object.hasOwn(DODO_RETURNS, key) ? (DODO_RETURNS[key] ?? null) : null;
}

const statusOf = (error: unknown): number | undefined => {
  const status = (error as { statusCode?: unknown } | null)?.statusCode;
  return typeof status === "number" ? status : undefined;
};

const nameOf = (error: unknown): string =>
  error instanceof Error ? error.name : typeof error;

const isNotFound = (error: unknown) =>
  statusOf(error) === 404 || nameOf(error) === "ResourceNotFound";

export interface ResolveOutcomeOptions {
  checkoutId: string | null;
  /** Dodo's return URL names the subscription (`subscription_id`). */
  dodoSubscriptionId?: string | null;
  /** And what became of the payment (`status`, dodoReturnFrom) */
  dodoReturn?: DodoReturn | null;
  /** Null when signed out */
  userId: string | null;
  /** Null when this deployment has no Polar access token */
  client: CheckoutClient | null;
  /** The person's subscription rows, newest first */
  subscriptions: SubscriptionView[];
  /** The plan a product sells (lib/pricing.ts planForProductId) */
  planOf: (productId: string) => PaidPlan | null;
  /**
   * Whether this visit may ask Polar (the per-person rate limit); false
   * leaves it to the webhook's row. Default: always.
   */
  allowLookup?: () => Promise<boolean>;
  /**
   * A Polar lookup failed: which one (the checkout, or the person's Polar
   * customer), and the error's name and status. Polar errors carry the
   * request, so nothing else is passed.
   */
  onFailure?: (failure: PolarLookupFailure) => void;
}

export interface PolarLookupFailure {
  lookup: "checkout" | "customer";
  error: string;
  status?: number;
}

/** Never throws, except when `allowLookup` does. */
export async function resolveCheckoutOutcome({
  checkoutId,
  dodoSubscriptionId = null,
  dodoReturn = null,
  userId,
  client,
  subscriptions,
  planOf,
  allowLookup = async () => true,
  onFailure,
}: ResolveOutcomeOptions): Promise<CheckoutOutcome> {
  if (!userId) return { kind: "signed-out" };
  // A product this deployment doesn't list counts as Pro (lib/plans.ts).
  const active = (row: SubscriptionView): CheckoutOutcome => {
    const trial = trialOf(row);
    return {
      kind: "active",
      plan: planOf(row.productId) ?? "pro",
      ...(trial && { trial }),
    };
  };
  const current = subscriptions.find(entitled) ?? null;
  // Whatever the link says, a plan that's on is on.
  const otherwise = (outcome: CheckoutOutcome) =>
    current ? active(current) : outcome;

  // Dodo said the payment failed or was called off: no row will switch the
  // plan on, so there's nothing to wait for.
  const refused =
    dodoReturn === "failed" || dodoReturn === "incomplete"
      ? ({ kind: dodoReturn } as const)
      : null;
  if (dodoSubscriptionId) {
    const row = subscriptions.find((item) => item.id === dodoSubscriptionId);
    if (row) {
      if (entitled(row)) return active(row);
      if (refused) return otherwise(refused);
      return otherwise(
        STARTING.has(row.status) ? { kind: "processing" } : { kind: "ended" },
      );
    }
    return otherwise(refused ?? { kind: "processing" });
  }
  if (refused && !checkoutId) return otherwise(refused);
  if (checkoutId) {
    // The webhook has written this checkout's subscription: it's the answer.
    const row = subscriptions.find((item) => item.checkoutId === checkoutId);
    if (row) {
      if (entitled(row)) return active(row);
      return otherwise(
        STARTING.has(row.status) ? { kind: "processing" } : { kind: "ended" },
      );
    }
  }
  if (!(checkoutId && client)) return otherwise({ kind: "unknown" });
  if (!(await allowLookup())) return otherwise({ kind: "processing" });

  let checkout: Awaited<ReturnType<CheckoutClient["checkouts"]["get"]>>;
  try {
    checkout = await client.checkouts.get(checkoutId);
  } catch (error) {
    if (isNotFound(error)) return otherwise({ kind: "unknown" });
    // Any other answer (a token without checkouts:read, Polar down): the
    // webhook's row still switches the plan on, so say only that.
    onFailure?.({
      lookup: "checkout",
      error: nameOf(error),
      status: statusOf(error),
    });
    return otherwise({ kind: "processing" });
  }

  const owner = await ownedBy(
    checkout,
    userId,
    subscriptions,
    client,
    onFailure,
  );
  if (owner === "unknown") return otherwise({ kind: "processing" });
  if (!owner) return otherwise({ kind: "unknown" });
  switch (checkout.status) {
    // "succeeded": paid. "confirmed": the buyer pressed Pay; the payment
    // may still fail. Neither means the plan is on until the row says so.
    case "succeeded":
    case "confirmed":
      return otherwise({ kind: "processing" });
    case "failed":
      return otherwise({ kind: "failed" });
    case "open":
    case "expired":
      return otherwise({ kind: "incomplete" });
    default:
      return otherwise({ kind: "processing" });
  }
}

/**
 * Whether the checkout is the signed-in person's: by the external id on it,
 * else by its Polar customer (createCheckout passes the customer, whose
 * external id is the user id: actions/customer.ts). "unknown" when Polar
 * couldn't be asked.
 */
async function ownedBy(
  checkout: { customer_id: string | null; external_customer_id: string | null },
  userId: string,
  subscriptions: SubscriptionView[],
  client: CheckoutClient,
  onFailure?: (failure: PolarLookupFailure) => void,
): Promise<boolean | "unknown"> {
  if (checkout.external_customer_id === userId) return true;
  const customerId = checkout.customer_id;
  if (!customerId) return false;
  if (subscriptions.some((row) => row.customerId === customerId)) return true;
  try {
    return (await client.customers.getExternal(userId)).id === customerId;
  } catch (error) {
    // No Polar customer for this person: the checkout can't be theirs.
    if (isNotFound(error)) return false;
    onFailure?.({
      lookup: "customer",
      error: nameOf(error),
      status: statusOf(error),
    });
    return "unknown";
  }
}

/**
 * The Google Ads conversion this visit to /success records, if any: only for
 * the subscription the link names (Polar's ?checkout_id= or Dodo's
 * ?subscription_id=), once its row grants the plan. A running trial is a
 * "trial" (no value: nothing is charged yet); an active subscription is a
 * "purchase" with what it charges (`amount` in minor units, as the row holds
 * it). The checkout or subscription id is the transaction id, so a reload or
 * a second visit isn't counted twice. A plan that's on from an earlier
 * subscription, or a link to someone else's checkout, records nothing.
 */
export type SuccessConversion =
  | { kind: "trial"; transactionId: string }
  | {
      kind: "purchase";
      transactionId: string;
      amount?: number;
      currency?: string;
    };

export function successConversionOf({
  checkoutId,
  dodoSubscriptionId = null,
  outcome,
  subscriptions,
}: {
  checkoutId: string | null;
  dodoSubscriptionId?: string | null;
  outcome: CheckoutOutcome;
  subscriptions: SubscriptionView[];
}): SuccessConversion | null {
  if (outcome.kind !== "active") return null;
  const transactionId = dodoSubscriptionId ?? checkoutId;
  if (!transactionId) return null;
  const row = subscriptions.find((item) =>
    dodoSubscriptionId
      ? item.id === dodoSubscriptionId
      : item.checkoutId === checkoutId,
  );
  if (!(row && entitled(row))) return null;
  if (row.status === "trialing") return { kind: "trial", transactionId };
  return {
    kind: "purchase",
    transactionId,
    ...(row.amount !== undefined &&
      row.currency && { amount: row.amount, currency: row.currency }),
  };
}

/**
 * resolveCheckoutOutcome after reading the person's rows with `load`: a
 * failed read is this app's error ("error"), never put down to Polar.
 * Never throws.
 */
export async function resolveVisitOutcome({
  load,
  onLoadError,
  ...options
}: Omit<ResolveOutcomeOptions, "subscriptions"> & {
  load: (userId: string) => Promise<SubscriptionView[]>;
  onLoadError?: (error: unknown) => void;
}): Promise<CheckoutOutcome> {
  if (!options.userId) return { kind: "signed-out" };
  let subscriptions: SubscriptionView[];
  try {
    subscriptions = await load(options.userId);
  } catch (error) {
    onLoadError?.(error);
    return { kind: "error" };
  }
  try {
    return await resolveCheckoutOutcome({ ...options, subscriptions });
  } catch {
    // Only allowLookup can throw: without it, wait for the webhook's row.
    return resolveCheckoutOutcome({
      ...options,
      subscriptions,
      allowLookup: async () => false,
    });
  }
}
