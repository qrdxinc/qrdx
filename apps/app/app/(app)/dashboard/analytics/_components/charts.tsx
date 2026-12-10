"use client";

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@repo/design-system/components/ui/chart";
import { useLocale, useTranslations } from "next-intl";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from "recharts";
import {
  formatBucket,
  formatBucketSpan,
} from "@/app/(app)/dashboard/codes/_components/format";
import type { SeriesInterval } from "@/lib/scan-ranges";

/** Vertical bars for a fixed set of buckets (hours, weekdays). */
export function CountBarChart({
  data,
  label,
}: {
  data: { label: string; count: number }[];
  /** Accessible summary of the chart */
  label: string;
}) {
  const t = useTranslations("app.dashboard.analytics.charts");
  const barConfig = { count: { label: t("scans"), color: "var(--primary)" } };
  return (
    <ChartContainer
      aria-label={label}
      className="h-[180px] w-full"
      config={barConfig}
      role="img"
    >
      <BarChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis
          axisLine={false}
          dataKey="label"
          interval="preserveStartEnd"
          minTickGap={8}
          tickLine={false}
        />
        <YAxis
          allowDecimals={false}
          axisLine={false}
          tickLine={false}
          width={32}
        />
        <ChartTooltip content={(props) => <ChartTooltipContent {...props} />} />
        <Bar
          dataKey="count"
          fill="var(--color-count)"
          // Drawn in its final state: no grow from zero on load.
          isAnimationActive={false}
        />
      </BarChart>
    </ChartContainer>
  );
}

// One blue, then greys (the clean look's tokens, both themes), in the order
// the codes were picked, so a code keeps its colour in the chart, its legend
// and its row under the chart.
const SERIES_COLORS = [
  "var(--hc-blue, var(--primary))",
  "var(--hc-ink, var(--foreground))",
  "var(--hc-mute, var(--muted-foreground))",
  "var(--hc-dim, var(--muted-foreground))",
];

/** The colour of the compared code at `index` (its line and its row's swatch). */
export const seriesColor = (index: number) =>
  SERIES_COLORS[index % SERIES_COLORS.length] as string;

/** Scans of up to four codes per day (or week or month on long ranges). */
export function CompareChart({
  dates,
  series,
  interval = "day",
}: {
  /** One bucket start (YYYY-MM-DD) per count */
  dates: string[];
  series: { id: string; label: string; counts: number[] }[];
  interval?: SeriesInterval;
}) {
  const locale = useLocale();
  const config = Object.fromEntries(
    series.map((item, index) => [
      item.id,
      { label: item.label, color: seriesColor(index) },
    ]),
  );
  const data = dates.map((date, index) => ({
    date,
    ...Object.fromEntries(
      series.map((item) => [item.id, item.counts[index] ?? 0]),
    ),
  }));
  return (
    <ChartContainer className="h-[260px] w-full" config={config}>
      <LineChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis
          axisLine={false}
          dataKey="date"
          minTickGap={24}
          tickFormatter={(value) =>
            formatBucket(String(value), interval, locale)
          }
          tickLine={false}
        />
        <YAxis
          allowDecimals={false}
          axisLine={false}
          tickLine={false}
          width={32}
        />
        <ChartTooltip
          content={(props) => <ChartTooltipContent {...props} />}
          labelFormatter={(value) =>
            formatBucketSpan(String(value), interval, locale)
          }
        />
        <ChartLegend content={<ChartLegendContent />} />
        {series.map((item) => (
          <Line
            dataKey={item.id}
            dot={false}
            // Drawn in its final state: no redraw from zero on load.
            isAnimationActive={false}
            key={item.id}
            stroke={`var(--color-${item.id})`}
            strokeWidth={2}
            type="monotone"
          />
        ))}
      </LineChart>
    </ChartContainer>
  );
}
