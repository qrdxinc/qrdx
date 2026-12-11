import { use } from "react";
import { LoadingRegion } from "@/app/(app)/dashboard/_components/loading-skeletons";
import { SettingsStack } from "@/app/(app)/dashboard/[workspace]/settings/_components/settings-ui";
import { SettingsHeader } from "@/app/(app)/settings/components/settings-header";
import { PlanActions } from "@/app/(app)/settings/usage/_components/plan-actions";
import { UsageMeters } from "@/app/(app)/settings/usage/_components/usage-meters";
import { getMeterIntl } from "@/app/(app)/settings/usage/_lib/meter-intl";
import {
  type Meter,
  type MeterId,
  meterLabel,
  renewalLine,
} from "@/app/(app)/settings/usage/_lib/meters";
import { meterCapsFor } from "@/app/(app)/settings/usage/_lib/plan-usage";
import { PageSection } from "@/components/app-shell/page-section";
import {
  getCustomDomainMode,
  isFeatureAvailable,
} from "@/lib/feature-availability";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { getPlanLimits } from "@/lib/plans";
import { PLAN_NAMES } from "@/lib/pricing";
import { daysAgo, SAMPLE_WORKSPACE } from "../_components/loading-samples";

const PLAN = "pro";

const finite = (limit: number) => (Number.isFinite(limit) ? limit : null);

/**
 * Plan & usage's skeleton: the page's own parts (page.tsx beside it) for an
 * owner who pays for Pro, drawn as bars: the plan with its renewal line and
 * buttons, then the meters this deployment shows (the same gates as
 * _lib/plan-usage.ts), each a little used, with Pro's own limits so the
 * numbers have their real width. The notices (billing portal down, frozen
 * codes, the Pro preview) aren't drawn: most visits don't have them.
 */
export default function UsageLoading() {
  const t = use(getAppTranslations("app.dashboard.settings.usage.page"));
  const intl = use(getMeterIntl());
  const limits = getPlanLimits(PLAN);
  const meter = (
    id: MeterId,
    used: number,
    limit: number | null,
    extra: Partial<Meter> = {},
  ): Meter => ({
    id,
    label: meterLabel(id, intl.t),
    used,
    limit,
    unit: "count",
    ...extra,
  });
  const nextMonth = daysAgo(-20).toISOString();
  const meters: Meter[] = [
    meter("dynamicCodes", 12, finite(limits.dynamicCodes), {
      note: intl.t("notes.archivedCodes"),
    }),
    meter("landingPages", 2, finite(limits.landingPages)),
    meter("formResponses", 46, limits.formResponsesPerMonth, {
      resetsAt: nextMonth,
    }),
    ...(isFeatureAvailable("fileStorage")
      ? [
          meter("storage", 18_400_000, limits.storageBytes, {
            unit: "bytes",
          }),
        ]
      : []),
    meter("teamSeats", 2, finite(limits.teamMembers), {
      note: intl.t("notes.seats"),
    }),
    ...(getCustomDomainMode() === "disabled"
      ? []
      : [meter("customDomains", 1, limits.customDomains)]),
    meter("savedThemes", 4, finite(limits.savedThemes)),
    meter("oauthApps", 1, finite(limits.oauthApps)),
    ...(isFeatureAvailable("aiArt")
      ? [meter("aiArt", 7, limits.aiArtPerMonth, { resetsAt: nextMonth })]
      : []),
  ];

  return (
    <LoadingRegion className="space-y-0">
      <SettingsHeader
        description={t("limitsAndBillingForName", {
          name: SAMPLE_WORKSPACE.name,
        })}
        title={t("planUsage")}
      />
      <SettingsStack>
        <PageSection
          action={
            <PlanActions
              manageBilling={{ label: t("manageBilling"), primary: false }}
              preview={null}
              upgrade={{
                label: intl.t("upgradeTo", { plan: PLAN_NAMES.business }),
                href: "/pricing",
                primary: false,
              }}
            />
          }
          className="qs-plan"
          description={renewalLine(
            {
              plan: PLAN,
              status: "active",
              interval: "year",
              currentPeriodEnd: daysAgo(-200).toISOString(),
              cancelAtPeriodEnd: false,
              endsAt: null,
            },
            intl,
          )}
          title={t("plannamePlan", { planName: PLAN_NAMES[PLAN] })}
        >
          <p className="text-muted-foreground text-sm">
            {t.rich("limitsOnlyStopNewThings", {
              link: (chunks) => <span>{chunks}</span>,
            })}
          </p>
        </PageSection>

        <PageSection
          description={t("countedForName", { name: SAMPLE_WORKSPACE.name })}
          title={t("usage")}
        >
          <UsageMeters
            context={{
              plan: PLAN,
              canUpgrade: true,
              checkoutOpen: { pro: true, business: true },
              caps: meterCapsFor(PLAN, {
                isTeam: true,
                paidPersonalPlan: PLAN,
              }),
            }}
            meters={meters}
          />
        </PageSection>
      </SettingsStack>
    </LoadingRegion>
  );
}
