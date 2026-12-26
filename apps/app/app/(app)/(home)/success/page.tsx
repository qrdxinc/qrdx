import { ownWorkspaceId } from "@repo/auth/own-workspace-id";
import { auth } from "@repo/auth/server";
import { SUPPORT_EMAIL } from "@repo/config";
import { database as db, subscription } from "@repo/database";
import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { createRateLimiter, slidingWindow } from "@repo/rate-limit";
import { desc, eq } from "drizzle-orm";
import {
  ArrowRight,
  Clock,
  Global,
  type Icon,
  InfoCircle,
  Profile2User,
  ScanBarcode,
  TickCircle,
} from "iconsax-reactjs";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import type { ReactNode } from "react";
import { ownerScanEmailsOn } from "@/app/(app)/dashboard/_components/home/pro-moments";
import { Row } from "@/components/clean/parts";
import { SoundCue } from "@/components/sound/sound-cue";
import { isPolarConfigured } from "@/lib/billing-provider";
import { isPricingLinked } from "@/lib/checkout-availability";
import { pricingHref } from "@/lib/checkout-surface";
import { isPathAvailable } from "@/lib/feature-availability";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import { polar } from "@/lib/polar";
import {
  formatChargedAmount,
  PLAN_NAMES,
  planForProductId,
} from "@/lib/pricing";
import { signInPath } from "@/lib/safe-redirect";
import { logError } from "@/lib/shared";
import { dashboardEntry } from "@/lib/workspace-paths";
import {
  type CheckoutClient,
  type CheckoutOutcome,
  checkoutIdFrom,
  dodoReturnFrom,
  resolveVisitOutcome,
  type SubscriptionView,
  successConversionOf,
} from "./_lib/outcome";
import { AdsConversion } from "./ads-conversion";
import { CheckAgain, CheckNowButton } from "./check-again";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getAppTranslations("app.success");
  return { title: t("metaTitle"), robots: { index: false, follow: false } };
}

// Polar lookups per person: a processing page re-checks 15 times in about a
// minute (check-again.tsx), plus "Check now" and reloads; past this the page
// waits for the webhook's row instead of asking Polar.
const lookupLimiter = createRateLimiter({
  limiter: slidingWindow(40, "10 m"),
});

const NEXT_STEPS: {
  icon: Icon;
  title: "codesTitle" | "domainTitle" | "teamTitle";
  description: "codesBody" | "domainBody" | "teamBody";
  href: string;
}[] = [
  {
    icon: ScanBarcode,
    title: "codesTitle",
    description: "codesBody",
    href: dashboardEntry("codes"),
  },
  {
    icon: Global,
    title: "domainTitle",
    description: "domainBody",
    href: dashboardEntry("settings/domains"),
  },
  {
    icon: Profile2User,
    title: "teamTitle",
    description: "teamBody",
    href: dashboardEntry("settings/team"),
  },
];

async function signedInUserId(): Promise<string | null> {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    return session?.user?.id ?? null;
  } catch {
    return null;
  }
}

/** The person's subscription rows, newest first (the Polar webhook writes them). */
async function subscriptionsOf(userId: string) {
  return db
    .select({
      id: subscription.id,
      checkoutId: subscription.checkoutId,
      customerId: subscription.customerId,
      productId: subscription.productId,
      status: subscription.status,
      // A trial's terms: when it ends and what it charges then.
      amount: subscription.amount,
      currency: subscription.currency,
      recurringInterval: subscription.recurringInterval,
      currentPeriodEnd: subscription.currentPeriodEnd,
    })
    .from(subscription)
    .where(eq(subscription.userId, userId))
    .orderBy(desc(subscription.createdAt))
    .limit(10);
}

/**
 * Where Polar sends a buyer after checkout (actions/checkout.ts success_url).
 * It says the plan is active only once the webhook's subscription row does,
 * and otherwise what happened to the checkout (_lib/outcome.ts).
 */
