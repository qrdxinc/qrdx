import { use } from "react";
import { BreakdownCard } from "@/app/(app)/dashboard/codes/_components/breakdown-card";
import { formatNumber } from "@/app/(app)/dashboard/codes/_components/format";
import { PageSection } from "@/components/app-shell/page-section";
import type { ConversionSummary } from "@/ee/conversions/queries";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import { intlLocale } from "@/lib/i18n/intl-locale";

// Conversions in the dashboard's analytics (ee/conversions): the code page's
// card (app/(app)/dashboard/codes/[id]/_components/analytics-extra.tsx) and
// the workspace's summary (app/(app)/dashboard/[workspace]/analytics). Shown
// only where the server has the licence key and there is something to show.

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-0.5">
      <p className="text-muted-foreground text-xs">{label}</p>
      <p className="text-xl font-bold tracking-tight tabular-nums">{value}</p>
    </div>
  );
}

function formatMoney(
  total: string,
  currency: string | null,
  locale: string,
): string {
  const amount = Number(total);
  if (!currency)
    return amount.toLocaleString(intlLocale(locale), {
      maximumFractionDigits: 2,
    });
  try {
    return amount.toLocaleString(intlLocale(locale), {
      style: "currency",
      currency,
    });
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

/** The code page's conversions: totals, revenue and the most common types. */
export function ConversionsCard({
  conversions,
}: {
  conversions: ConversionSummary;
}) {
  const locale = use(getAppLocale());
  const t = use(getAppTranslations("app.dashboard.codes.analyticsExtra"));
  return (
    <div className="grid gap-x-8 gap-y-6 md:grid-cols-2">
      <PageSection
        description={t("attributedToScansOfThis")}
        size="sm"
        title={t("conversions")}
      >
        <div className="flex flex-wrap gap-6">
          <Stat
            label={t("conversions")}
            value={formatNumber(conversions.count, locale)}
          />
          {conversions.revenue
            .filter((row) => Number(row.total) > 0)
            .map((row) => (
              <Stat
                key={row.currency ?? "none"}
                label={`Revenue${row.currency ? ` (${row.currency})` : ""}`}
                value={formatMoney(row.total, row.currency, locale)}
              />
            ))}
        </div>
      </PageSection>
      <BreakdownCard
        items={conversions.names.map((row) => ({
          label: row.name,
          count: row.count,
        }))}
        title={t("conversionTypes")}
        total={conversions.count}
      />
    </div>
  );
}

/** The workspace's conversions and revenue, under its analytics. */
export function ConversionsSummary({
  conversions,
}: {
  conversions: ConversionSummary;
}) {
  const locale = use(getAppLocale());
  const t = use(getAppTranslations("app.dashboard.analytics.page"));
  const revenue = conversions.revenue.filter((row) => Number(row.total) > 0);
  return (
    <PageSection
      description={t("salesAndSignUpsAttributed")}
      title={t("conversions")}
    >
      <div className="flex flex-wrap gap-6">
        <div>
          <p className="text-muted-foreground text-xs">{t("conversions")}</p>
          <p className="text-xl font-bold tabular-nums">
            {formatNumber(conversions.count, locale)}
          </p>
        </div>
        {revenue.map((row) => (
          <div key={row.currency ?? "none"}>
            <p className="text-muted-foreground text-xs">
              {t("revenue")}
              {row.currency ? ` (${row.currency})` : ""}
            </p>
            <p className="text-xl font-bold tabular-nums">
              {Number(row.total).toLocaleString(intlLocale(locale), {
                maximumFractionDigits: 2,
                minimumFractionDigits: 2,
              })}
            </p>
          </div>
        ))}
      </div>
    </PageSection>
  );
}
