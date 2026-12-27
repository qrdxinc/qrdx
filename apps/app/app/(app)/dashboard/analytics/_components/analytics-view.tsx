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
import Link from "next/link";
import { use } from "react";
import { PageHeader } from "@/app/(app)/dashboard/_components/page-header";
import { scanLabels } from "@/app/(app)/dashboard/_lib/scan-labels";
import {
  CompareChart,
  seriesColor,
} from "@/app/(app)/dashboard/analytics/_components/charts";
import { ComparePicker } from "@/app/(app)/dashboard/analytics/_components/compare-picker";
import { TimeZoneSwitch } from "@/app/(app)/dashboard/analytics/_components/time-zone-switch";
import {
  type CompareOption,
  codeLabel,
} from "@/app/(app)/dashboard/analytics/_lib/code-label";
import type { WorkspaceAnalytics } from "@/app/(app)/dashboard/analytics/_lib/queries";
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
import { UpgradeDialogLink } from "@/app/(app)/dashboard/codes/_components/upgrade-dialog-button";
import {
  type BreakdownMark,
  countryMark,
  deviceMark,
} from "@/app/(app)/dashboard/codes/_lib/breakdown-marks";
import {
  LanguagesCard,
  TimeCard,
} from "@/app/(app)/dashboard/codes/[id]/_components/analytics-extra";
import { OlderScansLock } from "@/app/(app)/dashboard/codes/[id]/_components/analytics-tab";
import { PageSection } from "@/components/app-shell/page-section";
import { InfoHint } from "@/components/help/info-hint";
import { LocaleLink } from "@/components/i18n/locale-link";
import { ConversionsSummary } from "@/ee/conversions/analytics-cards";
import type { ConversionSummary } from "@/ee/conversions/queries";
import { pricingHref } from "@/lib/checkout-surface";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import { scanRangeLength, seriesDates } from "@/lib/scan-ranges";
import {
  ALL_TIME_RANGE,
  type LanguageBreakdown,
  SCAN_RANGE_KEYS,
  SCAN_RANGES,
  type ScanRange,
  seriesInterval,
  type TimeBreakdown,
} from "@/lib/scans";
import { workspaceHref } from "@/lib/workspace-paths";

export const MAX_COMPARE = 4;

/**
 * Everything the workspace's Analytics page shows, loaded by its page.tsx;
 * its loading.tsx passes a sample of the same shape, so the skeleton is
 * this view drawn as bars.
 */