export default async function SuccessPage({
  searchParams,
}: PageProps<"/success">) {
  const params = await searchParams;
  const checkoutId = checkoutIdFrom(params.checkout_id);
  const rawSubscriptionId = Array.isArray(params.subscription_id)
    ? params.subscription_id[0]
    : params.subscription_id;
  const dodoSubscriptionId =
    typeof rawSubscriptionId === "string" && rawSubscriptionId.trim()
      ? rawSubscriptionId.trim()
      : null;
  const dodoReturn = dodoReturnFrom(params.status);
  const userId = await signedInUserId();
  // Kept for the Google Ads conversion below.
  let rows: SubscriptionView[] = [];
  const outcome = await resolveVisitOutcome({
    checkoutId,
    dodoSubscriptionId,
    dodoReturn,
    userId,
    client: isPolarConfigured() ? (polar as CheckoutClient) : null,
    load: async (id) => {
      rows = await subscriptionsOf(id);
      return rows;
    },
    planOf: planForProductId,
    allowLookup: async () =>
      (await lookupLimiter.limit(`success-check:${userId}`)).success,
    // Name and status code only (a missing checkouts:read scope is 403).
    onFailure: (failure) =>
      logError(
        new Error(`Polar ${failure.lookup} lookup failed: ${failure.error}`),
        {
          action: "success.checkout",
          ...failure,
        },
      ),
    // This app's own read (the subscription rows), not Polar.
    onLoadError: (error) =>
      logError(error as Error, { action: "success.subscriptions" }),
  });

  const conversion = successConversionOf({
    checkoutId,
    dodoSubscriptionId,
    outcome,
    subscriptions: rows,
  });

  const t = await getAppTranslations("app.success");
  const tTrial = await getAppTranslations("nav.proPreview");
  const locale = await getAppLocale();
  // Back here after signing in, with what the link said.
  const query = new URLSearchParams();
  if (checkoutId) query.set("checkout_id", checkoutId);
  else {
    if (dodoSubscriptionId) query.set("subscription_id", dodoSubscriptionId);
    if (dodoReturn) query.set("status", String(params.status));
  }
  const here = query.size > 0 ? `/success?${query}` : "/success";
  const own = userId ? ownWorkspaceId(userId) : null;
  // Scan emails are on by default on paid plans (lib/events/types.ts
  // DEFAULT_EMAIL_EVENTS): say so, unless they turned them off. Their own
  // workspace, which they own.
  const scanEmailsOn =
    outcome.kind === "active" && userId && own
      ? await ownerScanEmailsOn({
          userId,
          organizationId: own,
          plan: outcome.plan,
        }).catch(() => false)
      : false;
  // No step for a feature this deployment can't offer (custom domains).
  const steps =
    outcome.kind === "active"
      ? NEXT_STEPS.filter((step) => isPathAvailable(step.href))
      : [];

  let title: string;
  let body: ReactNode;
  switch (outcome.kind) {
    case "active":
      // A trial: until when, then what the card is charged unless they
      // cancel first (the subscription's own amount, currency and date).
      if (outcome.trial) {
        title = t("trialTitle", { plan: PLAN_NAMES[outcome.plan] });
        body = tTrial("started", {
          date: new Intl.DateTimeFormat(locale, {
            dateStyle: "long",
            timeZone: "UTC",
          }).format(outcome.trial.endsAt),
          price: formatChargedAmount(
            outcome.trial.amount,
            outcome.trial.currency,
            locale,
          ),
          interval: outcome.trial.interval,
        });
        break;
      }
      title = t("activeTitle");
      body = t("activeBody", { plan: PLAN_NAMES[outcome.plan] });
      break;
    case "signed-out":
      title = t("signedOutTitle");
      body = t("signedOutBody");
      break;
    case "unknown":
      title = t("unknownTitle");
      body = t.rich("unknownBody", {
        email: SUPPORT_EMAIL,
        mail: (chunks) => (
          <a
            className="font-medium text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground"
            href={`mailto:${SUPPORT_EMAIL}`}
          >
            {chunks}
          </a>
        ),
      });
      break;
    default:
      title = t(`${outcome.kind}Title`);
      body = t(`${outcome.kind}Body`);
  }

  return (
    <main className="flex w-full flex-col">
      {outcome.kind === "active" && <SoundCue name="success" />}
      {conversion && <AdsConversion conversion={conversion} />}
      <Row inner="hc-ph qx-outcome">
        <OutcomeIcon kind={outcome.kind} />
        <h1>{title}</h1>
        <p className="hc-lede">{body}</p>
        <div className="hc-btns">
          <OutcomeActions
            kind={outcome.kind}
            labels={{
              goToDashboard: t("goToDashboard"),
              manageSubscription: t("manageSubscription"),
              checkNow: t("checkNow"),
              backToPricing: t("backToPricing"),
              signIn: t("signIn"),
            }}
            signInHref={signInPath(here)}
            pricing={isPricingLinked()}
          />
        </div>
        {scanEmailsOn && (
          <p className="qx-lede2">
            {t.rich("scanEmailsOn", {
              link: (chunks) => (
                <Link
                  className="font-medium text-foreground underline decoration-[var(--hc-line2)] underline-offset-4 hover:decoration-current"
                  href="/settings/notifications"
                >
                  {chunks}
                </Link>
              ),
            })}
          </p>
        )}
      </Row>

      {/* What to do next: cells that are links, sharing their hairlines. */}
      {steps.length > 0 && (
        <Row inner={cn("hc-cells", steps.length === 3 ? "c3" : "c2")}>
          {steps.map((step) => (
            <Link
              className="hc-cell qx-cell-link"
              href={step.href}
              key={step.href}
            >
              <step.icon aria-hidden className="hc-ix" />
              <h2>
                {t(`steps.${step.title}`)}
                <ArrowRight aria-hidden className="hc-ix" />
              </h2>
              <p>{t(`steps.${step.description}`)}</p>
            </Link>
          ))}
        </Row>
      )}
      {outcome.kind === "processing" && (
        <CheckAgain
          labels={{
            stopped: t.rich("checksStopped", {
              email: SUPPORT_EMAIL,
              mail: (chunks) => (
                <a
                  className="font-medium text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground"
                  href={`mailto:${SUPPORT_EMAIL}`}
                >
                  {chunks}
                </a>
              ),
            }),
            reload: t("reload"),
          }}
        />
      )}
    </main>
  );
}

