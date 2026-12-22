// Display prices and Polar product ids for the pricing UI. Client-safe: no
// server imports. Feature limits live in lib/plans.ts (server).
//
// Each Polar product carries a USD and an INR price, and a EUR price once
// NEXT_PUBLIC_QRDX_EUR_PRICES is on (set it only after adding the EUR prices
// in Polar). Checkout asks Polar for the currency of the visitor's country
// (lib/region.ts checkoutCurrency), so the amounts here match what's charged.

// The availability rules read NEXT_PUBLIC_QRDX_EUR_PRICES the same way.
import { isFlagOn } from "@repo/availability/flags";

export type Plan = "free" | "pro" | "business";
export type PaidPlan = Exclude<Plan, "free">;
export type BillingInterval = "month" | "year";
export type PricingCurrency = "USD" | "INR" | "EUR";

export const PAID_PLANS: readonly PaidPlan[] = ["pro", "business"];
export const BILLING_INTERVALS: readonly BillingInterval[] = ["month", "year"];

/**
 * `/pricing?interval=month` (or `year`; "monthly" and "yearly" too): the
 * billing period a link preselects. Null for anything else.
 */
export function parseBillingInterval(value: unknown): BillingInterval | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string") return null;
  switch (raw.trim().toLowerCase()) {
    case "month":
    case "monthly":
      return "month";
    case "year":
    case "yearly":
      return "year";
    default:
      return null;
  }
}

/**
 * Euro prices, for visitors in the EU and EEA: on only once every Polar
 * product has its EUR price, so the site never shows a price checkout
 * won't charge. A literal read so Next inlines it into client bundles.
 */
export const EUR_PRICES = isFlagOn(process.env.NEXT_PUBLIC_QRDX_EUR_PRICES);

/** The currencies prices are shown and charged in on this deployment. */
export function pricingCurrencies(
  eur: boolean = EUR_PRICES,
): readonly PricingCurrency[] {
  return eur ? ["USD", "INR", "EUR"] : ["USD", "INR"];
}

export const PRICING_CURRENCIES: readonly PricingCurrency[] =
  pricingCurrencies();

/** Days after the first payment for a paid plan to ask for a full refund (content/legal/refunds.mdx). */
export const MONEY_BACK_DAYS = 30;

/**
 * The money-back window for switchers: customers who import codes from
 * another QR code provider around their first payment (content/legal/refunds.mdx).
 * An offer from 18 November 2026 that may end.
 */
export const SWITCHER_MONEY_BACK_DAYS = 60;

/** Discount on Pro and Business for registered non-profits and charities, in percent. */
export const NONPROFIT_DISCOUNT_PERCENT = 50;

/** First-cycle sale on Pro and Business: 30% off with this code, through the end of 31 Dec 2026 UTC. */
export const WINTER30_CODE = "WINTER30";
export const WINTER30_PERCENT = 30;
export const WINTER30_ENDS_AT = "2026-12-31T23:59:59Z";
const WINTER30_ENDS_MS = Date.parse(WINTER30_ENDS_AT);
const WINTER30_KEEP = (100 - WINTER30_PERCENT) / 100;

/** Display names, e.g. for plan badges. */
export const PLAN_NAMES: Record<Plan, string> = {
  free: "Free",
  pro: "Pro",
  business: "Business",
};

/** Env var holding a Polar product id, e.g. NEXT_PUBLIC_QRDX_PRO_YEARLY_PRODUCT_ID */
export type ProductIdEnv =
  `NEXT_PUBLIC_QRDX_${Uppercase<PaidPlan>}_${"MONTHLY" | "YEARLY"}_PRODUCT_ID`;

export interface PlanPrice {
  plan: PaidPlan;
  interval: BillingInterval;
  /** Whole units per `interval`, by display currency */
  amounts: Record<PricingCurrency, number>;
  productIdEnv: ProductIdEnv;
  /** That env var's value, inlined at build time (null when unset) */
  productId: string | null;
}

const id = (value: string | undefined) => value || null;

