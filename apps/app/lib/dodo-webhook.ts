// Maps a Dodo Payments subscription webhook onto the `subscription` row
// Polar's webhook already writes, so plans, grace, emails and freeze keep
// reading one table. Pure: no database, no SDK.

const DAY_MS = 24 * 60 * 60 * 1000;

export const DODO_SUBSCRIPTION_EVENTS = [
  "subscription.active",
  "subscription.updated",
  "subscription.renewed",
  "subscription.plan_changed",
  "subscription.past_due",
  "subscription.on_hold",
  "subscription.cancelled",
  "subscription.expired",
  "subscription.failed",
  "subscription.paused",
  "subscription.unpaused",
  "subscription.update_payment_method",
] as const;

export type DodoSubscriptionEvent = (typeof DODO_SUBSCRIPTION_EVENTS)[number];

const EVENT_SET: ReadonlySet<string> = new Set(DODO_SUBSCRIPTION_EVENTS);

export function isDodoSubscriptionEvent(
  type: string | null | undefined,
): type is DodoSubscriptionEvent {
  return typeof type === "string" && EVENT_SET.has(type);
}

export interface DodoCustomerLike {
  customer_id?: string | null;
  email?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface DodoSubscriptionLike {
  subscription_id?: string | null;
  created_at?: string | Date | null;
  product_id?: string | null;
  status?: string | null;
  currency?: string | null;
  recurring_pre_tax_amount?: number | null;
  payment_frequency_interval?: string | null;
  previous_billing_date?: string | Date | null;
  next_billing_date?: string | Date | null;
  cancel_at_next_billing_date?: boolean | null;
  cancelled_at?: string | Date | null;
  expires_at?: string | Date | null;
  trial_period_days?: number | null;
  discount_id?: string | null;
  metadata?: Record<string, unknown> | null;
  customer?: DodoCustomerLike | null;
  cancellation_feedback?: string | null;
  cancellation_comment?: string | null;
}

export interface MappedDodoSubscription {
  id: string;
  createdAt: Date;
  modifiedAt: Date;
  amount: number;
  currency: string;
  recurringInterval: string;
  status: string;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
  canceledAt: Date | null;
  startedAt: Date;
  endsAt: Date | null;
  endedAt: Date | null;
  customerId: string;
  productId: string;
  discountId: string | null;
  checkoutId: string;
  customerCancellationReason: string | null;
  customerCancellationComment: string | null;
  metadata: string | null;
  customFieldData: string | null;
  userId: string | null;
  pastDueSince: Date | null;
  provider: "dodo";
}

export function parseDate(
  value: string | Date | null | undefined,
): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function metadataString(
  metadata: Record<string, unknown> | null | undefined,
  key: string,
): string | null {
  const value = metadata?.[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function intervalOf(value: string | null | undefined): string {
  const raw = value?.trim().toLowerCase() ?? "";
  if (raw === "year" || raw === "yearly") return "year";
  if (raw === "month" || raw === "monthly") return "month";
  return raw || "month";
}

function trialEndsAt(data: DodoSubscriptionLike, createdAt: Date): Date | null {
  const days = data.trial_period_days ?? 0;
  if (!(days > 0)) return null;
  return new Date(createdAt.getTime() + days * DAY_MS);
}

/**
 * Dodo keeps a trial as status "active" with trial_period_days > 0 until the
 * first charge. QRdx stores that as "trialing" so AI stays on Free's
 * allowance until payment (lib/subscription.ts liftsAiAllowance).
 */
export function mapDodoStatus(
  data: DodoSubscriptionLike,
  now: Date = new Date(),
): string {
  const status = data.status?.trim() ?? "";
  if (status === "cancelled") return "canceled";
  if (status === "on_hold") return "unpaid";
  if (status === "pending") return "incomplete";
  if (status === "failed") return "incomplete_expired";
  if (status === "expired") return "canceled";
  if (status === "paused") return "paused";
  if (status === "past_due") return "past_due";
  if (status !== "active") return status || "incomplete";

  const createdAt = parseDate(data.created_at) ?? now;
  const trialEnd = trialEndsAt(data, createdAt);
  if (!trialEnd) return "active";
  const previous = parseDate(data.previous_billing_date);
  const charged =
    previous !== null && previous.getTime() > createdAt.getTime() + DAY_MS;
  if (!charged && now.getTime() < trialEnd.getTime()) return "trialing";
  return "active";
}

/** The QRdx user account this subscription belongs to. Never a workspace id. */
function userIdOf(data: DodoSubscriptionLike): string | null {
  return (
    metadataString(data.metadata, "user_id") ??
    metadataString(data.customer?.metadata, "user_id")
  );
}

function checkoutIdOf(data: DodoSubscriptionLike): string {
  return (
    metadataString(data.metadata, "checkout_session_id") ??
    metadataString(data.metadata, "checkout_id") ??
    ""
  );
}

/**
 * One Dodo subscription snapshot as the `subscription` table stores it.
 * Null when the payload has no subscription id, customer or product.
 */
export function mapDodoSubscription(
  data: DodoSubscriptionLike | null | undefined,
  options: {
    now?: Date;
    before?: { status: string; pastDueSince: Date | null } | null;
    eventAt?: string | Date | null;
  } = {},
): MappedDodoSubscription | null {
  if (!data?.subscription_id || !data.product_id) return null;
  const customerId = data.customer?.customer_id;
  if (!customerId) return null;

  const now = options.now ?? new Date();
  const createdAt = parseDate(data.created_at) ?? now;
  const modifiedAt = parseDate(options.eventAt) ?? now;
  const status = mapDodoStatus(data, now);
  const trialEnd = status === "trialing" ? trialEndsAt(data, createdAt) : null;
  const periodStart = parseDate(data.previous_billing_date) ?? createdAt;
  const periodEnd = trialEnd ?? parseDate(data.next_billing_date) ?? createdAt;
  const canceledAt = parseDate(data.cancelled_at);
  const expiresAt = parseDate(data.expires_at);
  const ended =
    status === "canceled" ||
    data.status === "expired" ||
    data.status === "failed";

  const pastDueSince =
    status !== "past_due"
      ? null
      : options.before?.status === "past_due"
        ? options.before.pastDueSince
        : modifiedAt;

  return {
    id: data.subscription_id,
    createdAt,
    modifiedAt,
    amount: data.recurring_pre_tax_amount ?? 0,
    currency: (data.currency ?? "USD").toLowerCase(),
    recurringInterval: intervalOf(data.payment_frequency_interval),
    status,
    currentPeriodStart: periodStart,
    currentPeriodEnd: periodEnd,
    cancelAtPeriodEnd: Boolean(data.cancel_at_next_billing_date),
    canceledAt,
    startedAt: createdAt,
    endsAt: expiresAt,
    endedAt: ended ? (canceledAt ?? expiresAt ?? modifiedAt) : null,
    customerId,
    productId: data.product_id,
    discountId: data.discount_id ?? null,
    checkoutId: checkoutIdOf(data),
    customerCancellationReason: data.cancellation_feedback ?? null,
    customerCancellationComment: data.cancellation_comment ?? null,
    metadata: data.metadata ? JSON.stringify(data.metadata) : null,
    customFieldData: null,
    userId: userIdOf(data),
    pastDueSince,
    provider: "dodo",
  };
}

/** Polar webhook event names the analytics helper already understands. */
export function polarAnalyticsType(
  dodoType: string,
  mappedStatus: string,
): string | null {
  if (dodoType === "subscription.active" && mappedStatus !== "trialing") {
    return "subscription.active";
  }
  if (dodoType === "subscription.renewed") return "subscription.active";
  if (dodoType === "subscription.cancelled") return "subscription.canceled";
  return null;
}