const ICONS: Record<CheckoutOutcome["kind"], Icon> = {
  active: TickCircle,
  processing: Clock,
  ended: InfoCircle,
  incomplete: InfoCircle,
  failed: InfoCircle,
  error: InfoCircle,
  unknown: InfoCircle,
  "signed-out": InfoCircle,
};

function OutcomeIcon({ kind }: { kind: CheckoutOutcome["kind"] }) {
  const Glyph = ICONS[kind];
  return (
    // A square with the status colour, beside the words that say it.
    <span className="mb-6 grid size-12 place-items-center border border-[var(--hc-line2)]">
      <Glyph
        aria-hidden
        className={cn(
          "size-6",
          kind === "active" ? "text-[var(--hc-ok)]" : "text-[var(--hc-ink2)]",
        )}
        variant="Bold"
      />
    </span>
  );
}

function OutcomeActions({
  kind,
  labels,
  signInHref,
  pricing,
}: {
  kind: CheckoutOutcome["kind"];
  labels: Record<
    | "goToDashboard"
    | "manageSubscription"
    | "checkNow"
    | "backToPricing"
    | "signIn",
    string
  >;
  signInHref: string;
  /** Whether "Back to pricing" shows (isPricingLinked). */
  pricing: boolean;
}) {
  const dashboard = (
    <Button asChild variant={kind === "active" ? "default" : "outline"}>
      <Link href="/dashboard">
        {labels.goToDashboard}
        <ArrowRight className="rtl:-scale-x-100" aria-hidden />
      </Link>
    </Button>
  );
  switch (kind) {
    case "active":
      return (
        <>
          {dashboard}
          <Button asChild variant="outline">
            {/* Route handler that redirects to the billing portal. */}
            <a href="/settings/portal">{labels.manageSubscription}</a>
          </Button>
        </>
      );
    case "processing":
    case "error":
      return (
        <>
          <CheckNowButton label={labels.checkNow} />
          {dashboard}
        </>
      );
    case "signed-out":
      return (
        <Button asChild>
          <a href={signInHref}>{labels.signIn}</a>
        </Button>
      );
    case "ended":
      return (
        <>
          <Button asChild>
            {/* Route handler that redirects to the billing portal. */}
            <a href="/settings/portal">{labels.manageSubscription}</a>
          </Button>
          {pricing && (
            <Button asChild variant="outline">
              <a href={pricingHref("success_page")}>{labels.backToPricing}</a>
            </Button>
          )}
        </>
      );
    default:
      return (
        <>
          {pricing && (
            <Button asChild>
              {/* The pricing page is the marketing site's: a full page load. */}
              <a href={pricingHref("success_page")}>{labels.backToPricing}</a>
            </Button>
          )}
          {dashboard}
        </>
      );
  }
}
