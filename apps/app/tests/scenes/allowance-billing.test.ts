// Generate's allowance finds the workspace's plan under both billing
// providers. New checkouts moved from Polar to Dodo Payments on 26 Dec 2026
// (BILLING_PROVIDER=dodo, lib/billing-provider.ts); existing Polar
// subscriptions stay on Polar. Both webhooks write the same `subscription`
// table, so one path reads them both:
//
//   lib/scenes/allowance.ts getSceneAllowance / unpaidPlan
//   → lib/plans.ts getPaidPlanForScope → getPaidOwnerPlanForOrganization
//     (unpaidPlan also getTrialPlanForScope: a running trial's plan, for
//     the gate's "It starts with your first payment."; never a Pro preview's)
//     (the best plan among the workspace's owners and billing members)
//   → getAiPlan → lib/subscription.ts getMyActiveSubscription (the
//     member's entitled row, either provider) and liftsAiAllowance (not
//     while "trialing")
//   → planForSubscription → lib/pricing.ts planForProductId (Polar's
//     NEXT_PUBLIC_QRDX_* ids and Dodo's DODO_* ids).
//
// Dodo rows here are what the Dodo webhook writes: lib/dodo-webhook.ts
// mapDodoSubscription on a Dodo payload. Real plan, subscription and
// allowance code on the in-memory database; nothing connects anywhere.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  // lib/pricing.ts reads Polar's ids when it loads, Dodo's on each call
  process.env.NEXT_PUBLIC_QRDX_PRO_MONTHLY_PRODUCT_ID = "polar_pro_month";
  process.env.NEXT_PUBLIC_QRDX_PRO_YEARLY_PRODUCT_ID = "polar_pro_year";
  process.env.NEXT_PUBLIC_QRDX_BUSINESS_MONTHLY_PRODUCT_ID = "polar_biz_month";
  process.env.NEXT_PUBLIC_QRDX_BUSINESS_YEARLY_PRODUCT_ID = "polar_biz_year";
  process.env.DODO_PRO_MONTHLY_PRODUCT_ID = "pdt_pro_month";
  process.env.DODO_PRO_YEARLY_PRODUCT_ID = "pdt_pro_year";
  process.env.DODO_BUSINESS_MONTHLY_PRODUCT_ID = "pdt_biz_month";
  process.env.DODO_BUSINESS_YEARLY_PRODUCT_ID = "pdt_biz_year";
});

vi.mock(
  "drizzle-orm",
  async () => (await import("../support/fake-db")).drizzle,
);
vi.mock(
  "@repo/database",
  async () => (await import("../support/fake-db")).repoDatabase,
);
vi.mock(
  "@repo/database/schema",
  async () => (await import("../support/fake-db")).repoDatabase,
);

const { fakeDb } = await import("../support/fake-db");
const { useSceneTable } = await import("./fixtures");
const { mapDodoSubscription } = await import("@/lib/dodo-webhook");
const { getSceneAllowance, unpaidPlan } = await import(
  "@/lib/scenes/allowance"
);
const { SCENE_GENERATE_PER_MONTH } = await import("@/lib/plan-allowances");

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date("2026-12-26T12:00:00Z");
const WORKSPACE = "ws_harbor";
/** The member who opens the scenes page: not a payer, so the plan is the owner's */
const SCOPE = { userId: "u_member", organizationId: WORKSPACE };
const { pro, business } = SCENE_GENERATE_PER_MONTH;

function seedMember(userId: string, role: string) {
  fakeDb.seed("member", [
    { id: `m_${userId}`, userId, organizationId: WORKSPACE, role },
  ]);
}

/** A row as Polar's webhook writes it (provider defaults to polar). */
function seedPolar(userId: string, productId: string, status = "active") {
  fakeDb.seed("subscription", [
    {
      id: `polar_${userId}`,
      userId,
      productId,
      status,
      provider: "polar",
      pastDueSince: null,
      createdAt: new Date("2026-10-01T00:00:00Z"),
    },
  ]);
}

