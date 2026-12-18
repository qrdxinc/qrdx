import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { getHomeFirstRun } from "@/app/(app)/dashboard/_components/home/first-run";
import { getHomeData } from "@/app/(app)/dashboard/_components/home/home-data";
import { HomeView } from "@/app/(app)/dashboard/_components/home/home-view";
import { getHomeProMoments } from "@/app/(app)/dashboard/_components/home/pro-moments";
import { requireDashboardScope } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import { can } from "@/lib/permissions";
import {
  CURRENCY_COOKIE,
  currencyForRegion,
  resolveRegion,
} from "@/lib/region";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getAppTranslations("app.pageTitles");
  return {
    title: t("home"),
    robots: { index: false, follow: false },
  };
}

/**
 * A workspace's Home: counts and the newest codes. The (home) route group
 * keeps the URL at /dashboard/<slug> and gives Home a loading.tsx of its
 * own without putting one above every section (see loading.tsx here).
 */
export default async function DashboardPage({
  params,
}: {
  params: Promise<{ workspace: string }>;
}) {
  const [scope, { workspace }, requestHeaders, cookieStore, locale] =
    await Promise.all([
      requireDashboardScope(),
      params,
      headers(),
      cookies(),
      getAppLocale(),
    ]);
  const data = await getHomeData(scope);
  // Pro's price as /pricing shows it here: the region picks the currency.
  const currency = currencyForRegion(
    resolveRegion({
      cookie: cookieStore.get(CURRENCY_COOKIE)?.value,
      headers: requestHeaders,
    }),
  );
  const [moments, firstRun] = await Promise.all([
    getHomeProMoments(scope, {
      plan: data.plan,
      codesUsed: data.codes.used,
      totalScans: data.totalScans,
      currency,
      locale,
    }),
    getHomeFirstRun({
      userId: scope.userId,
      codes: data.codes.used,
      scans: data.totalScans,
      canInviteTeammates: can(scope.role, "members.manage"),
      memberCount: data.memberCount,
    }),
  ]);
  return (
    <HomeView
      data={data}
      firstRun={firstRun}
      moments={moments}
      organizationId={scope.organizationId}
      slug={workspace}
    />
  );
}
