// What /success says after checkout (app/(app)/(home)/success/_lib/outcome.ts).
// The Polar client is a fake: nothing here reaches Polar or a database.
import { createTranslator } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import {
  type CheckoutClient,
  checkoutIdFrom,
  dodoReturnFrom,
  resolveCheckoutOutcome,
  resolveVisitOutcome,
  type SubscriptionView,
  successConversionOf,
} from "@/app/(app)/(home)/success/_lib/outcome";
import { formatChargedAmount, type PaidPlan } from "@/lib/pricing";
import en from "@/messages/en.json";

const USER = "user_1";
const CHECKOUT = "0b6c2f6e-6a3f-4d6e-9f3a-2c1b5e8d7a90";
const CUSTOMER = "cus_1";
const PRO_PRODUCT = "prod_pro";
const BUSINESS_PRODUCT = "prod_business";

const planOf = (productId: string): PaidPlan | null =>
  productId === PRO_PRODUCT
    ? "pro"
    : productId === BUSINESS_PRODUCT
      ? "business"
      : null;

/** An error shaped like the Polar SDK's. */
function polarError(name: string, statusCode: number) {
  return Object.assign(new Error(`${name}: Status ${statusCode}`), {
    name,
    statusCode,
  });
}

function client({
  status = "succeeded",
  customerId = CUSTOMER,
  externalId = null as string | null,
  get,
  getExternal,
}: {
  status?: string;
  customerId?: string | null;
  externalId?: string | null;
  get?: CheckoutClient["checkouts"]["get"];
  getExternal?: CheckoutClient["customers"]["getExternal"];
} = {}): CheckoutClient {
  return {
    checkouts: {
      get:
        get ??
        vi.fn(async () => ({
          status,
          customer_id: customerId,
          external_customer_id: externalId,
        })),
    },
    customers: {
      getExternal: getExternal ?? vi.fn(async () => ({ id: CUSTOMER })),
    },
  };
}

const row = (change: Partial<SubscriptionView> = {}): SubscriptionView => ({
  checkoutId: CHECKOUT,
  customerId: CUSTOMER,
  productId: PRO_PRODUCT,
  status: "active",
  ...change,
});

const resolve = (
  options: Partial<Parameters<typeof resolveCheckoutOutcome>[0]> = {},
) =>
  resolveCheckoutOutcome({
    checkoutId: CHECKOUT,
    userId: USER,
    client: client(),
    subscriptions: [],
    planOf,
    ...options,
  });

describe("Dodo return", () => {
  it("shows processing until the webhook writes the subscription", async () => {
    const outcome = await resolveCheckoutOutcome({
      checkoutId: null,
      dodoSubscriptionId: "sub_dodo_1",
      userId: USER,
      client: null,
      subscriptions: [],
      planOf,
    });
    expect(outcome).toEqual({ kind: "processing" });
  });

  it("shows the plan once the Dodo subscription row is entitled", async () => {
    const outcome = await resolveCheckoutOutcome({
      checkoutId: null,
      dodoSubscriptionId: "sub_dodo_1",
      userId: USER,
      client: null,
      subscriptions: [
        {
          id: "sub_dodo_1",
          checkoutId: "cks_1",
          customerId: "cus_dodo_1",
          productId: PRO_PRODUCT,
          status: "active",
        },
      ],
      planOf,
    });
    expect(outcome).toEqual({ kind: "active", plan: "pro" });
  });
});

describe("checkoutIdFrom", () => {
  it("takes a Polar checkout id (a UUID) and nothing else", () => {
    expect(checkoutIdFrom(CHECKOUT)).toBe(CHECKOUT);
    expect(checkoutIdFrom([CHECKOUT, "x"])).toBe(CHECKOUT);
    expect(checkoutIdFrom("{CHECKOUT_ID}")).toBeNull();
    expect(checkoutIdFrom("../settings")).toBeNull();
    expect(checkoutIdFrom(undefined)).toBeNull();
  });
});

