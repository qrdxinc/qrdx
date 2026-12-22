import {
  ArrowRight,
  Buildings,
  Global,
  Key,
  People,
  Printer,
  ShieldTick,
} from "iconsax-reactjs";
import type { Metadata } from "next";
import Link from "next/link";
import { Band, PageHero, Row, SectionHead } from "@/components/clean/parts";
import { pricingHref } from "@/lib/checkout-surface";
import { createMetadata } from "@/lib/metadata";
import {
  AI_ART_PER_MONTH,
  API_REQUESTS_PER_DAY,
  CUSTOM_DOMAINS,
  PRO_TEAM_MEMBERS,
} from "@/lib/plan-allowances";
import { playgroundHref } from "@/lib/playground-links";
import {
  displayPlanAmount,
  formatPrice,
  MONEY_BACK_DAYS,
  WINTER30_CODE,
  WINTER30_PERCENT,
  winter30Active,
} from "@/lib/pricing";

const businessYear = displayPlanAmount("business", "year", "USD");
const businessMonth = displayPlanAmount("business", "month", "USD");
const businessYearUsd = formatPrice(businessYear.list, "USD", "en");
const businessMonthUsd = formatPrice(businessMonth.list, "USD", "en");
const saleOn = winter30Active();
const businessYearSaleUsd =
  businessYear.sale === null
    ? null
    : formatPrice(businessYear.sale, "USD", "en");
const businessMonthSaleUsd =
  businessMonth.sale === null
    ? null
    : formatPrice(businessMonth.sale, "USD", "en");
const businessYearOffer =
  saleOn && businessYearSaleUsd
    ? `${businessYearSaleUsd}/year for the first cycle with ${WINTER30_CODE} (then ${businessYearUsd}/year)`
    : `${businessYearUsd}/year`;
const businessYearCta =
  saleOn && businessYearSaleUsd
    ? `${businessYearSaleUsd}/yr`
    : `${businessYearUsd}/yr`;

export const metadata: Metadata = createMetadata({
  title: "QRdx for Agencies, Print Studios & Teams",
  description: `Team workspaces, read-only client portals, SSO, up to ${CUSTOM_DOMAINS.business} custom domains, and dynamic QR codes that keep redirecting even after cancellation. Business is ${businessYearOffer}.`,
  path: "/teams",
});

const capabilities = [
  {
    icon: People,
    title: "Team workspaces & roles",
    body: `Invite everyone on your team with no per-seat fee on Business (Pro includes up to ${PRO_TEAM_MEMBERS} seats). Assign Owner, Admin, Member, Billing, or Viewer roles and organize client work in shared folders.`,
  },
  {
    icon: Buildings,
    title: "White-label client portal",
    body: "Give each client a read-only portal under your own brand where they see only the folders you pick, complete with unbranded scan reports and zero QRdx footer.",
  },
  {
    icon: Global,
    title: `Up to ${CUSTOM_DOMAINS.business} custom domains`,
    body: "Serve short links from your agency domain or each client's own domain so printed flyers, packaging, and menus never show a third-party link shortener.",
  },
  {
    icon: Key,
    title: "SSO, required 2FA & audit log",
    body: "Enforce SAML or OIDC single sign-on, require two-step verification across the workspace, and review who created, edited, or redirected any code in the audit log.",
  },
  {
    icon: ShieldTick,
    title: "Never-hostage dynamic QR codes",
    body: "Every dynamic code keeps redirecting on every plan — even after a downgrade, a failed payment, or a cancellation. Printed collateral never breaks when a client campaign ends.",
  },
  {
    icon: Printer,
    title: "Print-ready vector export & scan score",
    body: "Export SVG, PDF, and EPS at exact physical dimensions in RGB or CMYK with bleed and crop marks, and run the camera-blur scan check before sending artwork to press.",
  },
];

const audiences = [
  {
    title: "Marketing & creative agencies",
    body: "Manage multiple client campaigns in one workspace, connect client-owned domains, and hand clients a read-only portal for live scan numbers without buying extra seats.",
  },
  {
    title: "Print & engraving studios",
    body: "Generate vector SVG/EPS/PDF codes at exact plate or card sizes, check scannability before engraving or offset printing, and repoint links if a customer changes URLs later.",
  },
  {
    title: "Multi-location & in-house teams",
    body: "Roll out menus, signage, and packaging across dozens of locations with bulk CSV creation, webhooks, and a REST API rated up to 100,000 requests per day.",
  },
];

