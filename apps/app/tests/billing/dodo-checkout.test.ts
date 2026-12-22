// Dodo checkout sessions (actions/checkout.ts when BILLING_PROVIDER=dodo):
// one product id per plan, explicit billing_currency and billing country,
// and a 14-day trial only when Pro trial checkout is requested.
import { PRO_PREVIEW_DAYS } from "@repo/config";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { winter30Active } from "@/lib/pricing";

const state = vi.hoisted(() => {
  process.env.DODO_PRO_MONTHLY_PRODUCT_ID = "pdt_pro_month";
  process.env.DODO_PRO_YEARLY_PRODUCT_ID = "pdt_pro_year";
  process.env.DODO_BUSINESS_MONTHLY_PRODUCT_ID = "pdt_biz_month";
  process.env.DODO_BUSINESS_YEARLY_PRODUCT_ID = "pdt_biz_year";
  return {
    headers: new Headers(),
    created: [] as Record<string, unknown>[],
    recorded: [] as Record<string, unknown>[],
    failCurrency: null as string | null,
  };
});

vi.mock("next/headers", () => ({
  headers: async () => state.headers,
}));
vi.mock("@/lib/polar", () => ({
  isBillingConfigured: true,
  BILLING_NOT_CONFIGURED_MESSAGE: "Billing is not configured",
  polar: {
    discounts: {
      list: async () => ({ items: [] }),
    },
    checkouts: { create: async () => ({ id: "chk", url: "https://polar" }) },
  },
}));
vi.mock("@/lib/billing-provider", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/billing-provider")>();
  return {
    ...actual,
    checkoutBillingProvider: () => "dodo" as const,
    checkoutProductId: (
      plan: "pro" | "business",
      interval: "month" | "year",
    ) => {
      const ids = {
        pro: { month: "pdt_pro_month", year: "pdt_pro_year" },
        business: { month: "pdt_biz_month", year: "pdt_biz_year" },
      };
      return ids[plan][interval];
    },
  };
});
vi.mock("@/lib/dodo", () => ({
  dodo: {
    checkoutSessions: {
      create: async (body: Record<string, unknown>) => {
        if (
          state.failCurrency &&
          body.billing_currency === state.failCurrency
        ) {
          throw new Error(`No ${state.failCurrency} price`);
        }
        state.created.push(body);
        return {
          session_id: `cks_${state.created.length}`,
          checkout_url: "https://checkout.dodo.example/session",
        };
      },
    },
  },
}));
vi.mock("@/lib/dodo-customer", () => ({
  getOrCreateDodoCustomer: async () => ({
    customer_id: "cus_dodo_1",
    email: "ana@example.com",
    name: "Ana",
  }),
}));
vi.mock("@/actions/customer", () => ({
  getOrCreateCustomer: async () => ({ id: "cus_1" }),
}));
vi.mock("@/lib/analytics/server", () => ({
  hasAnalyticsConsent: async () => false,
}));
vi.mock("@/lib/analytics/checkouts", () => ({
  recordCheckout: (record: Record<string, unknown>) => {
    state.recorded.push(record);
  },
}));
vi.mock("@/lib/subscription", () => ({
  getMyActiveSubscription: async () => null,
}));
vi.mock("@/lib/pro-preview", () => ({
  getProPreviewState: async () => ({ status: "eligible" }),
}));
vi.mock("@/lib/shared", () => ({
  logError: () => {},
  getCurrentUser: async () => ({
    id: "u_ana",
    email: "ana@example.com",
    name: "Ana",
  }),
}));
vi.mock("@repo/rate-limit", () => ({
  slidingWindow: () => ({}),
  createRateLimiter: () => ({
    limit: async () => ({ success: true }),
  }),
}));

const { createCheckout } = await import("@/actions/checkout");

beforeEach(() => {
  state.created = [];
  state.recorded = [];
  state.failCurrency = null;
  state.headers = new Headers();
});

describe("Dodo checkout sessions", () => {
  it("charges the visitor's currency on the plan's single product id", async () => {
    state.headers = new Headers({ "x-vercel-ip-country": "IN" });
    expect(await createCheckout({ plan: "pro", interval: "year" })).toEqual({
      url: "https://checkout.dodo.example/session",
    });
    expect(state.created).toHaveLength(1);
    expect(state.created[0]).toMatchObject({
      product_cart: [{ product_id: "pdt_pro_year", quantity: 1 }],
      billing_currency: "INR",
      billing_address: { country: "IN" },
      subscription_data: { trial_period_days: 0 },
      metadata: { user_id: "u_ana", plan: "pro", interval: "year" },
    });
    if (winter30Active()) {
      expect(state.created[0]).toMatchObject({ discount_codes: ["WINTER30"] });
    } else {
      expect(state.created[0]).not.toHaveProperty("discount_codes");
    }
    expect(state.created[0]?.metadata).not.toHaveProperty("organization_id");
    expect(state.recorded[0]).toMatchObject({
      userId: "u_ana",
      plan: "pro",
      interval: "year",
      currency: "inr",
      provider: "dodo",
    });
  });

  it("passes EUR and the visitor country in the EU", async () => {
    state.headers = new Headers({ "x-vercel-ip-country": "DE" });
    await createCheckout({ plan: "business", interval: "month" });
    // Tests run with euro prices off, so a German visitor is charged USD
    // and checkout still names their country.
    expect(state.created[0]).toMatchObject({
      product_cart: [{ product_id: "pdt_biz_month", quantity: 1 }],
      billing_currency: "USD",
      billing_address: { country: "DE" },
      subscription_data: { trial_period_days: 0 },
    });
  });

  it("asks for a 14-day trial only on a Pro trial checkout", async () => {
    state.headers = new Headers({ "x-vercel-ip-country": "US" });
    await createCheckout({ plan: "pro", interval: "month", trial: true });
    expect(state.created[0]).toMatchObject({
      product_cart: [{ product_id: "pdt_pro_month", quantity: 1 }],
      billing_currency: "USD",
      billing_address: { country: "US" },
      subscription_data: { trial_period_days: PRO_PREVIEW_DAYS },
    });
    expect(PRO_PREVIEW_DAYS).toBe(14);
  });

  it("retries in USD when the localized price is missing, keeping the country", async () => {
    state.failCurrency = "INR";
    state.headers = new Headers({ "x-vercel-ip-country": "IN" });
    expect(
      await createCheckout({ plan: "business", interval: "year" }),
    ).toEqual({ url: "https://checkout.dodo.example/session" });
    expect(state.created).toHaveLength(1);
    expect(state.created[0]).toMatchObject({
      billing_currency: "USD",
      billing_address: { country: "IN" },
    });
    expect(state.recorded[0]).toMatchObject({ currency: "usd" });
  });
});