/** A Dodo payload through the Dodo webhook's own mapper, stored as it stores it. */
function seedDodo(
  userId: string,
  productId: string,
  payload: Record<string, unknown> = {},
) {
  const created = new Date(NOW.getTime() - 3 * DAY).toISOString();
  const row = mapDodoSubscription(
    {
      subscription_id: `sub_dodo_${userId}`,
      created_at: created,
      product_id: productId,
      status: "active",
      currency: "USD",
      payment_frequency_interval: "Month",
      previous_billing_date: created,
      next_billing_date: new Date(NOW.getTime() + 27 * DAY).toISOString(),
      trial_period_days: 0,
      customer: { customer_id: `cus_${userId}`, metadata: { user_id: userId } },
      metadata: { user_id: userId },
      ...payload,
    },
    { now: NOW },
  );
  if (!row) throw new Error("The Dodo payload didn't map");
  // A plain copy: the fake table takes rows, not the mapped interface
  fakeDb.seed("subscription", [{ ...row }]);
  return row;
}

const allowanceNow = () => getSceneAllowance(SCOPE, NOW);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  fakeDb.resetAll();
  useSceneTable();
  seedMember("u_member", "member");
});

describe("a Dodo subscriber's plan (new checkouts since 26 Dec)", () => {
  it("Pro on Dodo: Pro's allowance", async () => {
    seedMember("u_owner", "owner");
    const row = seedDodo("u_owner", "pdt_pro_month");
    expect(row).toMatchObject({ provider: "dodo", status: "active" });
    expect(await allowanceNow()).toMatchObject({
      plan: "pro",
      limit: pro,
      remaining: pro,
    });
    expect(await unpaidPlan(SCOPE)).toBeNull();
  });

  it("Business on Dodo, yearly: Business's allowance", async () => {
    seedMember("u_owner", "owner");
    seedDodo("u_owner", "pdt_biz_year", { payment_frequency_interval: "Year" });
    expect(await allowanceNow()).toMatchObject({
      plan: "business",
      limit: business,
      remaining: business,
    });
  });

  it("a billing member who pays on Dodo sets the workspace's plan", async () => {
    seedMember("u_owner", "owner");
    seedMember("u_billing", "billing");
    seedDodo("u_billing", "pdt_biz_month");
    expect(await allowanceNow()).toMatchObject({
      plan: "business",
      limit: business,
    });
  });

  it("a Dodo trial: nothing until the first payment, and the trial's plan for the gate's line", async () => {
    seedMember("u_owner", "owner");
    const created = new Date(NOW.getTime() - 2 * DAY).toISOString();
    const row = seedDodo("u_owner", "pdt_pro_month", {
      created_at: created,
      previous_billing_date: created,
      trial_period_days: 14,
    });
    expect(row.status).toBe("trialing");
    expect(await allowanceNow()).toMatchObject({
      plan: "free",
      limit: 0,
      remaining: 0,
    });
    // GenerateSection shows "It starts with your first payment."
    expect(await unpaidPlan(SCOPE)).toBe("pro");
  });

  it("the same Dodo subscription once its first payment is taken: Pro's allowance", async () => {
    seedMember("u_owner", "owner");
    const created = new Date(NOW.getTime() - 20 * DAY);
    const row = seedDodo("u_owner", "pdt_pro_month", {
      created_at: created.toISOString(),
      previous_billing_date: new Date(
        created.getTime() + 14 * DAY,
      ).toISOString(),
      trial_period_days: 14,
    });
    expect(row.status).toBe("active");
    expect(await allowanceNow()).toMatchObject({ plan: "pro", limit: pro });
    expect(await unpaidPlan(SCOPE)).toBeNull();
  });

  it("a cancelled or on-hold Dodo subscription: Free", async () => {
    seedMember("u_owner", "owner");
    seedMember("u_billing", "billing");
    seedDodo("u_owner", "pdt_biz_month", { status: "cancelled" });
    seedDodo("u_billing", "pdt_pro_month", { status: "on_hold" });
    expect(await allowanceNow()).toMatchObject({ plan: "free", limit: 0 });
  });

  it("without DODO_BUSINESS_*_PRODUCT_ID a Dodo Business subscriber counts as Pro", async () => {
    // lib/plans.ts planForSubscriptionProduct: a product it doesn't know is
    // Pro. Production needs the four DODO_*_PRODUCT_ID variables.
    seedMember("u_owner", "owner");
    seedDodo("u_owner", "pdt_biz_month");
    const kept = process.env.DODO_BUSINESS_MONTHLY_PRODUCT_ID;
    delete process.env.DODO_BUSINESS_MONTHLY_PRODUCT_ID;
    try {
      expect(await allowanceNow()).toMatchObject({ plan: "pro", limit: pro });
    } finally {
      process.env.DODO_BUSINESS_MONTHLY_PRODUCT_ID = kept;
    }
    expect(await allowanceNow()).toMatchObject({ plan: "business" });
  });
});