// Literal `process.env.NEXT_PUBLIC_*` reads so Next inlines them into client
// bundles (validated by env.ts on the server).
const PRODUCT_IDS: Record<ProductIdEnv, string | null> = {
  NEXT_PUBLIC_QRDX_PRO_MONTHLY_PRODUCT_ID: id(
    process.env.NEXT_PUBLIC_QRDX_PRO_MONTHLY_PRODUCT_ID,
  ),
  NEXT_PUBLIC_QRDX_PRO_YEARLY_PRODUCT_ID: id(
    process.env.NEXT_PUBLIC_QRDX_PRO_YEARLY_PRODUCT_ID,
  ),
  NEXT_PUBLIC_QRDX_BUSINESS_MONTHLY_PRODUCT_ID: id(
    process.env.NEXT_PUBLIC_QRDX_BUSINESS_MONTHLY_PRODUCT_ID,
  ),
  NEXT_PUBLIC_QRDX_BUSINESS_YEARLY_PRODUCT_ID: id(
    process.env.NEXT_PUBLIC_QRDX_BUSINESS_YEARLY_PRODUCT_ID,
  ),
};

function price(
  plan: PaidPlan,
  interval: BillingInterval,
  amounts: Record<PricingCurrency, number>,
): PlanPrice {
  const tier = plan.toUpperCase() as Uppercase<PaidPlan>;
  const period = interval === "month" ? "MONTHLY" : "YEARLY";
  const productIdEnv = `NEXT_PUBLIC_QRDX_${tier}_${period}_PRODUCT_ID` as const;
  return {
    plan,
    interval,
    amounts,
    productIdEnv,
    productId: PRODUCT_IDS[productIdEnv],
  };
}

/**
 * List prices. The Free plan costs 0 in every currency. Euro prices mirror
 * the dollar ones; Polar adds VAT on top in both.
 */
export const PRICING: Record<PaidPlan, Record<BillingInterval, PlanPrice>> = {
  pro: {
    month: price("pro", "month", { USD: 7, INR: 299, EUR: 7 }),
    year: price("pro", "year", { USD: 69, INR: 2149, EUR: 69 }),
  },
  business: {
    month: price("business", "month", { USD: 22, INR: 849, EUR: 22 }),
    year: price("business", "year", { USD: 169, INR: 6149, EUR: 169 }),
  },
};

/** True while WINTER30 still takes 30% off the first billing cycle. */
export function winter30Active(now: Date = new Date()): boolean {
  const at = now.getTime();
  if (!Number.isFinite(at) || !Number.isFinite(WINTER30_ENDS_MS)) return false;
  return at <= WINTER30_ENDS_MS;
}

/**
 * The first-cycle amount after WINTER30. USD and EUR keep cents; INR rounds
 * to a whole rupee, matching the approved sale prices.
 */
export function winter30Amount(
  amount: number,
  currency: PricingCurrency,
): number {
  if (!(Number.isFinite(amount) && amount >= 0)) return amount;
  const raw = amount * WINTER30_KEEP;
  if (currency === "INR") return Math.round(raw);
  return Math.round(raw * 100) / 100;
}

/** List price, or the WINTER30 first-cycle price while the sale is on. */
export function displayPlanAmount(
  plan: PaidPlan,
  interval: BillingInterval,
  currency: PricingCurrency,
  now: Date = new Date(),
): { list: number; sale: number | null } {
  const list = PRICING[plan][interval].amounts[currency];
  if (!winter30Active(now)) return { list, sale: null };
  return { list, sale: winter30Amount(list, currency) };
}

/** Twelve months of the monthly list price: what Yearly is compared against. */
export function annualizedMonthlyAmount(
  plan: PaidPlan,
  currency: PricingCurrency,
): number {
  return PRICING[plan].month.amounts[currency] * 12;
}

/**
 * Whole-percent Yearly savings versus paying monthly for twelve months.
 * Pro is 18% in USD and EUR and 40% in INR; Business is 36% and 40%.
 */
export function yearlySavingsPercent(
  plan: PaidPlan,
  currency: PricingCurrency,
): number {
  const monthlyYear = annualizedMonthlyAmount(plan, currency);
  const yearly = PRICING[plan].year.amounts[currency];
  if (!(monthlyYear > 0 && yearly >= 0 && yearly < monthlyYear)) return 0;
  return Math.round((1 - yearly / monthlyYear) * 100);
}

/**
 * The EU's 27 member states, their outermost regions that have country
 * codes of their own, and the EEA's Iceland, Liechtenstein and Norway:
 * where prices show (and checkout charges) in euros once EUR_PRICES is on.
 */
