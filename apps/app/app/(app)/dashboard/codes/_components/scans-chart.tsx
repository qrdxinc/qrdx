"use client";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@repo/design-system/components/ui/chart";
import { useLocale, useTranslations } from "next-intl";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import type { SeriesInterval } from "@/lib/scan-ranges";
import type { DailyCount } from "@/lib/scans";
import { formatBucket, formatBucketSpan } from "./format";

/** Scans per bucket: a day, or a week or month on long ranges. */
export function ScansChart({
  data,
  interval = "day",
}: {
  data: DailyCount[];
  interval?: SeriesInterval;
}) {
  const locale = useLocale();
  const t = useTranslations("app.dashboard.analytics.charts");
  const config = { count: { label: t("scans"), color: "var(--primary)" } };
  return (
    <ChartContainer className="h-[220px] w-full" config={config}>
      <AreaChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
        <defs>
          <linearGradient id="scans-fill" x1="0" x2="0" y1="0" y2="1">
            <stop
              offset="5%"
              stopColor="var(--color-count)"
              stopOpacity={0.3}
            />
            <stop
              offset="95%"
              stopColor="var(--color-count)"
              stopOpacity={0.02}
            />
          </linearGradient>
        </defs>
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
        <Area
          dataKey="count"
          fill="url(#scans-fill)"
          stroke="var(--color-count)"
          strokeWidth={2}
          type="monotone"
        />
      </AreaChart>
    </ChartContainer>
  );
}