describe("resolveCheckoutOutcome", () => {
  it("asks a signed-out visitor to sign in", async () => {
    expect(await resolve({ userId: null })).toEqual({ kind: "signed-out" });
  });

  it("says active once the webhook's row for this checkout grants the plan", async () => {
    const polar = client();
    expect(await resolve({ client: polar, subscriptions: [row()] })).toEqual({
      kind: "active",
      plan: "pro",
    });
    expect(polar.checkouts.get).not.toHaveBeenCalled();
    expect(
      await resolve({
        subscriptions: [row({ productId: BUSINESS_PRODUCT })],
      }),
    ).toEqual({ kind: "active", plan: "business" });
  });

  it("counts a product this deployment doesn't list as Pro", async () => {
    expect(
      await resolve({ subscriptions: [row({ productId: "prod_old" })] }),
    ).toEqual({ kind: "active", plan: "pro" });
  });

  it('says processing, never "received", until the row grants the plan', async () => {
    // "succeeded": paid; "confirmed": the buyer pressed Pay, the payment may
    // still fail. Both wait for the webhook's row.
    expect(await resolve()).toEqual({ kind: "processing" });
    expect(await resolve({ client: client({ status: "confirmed" }) })).toEqual({
      kind: "processing",
    });
    // A subscription whose first payment is still going through.
    expect(
      await resolve({ subscriptions: [row({ status: "incomplete" })] }),
    ).toEqual({ kind: "processing" });
  });

  it("says the plan ended when this checkout's row no longer grants it", async () => {
    const polar = client();
    for (const status of [
      "canceled",
      "unpaid",
      "past_due",
      "incomplete_expired",
    ]) {
      expect(
        await resolve({ client: polar, subscriptions: [row({ status })] }),
      ).toEqual({ kind: "ended" });
    }
    // The row is the answer: Polar isn't asked.
    expect(polar.checkouts.get).not.toHaveBeenCalled();
  });

  it("never says active for a checkout that wasn't finished or failed", async () => {
    expect(await resolve({ client: client({ status: "open" }) })).toEqual({
      kind: "incomplete",
    });
    expect(await resolve({ client: client({ status: "expired" }) })).toEqual({
      kind: "incomplete",
    });
    expect(await resolve({ client: client({ status: "failed" }) })).toEqual({
      kind: "failed",
    });
  });

  it("doesn't speak about someone else's checkout", async () => {
    const polar = client({
      customerId: "cus_other",
      getExternal: vi.fn(async () => ({ id: CUSTOMER })),
    });
    expect(await resolve({ client: polar })).toEqual({ kind: "unknown" });
    // No Polar customer for this person at all.
    expect(
      await resolve({
        client: client({
          getExternal: vi.fn(async () => {
            throw polarError("ResourceNotFound", 404);
          }),
        }),
      }),
    ).toEqual({ kind: "unknown" });
  });

  it("recognises the person by external id or a customer they already have", async () => {
    const byExternal = client({
      customerId: null,
      externalId: USER,
      getExternal: vi.fn(async () => {
        throw new Error("not asked");
      }),
    });
    expect(await resolve({ client: byExternal })).toEqual({
      kind: "processing",
    });

    const getExternal = vi.fn(async () => ({ id: "unused" }));
    expect(
      await resolve({
        client: client({ getExternal }),
        subscriptions: [row({ checkoutId: "older", status: "canceled" })],
      }),
    ).toEqual({ kind: "processing" });
    expect(getExternal).not.toHaveBeenCalled();
  });

  it("says unknown for a checkout Polar doesn't have, or no checkout id", async () => {
    const missing = client({
      get: vi.fn(async () => {
        throw polarError("ResourceNotFound", 404);
      }),
    });
    expect(await resolve({ client: missing })).toEqual({ kind: "unknown" });
    expect(await resolve({ checkoutId: null })).toEqual({ kind: "unknown" });
    expect(await resolve({ client: null })).toEqual({ kind: "unknown" });
  });

  it.each([
    [
      "a token without checkouts:read (403)",
      polarError("HTTPClientError", 403),
    ],
    ["an expired token (401)", polarError("HTTPClientError", 401)],
    ["Polar down (503)", polarError("HTTPClientError", 503)],
    ["a network error", new TypeError("fetch failed")],
  ])('says processing, not "couldn\'t check", for %s', async (_, error) => {
    const onFailure = vi.fn();
    const failing = client({
      get: vi.fn(async () => {
        throw error;
      }),
    });
    expect(await resolve({ client: failing, onFailure })).toEqual({
      kind: "processing",
    });
    // Its name and status code only, never the request.
    expect(onFailure).toHaveBeenCalledWith({
      lookup: "checkout",
      error: error.name,
      status: (error as { statusCode?: number }).statusCode,
    });
  });

  it("says processing when the customer lookup fails, and logs it", async () => {
    const onFailure = vi.fn();
    const lookupDown = client({
      getExternal: vi.fn(async () => {
        throw polarError("HTTPClientError", 502);
      }),
    });
    expect(await resolve({ client: lookupDown, onFailure })).toEqual({
      kind: "processing",
    });
    expect(onFailure).toHaveBeenCalledTimes(1);
    expect(onFailure).toHaveBeenCalledWith({
      lookup: "customer",
      error: "HTTPClientError",
      status: 502,
    });
  });

  it("doesn't log a person with no Polar customer: the checkout isn't theirs", async () => {
    const onFailure = vi.fn();
    const noCustomer = client({
      getExternal: vi.fn(async () => {
        throw polarError("ResourceNotFound", 404);
      }),
    });
    expect(await resolve({ client: noCustomer, onFailure })).toEqual({
      kind: "unknown",
    });
    expect(onFailure).not.toHaveBeenCalled();
  });

  it("doesn't ask Polar past the rate limit, and waits for the row", async () => {
    const polar = client();
    const allowLookup = vi.fn(async () => false);
    expect(await resolve({ client: polar, allowLookup })).toEqual({
      kind: "processing",
    });
    expect(polar.checkouts.get).not.toHaveBeenCalled();
    // The row still answers without a lookup.
    expect(
      await resolve({ client: polar, allowLookup, subscriptions: [row()] }),
    ).toEqual({ kind: "active", plan: "pro" });
    expect(allowLookup).toHaveBeenCalledTimes(1);
  });

  it("keeps saying active for a plan that's on, whatever the link", async () => {
    const current = row({ checkoutId: "another" });
    expect(
      await resolve({
        client: client({ status: "failed" }),
        subscriptions: [current],
      }),
    ).toEqual({ kind: "active", plan: "pro" });
    expect(
      await resolve({ checkoutId: null, subscriptions: [current] }),
    ).toEqual({ kind: "active", plan: "pro" });
  });
});

