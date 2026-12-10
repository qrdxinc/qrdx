import { ArrowRight, Link21, MoneySend, ProfileAdd } from "iconsax-reactjs";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Band, PageHero, Row, SectionHead } from "@/components/clean/parts";
import { referralLinkLabel } from "@/lib/affiliates/links";
import {
  AFFILIATE_COMMISSION_MONTHS,
  AFFILIATE_COMMISSION_PERCENT,
  AFFILIATE_HOLD_DAYS,
  AFFILIATE_MIN_PAYOUT_LABEL,
  AFFILIATE_PAYOUT_METHOD,
  AFFILIATE_TERMS_NOTICE_DAYS,
  EXAMPLE_REFERRAL_CODE,
} from "@/lib/affiliates/terms";
import { isFeatureAvailable } from "@/lib/feature-availability";
import { createMetadata } from "@/lib/metadata";
import { ApplyForm } from "./apply-form";

// Every number on this page comes from lib/affiliates/terms.ts, the same
// constants the commission code uses.

export const metadata: Metadata = createMetadata({
  title: `QRdx Affiliate Program: Earn ${AFFILIATE_COMMISSION_PERCENT}% for ${AFFILIATE_COMMISSION_MONTHS} Months`,
  description: `Refer people to QRdx and earn ${AFFILIATE_COMMISSION_PERCENT}% of what they pay in their first ${AFFILIATE_COMMISSION_MONTHS} months as paying customers. Paid by ${AFFILIATE_PAYOUT_METHOD} each month from ${AFFILIATE_MIN_PAYOUT_LABEL}.`,
  path: "/affiliates",
});

const steps = [
  {
    icon: ProfileAdd,
    title: "Apply",
    body: "Tell us where you'd share QRdx. We review each application by hand.",
  },
  {
    icon: Link21,
    title: "Share your link",
    body: `Once you're approved you get a link like ${referralLinkLabel(EXAMPLE_REFERRAL_CODE)}, with a random code you can swap once for one you choose. People who open it and create a QRdx account in that visit are your referrals.`,
  },
  {
    icon: MoneySend,
    title: "Get paid",
    body: `When a referral pays, you earn ${AFFILIATE_COMMISSION_PERCENT}% of it, for their first ${AFFILIATE_COMMISSION_MONTHS} months as a paying customer. We pay by ${AFFILIATE_PAYOUT_METHOD} once a month.`,
  },
];

const terms: { term: string; detail: string }[] = [
  {
    term: "Commission",
    detail: `${AFFILIATE_COMMISSION_PERCENT}% of what a customer you referred pays, after discounts and before tax, for their first ${AFFILIATE_COMMISSION_MONTHS} months as a paying customer. After that, nothing.`,
  },
  {
    term: "Waiting period",
    detail: `Each commission waits ${AFFILIATE_HOLD_DAYS} days. If the payment is refunded or charged back in that time, the commission is cancelled.`,
  },
  {
    term: "Payouts",
    detail: `By ${AFFILIATE_PAYOUT_METHOD}, in US dollars, once a month, sent by hand by the QRdx team. The minimum is ${AFFILIATE_MIN_PAYOUT_LABEL} for everything payable together: commissions in other currencies, such as Indian rupees, count at their US-dollar value on the payout date, at the European Central Bank's reference rate. What's below the minimum carries over to the next month.`,
  },
  {
    term: "Who counts",
    detail:
      "New QRdx accounts created in the same visit as a click on your link. A sign-up on a later visit doesn't count. An account that already exists can't be referred, and an account keeps the first referral it gets.",
  },
  {
    term: "Not your own",
    detail:
      "No commission on your own account, on an account using your email address under another spelling (such as you+qrdx@example.com), or on anyone in a workspace you're a member of.",
  },
  {
    term: "Taxes",
    detail: "You handle the taxes on what you earn.",
  },
  {
    term: "Fair play",
    detail:
      "No spam, no bidding on QRdx's name in search ads, and no misleading claims about QRdx. We can reject an application or suspend an affiliate account, and cancel commissions from fraud or made by mistake.",
  },
  {
    term: "Changes",
    detail: `We tell you ${AFFILIATE_TERMS_NOTICE_DAYS} days before the terms change. Commissions you've already earned keep the terms they were earned under, and if the program ends, a payable balance from ${AFFILIATE_MIN_PAYOUT_LABEL} is paid.`,
  },
];

export default function AffiliatesPage() {
  if (!isFeatureAvailable("affiliates")) notFound();
  return (
    <main className="flex w-full flex-col">
      <PageHero
        crumbs={[
          { name: "Home", path: "/" },
          { name: "Affiliate program", path: "/affiliates" },
        ]}
        lede={`Share QRdx with people who make QR codes. When someone you refer becomes a paying customer, you earn ${AFFILIATE_COMMISSION_PERCENT}% of what they pay for their first ${AFFILIATE_COMMISSION_MONTHS} months.`}
        title={`Earn ${AFFILIATE_COMMISSION_PERCENT}% for ${AFFILIATE_COMMISSION_MONTHS} months`}
      >
        <div className="hc-btns">
          <a className="hc-b sec" href="/legal/affiliate-terms">
            Read the terms
          </a>
          <Link className="hc-b pri" href="#apply">
            Apply
            <ArrowRight aria-hidden className="hc-ix go" />
          </Link>
        </div>
      </PageHero>
      <Band />

      <section aria-labelledby="how">
        <SectionHead id="how" title="How it works" />
        <Row inner="hc-cells c3">
          {steps.map((step, index) => (
            <div className="hc-cell" key={step.title}>
              <step.icon aria-hidden className="hc-ix" />
              <span aria-hidden className="qx-num mt-4">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="mt-1!">{step.title}</h3>
              <p>{step.body}</p>
            </div>
          ))}
        </Row>
      </section>
      <Band />

      <section aria-labelledby="terms">
        <SectionHead
          id="terms"
          sub={
            <>
              The full text is in the{" "}
              <a href="/legal/affiliate-terms">affiliate terms</a>.
            </>
          }
          title="The terms, in plain words"
        />
        <Row>
          <dl className="qx-terms">
            {terms.map((item) => (
              <div key={item.term}>
                <dt>{item.term}</dt>
                <dd>{item.detail}</dd>
              </div>
            ))}
          </dl>
        </Row>
      </section>
      <Band />

      <section aria-labelledby="tracking">
        <SectionHead id="tracking" title="How referrals are counted" />
        <Row>
          <div className="hc-text qx-prose">
            <p>
              Your link takes people to the QRdx home page with your code. If
              they sign up during that visit, without reloading the page or
              opening QRdx in a new tab, the code goes along with the sign-up
              and the new account is your referral.
            </p>
            <p>
              That's the only way a referral counts. No cookie and nothing else
              is stored on their device, so if they come back later and sign up
              then, the account isn't your referral.
            </p>
            <p>
              Visits to your link are counted without cookies. You see how many
              people visited, signed up and became paying customers, never who
              they are.
            </p>
          </div>
        </Row>
      </section>
      <Band />

      <section
        aria-labelledby="apply-title"
        className="scroll-mt-24"
        id="apply"
      >
        <SectionHead
          id="apply-title"
          sub="It takes a minute. Once you're approved, your link and earnings are in Settings, under Affiliate program."
          title="Apply"
        />
        <Row inner="qx-form-cell">
          <div className="max-w-xl">
            <ApplyForm />
          </div>
        </Row>
      </section>
    </main>
  );
}