export const EUR_COUNTRIES: ReadonlySet<string> = new Set([
  // EU member states
  "AT",
  "BE",
  "BG",
  "CY",
  "CZ",
  "DE",
  "DK",
  "EE",
  "ES",
  "FI",
  "FR",
  "GR",
  "HR",
  "HU",
  "IE",
  "IT",
  "LT",
  "LU",
  "LV",
  "MT",
  "NL",
  "PL",
  "PT",
  "RO",
  "SE",
  "SI",
  "SK",
  // EU regions with their own country codes (Åland, French overseas regions)
  "AX",
  "GF",
  "GP",
  "MF",
  "MQ",
  "RE",
  "YT",
  // EEA
  "IS",
  "LI",
  "NO",
]);

/**
 * INR for visitors from India, EUR for the EU and EEA when euro prices are
 * on, else USD (`x-vercel-ip-country`).
 */
export function currencyForCountry(
  country: string | null | undefined,
  eur: boolean = EUR_PRICES,
): PricingCurrency {
  const code = country?.trim().toUpperCase() ?? "";
  if (code === "IN") return "INR";
  if (eur && EUR_COUNTRIES.has(code)) return "EUR";
  return "USD";
}

/**
 * "$7", "₹2,149", "€69" (no decimals for whole amounts). Translated pages
 * pass their locale: the language picks the format, never the currency
 * (lib/region does), so Spanish shows "5 US$" (a bare "$" reads as pesos)
 * and rupees always show "₹".
 */
export function formatPrice(
  amount: number,
  currency: PricingCurrency,
  locale?: string,
): string {
  const english = !locale || locale === "en";
  return new Intl.NumberFormat(
    english ? (currency === "INR" ? "en-IN" : "en-US") : locale,
    {
      style: "currency",
      currency,
      currencyDisplay: currency === "INR" ? "narrowSymbol" : "symbol",
      minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
      maximumFractionDigits: 2,
    },
  ).format(amount);
}

/**
 * What a subscription charges, as Polar stores it (`amount` in the
 * currency's minor units, `currency` in lower case: 4800, "usd"), in
 * formatPrice's words: "$69". A currency outside PricingCurrency is shown
 * by its code ("48 GBP" in English).
 */
export function formatChargedAmount(
  amount: number,
  currency: string,
  locale?: string,
): string {
  const code = currency.toUpperCase();
  const major = amount / 100;
  if (code === "USD" || code === "INR" || code === "EUR") {
    return formatPrice(major, code, locale);
  }
  try {
    return new Intl.NumberFormat(locale ?? "en-US", {
      style: "currency",
      currency: code,
      minimumFractionDigits: Number.isInteger(major) ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(major);
  } catch {
    return `${major} ${code}`;
  }
}

/**
 * "in India ₹299 or ₹2,149; in the EU and EEA €7 or €69": a plan's other
 * currencies, in English, for the Markdown copies agents read.
 */
export function localPricesNote(
  plan: PaidPlan,
  eur: boolean = EUR_PRICES,
): string {
  const pair = (currency: PricingCurrency) =>
    `${formatPrice(PRICING[plan].month.amounts[currency], currency)} or ${formatPrice(PRICING[plan].year.amounts[currency], currency)}`;
  return [
    `in India ${pair("INR")}`,
    ...(eur ? [`in the EU and EEA ${pair("EUR")}`] : []),
  ].join("; ");
}

/** Server-only Dodo product ids (checkout reads them; the browser never does). */
const DODO_PRODUCT_ENV = {
  pro: {
    month: "DODO_PRO_MONTHLY_PRODUCT_ID",
    year: "DODO_PRO_YEARLY_PRODUCT_ID",
  },
  business: {
    month: "DODO_BUSINESS_MONTHLY_PRODUCT_ID",
    year: "DODO_BUSINESS_YEARLY_PRODUCT_ID",
  },
} as const;

function dodoProductId(
  plan: PaidPlan,
  interval: BillingInterval,
): string | null {
  const name = DODO_PRODUCT_ENV[plan][interval];
  const value = process.env[name];
  return value?.trim() ? value.trim() : null;
}

/** Paid plan a Polar or Dodo product id belongs to, or null for other products. */
export function planForProductId(
  productId: string | null | undefined,
): PaidPlan | null {
  if (!productId) return null;
  for (const plan of PAID_PLANS) {
    for (const interval of BILLING_INTERVALS) {
      if (PRICING[plan][interval].productId === productId) return plan;
      if (dodoProductId(plan, interval) === productId) return plan;
    }
  }
  return null;
}

/** The Dodo product id for a plan and interval, or null when unset. */
export function dodoProductIdFor(
  plan: PaidPlan,
  interval: BillingInterval,
): string | null {
  return dodoProductId(plan, interval);
}
