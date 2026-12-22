// Checkout charges the currency the pricing page shows for the visitor's
// country. Polar reads the country from the IP address that creates the
// session (this server's), so the action passes the visitor's IP and the
// currency from the geo header, never from the display switch. Each
// checkout Polar creates is recorded (lib/analytics/checkouts.ts) with who,
// the plan, the period, the surface and the currency. Polar is faked;
// nothing is created.
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => {
  process.env.NEXT_PUBLIC_QRDX_PRO_MONTHLY_PRODUCT_ID = "prod_pro_month";
  process.env.NEXT_PUBLIC_QRDX_PRO_YEARLY_PRODUCT_ID = "prod_pro_year";
  return {
    headers: new Headers(),
    created: [] as Record<string, unknown>[],
    /** Currencies the fake products have no price in */
    missing: [] as string[],
    errors: [] as Record<string, unknown>[],
    recorded: [] as Record<string, unknown>[],
    polarDown: false,
    rateLimited: false,
    subscribed: false,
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
    checkouts: {
      create: async (body: Record<string, unknown>) => {
        if (state.polarDown) throw new Error("Polar is down");
        if (state.missing.includes(String(body.currency))) {
          throw new Error(`No ${String(body.currency)} price`);
        }
        state.created.push(body);
        return {
          id: `chk_${state.created.length}`,
          url: "https://checkout.example/session",
        };
      },
    },
  },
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
  getMyActiveSubscription: async () =>
    state.subscribed ? { id: "sub_1" } : null,
}));
vi.mock("@/lib/shared", () => ({
  logError: (_error: Error, context: Record<string, unknown>) => {
    state.errors.push(context);
  },
  getCurrentUser: async () => ({ id: "u_ana", email: "ana@example.com" }),
}));
vi.mock("@repo/rate-limit", () => ({
  slidingWindow: () => ({}),
  createRateLimiter: () => ({
    limit: async () => ({ success: !state.rateLimited }),
  }),
}));

const { createCheckout } = await import("@/actions/checkout");

beforeEach(() => {
  state.created = [];
  state.missing = [];
  state.errors = [];
  state.recorded = [];
  state.polarDown = false;
  state.rateLimited = false;
  state.subscribed = false;
});

const checkoutFrom = async (values: Record<string, string>) => {
  state.headers = new Headers(values);
  expect(await createCheckout({ plan: "pro", interval: "year" })).toEqual({
    url: "https://checkout.example/session",
  });
  return state.created.at(-1);
};

describe("createCheckout", () => {
  it("charges rupees in India and passes the visitor's IP", async () => {
    expect(
      await checkoutFrom({
        "x-vercel-ip-country": "IN",
        "x-real-ip": "203.0.113.7",
      }),
    ).toMatchObject({
      products: ["prod_pro_year"],
      customer_id: "cus_1",
      customer_ip_address: "203.0.113.7",
      currency: "inr",
    });
  });

  it("charges US dollars elsewhere, and in the EU until euro prices are on", async () => {
    expect(
      await checkoutFrom({
        "x-vercel-ip-country": "US",
        "x-forwarded-for": "198.51.100.4, 10.0.0.1",
      }),
    ).toMatchObject({ customer_ip_address: "198.51.100.4", currency: "usd" });
    expect(await checkoutFrom({ "x-vercel-ip-country": "DE" })).toMatchObject({
      currency: "usd",
    });
  });

  it("ignores the display switch and anything that isn't an IP address", async () => {
    const body = await checkoutFrom({
      "x-vercel-ip-country": "US",
      cookie: "qrdx_currency=inr",
      "x-real-ip": "not-an-ip",
    });
    expect(body).toMatchObject({ currency: "usd" });
    expect(body?.customer_ip_address).toBeUndefined();
  });

  it("falls back to Polar's default currency when a price is missing", async () => {
    state.missing = ["inr"];
    const body = await checkoutFrom({ "x-vercel-ip-country": "IN" });
    expect(body?.currency).toBeUndefined();
    expect(state.errors).toEqual([
      {
        action: "createCheckout",
        plan: "pro",
        interval: "year",
        currency: "inr",
      },
    ]);
  });
});

describe("the checkout record", () => {
  it("records each checkout Polar creates: who, plan, period, surface, currency", async () => {
    state.headers = new Headers({ "x-vercel-ip-country": "IN" });
    expect(
      await createCheckout({
        plan: "pro",
        interval: "month",
        surface: "limit_dialog",
      }),
    ).toEqual({ url: "https://checkout.example/session" });
    expect(state.recorded).toEqual([
      {
        id: "chk_1",
        userId: "u_ana",
        plan: "pro",
        interval: "month",
        surface: "limit_dialog",
        currency: "inr",
        provider: "polar",
      },
    ]);
  });

  it("an off-list surface is unknown; a fallback to Polar's currency records none", async () => {
    state.missing = ["inr"];
    state.headers = new Headers({ "x-vercel-ip-country": "IN" });
    await createCheckout({
      plan: "pro",
      interval: "year",
      surface: "somewhere" as never,
    });
    expect(state.recorded).toEqual([
      expect.objectContaining({ surface: "unknown", currency: undefined }),
    ]);
  });

  it("records nothing when no checkout was created", async () => {
    state.headers = new Headers({ "x-vercel-ip-country": "US" });
    state.rateLimited = true;
    expect(await createCheckout({ plan: "pro", interval: "year" })).toEqual(
      expect.objectContaining({ reason: "rate_limited" }),
    );
    state.rateLimited = false;
    state.subscribed = true;
    expect(await createCheckout({ plan: "pro", interval: "year" })).toEqual(
      expect.objectContaining({ reason: "subscribed" }),
    );
    state.subscribed = false;
    state.polarDown = true;
    expect(await createCheckout({ plan: "pro", interval: "year" })).toEqual(
      expect.objectContaining({ reason: "failed" }),
    );
    expect(state.recorded).toEqual([]);
  });
});