export interface AnalyticsData {
  workspace: string;
  /** The query the page's links keep (range, tz, compare) */
  params: Record<string, string>;
  range: ScanRange;
  /** Ranges longer than the plan keeps are locked */
  retentionDays: number;
  /** "Compare plans" by the locked ranges */
  upgrade: boolean;
  /** Pro is on sale here: locked ranges and scans open the upgrade */
  onSale: boolean;
  /** Codes frozen over a Free limit, left out of every figure (lib/freeze) */
  frozenLeftOut: number;
  /** Some scans are older than the plan's window: they're shown as locked */
  olderLocked: boolean;
  /** The range's first day and its length in days */
  from: Date;
  days: number;
  overview: WorkspaceAnalytics;
  /** null when the breakdown failed to load (it's left out) */
  time: TimeBreakdown | null;
  languages: LanguageBreakdown | null;
  compare: {
    /** The picker's list before anything is typed */
    options: { options: CompareOption[]; more: boolean };
    ids: string[];
    labels: Map<string, string>;
    sparklines: Map<string, number[]>;
    totals: Map<string, { scans: number; unique: number }>;
  };
  /** Business, when there are any */
  conversions: ConversionSummary | null;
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

/**
 * The workspace's Analytics page: the figures, the trend, where and on
 * what, when, then comparing codes; or the empty state before any dynamic
 * code exists.
 */
export function AnalyticsView({ data }: { data: AnalyticsData }) {
  const locale = use(getAppLocale());
  const t = use(getAppTranslations("app.dashboard.analytics.page"));
  const labels = use(scanLabels(locale));
  const { overview, range, retentionDays, params, from, days, compare } = data;
  const href = (path: string) => workspaceHref(data.workspace, path);
  const PATH = href("/analytics");
  const allTime = range === ALL_TIME_RANGE;
  const interval = seriesInterval(days);
  const since = formatDate(from, locale);
  const { tz: _tz, ...withoutTz } = params;
  const { compare: _compare, ...withoutCompare } = params;
  const dates = seriesDates(from, days, interval);
  const rangeLabel = (key: ScanRange) => labels.range(key, t("allTime"));
  // "Last 30 days", "Last 6 months", "Last year", "Last 3 years": whole
  // sentences per unit.
  const length = scanRangeLength(range) ?? { days };
  const lastRangeText = (
    days: "lastDaysUtc" | "allCodesLastDays" | "allCodesPerDayLastDays",
    months: "lastMonthsUtc" | "allCodesLastMonths" | "allCodesPerDayLastMonths",
    years: "lastYearsUtc" | "allCodesLastYears" | "allCodesPerDayLastYears",
  ) =>
    "years" in length
      ? labels.t(years, length)
      : "months" in length
        ? labels.t(months, length)
        : labels.t(days, length);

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

  if (overview.codes === 0 && data.frozenLeftOut === 0) {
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
              // Longer than the plan shows: locked, with the upgrade where Pro is sold.
              data.onSale ? (
                <UpgradeDialogLink
                  className=""
                  key={key}
                  surface="analytics_locked"
                  title={t("yourPlanKeepsAShorter")}
                >
                  {rangeLabel(key)}
                  <Lock aria-hidden />
                </UpgradeDialogLink>
              ) : (
                <button
                  disabled
                  key={key}
                  title={t("yourPlanKeepsAShorter")}
                  type="button"
                >
                  {rangeLabel(key)}
                  <Lock aria-hidden />
                </button>
              )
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
        {data.upgrade &&
          SCAN_RANGE_KEYS.some((key) => SCAN_RANGES[key] > retentionDays) &&
          // Checkout opens from the dialog; the plans page while it's closed.
          (data.onSale ? (
            <UpgradeDialogLink className="qd-link" surface="analytics_locked">
              {t("comparePlans")}
            </UpgradeDialogLink>
          ) : (
            <LocaleLink
              className="qd-link"
              href={pricingHref("analytics_locked")}
            >
              {t("comparePlans")}
            </LocaleLink>
          ))}
      </div>

      {/* Codes frozen over a Free limit (lib/freeze): left out of every figure below, and said so. */}
      {data.frozenLeftOut > 0 && (
        <p className="text-muted-foreground flex items-start gap-2 pb-3 text-sm text-pretty">
          <Lock aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>
            {t.rich("frozenLeftOut", {
              count: data.frozenLeftOut,
              link: (chunks) =>
                data.onSale ? (
                  <UpgradeDialogLink surface="analytics_lock">
                    {chunks}
                  </UpgradeDialogLink>
                ) : (
                  chunks
                ),
            })}
          </span>
        </p>
      )}

      {/* One grid: the figures, the trend leading, QR vs NFC, where and on what, when, then comparing codes. */}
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
                : lastRangeText("lastDaysUtc", "lastMonthsUtc", "lastYearsUtc")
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

        <PageSection
          className="qd-span"
          description={
            allTime
              ? t("allCodesPerIntervalSince", { interval, date: since })
              : lastRangeText(
                  "allCodesPerDayLastDays",
                  "allCodesPerDayLastMonths",
                  "allCodesPerDayLastYears",
                )
          }
          title={t("scansOverTime")}
        >
          {/* One block while loading: a chart has nothing to draw line by line. */}
          <div className="qd-chart" skullet-block="">
            <ScansChart data={overview.series} interval={overview.interval} />
            {data.olderLocked && (
              <OlderScansLock
                labels={labels}
                onSale={data.onSale}
                retentionDays={retentionDays}
              />
            )}
          </div>
        </PageSection>

        {/* NFC (feat/nfc) */}
        <ScanSourceCard
          className="qd-span"
          description={
            allTime
              ? t("allCodesSince", { date: since })
              : lastRangeText(
                  "allCodesLastDays",
                  "allCodesLastMonths",
                  "allCodesLastYears",
                )
          }
          sources={overview.sources}
        />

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
        {data.languages ? (
          <>
            <BreakdownCard
              items={toItems(overview.devices, deviceMark, labels.device)}
              title={t("devices")}
              total={overview.total}
            />
            <LanguagesCard languages={data.languages} />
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

        {data.time && (
          <div className="qd-cell qd-span qd-chart">
            <TimeCard
              days={days}
              since={allTime ? since : undefined}
              switcher={
                <TimeZoneSwitch
                  current={data.time.timeZone}
                  params={withoutTz}
                  path={PATH}
                />
              }
              time={data.time}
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
              defaults={compare.options}
              params={withoutCompare}
              path={PATH}
              selected={compare.ids.map((id) => ({
                id,
                label: compare.labels.get(id) ?? id,
              }))}
            />
            {compare.ids.length > 0 ? (
              <>
                <div className="qd-chart">
                  <CompareChart
                    dates={dates}
                    interval={interval}
                    series={compare.ids.map((id) => ({
                      id,
                      label: compare.labels.get(id) ?? id,
                      counts: compare.sparklines.get(id) ?? [],
                    }))}
                  />
                </div>
                {/* The compared codes as ruled rows, each with its line's colour. */}
                <ul className="qd-cmp">
                  {compare.ids.map((id, index) => {
                    const totals = compare.totals.get(id);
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
                            {compare.labels.get(id) ?? id}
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

        {data.conversions && data.conversions.count > 0 && (
          <div className="qd-cell qd-span">
            <ConversionsSummary conversions={data.conversions} />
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
