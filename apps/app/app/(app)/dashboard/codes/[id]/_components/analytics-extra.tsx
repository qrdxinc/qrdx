import { database as db, qrCode } from "@repo/database";
import { Badge } from "@repo/design-system/components/ui/badge";
import { eq } from "drizzle-orm";
import { use } from "react";
import { scanLabels } from "@/app/(app)/dashboard/_lib/scan-labels";
import { CountBarChart } from "@/app/(app)/dashboard/analytics/_components/charts";
import { TimeZoneSwitch } from "@/app/(app)/dashboard/analytics/_components/time-zone-switch";
import {
  getPageEventSummary,
  type PageEventSummary,
} from "@/app/(app)/dashboard/analytics/_lib/queries";
import { BreakdownCard } from "@/app/(app)/dashboard/codes/_components/breakdown-card";
import {
  displayUrl,
  formatNumber,
} from "@/app/(app)/dashboard/codes/_components/format";
import {
  languageMark,
  targetMark,
} from "@/app/(app)/dashboard/codes/_lib/breakdown-marks";
import { PageSection } from "@/components/app-shell/page-section";
import { ConversionsCard } from "@/ee/conversions/analytics-cards";
import { getConversionSummary } from "@/ee/conversions/queries";
import { isFeatureAvailable } from "@/lib/feature-availability";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import { intlLocale } from "@/lib/i18n/intl-locale";
import {
  parseRoutingConfig,
  type SplitBreakdownPlan,
  splitBreakdownPlans,
} from "@/lib/redirect/routing";
import {
  getLanguageBreakdown,
  getScanTimeBreakdown,
  getSplitVariantCounts,
  type LanguageBreakdown,
  normalizeTimeZone,
  rangeStart,
  type SplitVariantCounts,
  type TimeBreakdown,
} from "@/lib/scans";
import { requestWorkspaceSlug } from "@/lib/scope";
import { workspaceLink } from "@/lib/workspace-paths";

const HOURS = Array.from({ length: 24 }, (_, hour) =>
  String(hour).padStart(2, "0"),
);

type Query = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

async function settle<T>(
  promise: Promise<T>,
  label: string,
): Promise<T | null> {
  try {
    return await promise;
  } catch (error) {
    console.error(`Analytics (${label}) failed:`, error);
    return null;
  }
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-0.5">
      <p className="text-muted-foreground text-xs">{label}</p>
      <p className="text-xl font-bold tracking-tight tabular-nums">{value}</p>
    </div>
  );
}

export function TimeCard({
  time,
  days,
  since,
  switcher,
}: {
  time: TimeBreakdown;
  days: number;
  /** "All time": the range's first day ("Oct 31, 2026"), shown instead of the days */
  since?: string;
  switcher: React.ReactNode;
}) {
  const t = use(getAppTranslations("app.dashboard.codes.analyticsExtra"));
  const { weekdays } = use(scanLabels(use(getAppLocale())));
  const busiestHour = time.hours.indexOf(Math.max(...time.hours));
  const total = time.hours.reduce((sum, value) => sum + value, 0);
  return (
    <PageSection
      action={switcher}
      description={
        since
          ? total > 0
            ? t("sinceDateBusiest", {
                date: since,
                timeZone: time.timeZone,
                hour: HOURS[busiestHour],
              })
            : t("sinceDate", { date: since, timeZone: time.timeZone })
          : total > 0
            ? t("lastDaysBusiest", {
                days,
                timeZone: time.timeZone,
                hour: HOURS[busiestHour],
              })
            : t("lastDays", { days, timeZone: time.timeZone })
      }
      title={t("whenPeopleScan")}
    >
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-2">
          <p className="px-2 text-sm font-medium sm:px-0">{t("hourOfDay")}</p>
          <CountBarChart
            data={time.hours.map((count, hour) => ({
              label: HOURS[hour] as string,
              count,
            }))}
            label={t("scansByHourOfDay", { timeZone: time.timeZone })}
          />
        </div>
        <div className="space-y-2">
          <p className="px-2 text-sm font-medium sm:px-0">{t("dayOfWeek")}</p>
          <CountBarChart
            data={time.weekdays.map((count, day) => ({
              label: weekdays[day] as string,
              count,
            }))}
            label={t("scansByDayOfWeek", { timeZone: time.timeZone })}
          />
        </div>
      </div>
    </PageSection>
  );
}