describe("resolveVisitOutcome", () => {
  const base = {
    checkoutId: CHECKOUT,
    userId: USER,
    client: client(),
    planOf,
  };

  it("puts a failed read of this app's rows down to this app, not Polar", async () => {
    const onLoadError = vi.fn();
    const polar = client();
    expect(
      await resolveVisitOutcome({
        ...base,
        client: polar,
        load: vi.fn(async () => {
          throw new Error("connection refused");
        }),
        onLoadError,
      }),
    ).toEqual({ kind: "error" });
    expect(onLoadError).toHaveBeenCalledTimes(1);
    expect(polar.checkouts.get).not.toHaveBeenCalled();
  });

  it("reads the rows, then decides as resolveCheckoutOutcome does", async () => {
    const load = vi.fn(async () => [row()]);
    expect(await resolveVisitOutcome({ ...base, load })).toEqual({
      kind: "active",
      plan: "pro",
    });
    expect(load).toHaveBeenCalledWith(USER);
  });

  it("asks a signed-out visitor to sign in without reading anything", async () => {
    const load = vi.fn(async () => []);
    expect(await resolveVisitOutcome({ ...base, userId: null, load })).toEqual({
      kind: "signed-out",
    });
    expect(load).not.toHaveBeenCalled();
  });

  it("waits for the row when the rate limiter itself fails", async () => {
    const polar = client();
    expect(
      await resolveVisitOutcome({
        ...base,
        client: polar,
        load: async () => [],
        allowLookup: async () => {
          throw new Error("limiter down");
        },
      }),
    ).toEqual({ kind: "processing" });
    expect(polar.checkouts.get).not.toHaveBeenCalled();
  });
});

