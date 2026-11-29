"use client";

import { Tick } from "@repo/design-system/components/icons";
import { cn } from "@repo/design-system/lib/utils";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { QRCodeSVG } from "qrdx";
import { useEffect, useMemo, useRef, useState } from "react";
import { EASE } from "@/components/mockups/motion";
import { PhoneFrame } from "@/components/mockups/phone-frame";
import { SegmentedControl } from "@/components/mockups/segmented-control";
import { ControlBar, ExampleTag, Paper, Readout, Stage } from "./demo-ui";
import { PRINTED_CODE } from "./product-code";
import styles from "./scan-landing.module.css";
import { loopClock, useIdleLoop } from "./use-idle-loop";

// A scan lands: a line sweeps the printed code, the phone opens the page
// with a tick, and the scan is one more in the chart, on the last day. The
// numbers are examples; the dashboard charts a code's real scans. After five
// scans the chart moves on a day. The range control is the visitor's; using
// it stops the loop.

/** Example scans per day, a week and a month. */
const WEEK = [31, 44, 39, 62, 71, 95, 58];
const MONTH = Array.from({ length: 30 }, (_, i) =>
  Math.round(
    40 + i * 1.4 + 14 * Math.sin(i * 0.9 - 0.6) + 5 * Math.sin(i * 0.31),
  ),
);

type Range = "week" | "month";
const BASE: Record<Range, readonly number[]> = { week: WEEK, month: MONTH };

const SWEEP_MS = 300;
const TICK_MS = 400;
const CYCLE_MS = 1400;
const SCANS_PER_DAY = 5;

const W = 320;
const H = 88;
const PAD = 4;

/** A polyline through the values, the last point rising with each scan. */
function pathOf(values: readonly number[]): string {
  const max = Math.max(...values) * 1.15;
  const step = (W - PAD * 2) / Math.max(values.length - 1, 1);
  return values
    .map((value, i) => {
      const x = PAD + i * step;
      const y = H - PAD - (value / max) * (H - PAD * 2);
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
}

/** A day moves on: drop the first day, start the new one near the recent ones. */
function nextDay(values: readonly number[]): number[] {
  const recent = values.slice(-3);
  const start = Math.round(
    recent.reduce((sum, value) => sum + value, 0) / recent.length / 2,
  );
  return [...values.slice(1), start];
}

export function ScanLandingDemo() {
  const t = useTranslations("dynamicQrCode.demos.scanLanding");
  const ref = useRef<HTMLDivElement>(null);
  const { playing, reduce } = useIdleLoop(ref);
  const [range, setRange] = useState<Range>("week");
  const [series, setSeries] = useState<readonly number[]>(WEEK);
  // The sweep is one element per scan: mounting it plays it once.
  const [sweep, setSweep] = useState(0);
  const [landed, setLanded] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const clock = loopClock();
    let scans = 0;
    (async () => {
      while (!clock.cancelled) {
        setSweep((count) => count + 1);
        await clock.wait(SWEEP_MS);
        if (clock.cancelled) return;
        setLanded(true);
        setSeries((values) => [
          ...values.slice(0, -1),
          (values.at(-1) ?? 0) + 1,
        ]);
        scans += 1;
        await clock.wait(TICK_MS);
        setLanded(false);
        if (scans % SCANS_PER_DAY === 0) setSeries(nextDay);
        await clock.wait(CYCLE_MS - SWEEP_MS - TICK_MS);
      }
    })();
    return () => {
      clock.cancel();
      setLanded(false);
    };
  }, [playing]);

  const span = t(range === "week" ? "spanWeek" : "spanMonth");
  const total = series.reduce((sum, value) => sum + value, 0);
  const d = useMemo(() => pathOf(series), [series]);
  const last = series.length - 1;
  const lastX = PAD + last * ((W - PAD * 2) / Math.max(last, 1));

  return (
    <div ref={ref} className="flex h-full flex-col">
      <Stage className="gap-6 px-6 pt-10 pb-8 md:px-8">
        <ExampleTag>{t("example")}</ExampleTag>
        <div className="flex items-center gap-4 sm:gap-6">
          <div className="relative shrink-0">
            <Paper label={t("codeLabel")} className="w-20 sm:w-24">
              <QRCodeSVG {...PRINTED_CODE} size={96} />
            </Paper>
            {sweep > 0 && !reduce && (
              <span
                key={sweep}
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute inset-x-1 top-1 h-0.5 bg-primary",
                  styles.sweep,
                )}
                style={{ "--sweep-distance": "calc(100% - 0.5rem)" } as never}
              />
            )}
          </div>
          <span
            aria-hidden="true"
            className="h-px w-6 shrink-0 bg-foreground/25 sm:w-10"
          />
          <div className="relative shrink-0">
            <PhoneFrame className="w-[56px] sm:w-[64px]">
              <div
                aria-hidden="true"
                className="flex h-full flex-col gap-1 bg-background p-1"
              >
                <div className="aspect-[16/10] rounded-sm bg-foreground/[0.07]" />
                <div className="h-1 w-3/4 bg-foreground/15" />
                <div className="h-1 w-1/2 bg-foreground/10" />
                <div className="h-1 w-2/3 bg-foreground/10" />
              </div>
            </PhoneFrame>
            <span
              role="status"
              aria-label={landed ? t("landed") : undefined}
              className={cn(
                "absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground transition-opacity duration-150",
                landed ? "opacity-100" : "opacity-0",
              )}
            >
              <Tick aria-hidden="true" className="size-3" />
            </span>
          </div>
          <div className="flex min-w-0 flex-col gap-0.5">
            <p className="text-3xl font-semibold tabular-nums tracking-tight">
              {total.toLocaleString("en-US")}
            </p>
            <Readout>{t("scans", { span })}</Readout>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            className="h-20 w-full overflow-visible text-foreground sm:h-24"
            role="img"
            aria-label={t("chart", { span, total })}
          >
            {[0.25, 0.5, 0.75].map((f) => (
              <line
                key={f}
                x1={0}
                x2={W}
                y1={H * f}
                y2={H * f}
                className="stroke-foreground/[0.07]"
                strokeDasharray="2 4"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            <motion.path
              d={d}
              animate={{ d }}
              transition={
                reduce ? { duration: 0 } : { duration: 0.22, ease: EASE }
              }
              fill="none"
              stroke="currentColor"
              strokeOpacity={0.85}
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
            <line
              x1={lastX}
              x2={lastX}
              y1={0}
              y2={H}
              className={cn(
                "stroke-primary transition-opacity duration-150",
                landed ? "opacity-100" : "opacity-0",
              )}
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <div
            aria-hidden="true"
            className="flex justify-between font-mono text-[10px] text-muted-foreground"
          >
            <span>{t("dayFirst", { count: series.length - 1 })}</span>
            <span>{t("dayLast")}</span>
          </div>
        </div>
      </Stage>
      <ControlBar className="justify-between">
        <Readout>{t("range")}</Readout>
        <SegmentedControl
          label={t("rangeLabel")}
          options={[
            { value: "week", label: t("spanWeek") },
            { value: "month", label: t("spanMonth") },
          ]}
          value={range}
          onChange={(value) => {
            setRange(value);
            setSeries(BASE[value]);
          }}
          size="sm"
        />
      </ControlBar>
    </div>
  );
}
