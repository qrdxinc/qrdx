"use client";

import { Tick } from "@repo/design-system/components/icons";
import { cn } from "@repo/design-system/lib/utils";
import { DocumentText } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { QRCodeSVG } from "qrdx";
import { type RefObject, useEffect, useRef, useState } from "react";
import {
  observeVisibility,
  prefersReducedMotion,
} from "@/components/fx/engine";
import { EASE_CLASS } from "@/components/mockups/motion";
import { FRAME_LABEL } from "@/components/sections/type-scale";
import { storedStyleDefaults } from "@/config/qr";
import { defaultPresets } from "@/utils/qr-presets";
import { buildQrProps } from "./qr-props";

// An example file of RFC 2606's example.com links, eight rows, each drawn as
// a real code with the bulk tool's own default style and prop mapping.
const ROWS = [
  ["Table 1", "https://example.com/t/1"],
  ["Table 2", "https://example.com/t/2"],
  ["Table 3", "https://example.com/t/3"],
  ["Table 4", "https://example.com/t/4"],
  ["Bar", "https://example.com/bar"],
  ["Terrace", "https://example.com/terrace"],
  ["Counter", "https://example.com/counter"],
  ["Takeaway", "https://example.com/takeaway"],
] as const;

const STYLE = { ...storedStyleDefaults, ...defaultPresets.classic?.styles };
const CODES = ROWS.map(([, value]) => ({
  ...buildQrProps(value, STYLE, { quietZone: false }),
  size: 96,
}));

/** The loop: no file, the file lands, one step per row (read and drawn), the zip. */
const EMPTY = 0;
const FILE = 1;
const DONE = FILE + ROWS.length + 1;
const STEPS = DONE + 1;

/** How long each step holds, ms. */
function holdFor(step: number): number {
  if (step === EMPTY) return 700;
  if (step === FILE) return 420;
  if (step === DONE) return 2800;
  return 320;
}

/**
 * Plays `tick` while the element is on screen and the tab is visible; a
 * mouse over it pauses, a press, a key or a focus inside it stops it for
 * good and calls `onStop`. Never starts under reduced motion.
 */
function useIdleLoop(
  ref: RefObject<HTMLElement | null>,
  tick: () => number,
  onStop: () => void,
) {
  const tickRef = useRef(tick);
  tickRef.current = tick;
  const stopRef = useRef(onStop);
  stopRef.current = onStop;

  useEffect(() => {
    const root = ref.current;
    if (!root || prefersReducedMotion()) return;
    let visible = false;
    let hovered = false;
    let stopped = false;
    let timer = 0;
    const schedule = (wait: number) => {
      timer = window.setTimeout(() => {
        if (stopped || hovered || !visible || document.hidden) return;
        schedule(tickRef.current());
      }, wait);
    };
    const update = () => {
      window.clearTimeout(timer);
      if (!stopped && visible && !hovered && !document.hidden) schedule(600);
    };
    const stop = () => {
      if (stopped) return;
      stopped = true;
      window.clearTimeout(timer);
      stopRef.current();
    };
    const enter = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      hovered = true;
      update();
    };
    const leave = () => {
      hovered = false;
      update();
    };
    const unobserve = observeVisibility(
      root,
      (next) => {
        visible = next;
        update();
      },
      "0px",
    );
    document.addEventListener("visibilitychange", update);
    root.addEventListener("pointerenter", enter);
    root.addEventListener("pointerleave", leave);
    root.addEventListener("pointerdown", stop);
    root.addEventListener("focusin", stop);
    root.addEventListener("keydown", stop);
    return () => {
      window.clearTimeout(timer);
      unobserve();
      document.removeEventListener("visibilitychange", update);
      root.removeEventListener("pointerenter", enter);
      root.removeEventListener("pointerleave", leave);
      root.removeEventListener("pointerdown", stop);
      root.removeEventListener("focusin", stop);
      root.removeEventListener("keydown", stop);
    };
  }, [ref]);
}

/**
 * A CSV becomes a grid of codes (spec 7.7): the file lands, its rows are
 * read one by one and each draws its code, then the zip is ready. It plays
 * while nobody is touching it; the server renders the finished state, and
 * so does reduced motion.
 */
