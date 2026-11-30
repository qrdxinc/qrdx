// /pricing as Markdown for agents (/pricing.md), built from the same data as
// the pricing page, so it can't say something else. Marketing only: qrdx.dev
// serves the marketing site's copy, and this goes with the pricing page.
import {
  GUARANTEE_NAME,
  GUARANTEE_PROMISES,
} from "@/components/sections/pricing/guarantee-block";
import {
  buildComparison,
  buildHighlights,
  buildPricingIntro,
  type CellValue,
  type PlanLimitsByPlan,
  type PricingOptions,
  priceRow,
} from "@/components/sections/pricing/plan-content";
import { ENTERPRISE_ADDS } from "@/lib/enterprise";
import {
  EUR_PRICES,
  formatPrice,
  localPricesNote,
  MONEY_BACK_DAYS,
  PAID_PLANS,
  type PaidPlan,
  PLAN_NAMES,
  type Plan,
  PRICING,
} from "@/lib/pricing";
import { PRODUCT_FACTS } from "@/lib/product-facts";
import { type Faq, faqSection } from "./markdown-pages";

const PLANS: Plan[] = ["free", ...PAID_PLANS];

const cell = (value: CellValue) =>
  value === true
    ? "Yes"
    : value === false
      ? "No"
      : value.replaceAll("|", "\\|");

export interface PricingMarkdownInput {
  origin: URL;
  limits: PlanLimitsByPlan;
  offered: PricingOptions;
  faqs: Faq[];
}

/** /pricing as Markdown: plans, every limit, the guarantee and the FAQ. */
export function pricingMarkdown({
  origin,
  limits,
  offered,
  faqs,
}: PricingMarkdownInput): string {
  const abs = (path: string) => new URL(path, origin).toString();
  const highlights = buildHighlights(limits, offered);
  const price = (plan: Plan) => {
    if (plan === "free") return formatPrice(0, "USD");
    const paid = PRICING[plan as PaidPlan];
    return `${formatPrice(paid.month.amounts.USD, "USD")} a month or ${formatPrice(paid.year.amounts.USD, "USD")} a year (${localPricesNote(plan as PaidPlan)})`;
  };

  const plans = PLANS.map(
    (plan) =>
      `### ${PLAN_NAMES[plan]}: ${price(plan)}\n\n${plan === "business" ? "Everything in Pro, plus:\n\n" : ""}${highlights[plan].map((line) => `- ${line}`).join("\n")}`,
  ).join("\n\n");

  const header = `| Feature | ${PLANS.map((plan) => PLAN_NAMES[plan]).join(" | ")} |\n| --- | ${PLANS.map(() => "---").join(" | ")} |`;
  const inr = priceRow("INR");
  const eur = priceRow("EUR");
  const table = buildComparison(limits, "USD", offered)
    .map((group) => {
      const rows =
        group.title === "Price"
          ? [
              ...group.rows,
              { ...inr, feature: "Price in India" },
              ...(EUR_PRICES
                ? [{ ...eur, feature: "Price in the EU and EEA" }]
                : []),
            ]
          : group.rows;
      return [
        `| **${group.title}** | ${PLANS.map(() => "").join(" | ")} |`,
        ...rows.map(
          (row) =>
            `| ${row.feature}${row.hint ? ` (${row.hint})` : ""} | ${PLANS.map((plan) => cell(row.values[plan])).join(" | ")} |`,
        ),
      ].join("\n");
    })
    .join("\n");

  return `${[
    "# QRdx pricing",
    `> ${buildPricingIntro(offered)} Customers in India are charged in rupees, ${EUR_PRICES ? "customers in the EU and EEA in euros, " : ""}everyone else in US dollars. The first payment for a paid plan comes with a ${MONEY_BACK_DAYS}-day money-back guarantee.`,
    `URL: ${abs("/pricing")}`,
    "## Plans",
    plans,
    "## Compare plans",
    `${header}\n${table}`,
    `## ${GUARANTEE_NAME}`,
    `${GUARANTEE_PROMISES.map((promise) => `- **${promise.title}.** ${promise.body.replace("{freezeFromDate}", PRODUCT_FACTS.freezeFromDate)}`).join("\n")}\n\nMore: ${abs("/guarantee")}`,
    "## FAQ",
    faqSection(faqs),
    "## More",
    [
      `- [Plans and limits](${abs("/docs/plans-and-limits")}): what happens at each limit`,
      `- [Enterprise](${abs("/enterprise")}): custom price, the Business plan under a contract. Adds: ${ENTERPRISE_ADDS.join("; ")}`,
      `- [Security](${abs("/security")}): how QRdx protects accounts and data`,
      `- [Help with billing](${abs("/docs/help")})`,
      `- [Site index for LLMs](${abs("/llms.txt")})`,
    ].join("\n"),
  ].join("\n\n")}\n`;
}
