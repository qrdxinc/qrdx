import { QrdxLogo } from "@repo/design-system/components/brand/qrdx-logo";
import { Button } from "@repo/design-system/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@repo/design-system/components/ui/card";
import { cn } from "@repo/design-system/lib/utils";
import type { Locale } from "@repo/i18n/config";
import Link from "next/link";
import type { ReactNode } from "react";
import { use } from "react";
import {
  BreakdownCard,
  type BreakdownItem,
} from "@/app/(app)/dashboard/codes/_components/breakdown-card";
import { displayUrl } from "@/app/(app)/dashboard/codes/_components/format";
// NFC (feat/nfc): QR scans and NFC taps.
import { ScanSourceCard } from "@/app/(app)/dashboard/codes/_components/scan-source-card";
import { ScansChart } from "@/app/(app)/dashboard/codes/_components/scans-chart";
import {
  type BreakdownMark,
  countryMark,
  deviceMark,
  hostMark,
} from "@/app/(app)/dashboard/codes/_lib/breakdown-marks";
// Client branding (ee/client-portal, QRdx commercial licence): only drawn
// when the page loaded a brand, which needs the licence.
import { BrandMark, brandStyle } from "@/ee/client-portal/brand-mark";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import {
  type PublicStats,
  type PublicStatsRange,
  publicStatsPath,
} from "@/lib/public-stats-shared";
import type { BreakdownRow } from "@/lib/scans";

// What /stats/<token> shows (page.tsx loads it): aggregates only. Its words
// are app.publicStats, in the page's language (page.tsx pins it from
// Accept-Language; the client portal pins English), with numbers and dates
// in that language too.

const DEVICES = ["mobile", "tablet", "desktop", "other"] as const;
const isDevice = (value: string): value is (typeof DEVICES)[number] =>
  (DEVICES as readonly string[]).includes(value);

function countryNamer(locale: Locale): (code: string) => string {
  const names = new Intl.DisplayNames([locale], { type: "region" });
  return (code) => {
    try {
      return names.of(code) ?? code;
    } catch {
      return code;
    }
  };
}

const toItems = (
  rows: BreakdownRow[],
  mark: (value: string | null) => BreakdownMark,
  label: (value: string) => string,
  unknown: string,
): BreakdownItem[] =>
  rows.map((row) => ({
    label: row.value ? label(row.value) : unknown,
    count: row.count,
    mark: mark(row.value),
  }));

export function PublicStatsShell({
  children,
  brand = null,
}: {
  children: ReactNode;
  /** A client brand (Pro and Business) replaces QRdx in the header */
  brand?: PublicStats["brand"];
}) {
  const t = use(getAppTranslations("app.publicStats"));
  return (
    <main
      className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10"
      style={brandStyle(brand?.accent ?? null)}
    >
      <header className="flex items-center justify-between gap-3">
        {brand ? (
          <span className="flex min-w-0 items-center gap-2.5 text-sm font-semibold">
            <BrandMark brand={brand} />
            <span className="truncate">{brand.name}</span>
          </span>
        ) : (
          <a
            aria-label={t("qrdxHome")}
            className="flex items-center gap-2 text-sm font-semibold"
            href="/"
          >
            <span className="bg-foreground text-background flex size-7 items-center justify-center rounded-lg p-1.5">
              <QrdxLogo />
            </span>
            QRdx
          </a>
        )}
        <span className="text-muted-foreground shrink-0 text-xs">
          {brand ? t("scanReport") : t("publicScanAnalytics")}
        </span>
      </header>
      {children}
    </main>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <Card className="gap-1 py-4">
      <CardHeader className="px-4">
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-2xl font-bold tracking-tight tabular-nums">
          {value}
        </CardTitle>
      </CardHeader>
    </Card>
  );
}

/** The range buttons; `hrefFor` builds each one's link. */
export function RangeNav({
  ranges,
  range,
  hrefFor,
}: {
  ranges: PublicStatsRange[];
  range: PublicStatsRange;
  hrefFor: (range: PublicStatsRange) => string;
}) {
  const t = use(getAppTranslations("app.publicStats"));
  return (
    <nav aria-label={t("dateRange")} className="flex flex-wrap gap-1">
      {ranges.map((key) => (
        <Button
          asChild
          key={key}
          size="sm"
          variant={key === range ? "secondary" : "ghost"}
        >
          <Link
            aria-current={key === range ? "true" : undefined}
            href={hrefFor(key)}
            prefetch={false}
            replace
            scroll={false}
          >
            {key === "all"
              ? t("allTime")
              : t("rangeDays", { days: Number.parseInt(key, 10) })}
          </Link>
        </Button>
      ))}
    </nav>
  );
}

