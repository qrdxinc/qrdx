// Run: cd apps/app && npx tsx --test lib/pricing.test.ts
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { isFlagOn } from "@repo/availability/flags";

const PRODUCT_IDS = {
  NEXT_PUBLIC_QRDX_PRO_MONTHLY_PRODUCT_ID: "prod_pro_month",
  NEXT_PUBLIC_QRDX_PRO_YEARLY_PRODUCT_ID: "prod_pro_year",
  NEXT_PUBLIC_QRDX_BUSINESS_MONTHLY_PRODUCT_ID: "prod_business_month",
  NEXT_PUBLIC_QRDX_BUSINESS_YEARLY_PRODUCT_ID: "prod_business_year",
};

let pricing: typeof import("./pricing");

before(async () => {
  // Product ids are read when the module loads.
  Object.assign(process.env, PRODUCT_IDS);
  pricing = await import("./pricing");
});

describe("PRICING", () => {
  it("matches the approved USD, INR and EUR display prices", () => {
    const { PRICING } = pricing;
    assert.deepEqual(PRICING.pro.month.amounts, { USD: 12, INR: 399, EUR: 12 });
    assert.deepEqual(PRICING.pro.year.amounts, {
      USD: 96,
      INR: 3499,
      EUR: 96,
    });
    assert.deepEqual(PRICING.business.month.amounts, {
      USD: 29,
      INR: 999,
      EUR: 29,
    });
    assert.deepEqual(PRICING.business.year.amounts, {
      USD: 288,
      INR: 8999,
      EUR: 288,
    });
  });

  it("offers euros only once the flag is on", () => {
    assert.equal(pricing.EUR_PRICES, false);
    assert.deepEqual(pricing.PRICING_CURRENCIES, ["USD", "INR"]);
    assert.deepEqual(pricing.pricingCurrencies(true), ["USD", "INR", "EUR"]);
    // The same switch as NEXT_PUBLIC_QRDX_EUR_PRICES's reader.
    assert.equal(isFlagOn("1"), true);
    assert.equal(isFlagOn(" TRUE "), true);
    for (const value of ["0", "false", "", "yes", undefined, null]) {
      assert.equal(isFlagOn(value), false, String(value));
    }
  });

  it("reads one product id per plan and interval", () => {
    for (const plan of pricing.PAID_PLANS) {
      for (const interval of pricing.BILLING_INTERVALS) {
        const price = pricing.PRICING[plan][interval];
        assert.equal(price.plan, plan);
        assert.equal(price.interval, interval);
        assert.equal(price.productId, PRODUCT_IDS[price.productIdEnv]);
      }
    }
  });
});

describe("planForProductId", () => {
  it("maps every configured product to its plan", () => {
    assert.equal(pricing.planForProductId("prod_pro_month"), "pro");
    assert.equal(pricing.planForProductId("prod_pro_year"), "pro");
    assert.equal(pricing.planForProductId("prod_business_month"), "business");
    assert.equal(pricing.planForProductId("prod_business_year"), "business");
  });

  it("returns null for other or missing products", () => {
    assert.equal(pricing.planForProductId("prod_legacy"), null);
    assert.equal(pricing.planForProductId(""), null);
    assert.equal(pricing.planForProductId(null), null);
    assert.equal(pricing.planForProductId(undefined), null);
  });

  it("maps Dodo product ids to the same plans", () => {
    process.env.DODO_PRO_MONTHLY_PRODUCT_ID = "pdt_pro_month";
    process.env.DODO_BUSINESS_YEARLY_PRODUCT_ID = "pdt_biz_year";
    assert.equal(pricing.planForProductId("pdt_pro_month"), "pro");
    assert.equal(pricing.planForProductId("pdt_biz_year"), "business");
  });
});

