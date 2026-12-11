import type { Metadata } from "next";
import {
  AnalyticsView,
  MAX_COMPARE,
} from "@/app/(app)/dashboard/analytics/_components/analytics-view";
import {
  codeLabel,
  toCompareOption,
} from "@/app/(app)/dashboard/analytics/_lib/code-label";
import {
  codeOptionsByIds,
  filterScopeCodeIds,
  getCodeTotals,
  getWorkspaceAnalytics,
  scopeScansWhere,
  searchCodeOptions,
  workspaceHistoryStart,
} from "@/app/(app)/dashboard/analytics/_lib/queries";
import { requireDashboardScope } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { upgradeAction } from "@/app/(app)/settings/usage/_lib/meters";
import { conversionsAllowed } from "@/ee/conversions/access";
import { getConversionSummary } from "@/ee/conversions/queries";
import { getCheckoutOpen } from "@/lib/checkout-availability";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { can } from "@/lib/permissions";
import { getPlanForScope, getPlanLimits } from "@/lib/plans";
import {
  ALL_TIME_RANGE,
  getLanguageBreakdown,
  getScanSparklines,
  getScanTimeBreakdown,
  normalizeTimeZone,
  rangeStart,
  resolveScanRange,
  scanRangeDays,
} from "@/lib/scans";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getAppTranslations("app.pageTitles");
  return {
    title: t("analytics"),
    robots: { index: false, follow: false },
  };
}

type Query = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

async function settle<T>(promise: Promise<T>): Promise<T | null> {
  try {
    return await promise;
  } catch (error) {
    console.error("Workspace analytics failed:", error);
    return null;
  }
}

function parseCompare(value: string | undefined): string[] {
  if (!value) return [];
  const ids = value
    .split(",")
    .map((id) => id.trim())
    .filter((id) => /^[A-Za-z0-9_-]{1,64}$/.test(id));
  return [...new Set(ids)].slice(0, MAX_COMPARE);
}

/** Loads the workspace's analytics; AnalyticsView draws them. */
export default async function AnalyticsPage({
  params: routeParams,
  searchParams,
}: {
  params: Promise<{ workspace: string }>;
  searchParams: Promise<Query>;
}) {
  const scope = await requireDashboardScope();
  const [query, { workspace }] = await Promise.all([searchParams, routeParams]);
  const plan = await getPlanForScope(scope);
  const limits = getPlanLimits(plan);
  const retentionDays = limits.analyticsRetentionDays;
  // "Compare plans" by the locked ranges: only for someone who can change
  // the plan, where checkout sells the next one (as the limit cards do).
  const upgrade = upgradeAction(
    plan,
    can(scope.role, "billing.manage"),
    getCheckoutOpen(),
  );
  const range = resolveScanRange(first(query.range), retentionDays);
  const allTime = range === ALL_TIME_RANGE;
  // "All time" starts at the workspace's first scan (else its first code).
  const days = scanRangeDays(
    range,
    allTime ? await workspaceHistoryStart(scope) : null,
  );
  const from = rangeStart(days);
  const timeZone = normalizeTimeZone(first(query.tz));
  const requested = parseCompare(first(query.compare));

  const [overview, time, languages, options, compareIds, conversions] =
    await Promise.all([
      getWorkspaceAnalytics(scope, from, days),
      settle(getScanTimeBreakdown(scopeScansWhere(scope), from, timeZone)),
      settle(getLanguageBreakdown(scopeScansWhere(scope), from)),
      // The picker's list before anything is typed: the most scanned codes.
      searchCodeOptions(scope),
      filterScopeCodeIds(scope, requested),
      conversionsAllowed(limits)
        ? settle(getConversionSummary({ scope }, from))
        : Promise.resolve(null),
    ]);
  const [sparklines, compareTotals, compared] = await Promise.all([
    getScanSparklines(compareIds, days),
    getCodeTotals(compareIds, from),
    // Names for the compared codes, which may be outside the picker's list.
    codeOptionsByIds(scope, compareIds),
  ]);

  const params: Record<string, string> = {};
  for (const key of ["range", "tz", "compare"]) {
    const value = first(query[key]);
    if (value) params[key] = value;
  }
  if (compareIds.length > 0) params.compare = compareIds.join(",");
  else delete params.compare;

  return (
    <AnalyticsView
      data={{
        workspace,
        params,
        range,
        retentionDays,
        upgrade: Boolean(upgrade),
        from,
        days,
        overview,
        time,
        languages,
        compare: {
          options: {
            options: options.options.map(toCompareOption),
            more: options.more,
          },
          ids: compareIds,
          labels: new Map(
            compared.map((option) => [option.id, codeLabel(option)]),
          ),
          sparklines,
          totals: compareTotals,
        },
        conversions,
      }}
    />
  );
}