describe("a Polar subscriber's plan (existing subscriptions)", () => {
  it("Pro on Polar: Pro's allowance", async () => {
    seedMember("u_owner", "owner");
    seedPolar("u_owner", "polar_pro_year");
    expect(await allowanceNow()).toMatchObject({
      plan: "pro",
      limit: pro,
      remaining: pro,
    });
    expect(await unpaidPlan(SCOPE)).toBeNull();
  });

  it("Business on Polar: Business's allowance", async () => {
    seedMember("u_owner", "owner");
    seedPolar("u_owner", "polar_biz_month");
    expect(await allowanceNow()).toMatchObject({
      plan: "business",
      limit: business,
      remaining: business,
    });
  });

  it("a Polar trial: nothing until the first payment, and the trial's plan for the gate's line", async () => {
    seedMember("u_owner", "owner");
    seedPolar("u_owner", "polar_pro_month", "trialing");
    expect(await allowanceNow()).toMatchObject({ plan: "free", limit: 0 });
    expect(await unpaidPlan(SCOPE)).toBe("pro");
  });
});

describe("Free, and both providers in one workspace", () => {
  it("a Free workspace: nothing, and no trial line", async () => {
    seedMember("u_owner", "owner");
    expect(await allowanceNow()).toMatchObject({
      plan: "free",
      limit: 0,
      remaining: 0,
    });
    expect(await unpaidPlan(SCOPE)).toBeNull();
  });

  it("a Pro preview: nothing, and no trial line (no payment is coming)", async () => {
    seedMember("u_owner", "owner");
    fakeDb.seed("proPreview", [
      {
        userId: "u_owner",
        startedAt: new Date(NOW.getTime() - 2 * DAY),
        endsAt: new Date(NOW.getTime() + 12 * DAY),
        source: "limit_dialog",
      },
    ]);
    expect(await allowanceNow()).toMatchObject({ plan: "free", limit: 0 });
    expect(await unpaidPlan(SCOPE)).toBeNull();
  });

  it("an owner on Polar Pro and a billing member on Dodo Business: the better plan", async () => {
    seedMember("u_owner", "owner");
    seedMember("u_billing", "billing");
    seedPolar("u_owner", "polar_pro_month");
    seedDodo("u_billing", "pdt_biz_year");
    expect(await allowanceNow()).toMatchObject({
      plan: "business",
      limit: business,
    });
  });

  it("a plain member's own subscription doesn't count for the workspace", async () => {
    seedMember("u_owner", "owner");
    seedDodo("u_member", "pdt_biz_month");
    expect(await allowanceNow()).toMatchObject({ plan: "free", limit: 0 });
  });
});