export function BulkGeneratorDemo({ className }: { className?: string }) {
  const t = useTranslations("tools.bulk.demo");
  const ref = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(DONE);
  const stepRef = useRef(step);
  stepRef.current = step;

  useIdleLoop(
    ref,
    () => {
      const next = (stepRef.current + 1) % STEPS;
      setStep(next);
      return holdFor(next);
    },
    () => setStep(DONE),
  );

  const fileIn = step >= FILE;
  // Rows read so far, and the one being read now (the live mark).
  const read = Math.max(0, Math.min(ROWS.length, step - FILE));
  const current = step > FILE && step < DONE ? read - 1 : -1;
  const done = step === DONE;
  const count = ROWS.length;

  let status = t("waiting");
  if (done) status = t("done", { count });
  else if (read > 0) status = t("reading", { row: read, count });
  else if (fileIn) status = t("landed");

  return (
    <div
      ref={ref}
      className={cn("w-full border bg-background text-left", className)}
    >
      <div className="grid md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        {/* The file: its name, then its rows, each lit as it is read. */}
        <div
          aria-hidden="true"
          className={cn(
            "flex flex-col border-b transition-[opacity,transform] duration-200 motion-reduce:transition-none md:border-r md:border-b-0",
            EASE_CLASS,
            fileIn ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0",
          )}
        >
          <div className="flex h-10 items-center gap-2 border-b px-4 text-sm">
            <DocumentText className="size-4 text-muted-foreground" />
            <span className="font-medium">{t("file")}</span>
            <span className={cn(FRAME_LABEL, "ml-auto text-muted-foreground")}>
              {t("rows", { count })}
            </span>
          </div>
          <div className="grid grid-cols-[1.5rem_5.5rem_minmax(0,1fr)] gap-x-2 border-b px-4 py-1.5 font-mono text-[11px] text-muted-foreground/70">
            <span />
            <span>name</span>
            <span>url</span>
          </div>
          <ol className="flex flex-col py-1">
            {ROWS.map(([name, url], index) => (
              <li
                key={name}
                className={cn(
                  "grid h-7 grid-cols-[1.5rem_5.5rem_minmax(0,1fr)] items-center gap-x-2 px-4 font-mono text-xs transition-colors duration-150",
                  index < read ? "text-foreground" : "text-muted-foreground",
                  index === current && "bg-foreground/[0.05]",
                )}
              >
                <span
                  className={cn(
                    "tabular-nums text-muted-foreground/60",
                    index === current && "text-primary",
                  )}
                >
                  {index + 1}
                </span>
                <span className="truncate">{name}</span>
                <span className="truncate text-muted-foreground">
                  {url.replace("https://", "")}
                </span>
              </li>
            ))}
          </ol>
        </div>

        {/* The codes: one slot per row, filled in the file's order. */}
        <div
          role="img"
          aria-label={t("label", { count })}
          className="grid grid-cols-4 content-center gap-3 p-6 md:gap-4 md:p-8"
        >
          {CODES.map((code, index) => (
            <div
              key={code.value}
              className="relative aspect-square border border-dashed border-foreground/15"
            >
              <div
                className={cn(
                  "absolute -inset-px bg-white p-1 ring-1 ring-black/10 transition-[opacity,transform] duration-150 motion-reduce:transition-none dark:ring-white/10 [&_svg]:size-full",
                  EASE_CLASS,
                  index < read || done
                    ? "scale-100 opacity-100"
                    : "scale-95 opacity-0",
                )}
              >
                <QRCodeSVG {...code} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div
        className={cn(
          FRAME_LABEL,
          "flex h-10 items-center gap-3 border-t px-4 text-muted-foreground",
        )}
      >
        <span className="text-muted-foreground/60">{t("example")}</span>
        <span aria-hidden className="text-muted-foreground/40">
          ·
        </span>
        <span aria-live="off" className="min-w-0 truncate">
          {status}
        </span>
        <span
          aria-hidden="true"
          className={cn(
            "ml-auto grid size-5 shrink-0 place-items-center text-primary transition-opacity duration-150",
            done ? "opacity-100" : "opacity-0",
          )}
        >
          <Tick className="size-3.5" />
        </span>
      </div>
    </div>
  );
}
