// Pro's free trial (owner decision, 13 Dec 2026): "Try Pro free" posts
// { plan: "pro", interval, surface, trial: true } to POST
// /api/subscription/checkout, and createCheckout (actions/checkout.ts) asks
// Polar for a checkout with a 14-day trial (a card taken, nothing charged
// that day) only for someone who never had a subscription row or a Pro
// preview, read with lib/pro-preview.ts's own reads. Everyone else is
// refused (trial_used) and never sent to a checkout charged today, and so
// is a customer Polar recognises (TrialAlreadyRedeemed). Business has no
// trial. A checkout without `trial` is unchanged.
//
// The database is the in-memory fake; Polar, the session, the rate limit
// and the Polar customer are fakes; nothing connects anywhere.
import { PRO_PREVIEW_DAYS } from "@repo/config";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "../support/fake-db";

const state = vi.hoisted(() => {
  process.env.NEXT_PUBLIC_QRDX_PRO_MONTHLY_PRODUCT_ID = "prod_pro_month";
  process.env.NEXT_PUBLIC_QRDX_PRO_YEARLY_PRODUCT_ID = "prod_pro_year";
  process.env.NEXT_PUBLIC_QRDX_BUSINESS_MONTHLY_PRODUCT_ID = "prod_biz_month";
  return {
    requestHeaders: new Headers(),
    user: null as null | { id: string; email: string },
    sellsPro: true,
    /** What Polar was asked for, in order */
    checkouts: [] as Record<string, unknown>[],
    /** Thrown by Polar's checkouts.create instead of answering */
    polarError: null as unknown,
    recorded: [] as Record<string, unknown>[],
  };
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
vi.mock("next/headers", () => ({
  headers: async () => state.requestHeaders,
  cookies: async () => ({ get: () => undefined, getAll: () => [] }),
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
        state.checkouts.push(body);
        if (state.polarError) throw state.polarError;
        return {
          id: `chk_${state.checkouts.length}`,
          url: "https://checkout.example/session",
        };
      },
    },
  },
}));
vi.mock("@/lib/checkout-availability", () => ({
  getCheckoutOpen: () => ({ pro: state.sellsPro, business: state.sellsPro }),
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
vi.mock("@/lib/shared", async () => {
  const { UnauthorizedError } = await import("@/types/errors");
  return {
    logError: () => {},
    getCurrentUser: async () => {
      if (!state.user) throw new UnauthorizedError();
      return state.user;
    },
  };
});
vi.mock("@repo/rate-limit", () => ({
  slidingWindow: () => ({}),
  createRateLimiter: () => ({
    limit: async () => ({
      success: true,
      limit: 10,
      remaining: 9,
      reset: Date.now() + 60_000,
      pending: Promise.resolve(),
    }),
  }),
}));

const { POST } = await import("@/app/api/subscription/checkout/route");
const { isTrialAlreadyRedeemed } = await import("@/lib/polar-trial");
const { PolarClientError } = await import("@polar-sh/sdk");

const SAME_ORIGIN = {
  host: "localhost:3000",
  origin: "http://localhost:3000",
  "sec-fetch-site": "same-origin",
  "content-type": "application/json",
};

/** POSTs `body` as the in-app buttons do; next/headers answers with its headers. */
async function checkout(
  body: unknown,
  headers: Record<string, string> = SAME_ORIGIN,
) {
  const request = new Request(
    "http://localhost:3000/api/subscription/checkout",
    {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    },
  );
  state.requestHeaders = new Headers(request.headers);
  const response = await POST(request);
  return { status: response.status, body: await response.json() };
}

const TRIAL = {
  plan: "pro",
  interval: "month",
  surface: "home_card",
  trial: true,
};
const ANA = { id: "u_ana", email: "ana@example.com" };

/** Polar's answer when "Prevent trial abuse" matches the customer (the SDK's error). */
const trialAlreadyRedeemed = () =>
  new PolarClientError(
    403,
    JSON.stringify({
      error: "TrialAlreadyRedeemed",
      detail: "You have already redeemed a trial.",
    }),
  );

function seedSubscription(userId: string, status: string) {
  fakeDb.seed("subscription", [
    {
      id: `sub_${userId}_${status}`,
      userId,
      status,
      productId: "prod_pro_month",
      pastDueSince: null,
      createdAt: new Date("2026-10-01T00:00:00Z"),
    },
  ]);
}

beforeEach(() => {
  fakeDb.resetAll();
  fakeDb.unique("proPreview", "userId");
  state.user = ANA;
  state.sellsPro = true;
  state.checkouts = [];
  state.polarError = null;
  state.recorded = [];
});

describe("a trial checkout for someone eligible", () => {
  it("asks Polar for Pro with a 14-day trial and marks it in the metadata", async () => {
    const { status, body } = await checkout(TRIAL);
    expect(status).toBe(200);
    expect(body).toEqual({ url: "https://checkout.example/session" });
    expect(state.checkouts).toHaveLength(1);
    expect(state.checkouts[0]).toMatchObject({
      products: ["prod_pro_month"],
      customer_id: "cus_1",
      trial_interval: "day",
      trial_interval_count: PRO_PREVIEW_DAYS,
      metadata: {
        plan: "pro",
        interval: "month",
        surface: "home_card",
        trial: "1",
      },
    });
    expect(PRO_PREVIEW_DAYS).toBe(14);
    // Never card-less (that's trial_payment_setup_required: false).
    expect(state.checkouts[0]).not.toHaveProperty(
      "trial_payment_setup_required",
    );
    // Recorded like any checkout, from its surface.
    expect(state.recorded).toEqual([
      expect.objectContaining({
        userId: "u_ana",
        plan: "pro",
        interval: "month",
        surface: "home_card",
      }),
    ]);
  });

  it("takes the surface's billing period (the pricing toggle's year)", async () => {
    await checkout({ ...TRIAL, interval: "year", surface: "site_pricing" });
    expect(state.checkouts[0]).toMatchObject({
      products: ["prod_pro_year"],
      trial_interval_count: PRO_PREVIEW_DAYS,
      metadata: { interval: "year", surface: "site_pricing", trial: "1" },
    });
  });

  it("a checkout without the flag charges today, as before: no trial fields", async () => {
    for (const body of [
      { plan: "pro", interval: "month", surface: "plan_usage" },
      { plan: "pro", interval: "month", surface: "plan_usage", trial: false },
    ]) {
      state.checkouts = [];
      expect((await checkout(body)).status).toBe(200);
      const sent = state.checkouts[0] as Record<string, unknown>;
      expect(sent).not.toHaveProperty("trial_interval");
      expect(sent).not.toHaveProperty("trial_interval_count");
      expect(sent.metadata).not.toHaveProperty("trial");
    }
  });
});

describe("refusals: never a checkout charged today from a trial button", () => {
  it.each(["active", "trialing"])(
    "someone with a %s subscription: subscribed, as for any checkout",
    async (status) => {
      seedSubscription("u_ana", status);
      const { status: code, body } = await checkout(TRIAL);
      expect(code).toBe(409);
      expect(body.reason).toBe("subscribed");
      expect(state.checkouts).toEqual([]);
    },
  );

  it.each(["canceled", "past_due", "incomplete", "unpaid"])(
    "someone who had a subscription (%s): trial_used",
    async (status) => {
      seedSubscription("u_ana", status);
      const { status: code, body } = await checkout(TRIAL);
      expect(code).toBe(409);
      expect(body.reason).toBe("trial_used");
      expect(state.checkouts).toEqual([]);
    },
  );

  it("someone who had a Pro preview, running or over: trial_used", async () => {
    for (const endsAt of [
      new Date(Date.now() + 5 * 86_400_000),
      new Date(Date.now() - 86_400_000),
    ]) {
      fakeDb.resetAll();
      fakeDb.seed("proPreview", [
        {
          userId: "u_ana",
          startedAt: new Date(endsAt.getTime() - 14 * 86_400_000),
          endsAt,
          source: "limit_dialog",
        },
      ]);
      const { status, body } = await checkout(TRIAL);
      expect(status).toBe(409);
      expect(body.reason).toBe("trial_used");
    }
    expect(state.checkouts).toEqual([]);
  });

  it("Business has no trial", async () => {
    const { status, body } = await checkout({ ...TRIAL, plan: "business" });
    expect(status).toBe(400);
    expect(body.reason).toBe("invalid");
    expect(state.checkouts).toEqual([]);
  });

  it("a trial flag that isn't a boolean is refused, not read as a paid checkout", async () => {
    for (const trial of ["true", 1, "1", null]) {
      const { status, body } = await checkout({ ...TRIAL, trial });
      expect(status, String(trial)).toBe(400);
      expect(body.reason).toBe("invalid");
    }
    expect(state.checkouts).toEqual([]);
  });

  it("where the trial can't be offered (Pro not sold here): unavailable", async () => {
    state.sellsPro = false;
    const { status, body } = await checkout(TRIAL);
    expect(status).toBe(503);
    expect(body.reason).toBe("unavailable");
    expect(state.checkouts).toEqual([]);
  });

  it("signed out: sign_in, and nothing asked of Polar", async () => {
    state.user = null;
    const { status, body } = await checkout(TRIAL);
    expect(status).toBe(401);
    expect(body.reason).toBe("sign_in");
    expect(state.checkouts).toEqual([]);
  });

  it("Polar's TrialAlreadyRedeemed is trial_used, asked once, never retried without the currency", async () => {
    state.polarError = trialAlreadyRedeemed();
    const { status, body } = await checkout(TRIAL, {
      ...SAME_ORIGIN,
      // INR: a failure in another currency is otherwise retried in USD.
      "x-vercel-ip-country": "IN",
    });
    expect(status).toBe(409);
    expect(body.reason).toBe("trial_used");
    expect(state.checkouts).toHaveLength(1);
    expect(state.checkouts[0]).toMatchObject({ currency: "inr" });
    expect(state.recorded).toEqual([]);
  });

  it("any other Polar failure is still failed", async () => {
    state.polarError = new PolarClientError(422, "Validation Error");
    const { status, body } = await checkout(TRIAL);
    expect(status).toBe(500);
    expect(body.reason).toBe("failed");
  });
});

describe("isTrialAlreadyRedeemed", () => {
  it("reads Polar's refusal, as raw JSON text or parsed", () => {
    expect(isTrialAlreadyRedeemed(trialAlreadyRedeemed())).toBe(true);
    expect(
      isTrialAlreadyRedeemed(
        new PolarClientError(403, {
          error: "TrialAlreadyRedeemed",
          detail: "Already redeemed.",
        }),
      ),
    ).toBe(true);
  });

  it("nothing else", () => {
    for (const error of [
      new PolarClientError(403, { error: "NotPermitted", detail: "No." }),
      new PolarClientError(403, '{"error":"AlreadyActiveSubscriptionError"}'),
      new PolarClientError(403, "TrialAlreadyRedeemed is not JSON"),
      new Error("TrialAlreadyRedeemed"),
      "TrialAlreadyRedeemed",
      null,
      undefined,
    ]) {
      expect(isTrialAlreadyRedeemed(error)).toBe(false);
    }
  });
});
