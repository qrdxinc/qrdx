// Turns Dodo payment, refund and dispute webhooks into the Polar-shaped events
// the affiliate commission code already handles (lib/affiliates/commissions.ts).

import type {
  AffiliateWebhookEvent,
  PolarOrderLike,
  PolarRefundLike,
} from "@/lib/affiliates/commissions";

interface DodoPaymentLike {
  payment_id?: string | null;
  created_at?: string | Date | null;
  updated_at?: string | Date | null;
  status?: string | null;
  total_amount?: number | null;
  tax?: number | null;
  currency?: string | null;
  customer?: {
    customer_id?: string | null;
    email?: string | null;
    metadata?: Record<string, unknown> | null;
  } | null;
  metadata?: Record<string, unknown> | null;
}

interface DodoRefundLike {
  refund_id?: string | null;
  payment_id?: string | null;
  created_at?: string | Date | null;
  status?: string | null;
  amount?: number | null;
  customer?: { customer_id?: string | null } | null;
  reason?: string | null;
}

interface DodoDisputeLike {
  dispute_id?: string | null;
  payment_id?: string | null;
  created_at?: string | Date | null;
  dispute_status?: string | null;
  customer?: { customer_id?: string | null } | null;
}

/**
 * The disputes that send the money back to the customer: lost (Visa's rapid
 * resolution included), accepted (also when nobody answers in time) and
 * expired. An open, challenged, cancelled or won dispute changes nothing.
 */
const LOST_DISPUTE_EVENTS = new Set([
  "dispute.lost",
  "dispute.accepted",
  "dispute.expired",
]);

function userIdFrom(
  metadata: Record<string, unknown> | null | undefined,
): string | null {
  const value = metadata?.user_id;
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function asOrder(payment: DodoPaymentLike): PolarOrderLike | null {
  if (!(payment.payment_id && payment.currency)) return null;
  const tax = payment.tax ?? 0;
  const total = payment.total_amount ?? 0;
  const net = Math.max(0, total - tax);
  return {
    id: payment.payment_id,
    created_at: payment.created_at,
    modified_at: payment.updated_at,
    status: payment.status ?? undefined,
    paid: payment.status === "succeeded",
    net_amount: net,
    tax_amount: tax,
    due_amount: total,
    refunded_amount: 0,
    currency: payment.currency,
    customer_id: payment.customer?.customer_id ?? null,
    customer: {
      external_id:
        userIdFrom(payment.metadata) ?? userIdFrom(payment.customer?.metadata),
      email: payment.customer?.email ?? null,
    },
  };
}

function asRefund(refund: DodoRefundLike): PolarRefundLike | null {
  if (!(refund.refund_id && refund.payment_id)) return null;
  return {
    id: refund.refund_id,
    created_at: refund.created_at,
    status: refund.status ?? undefined,
    amount: refund.amount ?? 0,
    order_id: refund.payment_id,
    customer_id: refund.customer?.customer_id ?? null,
    reason: refund.reason ?? null,
  };
}

/**
 * A lost dispute as the refund it amounts to, dated when the customer opened
 * it: the bank can take longer to decide than the commission's hold. Dodo's
 * amount is a string without a documented unit, and only "more than zero"
 * matters here, so the refund carries a fixed 1.
 */
function asChargeback(dispute: DodoDisputeLike): PolarRefundLike | null {
  if (!(dispute.dispute_id && dispute.payment_id)) return null;
  return {
    id: dispute.dispute_id,
    created_at: dispute.created_at,
    status: "succeeded",
    amount: 1,
    order_id: dispute.payment_id,
    customer_id: dispute.customer?.customer_id ?? null,
    dispute: { id: dispute.dispute_id, status: dispute.dispute_status ?? null },
  };
}

/**
 * A Polar-shaped affiliate event, or null when this Dodo event earns none.
 */
export function dodoAffiliateEvent(payload: {
  type?: string;
  timestamp?: string | Date | null;
  data?: unknown;
}): AffiliateWebhookEvent | null {
  const type = payload?.type;
  if (type === "payment.succeeded") {
    const order = asOrder((payload.data ?? {}) as DodoPaymentLike);
    if (!order) return null;
    return { type: "order.paid", timestamp: payload.timestamp, data: order };
  }
  if (type === "refund.succeeded") {
    const refund = asRefund((payload.data ?? {}) as DodoRefundLike);
    if (!refund) return null;
    return {
      type: "refund.created",
      timestamp: payload.timestamp,
      data: refund,
    };
  }
  if (type && LOST_DISPUTE_EVENTS.has(type)) {
    const chargeback = asChargeback((payload.data ?? {}) as DodoDisputeLike);
    if (!chargeback) return null;
    return {
      type: "refund.created",
      timestamp: payload.timestamp,
      data: chargeback,
    };
  }
  return null;
}
