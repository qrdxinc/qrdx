"use client";

import { track } from "@repo/analytics";
import { authClient } from "@repo/auth/client";
import { toast } from "@repo/design-system";
import { GithubLogo, Tick } from "@repo/design-system/components/icons";
import { ModuleOrbit } from "@repo/design-system/components/loaders";
import { Badge } from "@repo/design-system/components/ui/badge";
import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { Book1, Code1, Driver } from "iconsax-reactjs";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { useAvailability } from "@/components/availability-provider";
import { LocaleLink } from "@/components/i18n/locale-link";
import { EASE_CLASS } from "@/components/mockups/motion";
import { useSlidingPill } from "@/components/mockups/sliding-pill";
import {
  CELL_PAD,
  LEDE_MEASURE,
  RAIL_INSET,
} from "@/components/sections/frame";
import { CurrencyNote } from "@/components/sections/pricing/currency-note";
import { EnterpriseCard } from "@/components/sections/pricing/enterprise-card";
import { InvoiceRequestDialog } from "@/components/sections/pricing/invoice-request-dialog";
import {
  PLAN_CODE_LEVELS,
  PlanCode,
} from "@/components/sections/pricing/plan-code";
import { PricingOffers } from "@/components/sections/pricing/pricing-offers";
import { maxYearlySavingsPercent } from "@/components/sections/pricing/savings";
import { SectionStrip } from "@/components/sections/section-strip";
import { FRAME_LABEL, PAGE_TITLE } from "@/components/sections/type-scale";
import { siteConfig } from "@/config/site";
import {
  type KnownCheckoutSurface,
  knownCheckoutSurface,
  SURFACE_PARAM,
} from "@/lib/checkout-surface";
import { usePostLoginAction } from "@/lib/hooks/use-post-login-action";
import { useSubscription } from "@/lib/hooks/use-subscription";
import {
  BILLING_INTERVALS,
  type BillingInterval,
  EUR_PRICES,
  formatPrice,
  PAID_PLANS,
  type PaidPlan,
  PLAN_NAMES,
  type Plan,
  PRICING,
  type PricingCurrency,
  parseBillingInterval,
} from "@/lib/pricing";
import { DEFAULT_NEXT_PATH } from "@/lib/safe-redirect";
import { startCheckout as requestCheckout } from "@/lib/widget-routes/client";
import { useAuthStore } from "@/store/auth-store";

interface PricingSectionProps {
  /** Display currency (lib/region); checkout currency is Polar's choice. */
  currency: PricingCurrency;
  /**
   * The signed-in user's own plan as the server read it; null when signed
   * out. Given, the cards use it and ask the browser for nothing. Left out
   * (a page that can't read the session on the server, like the marketing
   * site's), they read it in the browser: the session, then
   * GET /api/subscription.
   */
  currentPlan?: Plan | null;
  /** The intro under the title (buildPricingIntro: only what's offered here). */
  description: string;
  /** Card feature lists, built from lib/plans on the server. */
  highlights: Record<Plan, string[]>;
  /**
   * The billing period `?interval=month|year` asked for (null: none, so
   * yearly). Left out (a page that doesn't read its search params, like the
   * marketing site's), the cards read it from the address after loading.
   */
  initialInterval?: BillingInterval | null;
  /**
   * What these cards' checkouts record as the button that led to them
   * (lib/checkout-surface.ts): "pricing_page" unless the page says
   * otherwise (the marketing site's: "site_pricing"). A link that came
   * here with `?from=<surface>` (an email, the sidebar) records that one.
   */
  surface?: KnownCheckoutSurface;
}

const PORTAL_HREF = "/settings/portal";

function isPaidPlan(value: unknown): value is PaidPlan {
  return PAID_PLANS.includes(value as PaidPlan);
}

function isInterval(value: unknown): value is BillingInterval {
  return BILLING_INTERVALS.includes(value as BillingInterval);
}