const included: { term: string; detail: string }[] = [
  {
    term: "Business yearly",
    detail:
      saleOn && businessYearSaleUsd && businessMonthSaleUsd
        ? `${businessYearSaleUsd}/year for the first cycle with ${WINTER30_CODE} (${WINTER30_PERCENT}% off, then ${businessYearUsd}/year), or ${businessMonthSaleUsd}/month billed monthly (then ${businessMonthUsd}/month), with unlimited team members in one workspace and a ${MONEY_BACK_DAYS}-day money-back guarantee.`
        : `${businessYearUsd}/year (or ${businessMonthUsd}/month billed monthly), with unlimited team members in one workspace and a ${MONEY_BACK_DAYS}-day money-back guarantee.`,
  },
  {
    term: "Custom domains",
    detail: `Up to ${CUSTOM_DOMAINS.business} verified custom domains per workspace, with automatic TLS and per-code domain selection.`,
  },
  {
    term: "API & automation",
    detail: `${API_REQUESTS_PER_DAY.business.toLocaleString("en-US")} REST API requests per day, signed webhooks, MCP server, CLI, and ${AI_ART_PER_MONTH.business} pooled AI art generations per month.`,
  },
  {
    term: "Link guarantee",
    detail:
      "Dynamic codes keep redirecting even if you cancel or move to Free. Read the written commitment at /guarantee.",
  },
];

export default function TeamsPage() {
  const businessPricingUrl = `${pricingHref("teams_page")}&interval=year`;

  return (
    <main className="flex w-full flex-col">
      <PageHero
        crumbs={[
          { name: "Home", path: "/" },
          { name: "Agencies & Teams", path: "/teams" },
        ]}
        lede={`Built for agencies, print studios, and marketing teams that ship QR codes on real print. Team workspaces, client portals, SSO, custom domains, and dynamic codes that never go hostage — ${businessYearOffer} for the whole team.`}
        title="QR codes built for agencies, print studios, and teams"
      >
        <div className="hc-btns">
          <Link className="hc-b sec" href={playgroundHref()}>
            Try the playground
          </Link>
          <a className="hc-b pri" href={businessPricingUrl}>
            Get Business ({businessYearCta})
            <ArrowRight aria-hidden className="hc-ix go" />
          </a>
        </div>
      </PageHero>
      <Band />

      <section aria-labelledby="capabilities">
        <SectionHead
          id="capabilities"
          sub="Everything a team needs to design, print, hand off, and measure dynamic QR codes without per-seat pricing."
          title="What's included for teams"
        />
        <Row inner="hc-cells c3">
          {capabilities.map((item) => (
            <div className="hc-cell" key={item.title}>
              <item.icon aria-hidden className="hc-ix" />
              <h3 className="mt-4!">{item.title}</h3>
              <p>{item.body}</p>
            </div>
          ))}
        </Row>
      </section>
      <Band />

      <section aria-labelledby="audiences">
        <SectionHead id="audiences" title="Who uses QRdx Business" />
        <Row inner="hc-cells c3">
          {audiences.map((item, index) => (
            <div className="hc-cell" key={item.title}>
              <span aria-hidden className="qx-num">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="mt-2!">{item.title}</h3>
              <p>{item.body}</p>
            </div>
          ))}
        </Row>
      </section>
      <Band />

      <section aria-labelledby="pricing-summary">
        <SectionHead
          id="pricing-summary"
          sub={
            <>
              Flat workspace pricing — no per-seat fees and no scan caps. See
              all tiers on <a href={businessPricingUrl}>the pricing page</a> or
              read our <a href="/guarantee">never-hostage guarantee</a>.
            </>
          }
          title={
            saleOn && businessYearSaleUsd
              ? `Business at ${businessYearSaleUsd}/year with ${WINTER30_CODE}`
              : `Business at ${businessYearUsd}/year`
          }
        />
        <Row>
          <dl className="qx-terms">
            {included.map((item) => (
              <div key={item.term}>
                <dt>{item.term}</dt>
                <dd>{item.detail}</dd>
              </div>
            ))}
          </dl>
          <div className="hc-btns mt-8">
            <a className="hc-b pri" href={businessPricingUrl}>
              Start Business ({businessYearCta})
              <ArrowRight aria-hidden className="hc-ix go" />
            </a>
            <a className="hc-b sec" href="/docs/help/contact">
              Talk to us
            </a>
          </div>
        </Row>
      </section>
    </main>
  );
}
