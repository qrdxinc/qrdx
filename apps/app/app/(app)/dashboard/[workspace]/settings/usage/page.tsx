import type { Metadata } from "next";
import {
  SettingsNotice,
  SettingsStack,
} from "@/app/(app)/dashboard/[workspace]/settings/_components/settings-ui";
import { formatDate } from "@/app/(app)/dashboard/codes/_components/format";
import { FrozenNotice } from "@/app/(app)/dashboard/codes/_components/frozen-notice";
import { requireDashboardScope } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { SettingsSection } from "@/app/(app)/settings/account/_components/settings-section";
import { SettingsHeader } from "@/app/(app)/settings/components/settings-header";
import {
  PlanActions,
  PlanCheckout,
  PlanTrialNote,
} from "@/app/(app)/settings/usage/_components/plan-actions";
import { UsageMeters } from "@/app/(app)/settings/usage/_components/usage-meters";
import { getMeterIntl } from "@/app/(app)/settings/usage/_lib/meter-intl";
import {
  isReadMeter,
  renewalLine,
  upgradeAction,
} from "@/app/(app)/settings/usage/_lib/meters";
import { getPlanUsage } from "@/app/(app)/settings/usage/_lib/plan-usage";
import { PageSection } from "@/components/app-shell/page-section";
import { CheckoutButtons } from "@/components/billing/checkout-buttons";
import { DashboardUpgradeOfferHost } from "@/components/billing/dashboard-upgrade-offer";
import { offersProPreview } from "@/components/billing/pro-preview-offer";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import { knownCheckoutSurface, withSurface } from "@/lib/checkout-surface";
import { isFeatureAvailable } from "@/lib/feature-availability";
import { FREEZE_EFFECTIVE_AT } from "@/lib/freeze/rule";
import { readFreezeStatus } from "@/lib/freeze/server";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import { PLAN_NAMES } from "@/lib/pricing";
import { workspaceHref } from "@/lib/workspace-paths";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getAppTranslations("app.pageTitles");
  return {
    title: t("planAndUsage"),
    robots: { index: false, follow: false },
  };
}

