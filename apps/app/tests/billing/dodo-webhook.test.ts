// Dodo subscription snapshots mapped onto the Polar-shaped `subscription`
// row (lib/dodo-webhook.ts), and Dodo payment events turned into the
// affiliate webhook's Polar order shape (lib/dodo-affiliates.ts).
import { describe, expect, it } from "vitest";
import { dodoAffiliateEvent } from "@/lib/dodo-affiliates";
import {
  isDodoSubscriptionEvent,
  mapDodoStatus,
  mapDodoSubscription,
  polarAnalyticsType,
} from "@/lib/dodo-webhook";

const NOW = new Date("2026-12-21T12:00:00Z");

const base = {
  subscription_id: "sub_dodo_1",
  created_at: "2026-12-21T12:00:00Z",
  product_id: "pdt_pro_month",
  status: "active",
  currency: "USD",
  recurring_pre_tax_amount: 500,
  payment_frequency_interval: "Month",
  previous_billing_date: "2026-12-21T12:00:00Z",
  next_billing_date: "2027-01-21T12:00:00Z",
  cancel_at_next_billing_date: false,
  trial_period_days: 0,
  customer: {
    customer_id: "cus_dodo_1",
    email: "ana@example.com",
    metadata: { user_id: "u_ana" },
  },
  metadata: {
    user_id: "u_ana",
    plan: "pro",
    interval: "month",
    checkout_session_id: "cks_1",
  },
};

describe("mapDodoStatus", () => {
  it("maps lifecycle statuses onto the ones plans already read", () => {
    expect(mapDodoStatus({ ...base, status: "active" }, NOW)).toBe("active");
    expect(mapDodoStatus({ ...base, status: "past_due" }, NOW)).toBe(
      "past_due",
    );
    expect(mapDodoStatus({ ...base, status: "on_hold" }, NOW)).toBe("unpaid");
    expect(mapDodoStatus({ ...base, status: "cancelled" }, NOW)).toBe(
      "canceled",
    );
    expect(mapDodoStatus({ ...base, status: "expired" }, NOW)).toBe("canceled");
    expect(mapDodoStatus({ ...base, status: "pending" }, NOW)).toBe(
      "incomplete",
    );
  });

  it("stores a running Dodo trial as trialing", () => {
    expect(
      mapDodoStatus(
        {
          ...base,
          trial_period_days: 14,
          next_billing_date: "2027-01-04T12:00:00Z",
        },
        NOW,
      ),
    ).toBe("trialing");
  });

  it("stores a trial that has been charged as active", () => {
    expect(
      mapDodoStatus(
        {
          ...base,
          trial_period_days: 14,
          previous_billing_date: "2027-01-04T12:00:00Z",
          next_billing_date: "2027-02-04T12:00:00Z",
        },
        new Date("2027-01-04T12:00:00Z"),
      ),
    ).toBe("active");
  });
});

describe("mapDodoSubscription", () => {
  it("writes a Dodo row with provider dodo and Polar-compatible fields", () => {
    const mapped = mapDodoSubscription(base, { now: NOW, eventAt: NOW });
    expect(mapped).toMatchObject({
      id: "sub_dodo_1",
      amount: 500,
      currency: "usd",
      recurringInterval: "month",
      status: "active",
      customerId: "cus_dodo_1",
      productId: "pdt_pro_month",
      checkoutId: "cks_1",
      userId: "u_ana",
      provider: "dodo",
      pastDueSince: null,
    });
  });

  it("keys the row off the user account, never a workspace id", () => {
    const mapped = mapDodoSubscription(
      {
        ...base,
        metadata: {
          user_id: "u_ana",
          organization_id: "org_team",
          workspace_id: "ws_team",
        },
      },
      { now: NOW, eventAt: NOW },
    );
    expect(mapped?.userId).toBe("u_ana");
  });

  it("falls back to the Dodo customer's user_id when checkout metadata is gone", () => {
    const mapped = mapDodoSubscription(
      {
        ...base,
        metadata: { plan: "pro" },
        customer: {
          customer_id: "cus_dodo_1",
          email: "ana@example.com",
          metadata: { user_id: "u_ana" },
        },
      },
      { now: NOW, eventAt: NOW },
    );
    expect(mapped?.userId).toBe("u_ana");
  });

  it("starts the past_due grace on the change, and keeps it while it stays past_due", () => {
    const first = mapDodoSubscription(
      { ...base, status: "past_due" },
      { now: NOW, eventAt: NOW },
    );
    expect(first?.status).toBe("past_due");
    expect(first?.pastDueSince?.toISOString()).toBe(NOW.toISOString());

    const kept = mapDodoSubscription(
      { ...base, status: "past_due" },
      {
        now: new Date("2026-12-22T12:00:00Z"),
        eventAt: "2026-12-22T12:00:00Z",
        before: { status: "past_due", pastDueSince: NOW },
      },
    );
    expect(kept?.pastDueSince?.toISOString()).toBe(NOW.toISOString());
  });

  it("returns null without a subscription id, product or customer", () => {
    expect(mapDodoSubscription({ ...base, subscription_id: "" })).toBeNull();
    expect(mapDodoSubscription({ ...base, product_id: "" })).toBeNull();
    expect(
      mapDodoSubscription({ ...base, customer: { customer_id: "" } }),
    ).toBeNull();
  });
});