function BillingToggle({
  interval,
  onChange,
  savings,
}: {
  interval: BillingInterval;
  onChange: (interval: BillingInterval) => void;
  savings: number;
}) {
  const t = useTranslations("pricing.billing");
  const { pill, capture } = useSlidingPill();
  return (
    <fieldset className="flex h-10 w-fit items-center rounded-full border bg-muted/60 p-1">
      <legend className="sr-only">{t("legend")}</legend>
      {BILLING_INTERVALS.map((option) => (
        <button
          aria-pressed={interval === option}
          className="relative flex h-8 cursor-pointer items-center rounded-full px-4 outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          key={option}
          onClick={() => {
            if (interval !== option) capture();
            onChange(option);
          }}
          type="button"
        >
          {interval === option && (
            <span
              className="absolute inset-0 rounded-full bg-background shadow-xs ring-1 ring-border dark:bg-accent"
              ref={pill}
            />
          )}
          <span
            className={cn(
              "relative flex items-center gap-2 text-sm font-medium transition-colors",
              interval === option
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t(option)}
            {option === "year" && savings > 0 && (
              <SavingsBadge>{t("saveUpTo", { percent: savings })}</SavingsBadge>
            )}
          </span>
        </button>
      ))}
    </fieldset>
  );
}

function SavingsBadge({ children }: { children: React.ReactNode }) {
  return (
    <Badge className="tabular-nums" variant="secondary">
      {children}
    </Badge>
  );
}

function FeatureList({ items, lead }: { items: string[]; lead?: string }) {
  return (
    <div className="flex flex-col gap-3">
      {lead && <p className="text-sm font-medium">{lead}</p>}
      <ul className="flex flex-col gap-2.5">
        {items.map((item) => (
          <li className="flex items-start gap-2.5 text-sm" key={item}>
            <Tick
              aria-hidden
              className="mt-0.5 size-4 shrink-0 text-muted-foreground"
              strokeWidth={2}
            />
            <span className="text-foreground/90">{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PriceLine({
  plan,
  interval,
  currency,
  toggled,
}: {
  plan: Plan;
  interval: BillingInterval;
  currency: PricingCurrency;
  /** True once the visitor has switched the billing period. */
  toggled: boolean;
}) {
  const t = useTranslations("pricing");
  const locale = useLocale();
  const price = (amount: number) => formatPrice(amount, currency, locale);
  if (plan === "free") {
    return (
      <div className="flex flex-col gap-1.5">
        <p className="flex items-baseline gap-1.5">
          <span className="text-4xl font-semibold tracking-tight tabular-nums">
            {price(0)}
          </span>
          <span className="text-sm text-muted-foreground">
            {t("price.forever")}
          </span>
        </p>
        <p className="text-xs text-muted-foreground">{t("price.noCard")}</p>
      </div>
    );
  }

  const amount = PRICING[plan][interval].amounts[currency];
  const monthly = PRICING[plan].month.amounts[currency];
  const savings = Math.round((1 - amount / (monthly * 12)) * 100);

  return (
    <div className="flex flex-col gap-1.5">
      <p className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
        <span
          className={cn(
            "text-4xl font-semibold tracking-tight tabular-nums",
            // Server HTML shows the price; only later changes animate in.
            toggled &&
              "animate-in fade-in-0 slide-in-from-bottom-1 duration-220 motion-reduce:animate-none",
            toggled && EASE_CLASS,
          )}
          key={`${interval}-${currency}`}
        >
          {price(amount)}
        </span>
        <span className="text-sm text-muted-foreground">
          {interval === "year" ? t("price.perYear") : t("price.perMonth")}
        </span>
        {interval === "year" && savings > 0 && (
          <span className="ml-1 self-center">
            <SavingsBadge>
              {t("billing.save", { percent: savings })}
            </SavingsBadge>
          </span>
        )}
      </p>
      <p className="text-xs text-muted-foreground">
        {interval === "year"
          ? t("price.aboutMonthly", { price: price(Math.round(amount / 12)) })
          : t("price.billedMonthly")}
      </p>
    </div>
  );
}

export function PricingSection({
  currency,
  currentPlan: serverPlan,
  description,
  highlights,
  initialInterval,
  surface: pageSurface = "pricing_page",
}: PricingSectionProps) {
  const t = useTranslations("pricing");
  const sections = useTranslations("sections");
  const locale = useLocale();
  // "Free" is translated; "Pro" and "Business" stay in English.
  const planName = (plan: Plan) =>
    plan === "free" ? t("plans.free") : PLAN_NAMES[plan];
  const [interval, setInterval] = useState<BillingInterval>(
    initialInterval ?? "year",
  );
  const [toggled, setToggled] = useState(false);
  // In-app upgrade links preselect a period (/pricing?interval=month). A
  // page that didn't pass it: read it once the cards are in the browser.
  useEffect(() => {
    if (initialInterval !== undefined) return;
    const asked = parseBillingInterval(
      new URLSearchParams(window.location.search).get("interval"),
    );
    if (asked) setInterval(asked);
  }, [initialInterval]);
  // The link that brought them here (/pricing?from=limit_email), checked
  // against the list; read once the cards are in the browser.
  const [from, setFrom] = useState<KnownCheckoutSurface | null>(null);
  useEffect(() => {
    setFrom(
      knownCheckoutSurface(
        new URLSearchParams(window.location.search).get(SURFACE_PARAM),
      ),
    );
  }, []);
  const surface = from ?? pageSurface;
  const changeInterval = (next: BillingInterval) => {
    setToggled(true);
    setInterval(next);
  };
  const [pendingPlan, setPendingPlan] = useState<PaidPlan | null>(null);
  const [isPending, startTransition] = useTransition();
  const { data: session, isPending: sessionPending } = authClient.useSession();
  // Without the server's plan: the visitor's plan from GET /api/subscription
  // (signed in only). With it, nothing is fetched.
  const readPlan = serverPlan === undefined;
  const { subscriptionStatus, isPending: planUnanswered } = useSubscription({
    enabled: readPlan,
  });
  const currentPlan: Plan | null = readPlan
    ? (subscriptionStatus?.plan ?? null)
    : serverPlan;
  // Without the server's plan, until the browser knows who this is and what
  // they pay for (the session, then the plan's first answer): the buttons
  // wait rather than offer sign-up or an upgrade to someone who has one. A
  // failed plan request ends the wait: the cards then show no plan, and
  // checkout itself refuses a second subscription.
  const planPending =
    readPlan && (sessionPending || (Boolean(session?.user) && planUnanswered));
  const { openAuthDialog } = useAuthStore();
  const isSignedIn = Boolean(session?.user) || currentPlan !== null;
  // Agency tools: Business yearly can be paid by invoice where QRdx offers it.
  const invoices = useAvailability().has("invoiceRequests");
  const [invoiceOpen, setInvoiceOpen] = useState(false);

  const startCheckout = (
    plan: PaidPlan,
    billing: BillingInterval,
    via: KnownCheckoutSurface,
  ) => {
    setPendingPlan(plan);
    startTransition(async () => {
      const result = await requestCheckout({
        plan,
        interval: billing,
        surface: via,
      });
      if ("url" in result) {
        track("checkout_started", { plan, interval: billing, surface: via });
        window.location.assign(result.url);
        return;
      }
      setPendingPlan(null);
      if (result.reason === "sign_in") {
        openAuthDialog("upgrade", {
          action: "CHECKOUT",
          data: { plan, interval: billing, surface: via },
        });
        return;
      }
      if (result.reason === "subscribed") {
        toast.error(result.error, {
          action: {
            label: t("cards.openPortal"),
            onClick: () => window.location.assign(PORTAL_HREF),
          },
        });
        return;
      }
      toast.error(result.error);
    });
  };

  usePostLoginAction<{
    plan?: unknown;
    interval?: unknown;
    surface?: unknown;
  }>("CHECKOUT", (data) => {
    startCheckout(
      isPaidPlan(data?.plan) ? data.plan : "pro",
      isInterval(data?.interval) ? data.interval : "year",
      knownCheckoutSurface(data?.surface) ?? pageSurface,
    );
  });

  const onUpgrade = (plan: PaidPlan) => {
    track("upgrade_clicked", { plan, surface });
    if (!isSignedIn) {
      openAuthDialog("upgrade", {
        action: "CHECKOUT",
        data: { plan, interval, surface },
      });
      return;
    }
    startCheckout(plan, interval, surface);
  };

  const paidAction = (plan: PaidPlan) => {
    if (!PRICING[plan][interval].productId) {
      return {
        button: (
          <Button className="w-full" disabled variant="outline">
            {t("cards.comingSoon")}
          </Button>
        ),
        caption: t("cards.notAvailable", { plan: planName(plan) }),
      };
    }
    if (currentPlan === plan) {
      return {
        button: (
          <Button asChild className="w-full" variant="outline">
            {/* Route handler that redirects off-site, so no <Link>. */}
            <a href={PORTAL_HREF}>{t("cards.manage")}</a>
          </Button>
        ),
        caption: t("cards.current"),
      };
    }
    // Agency tools: anyone not on Business yet can ask to pay a year by invoice.
    const invoiceLink =
      plan === "business" && interval === "year" && invoices && !planPending ? (
        <button
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded-sm text-xs underline-offset-4 transition-colors hover:underline focus-visible:ring-2 focus-visible:outline-none"
          onClick={() => {
            if (!isSignedIn) {
              openAuthDialog("upgrade");
              return;
            }
            setInvoiceOpen(true);
          }}
          type="button"
        >
          {t("invoice.open")}
        </button>
      ) : undefined;
    if (currentPlan && currentPlan !== "free") {
      return {
        button: (
          <Button asChild className="w-full" variant="outline">
            <a href={PORTAL_HREF}>
              {t("cards.switchTo", { plan: planName(plan) })}
            </a>
          </Button>
        ),
        caption: invoiceLink ? (
          <div className="flex flex-col items-center gap-1">
            <span>{t("cards.portalNote")}</span>
            {invoiceLink}
          </div>
        ) : (
          t("cards.portalNote")
        ),
      };
    }
    const busy = isPending && pendingPlan === plan;
    return {
      button: (
        <Button
          className="w-full"
          disabled={isPending || planPending}
          onClick={() => onUpgrade(plan)}
          variant={plan === "pro" ? "default" : "outline"}
        >
          {busy ? (
            <>
              <ModuleOrbit aria-hidden />
              {t("cards.redirecting")}
            </>
          ) : (
            t(`tiers.${plan}.cta`)
          )}
        </Button>
      ),
      caption: invoiceLink,
    };
  };

  const cards: {
    plan: Plan;
    lead?: string;
    action: { button: React.ReactNode; caption?: React.ReactNode };
  }[] = [
    {
      plan: "free",
      action: {
        button: planPending ? (
          // Not known yet whether this is a sign-up or the dashboard.
          <Button className="w-full" disabled variant="outline">
            {t("tiers.free.cta")}
          </Button>
        ) : (
          <Button asChild className="w-full" variant="outline">
            {/* Signed out: a free account (sign-up, or sign-in for someone
                who has one), then the dashboard. */}
            <LocaleLink
              href={
                isSignedIn
                  ? "/dashboard"
                  : `/sign-in?next=${encodeURIComponent(DEFAULT_NEXT_PATH)}`
              }
              onClick={(event) => {
                if (isSignedIn) return;
                if (
                  event.metaKey ||
                  event.ctrlKey ||
                  event.shiftKey ||
                  event.button !== 0
                ) {
                  return;
                }
                event.preventDefault();
                openAuthDialog("nav", {
                  mode: "auto",
                  callbackURL: DEFAULT_NEXT_PATH,
                });
              }}
            >
              {isSignedIn ? t("cards.goToDashboard") : t("tiers.free.cta")}
            </LocaleLink>
          </Button>
        ),
        caption: currentPlan === "free" ? t("cards.current") : undefined,
      },
    },
    {
      plan: "pro",
      lead: t("cards.leadPro"),
      action: paidAction("pro"),
    },
    {
      plan: "business",
      lead: t("cards.leadBusiness"),
      action: paidAction("business"),
    },
  ];

  return (
    <>
      {/* The page's hero, the one block it centres: plain, a finder under
          the header and above the plans' band (frame.ts). */}
      <section className="relative w-full">
        <div className="relative mx-auto flex max-w-[50rem] flex-col items-center gap-4 px-10 pt-8 pb-8 text-center md:pt-14 md:pb-14">
          <p className={cn(FRAME_LABEL, "text-muted-foreground")}>
            {t("header.eyebrow")}
          </p>
          <h1 className={PAGE_TITLE}>{t("header.title")}</h1>
          <p
            className={cn(
              LEDE_MEASURE,
              "text-pretty text-muted-foreground md:text-lg",
            )}
          >
            {description}
          </p>
          <div className="mt-4 flex flex-col items-center gap-4">
            <BillingToggle
              interval={interval}
              onChange={changeInterval}
              savings={maxYearlySavingsPercent(currency)}
            />
            <CurrencyNote currency={currency} from={from} />
          </div>
        </div>
      </section>

      <section className="relative flex w-full flex-col" id="pricing">
        <SectionStrip label={sections("plans")} />
        {/* One ruled table of plans, rail to rail: four columns on wide
            screens, two by two on tablets, stacked on phones. The hairlines
            between them are the grid's own background showing through. */}
        <div
          className={cn(
            RAIL_INSET,
            "grid gap-px bg-border md:grid-cols-2 xl:grid-cols-4",
          )}
        >
          {cards.map(({ plan, lead, action }) => {
            // The plan QRdx recommends for most people who print a code:
            // a soft fill (the foreground at 4 %) and a label, nothing else.
            const recommended = plan === "pro";
            return (
              <article
                className={cn(
                  "flex flex-col gap-6",
                  CELL_PAD,
                  recommended
                    ? "bg-[color-mix(in_oklab,var(--foreground)_4%,var(--background))]"
                    : "bg-background",
                )}
                key={plan}
              >
                <div className="flex flex-col gap-1.5">
                  <h2 className="flex flex-wrap items-center gap-2 text-lg font-semibold tracking-tight">
                    {planName(plan)}
                    {recommended && (
                      <Badge variant="outline">{t("cards.recommended")}</Badge>
                    )}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {t(`tiers.${plan}.tagline`)}
                  </p>
                </div>
                {/* The plan's code behind its price, or at the cell's foot
                    in the four-column row (plan-code.tsx). */}
                <div className="relative">
                  <PlanCode level={PLAN_CODE_LEVELS[plan]} place="price" />
                  <div className="relative">
                    <PriceLine
                      currency={currency}
                      interval={interval}
                      plan={plan}
                      toggled={toggled}
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  {action.button}
                  {action.caption && (
                    <div className="text-center text-xs text-muted-foreground">
                      {action.caption}
                    </div>
                  )}
                </div>
                <hr className="border-border" />
                <FeatureList items={highlights[plan]} lead={lead} />
                <PlanCode level={PLAN_CODE_LEVELS[plan]} place="foot" />
              </article>
            );
          })}
          {/* Enterprise: the Business plan under a contract (lib/enterprise.ts) */}
          <EnterpriseCard />
        </div>

        {/* Under the plans: three ruled rows rail to rail, the offers, the
            self-hosting line and the checkout footnote. */}
        <div className={cn(RAIL_INSET, "flex flex-col divide-y border-t")}>
          {/* Money-back guarantee and non-profit discount (pricing/pricing-offers.tsx) */}
          <div className={CELL_PAD}>
            <PricingOffers signedIn={isSignedIn} />
          </div>

          {invoices && isSignedIn && (
            <InvoiceRequestDialog
              email={session?.user?.email ?? ""}
              onOpenChange={setInvoiceOpen}
              open={invoiceOpen}
              planName={PLAN_NAMES.business}
            />
          )}

          {/* Self-hosting: a row under the plans, no box of its own. */}
          <div
            className={cn(
              CELL_PAD,
              "flex flex-col gap-4 md:flex-row md:items-center md:justify-between",
            )}
          >
            <div className="flex items-start gap-4">
              <Driver
                aria-hidden
                className="mt-0.5 size-5 shrink-0 text-foreground/80"
              />
              <div className="flex flex-col gap-1">
                <h2 className="flex flex-wrap items-baseline gap-x-2 font-semibold tracking-tight">
                  {t("selfHost.title")}
                  <span className="text-sm font-normal text-muted-foreground">
                    {formatPrice(0, currency, locale)} · AGPL-3.0
                  </span>
                </h2>
                <p className="max-w-2xl text-sm text-pretty text-muted-foreground">
                  {t("selfHost.description")}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2 pl-9 md:pl-0">
              <Button asChild size="sm" variant="outline">
                <LocaleLink href="/docs/self-hosting">
                  <Book1 aria-hidden />
                  {t("selfHost.guide")}
                </LocaleLink>
              </Button>
              <Button asChild size="sm" variant="ghost">
                <LocaleLink href="/open-source-qr-code-generator">
                  <Code1 aria-hidden />
                  {t("selfHost.openSource")}
                </LocaleLink>
              </Button>
              <Button asChild size="sm" variant="ghost">
                <a
                  href={siteConfig.links.github}
                  rel="noopener"
                  target="_blank"
                >
                  <GithubLogo aria-hidden />
                  GitHub
                </a>
              </Button>
            </div>
          </div>
          <p
            className={cn(
              CELL_PAD,
              "text-xs text-pretty text-muted-foreground",
            )}
          >
            {t(EUR_PRICES ? "footnoteEur" : "footnote")}
          </p>
        </div>
      </section>
    </>
  );
}
