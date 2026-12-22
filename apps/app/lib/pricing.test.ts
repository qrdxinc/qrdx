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
    assert.deepEqual(PRICING.pro.month.amounts, { USD: 7, INR: 299, EUR: 7 });
    assert.deepEqual(PRICING.pro.year.amounts, {
      USD: 69,
      INR: 2149,
      EUR: 69,
    });
    assert.deepEqual(PRICING.business.month.amounts, {
      USD: 22,
      INR: 849,
      EUR: 22,
    });
    assert.deepEqual(PRICING.business.year.amounts, {
      USD: 169,
      INR: 6149,
      EUR: 169,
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
    assert.equal(pricing.formatPrice(7, "USD"), "$7");
    assert.equal(pricing.formatPrice(169, "USD"), "$169");
    assert.equal(pricing.formatPrice(2149, "INR"), "₹2,149");
    assert.equal(pricing.formatPrice(6149, "INR"), "₹6,149");
    assert.equal(pricing.formatPrice(4.9, "USD"), "$4.90");
    assert.equal(pricing.formatPrice(7, "EUR"), "€7");
    assert.equal(pricing.formatPrice(169, "EUR"), "€169");
    assert.match(pricing.formatPrice(69, "EUR", "de"), /^69\s€$/);
  });

  it("keeps the guarantee and the non-profit discount in one place", () => {
    assert.equal(pricing.MONEY_BACK_DAYS, 30);
    assert.equal(pricing.SWITCHER_MONEY_BACK_DAYS, 60);
    assert.equal(pricing.NONPROFIT_DISCOUNT_PERCENT, 50);
    assert.equal(pricing.WINTER30_CODE, "WINTER30");
    assert.equal(pricing.WINTER30_PERCENT, 30);
    assert.equal(pricing.WINTER30_ENDS_AT, "2026-12-31T23:59:59Z");
  });

  it("names every plan", () => {
    assert.deepEqual(pricing.PLAN_NAMES, {
      free: "Free",
      pro: "Pro",
      business: "Business",
    });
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
    assert.equal(pricing.winter30Amount(7, "USD"), 4.9);
    assert.equal(pricing.winter30Amount(69, "USD"), 48.3);
    assert.equal(pricing.winter30Amount(22, "USD"), 15.4);
    assert.equal(pricing.winter30Amount(169, "USD"), 118.3);
    assert.equal(pricing.winter30Amount(7, "EUR"), 4.9);
    assert.equal(pricing.winter30Amount(69, "EUR"), 48.3);
    assert.equal(pricing.winter30Amount(22, "EUR"), 15.4);
    assert.equal(pricing.winter30Amount(169, "EUR"), 118.3);
    assert.equal(pricing.winter30Amount(299, "INR"), 209);
    assert.equal(pricing.winter30Amount(2149, "INR"), 1504);
    assert.equal(pricing.winter30Amount(849, "INR"), 594);
    assert.equal(pricing.winter30Amount(6149, "INR"), 4304);
  });

  it("shows the sale price only while WINTER30 is active", () => {
    assert.deepEqual(pricing.displayPlanAmount("pro", "month", "USD", during), {
      list: 7,
      sale: 4.9,
    });
    assert.deepEqual(pricing.displayPlanAmount("pro", "month", "USD", after), {
      list: 7,
      sale: null,
    });
  });
});

describe("yearly savings versus twelve months of monthly", () => {
  it("compares Yearly with the monthly list price times twelve", () => {
    assert.equal(pricing.annualizedMonthlyAmount("pro", "USD"), 84);
    assert.equal(pricing.annualizedMonthlyAmount("pro", "EUR"), 84);
    assert.equal(pricing.annualizedMonthlyAmount("pro", "INR"), 3588);
    assert.equal(pricing.annualizedMonthlyAmount("business", "USD"), 264);
    assert.equal(pricing.annualizedMonthlyAmount("business", "EUR"), 264);
    assert.equal(pricing.annualizedMonthlyAmount("business", "INR"), 10_188);
  });

  it("reports the genuine Yearly savings in whole percent", () => {
    assert.equal(pricing.yearlySavingsPercent("pro", "USD"), 18);
    assert.equal(pricing.yearlySavingsPercent("pro", "EUR"), 18);
    assert.equal(pricing.yearlySavingsPercent("pro", "INR"), 40);
    assert.equal(pricing.yearlySavingsPercent("business", "USD"), 36);
    assert.equal(pricing.yearlySavingsPercent("business", "EUR"), 36);
    assert.equal(pricing.yearlySavingsPercent("business", "INR"), 40);
  });
});
