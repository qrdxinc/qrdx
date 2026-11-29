import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@repo/design-system/components/ui/alert";
import { Button } from "@repo/design-system/components/ui/button";
import { Card as CreditCard, Warning2 } from "iconsax-reactjs";
import type { Metadata } from "next";
import { FrozenNotice } from "@/app/(app)/dashboard/codes/_components/frozen-notice";
import { requireDashboardScope } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { SettingsHeader } from "@/app/(app)/settings/components/settings-header";
import { UsageMeters } from "@/app/(app)/settings/usage/_components/usage-meters";
import {
  renewalLine,
  upgradeAction,
} from "@/app/(app)/settings/usage/_lib/meters";
import { getPlanUsage } from "@/app/(app)/settings/usage/_lib/plan-usage";
import { PageSection } from "@/components/app-shell/page-section";
import { CheckoutButtons } from "@/components/billing/checkout-buttons";
import { ProPreviewButton } from "@/components/billing/pro-preview-button";
import { offersProPreview } from "@/components/billing/pro-preview-offer";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import { readFreezeStatus } from "@/lib/freeze/server";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import { PLAN_NAMES } from "@/lib/pricing";
import { PRODUCT_FACTS } from "@/lib/product-facts";
import { workspaceHref } from "@/lib/workspace-paths";

export const metadata: Metadata = {
  title: "Plan & usage",
  robots: { index: false, follow: false },
};

export default async function UsagePage({
  params,
  searchParams,
}: {
  params: Promise<{ workspace: string }>;
  searchParams: Promise<{ billing?: string | string[] }>;
}) {
  const t = await getAppTranslations("app.dashboard.settings.usage.page");
  const tPreview = await getAppTranslations("nav.proPreview");
  const scope = await requireDashboardScope();
  // Codes frozen over a Free limit (lib/freeze) are brought in line first,
  // so the meter and the notice below agree; a failure never fails the page.
  const freeze = await readFreezeStatus(scope);
  const [usage, { workspace }] = await Promise.all([
    getPlanUsage(scope),
    params,
  ]);

  // Set by /settings/portal when the Polar customer portal can't be opened.
  const { billing } = await searchParams;
  const portalUnavailable = billing === "unavailable";

  const planName = PLAN_NAMES[usage.plan];
  const subscription = usage.subscription;
  // The person's running Pro preview is what puts this workspace on Pro:
  // nothing paid, and it's theirs or they pay for it (lib/pro-preview.ts).
  const previewEndsAt =
    usage.proPreview.endsAt !== null &&
    subscription === null &&
    usage.canChangePlan &&
    usage.plan === "pro"
      ? new Date(usage.proPreview.endsAt)
      : null;
  // Only plans checkout can sell here are offered; during a preview, Pro
  // itself (the buttons below the plan line).
  const upgrade = previewEndsAt
    ? null
    : upgradeAction(usage.plan, usage.canChangePlan, usage.checkoutOpen);
  const offerPreview = offersProPreview({
    preview: usage.proPreview,
    canLift: usage.canChangePlan,
    plan: upgrade?.plan,
  });
  const previewEnds =
    previewEndsAt &&
    new Intl.DateTimeFormat(await getAppLocale(), {
      dateStyle: "long",
      timeZone: "UTC",
    }).format(previewEndsAt);
  // The person's own subscription sets this workspace's plan when it is
  // their own, or when they pay for it (owner or billing member) and their
  // plan is the one in force.
  const ownPlanApplies =
    subscription !== null &&
    (!usage.workspace.isTeam ||
      (usage.canChangePlan && subscription.plan === usage.plan));

  const planLine = ownPlanApplies
    ? renewalLine(subscription)
    : previewEnds
      ? t("proPreview.endsOn", { date: previewEnds })
      : usage.workspace.isTeam && usage.plan !== "free"
        ? "This workspace's plan comes from the subscription of an owner or billing member."
        : usage.workspace.isTeam && !usage.canChangePlan
          ? "Ask a workspace owner or billing member to upgrade."
          : "Your static codes are free and never expire.";

  return (
    <div className="space-y-6">
      <SettingsHeader
        description={t("limitsAndBillingForName", {
          name: usage.workspace.name,
        })}
        title={t("planUsage")}
      />

      {portalUnavailable && (
        <Alert>
          <Warning2 aria-hidden />
          <AlertTitle>{t("billingPortalIsUnavailableRight")}</AlertTitle>
          <AlertDescription>{t("yourPlanIsUnchangedTry")}</AlertDescription>
        </Alert>
      )}

      {/* The plan: a labelled section with its buttons on the right, no card. */}
      <PageSection
        action={
          (usage.hasBillingHistory || upgrade || offerPreview) && (
            <div className="flex flex-wrap gap-2">
              {usage.hasBillingHistory && (
                <Button
                  asChild
                  variant={subscription && !upgrade ? "default" : "outline"}
                >
                  {/* A route handler that redirects to Polar, so no <Link>. */}
                  <a href="/settings/portal">
                    <CreditCard aria-hidden />
                    {t("manageBilling")}
                  </a>
                </Button>
              )}
              {upgrade && (
                <Button asChild variant={subscription ? "outline" : "default"}>
                  <Link href={upgrade.href}>{upgrade.label}</Link>
                </Button>
              )}
              {offerPreview && (
                <ProPreviewButton
                  note={false}
                  size="default"
                  source="plan_usage"
                />
              )}
            </div>
          )
        }
        description={
          <>
            {planLine}
            {offerPreview && (
              <>
                <br />
                {tPreview("note", {
                  freezeFromDate: PRODUCT_FACTS.freezeFromDate,
                })}
              </>
            )}
          </>
        }
        id="plan"
        title={
          previewEnds ? t("proPreview.title") : t("plannamePlan", { planName })
        }
      >
        {previewEnds && (
          <div className="space-y-3 text-sm">
            <p className="text-muted-foreground text-pretty">
              {t("proPreview.whenItEnds", {
                freezeFromDate: PRODUCT_FACTS.freezeFromDate,
              })}
            </p>
            {usage.checkoutOpen.pro && (
              <>
                <p>{t("proPreview.buyToKeep")}</p>
                <div className="max-w-md">
                  <CheckoutButtons plan="pro" surface="pro_preview" />
                </div>
              </>
            )}
          </div>
        )}
        <p className="text-muted-foreground text-sm">
          {t.rich("limitsOnlyStopNewThings", {
            link: (chunks) => (
              <Link
                className="text-foreground underline underline-offset-4"
                href="/guarantee"
              >
                {chunks}
              </Link>
            ),
          })}
        </p>
      </PageSection>

      <FrozenNotice
        chooseHref={workspaceHref(workspace, "/codes/keep")}
        freeze={freeze}
        upgradeHref={workspaceHref(workspace, "/settings/usage")}
      />

      <PageSection
        className="space-y-0"
        description={t("countedForName", { name: usage.workspace.name })}
        id="usage"
        title={t("usage")}
      >
        <UsageMeters
          context={{
            plan: usage.plan,
            canUpgrade: usage.canChangePlan,
            checkoutOpen: usage.checkoutOpen,
            caps: usage.caps,
          }}
          meters={usage.meters}
        />
      </PageSection>
    </div>
  );
}