describe("a Pro trial (Polar's trialing)", () => {
  const ENDS = new Date("2026-12-27T12:00:00Z");
  const trialRow = (change: Partial<SubscriptionView> = {}) =>
    row({
      status: "trialing",
      amount: 500,
      currency: "usd",
      recurringInterval: "month",
      currentPeriodEnd: ENDS,
      ...change,
    });

  it("is active, with the trial's end and what it charges then", async () => {
    expect(await resolve({ subscriptions: [trialRow()] })).toEqual({
      kind: "active",
      plan: "pro",
      trial: { endsAt: ENDS, amount: 500, currency: "usd", interval: "month" },
    });
  });

  it("a paid subscription has no trial terms", async () => {
    expect(
      await resolve({
        subscriptions: [row({ amount: 500, currency: "usd" })],
      }),
    ).toEqual({ kind: "active", plan: "pro" });
  });

  it("without its terms, it is still active, said the plain way", async () => {
    expect(
      await resolve({ subscriptions: [trialRow({ amount: undefined })] }),
    ).toEqual({ kind: "active", plan: "pro" });
  });

  it("the page's line: until when, then the real amount, currency and period", () => {
    const t = createTranslator({ locale: "en", messages: en });
    const line = (amount: number, currency: string, interval: string) =>
      t("nav.proPreview.started", {
        date: new Intl.DateTimeFormat("en", {
          dateStyle: "long",
          timeZone: "UTC",
        }).format(ENDS),
        price: formatChargedAmount(amount, currency, "en"),
        interval,
      });
    expect(line(700, "usd", "month")).toBe(
      "Your Pro trial runs until December 27, 2026. Then $7 a month, unless you cancel in Manage billing before then.",
    );
    expect(line(214_900, "inr", "year")).toBe(
      "Your Pro trial runs until December 27, 2026. Then ₹2,149 a year, unless you cancel in Manage billing before then.",
    );
    expect(t("app.success.trialTitle", { plan: "Pro" })).toBe(
      "Your Pro trial has started",
    );
  });
});

// The Google Ads conversion a visit records: only for the subscription the
// link names, once it grants the plan, with its id as the transaction id.
describe("successConversionOf", () => {
  const PRO_ACTIVE = { kind: "active", plan: "pro" } as const;

  it("records a purchase with what the subscription charges", () => {
    expect(
      successConversionOf({
        checkoutId: CHECKOUT,
        outcome: PRO_ACTIVE,
        subscriptions: [
          row({ status: "active", amount: 500, currency: "usd" }),
        ],
      }),
    ).toEqual({
      kind: "purchase",
      transactionId: CHECKOUT,
      amount: 500,
      currency: "usd",
    });
  });

  it("records a trial without a value", () => {
    expect(
      successConversionOf({
        checkoutId: CHECKOUT,
        outcome: PRO_ACTIVE,
        subscriptions: [
          row({ status: "trialing", amount: 500, currency: "usd" }),
        ],
      }),
    ).toEqual({ kind: "trial", transactionId: CHECKOUT });
  });

  it("names Dodo's subscription by its id", () => {
    expect(
      successConversionOf({
        checkoutId: null,
        dodoSubscriptionId: "sub_dodo_1",
        outcome: PRO_ACTIVE,
        subscriptions: [row({ id: "sub_dodo_1", status: "active" })],
      }),
    ).toMatchObject({ kind: "purchase", transactionId: "sub_dodo_1" });
  });

  it("records nothing for a plan that's on from another subscription", () => {
    expect(
      successConversionOf({
        checkoutId: CHECKOUT,
        outcome: PRO_ACTIVE,
        subscriptions: [
          row({ checkoutId: "other-checkout", status: "active" }),
        ],
      }),
    ).toBeNull();
  });

  it("records nothing before the plan is on, or without a link", () => {
    expect(
      successConversionOf({
        checkoutId: CHECKOUT,
        outcome: { kind: "processing" },
        subscriptions: [row({ status: "incomplete" })],
      }),
    ).toBeNull();
    expect(
      successConversionOf({
        checkoutId: null,
        outcome: PRO_ACTIVE,
        subscriptions: [row({ status: "active" })],
      }),
    ).toBeNull();
  });
});

