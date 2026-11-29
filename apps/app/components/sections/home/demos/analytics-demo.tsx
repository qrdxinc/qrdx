"use client";

import { Tick } from "@repo/design-system/components/icons";
import { cn } from "@repo/design-system/lib/utils";
import { motion, useInView, useReducedMotion } from "motion/react";
import { QRCodeSVG } from "qrdx";
import { type PointerEvent, useMemo, useRef, useState } from "react";
import { EASE } from "@/components/mockups/motion";
import { SegmentedControl } from "@/components/mockups/segmented-control";
import { HOME_CODES } from "./codes";
import { signalFeature } from "./demo-signals";
import { ControlBar, ExampleTag, QrTile, Readout } from "./demo-ui";
import { useDemoLoop } from "./use-demo-loop";

// Illustrative numbers; the dashboard charts a code's real scans.
const WEEK = [42, 58, 51, 77, 96, 128, 84];
// A gentle weekly rhythm on a slow rise, so 30 days reads as calmly as 7.
const MONTH = Array.from({ length: 30 }, (_, i) =>
  Math.round(
    52 + i * 1.6 + 16 * Math.sin(i * 0.9 - 0.6) + 6 * Math.sin(i * 0.31),
  ),
);
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DATA = {
  week: {
    values: WEEK,
    span: "7 days",
    label: (i: number) => WEEKDAYS[i] ?? "",
  },
  month: {
    values: MONTH,
    span: "30 days",
    label: (i: number) => `Day ${i + 1}`,
  },
} as const;

type Range = keyof typeof DATA;
const RANGES = [
  { value: "week", label: "7 days" },
  { value: "month", label: "30 days" },
] as const;

const W = 320;
const H = 104;
const PAD = 6;
/** A scan lands this often on the loop (spec 7.5); after five the chart redraws. */
const SCAN_MS = 1400;
const SCANS_PER_REDRAW = 5;

