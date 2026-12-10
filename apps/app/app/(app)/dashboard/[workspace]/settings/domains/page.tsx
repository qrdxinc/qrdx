import { HairlineFigure } from "@repo/design-system/components/hairline/hairline";
import { Button } from "@repo/design-system/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@repo/design-system/components/ui/empty";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/app/(app)/dashboard/_components/page-header";
import {
  SettingsNotice,
  SettingsStack,
  SettingsTag,
} from "@/app/(app)/dashboard/[workspace]/settings/_components/settings-ui";
import { requireDashboardScope } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { DomainsManager } from "@/app/(app)/dashboard/domains/_components/domains-manager";
import { getDomainsOverview } from "@/app/(app)/dashboard/domains/_lib/domains";
import { UpgradeButton } from "@/app/(app)/dashboard/team/_components/small-actions";
import { InfoHint } from "@/components/help/info-hint";
import { getDomainConnectOffers } from "@/lib/domain-connect/offers";
import { parseConnectReturn } from "@/lib/domain-connect/return";
import { isFeatureAvailable } from "@/lib/feature-availability";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { isOwnWorkspaceScope } from "@/lib/own-workspace";
import { PLAN_LIMITS } from "@/lib/plans";
import { PLAN_NAMES } from "@/lib/pricing";
import { SHORT_LINK_BASE } from "@/lib/short-links";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getAppTranslations("app.pageTitles");
  return {
    title: t("customDomains"),
    robots: { index: false, follow: false },
  };
}

const DOCS_HREF = "/docs/custom-domains";

export default async function DomainsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const t = await getAppTranslations("app.dashboard.settings.domains.page");
  const scope = await requireDashboardScope();
  const { mode, plan, limit, domains, canManage } =
    await getDomainsOverview(scope);
  const isTeam = !isOwnWorkspaceScope(scope);
  const proLimit = PLAN_LIMITS.pro.customDomains;

  const header = (
    <PageHeader
      description={t("serveYourDynamicQrCodes")}
      title={
        <>
          {t("customDomains")}{" "}
          <InfoHint align="start" id="custom-domains" side="bottom" />
        </>
      }
    >
      {mode !== "disabled" && limit > 0 && (
        <SettingsTag>
          {t("lengthLimitDomains", { length: domains.length, limit })}
        </SettingsTag>
      )}
      <SettingsTag tone={plan !== "free" ? "blue" : undefined}>
        {PLAN_NAMES[plan]}
      </SettingsTag>
    </PageHeader>
  );

  if (mode === "disabled") {
    return (
      <>
        {header}
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{t("customDomainsArentAvailableRight")}</EmptyTitle>
            <EmptyDescription>{t("youCantConnectANew")}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild variant="outline">
              <Link href={DOCS_HREF}>{t("howCustomDomainsWork")}</Link>
            </Button>
          </EmptyContent>
        </Empty>
      </>
    );
  }

  if (limit === 0 && domains.length === 0) {
    return (
      <>
        {header}
        <Empty>
          <EmptyHeader>
            <HairlineFigure
              className="mx-auto mb-2 h-28 w-40"
              figure="Domain"
            />
            <EmptyTitle>{t("useYourOwnDomainFor")}</EmptyTitle>
            <EmptyDescription>
              {t("withProYourDynamicCodes", {
                host: new URL(SHORT_LINK_BASE).host,
                proLimit,
              })}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            {isTeam ? (
              <p className="text-muted-foreground text-sm">
                {t("teamFeaturesFollowThePlan")}
              </p>
            ) : (
              <UpgradeButton />
            )}
            <Link
              className="text-muted-foreground text-xs underline"
              href={DOCS_HREF}
            >
              {t("howCustomDomainsWork")}
            </Link>
          </EmptyContent>
        </Empty>
      </>
    );
  }

  // One-click DNS setup (Domain Connect) for domains waiting for DNS, where
  // the viewer can verify them. Discovery streams in: the page doesn't wait.
  const oneClick =
    isFeatureAvailable("domainConnect") && canManage && limit > 0;
  const pending = oneClick ? domains.filter((domain) => !domain.verified) : [];
  const connectReturn = oneClick
    ? parseConnectReturn(await searchParams)
    : null;

  // Back from the first of two applies (Vercel's TXT on the zone apex goes in
  // its own): straight on to the provider for the second. If that offer is
  // gone, the page checks DNS as after any return.
  if (connectReturn?.applied && connectReturn.nextStep !== null) {
    const domain = pending.find(({ id }) => id === connectReturn.domainId);
    const next = domain
      ? (await getDomainConnectOffers([domain]))[domain.id]?.steps[
          connectReturn.nextStep
        ]
      : undefined;
    if (next) redirect(next);
  }

  const connectOffers =
    pending.length > 0 ? getDomainConnectOffers(pending) : undefined;

  return (
    <>
      {header}
      <SettingsStack>
        {limit === 0 && (
          <SettingsNotice action={!isTeam && <UpgradeButton size="sm" />}>
            {isTeam
              ? t("thisTeamsPlanNoLonger")
              : t("yourPlanNoLongerIncludes")}{" "}
            {t("verifiedDomainsKeepWorkingFor")}
          </SettingsNotice>
        )}

        {mode === "manual" && (
          <SettingsNotice tone="info">
            {t.rich("selfHostedModePointEach", {
              link: (chunks) => <Link href={DOCS_HREF}>{chunks}</Link>,
            })}
          </SettingsNotice>
        )}

        <DomainsManager
          canAdd={limit > 0 && domains.length < limit}
          canManage={canManage}
          canUpgrade={!isTeam}
          connectOffers={connectOffers}
          connectReturn={connectReturn}
          defaultHost={new URL(SHORT_LINK_BASE).host}
          domains={domains}
          limit={limit}
        />
      </SettingsStack>
    </>
  );
}