export default async function UsagePage({
  params,
  searchParams,
}: {
  params: Promise<{ workspace: string }>;
  searchParams: Promise<{
    billing?: string | string[];
    from?: string | string[];
  }>;
}) {
  const locale = await getAppLocale();
  const t = await getAppTranslations("app.dashboard.settings.usage.page");
  const tPreview = await getAppTranslations("nav.proPreview");
  // The trial notes name generated 3D scenes (none until the first payment,
  // lib/scenes/allowance.ts) only where Generate is offered.
  const scenes = isFeatureAvailable("sceneGenerate") ? "yes" : "no";
  const intl = await getMeterIntl();
  const scope = await requireDashboardScope();
  // Codes frozen over a Free limit (lib/freeze) are brought in line first,
  // so the meter and the notice below agree; a failure never fails the page.
  const freeze = await readFreezeStatus(scope);
  const [usage, { workspace }] = await Promise.all([
    getPlanUsage(scope, intl),
    params,
  ]);

  // Set by /settings/portal when the Polar customer portal can't be opened.
  const { billing, from } = await searchParams;
  const portalUnavailable = billing === "unavailable";
  // A link that brought them here to start Pro's free trial (the first-scan
  // email's ?from=first_scan_email) is recorded on its checkout; else Plan &
  // usage.
  const previewSource = knownCheckoutSurface(from) ?? "plan_usage";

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
  // Nobody pays yet and Pro is next: checkout opens from the card itself,
  // and the footer keeps the free preview as the second choice.
  const checkoutHere = upgrade?.plan === "pro" && subscription === null;
  const upgradeLink = upgrade && {
    label: intl.t("upgradeTo", { plan: PLAN_NAMES[upgrade.plan] }),
    // Checkouts from it are recorded as Plan & usage's.
    href: withSurface(upgrade.href, "plan_usage"),
  };
  const previewDaysLeft =
    previewEndsAt && previewEndsAt.getTime() > Date.now()
      ? Math.ceil(
          (previewEndsAt.getTime() - Date.now()) / (24 * 60 * 60 * 1000),
        )
      : null;
  const previewEnds =
    previewEndsAt &&
    new Intl.DateTimeFormat(intl.locale, {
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
  // Their own Pro trial (Polar's "trialing") is what this page shows.
  const onTrial = ownPlanApplies && subscription?.status === "trialing";

  // An exempt workspace (lib/freeze): the codes meter says what the keep
  // page says, so "45 of 10" reads right there too: its codes from before
  // the date are always kept, and only the later ones can be frozen.
  const exemptLine =
    freeze.affected && freeze.exempt && freeze.limit !== null
      ? t("exemptCodes", {
          always: freeze.active - freeze.counted,
          counted: freeze.counted,
          date: formatDate(FREEZE_EFFECTIVE_AT, locale),
        })
      : null;
  const meters = exemptLine
    ? usage.meters.map((meter) =>
        meter.id === "dynamicCodes" && isReadMeter(meter)
          ? { ...meter, detail: exemptLine }
          : meter,
      )
    : usage.meters;

  const planLine = ownPlanApplies
    ? renewalLine(subscription, intl)
    : previewEnds
      ? previewDaysLeft !== null && previewDaysLeft > 0
        ? t("proPreview.endsInDays", {
            days: previewDaysLeft,
            date: previewEnds,
          })
        : t("proPreview.endsOn", { date: previewEnds })
      : usage.workspace.isTeam && usage.plan !== "free"
        ? t("teamPlan")
        : usage.workspace.isTeam && !usage.canChangePlan
          ? t("askToUpgrade")
          : t("staticFree");

  return (
    <>
      <SettingsHeader
        description={t("limitsAndBillingForName", {
          name: usage.workspace.name,
        })}
        title={t("planUsage")}
      />

      <SettingsStack>
        {portalUnavailable && (
          <SettingsNotice tone="bad">
            <strong className="text-foreground font-medium">
              {t("billingPortalIsUnavailableRight")}
            </strong>{" "}
            {t("yourPlanIsUnchangedTry")}
          </SettingsNotice>
        )}

        {/* The plan card: its name large and the line under it; its buttons in the footer, the trial's terms beside them. */}
        <SettingsSection
          className="qs-plan"
          description={planLine}
          footer={
            (usage.hasBillingHistory ||
              (upgrade && !checkoutHere) ||
              offerPreview) && (
              <PlanActions
                manageBilling={
                  usage.hasBillingHistory
                    ? {
                        label: t("manageBilling"),
                        primary: subscription !== null && !upgrade,
                      }
                    : null
                }
                preview={offerPreview ? { source: previewSource } : null}
                upgrade={
                  upgradeLink && !checkoutHere
                    ? { ...upgradeLink, primary: subscription === null }
                    : null
                }
              />
            )
          }
          id="plan"
          note={
            offerPreview && (
              <PlanTrialNote
                note={tPreview("preview.noteNoPrice")}
                whenItEnds={tPreview("preview.whenItEnds", { scenes })}
              />
            )
          }
          title={
            previewEnds || onTrial
              ? t("proPreview.title")
              : t("plannamePlan", { planName })
          }
        >
          {previewEnds && (
            <div className="space-y-3 py-5 text-sm">
              <p className="text-muted-foreground text-pretty">
                {t("proPreview.whenItEnds", { scenes })}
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
          {checkoutHere && upgradeLink && <PlanCheckout {...upgradeLink} />}
          <p className="text-muted-foreground py-5 text-sm">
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
        </SettingsSection>

        {/* Nothing while no code is frozen (the block then hides). */}
        <div className="qs-block">
          <FrozenNotice
            chooseHref={workspaceHref(workspace, "/codes/keep")}
            freeze={freeze}
            role={scope.role}
            upgradeHref={workspaceHref(workspace, "/settings/usage")}
          />
        </div>

        <PageSection
          description={t("countedForName", { name: usage.workspace.name })}
          id="usage"
          title={t("usage")}
        >
          {usage.plan === "free" && usage.canChangePlan ? (
            <div className="mb-6">
              <DashboardUpgradeOfferHost
                canUpgrade={usage.canChangePlan}
                placement="usage"
                plan={usage.plan}
              />
            </div>
          ) : null}
          <UsageMeters
            context={{
              plan: usage.plan,
              canUpgrade: usage.canChangePlan,
              checkoutOpen: usage.checkoutOpen,
              caps: usage.caps,
            }}
            meters={meters}
          />
        </PageSection>
      </SettingsStack>
    </>
  );
}
