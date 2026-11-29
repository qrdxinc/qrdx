"use client";

import { CANONICAL_HOST, CANONICAL_ORIGIN } from "@repo/config";
import { cn } from "@repo/design-system/lib/utils";
import { QRCodeSVG } from "qrdx";
import { useRef, useState } from "react";
import { EASE_CLASS } from "@/components/mockups/motion";
import { PhoneFrame } from "@/components/mockups/phone-frame";
import { showcaseProps } from "@/lib/landing/showcase-styles";
import { signalFeature } from "./demo-signals";
import { ControlBar, ExampleTag, QrTile, Readout } from "./demo-ui";
import { useDemoLoop } from "./use-demo-loop";

// The code opens the template gallery, where every hosted page type can
// be tried; the page on the phone is a sketch of one, example only.
const CODE = showcaseProps("fluid", {
  value: `${CANONICAL_ORIGIN}/templates`,
  size: 112,
});

/** The blocks that stack in, in order (spec 7.8), 220 ms apart. */
const BLOCKS = ["header", "text", "button", "map"] as const;
const BLOCK_MS = 220;
/** After the page stands, its theme switches once, then it stands again. */
const STEP_THEME = BLOCKS.length + 1;
const STEPS = STEP_THEME + 2;
const waits: Record<number, number> = {
  0: 300,
  [BLOCKS.length]: 1600,
  [STEP_THEME]: 2000,
  [STEP_THEME + 1]: 1400,
};

const THEMES = {
  paper: {
    page: "bg-[#f7f5ef] text-[#1c1a17]",
    muted: "bg-[#1c1a17]/10",
    button: "bg-[#1c1a17] text-[#f7f5ef]",
    map: "bg-[#e6e2d6]",
  },
  ink: {
    page: "bg-[#101418] text-[#f2f4f6]",
    muted: "bg-[#f2f4f6]/15",
    button: "bg-[#155dfc] text-white",
    map: "bg-[#1b232c]",
  },
} as const;

/**
 * A hosted page assembles on a phone beside its code: header, text, a
 * button and a map stack in from the bottom, then the theme switches. The
 * code holds still; it opens a real page (the template gallery).
 */
export function HostedPageDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState<number>(BLOCKS.length);
  const [ink, setInk] = useState(false);

  useDemoLoop(
    ref,
    () => {
      setStep((current) => {
        const next = (current + 1) % STEPS;
        if (next === STEP_THEME) {
          setInk((value) => !value);
          signalFeature("hosted-page");
        }
        if (next === 0) signalFeature("hosted-page");
        return next;
      });
      return waits[(step + 1) % STEPS] ?? BLOCK_MS;
    },
    { delay: 800 },
  );

  const shown = step === 0 ? 0 : Math.min(BLOCKS.length, step);
  const theme = ink ? THEMES.ink : THEMES.paper;
  const block = (index: number, className: string) =>
    cn(
      "transition-[opacity,transform] duration-200 motion-reduce:transition-none",
      EASE_CLASS,
      index < shown ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0",
      className,
    );

  return (
    <div ref={ref} className="flex h-full flex-col">
      <div className="relative flex min-h-0 flex-1 items-center justify-center gap-4 px-5 pt-6 sm:gap-8">
        <ExampleTag />
        <div className="flex shrink-0 flex-col items-center gap-2">
          <QrTile
            label="QR code that opens the hosted page templates"
            className="w-24 sm:w-32"
          >
            <QRCodeSVG {...CODE} />
          </QrTile>
          <Readout>opens the page</Readout>
        </div>
        <span
          aria-hidden="true"
          className="h-px w-5 shrink-0 bg-foreground/25 sm:w-10"
        />
        <PhoneFrame className="w-[84px] shrink-0 shadow-lg sm:w-[100px]">
          <div
            aria-hidden="true"
            className={cn(
              "flex h-full flex-col gap-1.5 p-1.5 transition-colors duration-300 motion-reduce:transition-none",
              theme.page,
            )}
          >
            <div className={block(0, "flex items-center gap-1")}>
              <span className={cn("size-3.5 rounded-full", theme.muted)} />
              <span className="flex flex-1 flex-col gap-0.5">
                <span className={cn("h-1 w-3/4 rounded-full", theme.muted)} />
                <span className={cn("h-1 w-1/2 rounded-full", theme.muted)} />
              </span>
            </div>
            <div className={block(1, "flex flex-col gap-0.5")}>
              <span className={cn("h-0.75 w-full rounded-full", theme.muted)} />
              <span
                className={cn("h-0.75 w-11/12 rounded-full", theme.muted)}
              />
              <span className={cn("h-0.75 w-2/3 rounded-full", theme.muted)} />
            </div>
            <div
              className={block(
                2,
                cn(
                  "grid h-4 place-items-center rounded-full text-[6px] font-semibold",
                  theme.button,
                ),
              )}
            >
              Order
            </div>
            <div
              className={block(
                3,
                cn("relative flex-1 overflow-hidden rounded-md", theme.map),
              )}
            >
              <span className="absolute inset-x-0 top-1/3 h-px bg-current opacity-20" />
              <span className="absolute inset-y-0 left-1/3 w-px bg-current opacity-20" />
              <span className="absolute top-1/2 left-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary" />
            </div>
          </div>
        </PhoneFrame>
      </div>
      <ControlBar className="justify-between">
        <Readout>hosted page · {CANONICAL_HOST}/p/…</Readout>
        <Readout>{ink ? "theme · ink" : "theme · paper"}</Readout>
      </ControlBar>
    </div>
  );
}