function toPath(values: readonly number[]) {
  const max = Math.max(...values) * 1.1;
  const step = (W - PAD * 2) / Math.max(values.length - 1, 1);
  const pts = values.map(
    (v, i) => [PAD + i * step, H - PAD - (v / max) * (H - PAD * 2)] as const,
  );
  // Smooth line through the points (cardinal-like, tension 0.18).
  let line = `M${pts[0]?.[0]} ${pts[0]?.[1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1] ?? [0, 0];
    const [x1, y1] = pts[i] ?? [0, 0];
    const [xp, yp] = pts[i - 2] ?? [x0, y0];
    const [xn, yn] = pts[i + 1] ?? [x1, y1];
    const t = 0.18;
    line += ` C${x0 + (x1 - xp) * t} ${y0 + (y1 - yp) * t} ${x1 - (xn - x0) * t} ${y1 - (yn - y0) * t} ${x1} ${y1}`;
  }
  const area = `${line} L${pts.at(-1)?.[0]} ${H} L${pts[0]?.[0]} ${H} Z`;
  return { line, area, pts };
}

/**
 * Scans over time with a hover read-out, with example data. On its own a
 * scan lands every second and a half: a line sweeps the printed code, a
 * tick blips, the total ticks up and the last point rises; after five the
 * line redraws. The range control is yours.
 */
export function AnalyticsDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const reduce = useReducedMotion();
  const [range, setRange] = useState<Range>("week");
  const [hover, setHover] = useState<number | null>(null);
  // Scans the loop has added to the last day since the chart last drew.
  const [landed, setLanded] = useState(0);
  const [draw, setDraw] = useState(0);
  const { values: base, label, span } = DATA[range];
  const values = useMemo(() => {
    const next = [...base];
    next[next.length - 1] = (next.at(-1) ?? 0) + landed;
    return next;
  }, [base, landed]);
  const { line, area, pts } = useMemo(() => toPath(values), [values]);
  const total = values.reduce((sum, value) => sum + value, 0);
  const show = inView || reduce;
  const active = hover !== null ? pts[hover] : null;
  const hovered = hover !== null ? values[hover] : undefined;

  useDemoLoop(
    ref,
    () => {
      // After five scans the line redraws from the start, and the ornament
      // beside the demo plays its own five scans again.
      if (landed >= SCANS_PER_REDRAW) {
        setLanded(0);
        setDraw((n) => n + 1);
        signalFeature("analytics");
      } else {
        setLanded(landed + 1);
      }
      return SCAN_MS;
    },
    { delay: SCAN_MS },
  );

  const onMove = (event: PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * W;
    const step = (W - PAD * 2) / Math.max(values.length - 1, 1);
    setHover(
      Math.max(0, Math.min(values.length - 1, Math.round((x - PAD) / step))),
    );
  };

  return (
    <div ref={ref} className="flex h-full flex-col">
      <div className="relative flex min-h-0 flex-1 flex-col justify-center gap-4 px-5 sm:px-6">
        <ExampleTag />
        <div className="flex items-end justify-between gap-4">
          <div className="flex flex-col gap-0.5">
            <p className="text-3xl font-semibold tabular-nums tracking-tight">
              {(hovered ?? total).toLocaleString("en-US")}
            </p>
            <Readout>
              {hover !== null
                ? `scans on ${label(hover)}`
                : `scans, last ${span}`}
            </Readout>
          </div>
          {/* The printed code a scan lands on: the line sweeps it, the tick blips. */}
          <div className="relative mr-20 flex items-center gap-2 sm:mr-24">
            <span
              aria-hidden="true"
              className={cn(
                "grid size-5 place-items-center rounded-full bg-primary/15 text-primary transition-opacity duration-150",
                landed > 0 ? "opacity-100" : "opacity-0",
              )}
            >
              <Tick className="size-3" />
            </span>
            <div className="relative w-12">
              <QrTile
                label="The printed code these scans come from"
                className="w-full rounded-md p-0.5"
              >
                <QRCodeSVG {...HOME_CODES.dynamic} />
              </QrTile>
              {!reduce && landed > 0 && (
                <motion.span
                  key={`${draw}-${landed}`}
                  aria-hidden="true"
                  initial={{ y: "6%", opacity: 0 }}
                  animate={{ y: "92%", opacity: [0, 1, 1, 0] }}
                  transition={{ duration: 0.3, ease: "easeInOut" }}
                  className="pointer-events-none absolute inset-x-1 inset-y-0"
                >
                  <span className="block h-0.5 rounded-full bg-primary" />
                </motion.span>
              )}
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="relative h-24 sm:h-28">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              preserveAspectRatio="none"
              className="absolute inset-0 size-full touch-none overflow-visible"
              role="img"
              aria-label={`Line chart of example scans over the last ${span}, ${total} in total`}
              onPointerMove={onMove}
              onPointerLeave={() => setHover(null)}
            >
              <defs>
                <linearGradient id="an-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0"
                    stopColor="currentColor"
                    stopOpacity="0.12"
                  />
                  <stop offset="1" stopColor="currentColor" stopOpacity="0" />
                </linearGradient>
                {/* The line draws in left to right by revealing it, which keeps
                    its stroke crisp under the non-uniform scale. */}
                <clipPath id="an-reveal">
                  <motion.rect
                    key={`r-${range}-${draw}`}
                    x={0}
                    y={-10}
                    height={H + 20}
                    initial={reduce ? false : { width: 0 }}
                    animate={{ width: show ? W : 0 }}
                    transition={{ duration: 0.9, ease: EASE }}
                  />
                </clipPath>
              </defs>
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
              <g className="text-foreground" clipPath="url(#an-reveal)">
                <motion.path
                  key={`a-${range}-${draw}`}
                  d={area}
                  fill="url(#an-fill)"
                  initial={reduce ? false : { opacity: 0 }}
                  animate={{ opacity: show ? 1 : 0 }}
                  transition={{
                    duration: 0.6,
                    delay: reduce ? 0 : 0.35,
                    ease: EASE,
                  }}
                />
                <path
                  d={line}
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity={0.85}
                  strokeWidth={1.5}
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                  className="transition-[d] duration-300 motion-reduce:transition-none"
                />
              </g>
              {active && (
                <line
                  x1={active[0]}
                  x2={active[0]}
                  y1={0}
                  y2={H}
                  className="stroke-foreground/25"
                  strokeDasharray="2 3"
                  vectorEffect="non-scaling-stroke"
                />
              )}
            </svg>
            {active && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] border-foreground bg-background"
                style={{
                  left: `${(active[0] / W) * 100}%`,
                  top: `${(active[1] / H) * 100}%`,
                }}
              />
            )}
          </div>
          <div
            aria-hidden="true"
            className="flex justify-between font-mono text-[10px] text-muted-foreground"
          >
            <span>{label(0)}</span>
            <span>{label(values.length - 1)}</span>
          </div>
        </div>
      </div>
      <ControlBar className="justify-between">
        <Readout>range</Readout>
        <SegmentedControl
          label="Date range"
          options={RANGES}
          value={range}
          onChange={(next) => {
            setHover(null);
            setRange(next);
          }}
          size="sm"
        />
      </ControlBar>
    </div>
  );
}
