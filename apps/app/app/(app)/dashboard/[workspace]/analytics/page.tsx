import { HairlineFigure } from "@repo/design-system/components/hairline/hairline";
import { Button } from "@repo/design-system/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@repo/design-system/components/ui/empty";
import { Lock } from "iconsax-reactjs";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/app/(app)/dashboard/_components/page-header";
import { scanLabels } from "@/app/(app)/dashboard/_lib/scan-labels";
import {
  CompareChart,
  seriesColor,
} from "@/app/(app)/dashboard/analytics/_components/charts";
import { ComparePicker } from "@/app/(app)/dashboard/analytics/_components/compare-picker";
import { TimeZoneSwitch } from "@/app/(app)/dashboard/analytics/_components/time-zone-switch";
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
import {
  BreakdownCard,
  type BreakdownItem,
} from "@/app/(app)/dashboard/codes/_components/breakdown-card";
import {
  formatDate,
  formatNumber,
} from "@/app/(app)/dashboard/codes/_components/format";
// NFC (feat/nfc): QR scans and NFC taps.
import { ScanSourceCard } from "@/app/(app)/dashboard/codes/_components/scan-source-card";
import { ScansChart } from "@/app/(app)/dashboard/codes/_components/scans-chart";
import {
  type BreakdownMark,
  countryMark,
  deviceMark,
} from "@/app/(app)/dashboard/codes/_lib/breakdown-marks";
import { requireDashboardScope } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import {
  LanguagesCard,
  TimeCard,
} from "@/app/(app)/dashboard/codes/[id]/_components/analytics-extra";
import { upgradeAction } from "@/app/(app)/settings/usage/_lib/meters";
import { PageSection } from "@/components/app-shell/page-section";
import { InfoHint } from "@/components/help/info-hint";
import { LocaleLink } from "@/components/i18n/locale-link";
import { conversionsAllowed } from "@/ee/conversions/access";
import { ConversionsSummary } from "@/ee/conversions/analytics-cards";
import { getConversionSummary } from "@/ee/conversions/queries";
import { getCheckoutOpen } from "@/lib/checkout-availability";
import { pricingHref } from "@/lib/checkout-surface";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import { can } from "@/lib/permissions";
import { getPlanForScope, getPlanLimits } from "@/lib/plans";
import { scanRangeLength, seriesDates } from "@/lib/scan-ranges";
import {
  ALL_TIME_RANGE,
  getLanguageBreakdown,
  getScanSparklines,
  getScanTimeBreakdown,
  normalizeTimeZone,
  rangeStart,
  resolveScanRange,
  SCAN_RANGE_KEYS,
  SCAN_RANGES,
  type ScanRange,
  scanRangeDays,
  seriesInterval,
} from "@/lib/scans";
import { workspaceHref } from "@/lib/workspace-paths";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getAppTranslations("app.pageTitles");
  return {
    title: t("analytics"),
    robots: { index: false, follow: false },
  };
}

const MAX_COMPARE = 4;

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

function hrefWith(
  path: string,
  params: Record<string, string>,
  patch: Record<string, string | null>,
) {
  const search = new URLSearchParams(params);
  for (const [key, value] of Object.entries(patch)) {
    if (value) search.set(key, value);
    else search.delete(key);
  }
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}