function SplitCard({
  plan,
  result,
}: {
  plan: SplitBreakdownPlan;
  result: SplitVariantCounts;
}) {
  const locale = use(getAppLocale());
  const t = use(getAppTranslations("app.dashboard.codes.analyticsExtra"));
  const { counts, replayed } = result;
  const total = [...counts.values()].reduce((sum, value) => sum + value, 0);
  const weights = plan.variants.reduce(
    (sum, variant) => sum + variant.weight,
    0,
  );
  return (
    <PageSection
      aside={
        replayed > 0 ? <Badge variant="outline">{t("estimate")}</Badge> : null
      }
      description={
        <>
          {t("scansPerVariant")}
          {plan.since
            ? t("sinceValue", {
                value: new Intl.DateTimeFormat(intlLocale(locale), {
                  timeZone: "UTC",
                }).format(plan.since),
              })
            : ""}
          {replayed > 0 && `. ${t("olderScansReplayed", { count: replayed })}`}
          {replayed > 0 && plan.approximate && t("languageAndScanCountRules")}.
        </>
      }
      title={`${t("aBSplit")}${plan.ruleName ? `: ${plan.ruleName}` : ""}`}
    >
      <div>
        <ul className="space-y-1.5">
          {plan.variants.map((variant) => {
            const value = counts.get(variant.id) ?? 0;
            const share = total > 0 ? (value / total) * 100 : 0;
            return (
              <li
                className="relative flex items-center justify-between gap-3 overflow-hidden rounded-md px-2 py-1.5 text-sm"
                key={variant.id}
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 inset-s-0 rounded-md bg-foreground/[0.07]"
                  style={{ width: `${share}%` }}
                />
                <span className="relative min-w-0 truncate">
                  <span className="font-medium">
                    {variant.name || variant.id.toUpperCase()}
                  </span>{" "}
                  <span className="text-muted-foreground">
                    {t("valueValue2Target", {
                      value: displayUrl(variant.url),
                      value2: Math.round((variant.weight / weights) * 100),
                    })}
                  </span>
                </span>
                <span className="text-muted-foreground relative shrink-0 tabular-nums">
                  {formatNumber(value, locale)}
                  {total > 0 && ` (${Math.round(share)}%)`}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </PageSection>
  );
}

/** Top visitor languages (the browser's preferred language at scan time). */
export function LanguagesCard({ languages }: { languages: LanguageBreakdown }) {
  const t = use(getAppTranslations("app.dashboard.codes.analyticsExtra"));
  const { language } = use(scanLabels(use(getAppLocale())));
  return (
    <BreakdownCard
      items={languages.rows.map((row) => ({
        label: row.value
          ? `${language(row.value)} (${row.value})`
          : t("unknown"),
        count: row.count,
        mark: languageMark(row.value),
      }))}
      title={t("languages")}
      total={languages.total}
    />
  );
}

function PageEventsCard({ events }: { events: PageEventSummary }) {
  const locale = use(getAppLocale());
  const t = use(getAppTranslations("app.dashboard.codes.analyticsExtra"));
  return (
    <div className="grid gap-x-8 gap-y-6 md:grid-cols-2">
      <PageSection
        description={t("viewsAndTapsOnThe")}
        size="sm"
        title={t("pageActivity")}
      >
        <div className="grid grid-cols-3 gap-3">
          <Stat
            label={t("pageViews")}
            value={formatNumber(events.views, locale)}
          />
          <Stat
            label={t("uniqueViewers")}
            value={formatNumber(events.visitors, locale)}
          />
          <Stat
            label={t("taps")}
            value={formatNumber(events.interactions, locale)}
          />
        </div>
      </PageSection>
      <BreakdownCard
        empty="No taps in this period"
        items={events.targets.map((row) => ({
          label: row.value ? displayUrl(row.value) : t("unknown"),
          count: row.count,
          mark: targetMark(row.value),
        }))}
        title={t("mostTapped")}
        total={events.interactions}
      />
    </div>
  );
}

/**
 * Extra analytics on the code page: scans by hour and weekday, A/B variant
 * counts, hosted-page activity and conversions. `codeId` must already be
 * scope-checked by the page.
 */
export async function AnalyticsExtra({
  codeId,
  days,
  since,
  query,
}: {
  codeId: string;
  days: number;
  /** "All time": the range's first day, for the copy */
  since?: string;
  query: Query;
}) {
  const timeZone = normalizeTimeZone(first(query.tz));
  const from = rangeStart(days);
  const slug = await requestWorkspaceSlug();
  const [code] = await db
    .select({
      kind: qrCode.kind,
      pageId: qrCode.pageId,
      routing: qrCode.routing,
    })
    .from(qrCode)
    .where(eq(qrCode.id, codeId))
    .limit(1);
  if (!code) return null;

  const plans = splitBreakdownPlans(parseRoutingConfig(code.routing)).filter(
    (plan) => !plan.unreachable,
  );
  const [time, languages, splits, events, conversions] = await Promise.all([
    settle(getScanTimeBreakdown(codeId, from, timeZone), "time"),
    settle(getLanguageBreakdown(codeId, from), "languages"),
    Promise.all(
      plans.map(async (plan) => ({
        plan,
        counts: await settle(
          getSplitVariantCounts(codeId, {
            from: plan.since && plan.since > from ? plan.since : from,
            prefix: plan.variantPrefix,
            key: plan.key,
            thresholds: plan.thresholds,
            where: plan.where,
          }),
          "split",
        ),
      })),
    ),
    code.kind === "page" && code.pageId
      ? settle(getPageEventSummary(code.pageId, codeId, from), "page events")
      : Promise.resolve(null),
    // Conversion tracking (ee/conversions) only with the licence key.
    isFeatureAvailable("conversions")
      ? settle(getConversionSummary({ qrCodeId: codeId }, from), "conversions")
      : Promise.resolve(null),
  ]);

  const params: Record<string, string> = {};
  for (const [key, value] of Object.entries(query)) {
    const text = first(value);
    if (key !== "tz" && typeof text === "string") params[key] = text;
  }

  return (
    <div className="space-y-6">
      {time && (
        <TimeCard
          days={days}
          since={since}
          switcher={
            <TimeZoneSwitch
              current={time.timeZone}
              params={params}
              path={workspaceLink(slug, `/codes/${encodeURIComponent(codeId)}`)}
            />
          }
          time={time}
        />
      )}
      {languages && (
        <div className="grid gap-x-8 gap-y-6 md:grid-cols-2 lg:grid-cols-3">
          <LanguagesCard languages={languages} />
        </div>
      )}
      {splits.map(
        ({ plan, counts }) =>
          counts && <SplitCard key={plan.ruleId} plan={plan} result={counts} />,
      )}
      {events && <PageEventsCard events={events} />}
      {conversions && conversions.count > 0 && (
        <ConversionsCard conversions={conversions} />
      )}
    </div>
  );
}
