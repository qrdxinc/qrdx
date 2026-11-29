import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@repo/design-system/components/ui/alert";
import { Button } from "@repo/design-system/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@repo/design-system/components/ui/card";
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
import { CheckoutButtons } from "@/components/billing/checkout-buttons";
import { ProPreviewButton } from "@/components/billing/pro-preview-button";
import { offersProPreview } from "@/components/billing/pro-preview-offer";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import { syncFreeze } from "@/lib/freeze/server";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import { PLAN_NAMES } from "@/lib/pricing";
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
  // so the meter and the notice below agree.
  const freeze = await syncFreeze(scope);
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

      <Card>
        <CardHeader className="gap-4 sm:flex sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <CardTitle className="flex items-center gap-2 text-lg">
              {previewEnds
                ? t("proPreview.title")
                : t("plannamePlan", { planName })}
            </CardTitle>
            <CardDescription>{planLine}</CardDescription>
            {offerPreview && (
              <p className="text-muted-foreground text-sm text-pretty">
                {tPreview("note")}
              </p>
            )}
          </div>
          {(usage.hasBillingHistory || upgrade || offerPreview) && (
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
          )}
        </CardHeader>
        {previewEnds && (
          <CardContent className="space-y-3 border-t pt-4 text-sm">
            <p className="text-muted-foreground text-pretty">
              {t("proPreview.whenItEnds")}
            </p>
            {usage.checkoutOpen.pro && (
              <>
                <p>{t("proPreview.buyToKeep")}</p>
                <div className="max-w-md">
                  <CheckoutButtons plan="pro" surface="pro_preview" />
                </div>
              </>
            )}
          </CardContent>
        )}
        <CardContent className="text-muted-foreground border-t pt-4 text-sm">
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
        </CardContent>
      </Card>

      <FrozenNotice
        chooseHref={workspaceHref(workspace, "/codes/keep")}
        freeze={freeze}
        upgradeHref={workspaceHref(workspace, "/settings/usage")}
      />

      <Card>
        <CardHeader>
          <CardTitle>{t("usage")}</CardTitle>
          <CardDescription>
            {t("countedForName", { name: usage.workspace.name })}
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-0">
          <UsageMeters
            context={{
              plan: usage.plan,
              canUpgrade: usage.canChangePlan,
              checkoutOpen: usage.checkoutOpen,
              caps: usage.caps,
            }}
            meters={usage.meters}
          />
        </CardContent>
      </Card>
    </div>
  );
}