describe("Dodo events the webhook handles", () => {
  it("accepts the subscription lifecycle events", () => {
    expect(isDodoSubscriptionEvent("subscription.active")).toBe(true);
    expect(isDodoSubscriptionEvent("subscription.renewed")).toBe(true);
    expect(isDodoSubscriptionEvent("subscription.on_hold")).toBe(true);
    expect(isDodoSubscriptionEvent("payment.succeeded")).toBe(false);
  });

  it("maps analytics onto Polar's event names", () => {
    expect(polarAnalyticsType("subscription.active", "active")).toBe(
      "subscription.active",
    );
    expect(polarAnalyticsType("subscription.active", "trialing")).toBeNull();
    expect(polarAnalyticsType("subscription.renewed", "active")).toBe(
      "subscription.active",
    );
    expect(polarAnalyticsType("subscription.cancelled", "canceled")).toBe(
      "subscription.canceled",
    );
  });
});

describe("dodoAffiliateEvent", () => {
  it("turns a succeeded payment into Polar's order.paid", () => {
    const event = dodoAffiliateEvent({
      type: "payment.succeeded",
      timestamp: NOW,
      data: {
        payment_id: "pay_1",
        status: "succeeded",
        total_amount: 590,
        tax: 90,
        currency: "USD",
        customer: {
          customer_id: "cus_dodo_1",
          email: "ana@example.com",
          metadata: { user_id: "u_ana" },
        },
        metadata: { user_id: "u_ana" },
      },
    });
    expect(event?.type).toBe("order.paid");
    expect(event?.data).toMatchObject({
      id: "pay_1",
      net_amount: 500,
      tax_amount: 90,
      paid: true,
      customer: { external_id: "u_ana" },
    });
  });

  it("turns a succeeded refund into Polar's refund.created", () => {
    const event = dodoAffiliateEvent({
      type: "refund.succeeded",
      data: {
        refund_id: "ref_1",
        payment_id: "pay_1",
        status: "succeeded",
        amount: 500,
        customer: { customer_id: "cus_dodo_1" },
      },
    });
    expect(event?.type).toBe("refund.created");
    expect(event?.data).toMatchObject({
      id: "ref_1",
      order_id: "pay_1",
      amount: 500,
    });
  });

  it.each(["dispute.lost", "dispute.accepted", "dispute.expired"])(
    "turns %s into a chargeback refund dated when it was opened",
    (type) => {
      const event = dodoAffiliateEvent({
        type,
        timestamp: NOW,
        data: {
          dispute_id: "dis_1",
          payment_id: "pay_1",
          amount: "5.90",
          currency: "USD",
          created_at: "2026-12-20T00:00:00Z",
          dispute_status: type.replace(".", "_"),
        },
      });
      expect(event?.type).toBe("refund.created");
      expect(event?.data).toMatchObject({
        id: "dis_1",
        order_id: "pay_1",
        status: "succeeded",
        created_at: "2026-12-20T00:00:00Z",
        amount: expect.any(Number),
        dispute: { id: "dis_1" },
      });
    },
  );

  it.each([
    "dispute.opened",
    "dispute.challenged",
    "dispute.cancelled",
    "dispute.won",
  ])("ignores %s: the money stays with us", (type) => {
    expect(
      dodoAffiliateEvent({
        type,
        data: { dispute_id: "dis_1", payment_id: "pay_1" },
      }),
    ).toBeNull();
  });

  it("ignores a dispute without its payment", () => {
    expect(
      dodoAffiliateEvent({ type: "dispute.lost", data: { dispute_id: "d" } }),
    ).toBeNull();
  });

  it("ignores events that earn no commission", () => {
    expect(dodoAffiliateEvent({ type: "subscription.active" })).toBeNull();
  });
});