export default async function AnalyticsPage({
  params: routeParams,
  searchParams,
}: {
  params: Promise<{ workspace: string }>;
  searchParams: Promise<Query>;
}) {
  const locale = await getAppLocale();
  const t = await getAppTranslations("app.dashboard.analytics.page");
  const scope = await requireDashboardScope();
  const [query, { workspace }] = await Promise.all([searchParams, routeParams]);
  const href = (path: string) => workspaceHref(workspace, path);
  const PATH = href("/analytics");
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
  const interval = seriesInterval(days);
  const since = formatDate(from, locale);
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
  const { tz: _tz, ...withoutTz } = params;
  const { compare: _compare, ...withoutCompare } = params;

  const optionLabels = new Map(
    compared.map((option) => [option.id, codeLabel(option)]),
  );
  const dates = seriesDates(from, days, interval);
  const labels = await scanLabels(locale);
  const rangeLabel = (key: ScanRange) => labels.range(key, t("allTime"));
  // "Last 30 days", "Last year", "Last 3 years": whole sentences per unit.
  const length = scanRangeLength(range) ?? { days };
  const lastRangeText = (
    days: "lastDaysUtc" | "allCodesLastDays" | "allCodesPerDayLastDays",
    years: "lastYearsUtc" | "allCodesLastYears" | "allCodesPerDayLastYears",
  ) => ("years" in length ? labels.t(years, length) : labels.t(days, length));

  const header = (
    <PageHeader
      description={t("scansAcrossEveryDynamicCode")}
      title={
        <>
          {t("analytics")}{" "}
          <InfoHint align="start" id="scan-analytics" side="bottom" />
        </>
      }
    />
  );

  if (overview.codes === 0) {
    return (
      <div className="qd-an">
        {header}
        <Empty className="qd-empty">
          <EmptyHeader>
            <HairlineFigure className="mx-auto mb-2 h-28 w-40" figure="Chart" />
            <EmptyTitle>{t("noDynamicCodesYet")}</EmptyTitle>
            <EmptyDescription>{t("createADynamicQrCode")}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild>
              <Link href={href("/codes")}>{t("goToCodes")}</Link>
            </Button>
          </EmptyContent>
        </Empty>
      </div>
    );
  }

  const toItems = (
    rows: { value: string | null; count: number }[],
    mark: (value: string | null) => BreakdownMark,
    label: (value: string) => string,
  ): BreakdownItem[] =>
    rows.map((row) => ({
      label: row.value ? label(row.value) : t("unknown"),
      count: row.count,
      mark: mark(row.value),
    }));

  return (
    <div className="qd-an">
      {header}

      {/* The ranges pin under the top bar while the page scrolls. */}
      <div className="qd-bar">
        <nav aria-label={t("dateRange")} className="qd-seg">
          {SCAN_RANGE_KEYS.map((key) =>
            SCAN_RANGES[key] > retentionDays ? (
              <button
                disabled
                key={key}
                title={t("yourPlanKeepsAShorter")}
                type="button"
              >
                {rangeLabel(key)}
                <Lock aria-hidden />
              </button>
            ) : (
              <Link
                aria-current={key === range ? "true" : undefined}
                href={hrefWith(PATH, params, { range: key })}
                key={key}
                scroll={false}
              >
                {rangeLabel(key)}
              </Link>
            ),
          )}
        </nav>
        {upgrade &&
          SCAN_RANGE_KEYS.some((key) => SCAN_RANGES[key] > retentionDays) && (
            <LocaleLink
              className="qd-link"
              href={pricingHref("analytics_locked")}
            >
              {t("comparePlans")}
            </LocaleLink>
          )}
      </div>

      {/* One ruled grid: the figures, the trend, where and on what, when, then comparing codes. */}
      <div className="qd-grid" data-cols="2">
        <div className="qd-kpis qd-span">
          <Figure
            label={t("dynamicCodes")}
            value={formatNumber(overview.codes, locale)}
          />
          <Figure
            hint={labels.t("sinceEachCodeWasCreated")}
            label={t("totalScans")}
            value={formatNumber(overview.allTimeScans, locale)}
          />
          <Figure
            hint={
              allTime
                ? t("sinceDateUtc", { date: since })
                : lastRangeText("lastDaysUtc", "lastYearsUtc")
            }
            label={t("scansInRange")}
            value={formatNumber(overview.total, locale)}
          />
          <Figure
            hint={labels.t("eachVisitorCountsOncePerDay")}
            label={t("uniqueVisitors")}
            value={formatNumber(overview.unique, locale)}
          />
        </div>

        {/* NFC (feat/nfc) */}
        <ScanSourceCard
          className="qd-span"
          description={
            allTime
              ? t("allCodesSince", { date: since })
              : lastRangeText("allCodesLastDays", "allCodesLastYears")
          }
          sources={overview.sources}
        />

        <PageSection
          className="qd-span"
          description={
            allTime
              ? t("allCodesPerIntervalSince", { interval, date: since })
              : lastRangeText(
                  "allCodesPerDayLastDays",
                  "allCodesPerDayLastYears",
                )
          }
          title={t("scansOverTime")}
        >
          <div className="qd-chart">
            <ScansChart data={overview.series} interval={overview.interval} />
          </div>
        </PageSection>

        <PageSection size="sm" title={t("topCodes")}>
          <div>
            {overview.topCodes.length === 0 ? (
              <p className="text-muted-foreground py-4 text-center text-sm">
                {t("noScansInThisPeriod")}
              </p>
            ) : (
              <ol className="qd-top">
                {overview.topCodes.map((code) => (
                  <li key={code.id}>
                    <Link href={href(`/codes/${encodeURIComponent(code.id)}`)}>
                      {codeLabel(code)}
                    </Link>
                    <span>{formatNumber(code.scans, locale)}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </PageSection>
        <BreakdownCard
          items={toItems(overview.countries, countryMark, labels.country)}
          title={t("topCountries")}
          total={overview.total}
        />
        {languages ? (
          <>
            <BreakdownCard
              items={toItems(overview.devices, deviceMark, labels.device)}
              title={t("devices")}
              total={overview.total}
            />
            <LanguagesCard languages={languages} />
          </>
        ) : (
          // Without the languages, the devices take the whole row.
          <div className="qd-cell qd-span">
            <BreakdownCard
              items={toItems(overview.devices, deviceMark, labels.device)}
              title={t("devices")}
              total={overview.total}
            />
          </div>
        )}

        {time && (
          <div className="qd-cell qd-span qd-chart">
            <TimeCard
              days={days}
              since={allTime ? since : undefined}
              switcher={
                <TimeZoneSwitch
                  current={time.timeZone}
                  params={withoutTz}
                  path={PATH}
                />
              }
              time={time}
            />
          </div>
        )}

        <PageSection
          className="qd-span"
          description={
            interval === "day"
              ? t("dailyScansOfUpTo", { MAX_COMPARE })
              : t("scansPerIntervalOfUpTo", { interval, MAX_COMPARE })
          }
          title={t("compareCodes")}
        >
          <div className="space-y-4">
            <ComparePicker
              defaults={{
                options: options.options.map(toCompareOption),
                more: options.more,
              }}
              params={withoutCompare}
              path={PATH}
              selected={compareIds.map((id) => ({
                id,
                label: optionLabels.get(id) ?? id,
              }))}
            />
            {compareIds.length > 0 ? (
              <>
                <div className="qd-chart">
                  <CompareChart
                    dates={dates}
                    interval={interval}
                    series={compareIds.map((id) => ({
                      id,
                      label: optionLabels.get(id) ?? id,
                      counts: sparklines.get(id) ?? [],
                    }))}
                  />
                </div>
                {/* The compared codes as ruled rows, each with its line's colour. */}
                <ul className="qd-cmp">
                  {compareIds.map((id, index) => {
                    const totals = compareTotals.get(id);
                    return (
                      <li
                        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-0.5 py-2.5 text-sm"
                        key={id}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <i
                            aria-hidden
                            style={{ background: seriesColor(index) }}
                          />
                          <Link
                            className="min-w-0 truncate font-medium hover:underline"
                            href={href(`/codes/${encodeURIComponent(id)}`)}
                          >
                            {optionLabels.get(id) ?? id}
                          </Link>
                        </span>
                        <p className="text-muted-foreground shrink-0 tabular-nums">
                          {t("valueScansValue2Unique", {
                            value: formatNumber(totals?.scans ?? 0, locale),
                            value2: formatNumber(totals?.unique ?? 0, locale),
                          })}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : (
              <p className="text-muted-foreground text-sm">
                {t("pickCodesAboveToCompare")}
              </p>
            )}
          </div>
        </PageSection>

        {conversions && conversions.count > 0 && (
          <div className="qd-cell qd-span">
            <ConversionsSummary conversions={conversions} />
          </div>
        )}
      </div>
      <p className="qd-note">{t("botsAndLinkPreviewsAre")}</p>
    </div>
  );
}

/** One figure of the strip: its label, the number, a line under it. */
function Figure({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="qd-kpi">
      <p className="qd-kpi-l">{label}</p>
      <p className="qd-kpi-n">{value}</p>
      {hint && <p className="qd-kpi-h">{hint}</p>}
    </div>
  );
}