/**
 * The report itself: totals, QR and NFC split, scans over time and the
 * three breakdowns. Shared by /stats/<token> and the client portal
 * (agency tools). `accent`: a brand color set on an ancestor
 * (--brand-chart-light/dark) colors the chart.
 */
export function StatsReportBody({
  analytics,
  range,
  accent = false,
}: {
  analytics: PublicStats["analytics"];
  /** "all" describes the range from its first day instead of its days */
  range?: PublicStatsRange;
  accent?: boolean;
}) {
  const t = use(getAppTranslations("app.publicStats"));
  const locale = use(getAppLocale());
  const number = new Intl.NumberFormat(locale);
  const countryName = countryNamer(locale);
  const since = range === "all" ? new Date(analytics.from) : null;
  const days = analytics.days;
  const interval = analytics.interval ?? "day";
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Metric
          label={since ? t("scansAllTime") : t("scansLastDays", { days })}
          value={number.format(analytics.total)}
        />
        <Metric
          label={t("uniqueVisitors")}
          value={number.format(analytics.unique)}
        />
      </div>

      {/* NFC (feat/nfc) */}
      <ScanSourceCard
        description={since ? t("since", { since }) : t("lastDays", { days })}
        sources={analytics.sources}
      />

      <Card className="gap-4 py-4">
        <CardHeader className="px-4">
          <CardTitle>{t("scansOverTime")}</CardTitle>
          <CardDescription>
            {since
              ? t(`scansPerSince.${interval}`, { since })
              : t("scansPerDayLastDays", { days })}
          </CardDescription>
        </CardHeader>
        <CardContent
          className={cn(
            "px-2 sm:px-4",
            accent &&
              "[--primary:var(--brand-chart-light)] dark:[--primary:var(--brand-chart-dark)]",
          )}
        >
          <ScansChart data={analytics.series} interval={interval} />
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        <BreakdownCard
          items={toItems(
            analytics.countries,
            countryMark,
            countryName,
            t("unknown"),
          )}
          empty={t("noScansInThisPeriod")}
          title={t("topCountries")}
          total={analytics.total}
        />
        <BreakdownCard
          items={toItems(
            analytics.devices,
            deviceMark,
            (value) => (isDevice(value) ? t(`devices.${value}`) : value),
            t("unknown"),
          )}
          empty={t("noScansInThisPeriod")}
          title={t("devicesTitle")}
          total={analytics.total}
        />
        <BreakdownCard
          items={toItems(
            analytics.referrers,
            hostMark,
            (value) => value,
            t("directScan"),
          )}
          empty={t("noScansInThisPeriod")}
          title={t("referrers")}
          total={analytics.total}
        />
      </div>
    </>
  );
}

/** The page for loaded stats; `token` builds the range links. */
export function PublicStatsView({
  stats,
  token,
}: {
  stats: PublicStats;
  token: string;
}) {
  const { code, analytics, range, ranges, brand, hideQrdx, hideShortLink } =
    stats;
  const t = use(getAppTranslations("app.publicStats"));
  const name = code.title?.trim() || displayUrl(code.shortLink);

  return (
    <PublicStatsShell brand={brand}>
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1">
          <h1 className="truncate text-2xl font-semibold tracking-tight">
            {name}
          </h1>
          <p className="text-muted-foreground flex flex-wrap gap-x-2 text-sm">
            {!hideShortLink && (
              <span className="font-mono">{displayUrl(code.shortLink)}</span>
            )}
            {code.destinationHost && (
              <>
                {!hideShortLink && <span aria-hidden>→</span>}
                <span>{code.destinationHost}</span>
              </>
            )}
          </p>
        </div>
        <RangeNav
          hrefFor={(key) => `${publicStatsPath(token)}?range=${key}`}
          range={range}
          ranges={ranges}
        />
      </section>

      <StatsReportBody
        accent={Boolean(brand?.accent)}
        analytics={analytics}
        range={range}
      />

      <footer className="text-muted-foreground mt-auto flex flex-col gap-1 pt-4 text-xs sm:flex-row sm:justify-between">
        <span>
          {t("eachVisitorCountsOnce", { created: new Date(code.createdAt) })}
        </span>
        {!hideQrdx && (
          <span>
            {t.rich("madeWithQrdx", {
              link: (chunks) => (
                <a
                  className="text-foreground underline-offset-4 hover:underline"
                  href="/"
                >
                  {chunks}
                </a>
              ),
            })}
          </span>
        )}
      </footer>
    </PublicStatsShell>
  );
}