describe("display helpers", () => {
  it("shows INR only to visitors from India", () => {
    assert.equal(pricing.currencyForCountry("IN"), "INR");
    assert.equal(pricing.currencyForCountry(" in "), "INR");
    assert.equal(pricing.currencyForCountry("US"), "USD");
    assert.equal(pricing.currencyForCountry(null), "USD");
  });

  it("shows EUR in the EU and EEA once euro prices are on", () => {
    assert.equal(pricing.currencyForCountry("DE"), "USD");
    assert.equal(pricing.currencyForCountry("DE", true), "EUR");
    assert.equal(pricing.currencyForCountry("se", true), "EUR");
    assert.equal(pricing.currencyForCountry("NO", true), "EUR");
    assert.equal(pricing.currencyForCountry("GB", true), "USD");
    assert.equal(pricing.currencyForCountry("CH", true), "USD");
    assert.equal(pricing.currencyForCountry("IN", true), "INR");
    // 27 member states, 7 regions with their own codes, 3 EEA countries
    assert.equal(pricing.EUR_COUNTRIES.size, 37);
  });

  it("formats whole amounts without decimals", () => {
    assert.equal(pricing.formatPrice(12, "USD"), "$12");
    assert.equal(pricing.formatPrice(288, "USD"), "$288");
    assert.equal(pricing.formatPrice(3499, "INR"), "₹3,499");
    assert.equal(pricing.formatPrice(8999, "INR"), "₹8,999");
    assert.equal(pricing.formatPrice(8.4, "USD"), "$8.40");
    assert.equal(pricing.formatPrice(12, "EUR"), "€12");
    assert.equal(pricing.formatPrice(288, "EUR"), "€288");
    assert.match(pricing.formatPrice(96, "EUR", "de"), /^96\s€$/);
  });

  it("keeps the guarantee and the non-profit discount in one place", () => {
    assert.equal(pricing.MONEY_BACK_DAYS, 30);
    assert.equal(pricing.SWITCHER_MONEY_BACK_DAYS, 60);
    assert.equal(pricing.NONPROFIT_DISCOUNT_PERCENT, 50);
    assert.equal(pricing.WINTER30_CODE, "WINTER30");
    assert.equal(pricing.WINTER30_PERCENT, 30);
    assert.equal(pricing.WINTER30_ENDS_AT, "2026-12-31T23:59:59Z");
  });
});

describe("WINTER30", () => {
  const during = new Date("2026-12-21T12:00:00Z");
  const lastInstant = new Date("2026-12-31T23:59:59Z");
  const after = new Date("2027-01-01T00:00:00Z");

  it("is on through 31 December 2026 UTC and off after that", () => {
    assert.equal(pricing.winter30Active(during), true);
    assert.equal(pricing.winter30Active(lastInstant), true);
    assert.equal(pricing.winter30Active(after), false);
  });

  it("takes 30% off the first cycle, matching the approved sale prices", () => {
    assert.equal(pricing.winter30Amount(12, "USD"), 8.4);
    assert.equal(pricing.winter30Amount(96, "USD"), 67.2);
    assert.equal(pricing.winter30Amount(29, "USD"), 20.3);
    assert.equal(pricing.winter30Amount(288, "USD"), 201.6);
    assert.equal(pricing.winter30Amount(12, "EUR"), 8.4);
    assert.equal(pricing.winter30Amount(96, "EUR"), 67.2);
    assert.equal(pricing.winter30Amount(29, "EUR"), 20.3);
    assert.equal(pricing.winter30Amount(288, "EUR"), 201.6);
    assert.equal(pricing.winter30Amount(399, "INR"), 279);
    assert.equal(pricing.winter30Amount(3499, "INR"), 2449);
    assert.equal(pricing.winter30Amount(999, "INR"), 699);
    assert.equal(pricing.winter30Amount(8999, "INR"), 6299);
  });

  it("shows the sale price only while WINTER30 is active", () => {
    assert.deepEqual(pricing.displayPlanAmount("pro", "month", "USD", during), {
      list: 12,
      sale: 8.4,
    });
    assert.deepEqual(pricing.displayPlanAmount("pro", "month", "USD", after), {
      list: 12,
      sale: null,
    });
  });

  it("names every plan", () => {
    assert.deepEqual(pricing.PLAN_NAMES, {
      free: "Free",
      pro: "Pro",
      business: "Business",
    });
  });
});