// What /success shows and what it counts, for each way back from checkout.
// "late" is the webhook not having written the row yet.
describe("every way back from checkout", () => {
  const SUB = "sub_dodo_1";
  const visit = async ({
    provider,
    returned,
    stored,
  }: {
    provider: "dodo" | "polar";
    returned: string;
    stored: string | null;
  }) => {
    const subscriptions = stored ? [row({ id: SUB, status: stored })] : [];
    const link =
      provider === "dodo"
        ? {
            checkoutId: null,
            dodoSubscriptionId: SUB,
            dodoReturn: dodoReturnFrom(returned),
          }
        : { checkoutId: CHECKOUT, client: client({ status: returned }) };
    const outcome = await resolve({ ...link, subscriptions });
    const conversion = successConversionOf({
      checkoutId: link.checkoutId,
      dodoSubscriptionId: provider === "dodo" ? SUB : null,
      outcome,
      subscriptions,
    });
    return [outcome.kind, conversion?.kind ?? null];
  };

  it.each([
    // Dodo: `status` on the return URL, then the stored row.
    ["dodo", "active", "active", "active", "purchase"],
    ["dodo", "succeeded", "active", "active", "purchase"],
    ["dodo", "active", "trialing", "active", "trial"],
    ["dodo", "active", null, "processing", null],
    ["dodo", "succeeded", null, "processing", null],
    ["dodo", "", null, "processing", null],
    ["dodo", "pending", null, "processing", null],
    ["dodo", "active", "incomplete", "processing", null],
    ["dodo", "failed", null, "failed", null],
    ["dodo", "failed", "incomplete", "failed", null],
    ["dodo", "failed", "incomplete_expired", "failed", null],
    ["dodo", "cancelled", null, "incomplete", null],
    ["dodo", "cancelled", "canceled", "incomplete", null],
    ["dodo", "active", "canceled", "ended", null],
    // The row is the authority: a typed or stale status loses no sale.
    ["dodo", "failed", "active", "active", "purchase"],
    // Polar: the checkout's own status, then the stored row.
    ["polar", "succeeded", "active", "active", "purchase"],
    ["polar", "succeeded", "trialing", "active", "trial"],
    ["polar", "succeeded", null, "processing", null],
    ["polar", "confirmed", null, "processing", null],
    ["polar", "failed", null, "failed", null],
    ["polar", "expired", null, "incomplete", null],
    ["polar", "succeeded", "canceled", "ended", null],
  ] as const)(
    "%s says %j, the row is %j: %s, counts %j",
    async (provider, returned, stored, kind, conversion) => {
      expect(await visit({ provider, returned, stored })).toEqual([
        kind,
        conversion,
      ]);
    },
  );

  it("a failed Dodo payment with no subscription to name is said too", async () => {
    const back = { checkoutId: null, client: null };
    expect(await resolve({ ...back, dodoReturn: "failed" })).toEqual({
      kind: "failed",
    });
    expect(await resolve({ ...back, dodoReturn: "ok" })).toEqual({
      kind: "unknown",
    });
  });

  it("reads only the statuses it knows", () => {
    expect(dodoReturnFrom("Active")).toBe("ok");
    expect(dodoReturnFrom(["failed", "active"])).toBe("failed");
    for (const value of [undefined, "", "constructor", "nope", 3]) {
      expect(dodoReturnFrom(value)).toBe(null);
    }
  });
});
