"use client";

import { Tick } from "@repo/design-system/components/icons";
import { cn } from "@repo/design-system/lib/utils";
import { DocumentText } from "iconsax-reactjs";
import { QRCodeSVG } from "qrdx";
import { useRef, useState } from "react";
import { EASE_CLASS } from "@/components/mockups/motion";
import { showcaseProps } from "@/lib/landing/showcase-styles";
import { signalFeature } from "./demo-signals";
import { ControlBar, ExampleTag, Readout } from "./demo-ui";
import { useDemoLoop } from "./use-demo-loop";

// A six-row file of example links (RFC 2606's example.com), each drawn as a
// real code by the same renderer the bulk tool uses.
const ROWS = [
  ["Table 1", "https://example.com/t/1"],
  ["Table 2", "https://example.com/t/2"],
  ["Table 3", "https://example.com/t/3"],
  ["Counter", "https://example.com/counter"],
  ["Terrace", "https://example.com/terrace"],
  ["Takeaway", "https://example.com/takeaway"],
] as const;
const CODES = ROWS.map(([, value]) =>
  showcaseProps("classic", { value, size: 64 }),
);

/** The loop's steps: the file lands, each row is read, each code draws, the zip is ready. */
const STEP_FILE = 1;
const STEP_ROWS = STEP_FILE + ROWS.length; // rows read: 2 … 7
const STEP_CODES = STEP_ROWS + ROWS.length; // codes drawn: 8 … 13
const STEP_ZIP = STEP_CODES + 1;
const STEPS = STEP_ZIP + 1;

const waits: Record<number, number> = {
  0: 400,
  [STEP_FILE]: 220,
  [STEP_ZIP]: 2600,
};
const waitFor = (step: number) =>
  waits[step] ?? (step <= STEP_ROWS ? 120 : 150);

/**
 * A CSV becomes a grid of codes: the file lands, its rows are read one by
 * one, a code draws in for each, and the zip is ready. Real codes from the
 * rows, as the bulk tool makes them.
 */
export function BulkDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(STEPS - 1);

  useDemoLoop(
    ref,
    () => {
      const next = (step + 1) % STEPS;
      setStep(next);
      if (next === STEP_ZIP) signalFeature("bulk");
      return waitFor(next);
    },
    // The finished grid shows first, for as long as it holds on the loop.
    { delay: waits[STEP_ZIP] },
  );

  const fileIn = step >= STEP_FILE;
  const rowsRead = Math.max(0, Math.min(ROWS.length, step - STEP_FILE));
  const codesDrawn = Math.max(0, Math.min(ROWS.length, step - STEP_ROWS));
  const zipped = step >= STEP_ZIP;

  return (
    <div ref={ref} className="flex h-full flex-col">
      {/* On phones the file sits above its codes; side by side from sm. */}
      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-5 pt-8 sm:flex-row sm:gap-8 sm:px-8 sm:pt-0">
        <ExampleTag />
        {/* The file: a name and the rows, each lit as it is read. */}
        <div
          aria-hidden="true"
          className={cn(
            "flex w-44 shrink-0 flex-col gap-1.5 rounded-lg border bg-background p-2.5 shadow-xs transition-[opacity,transform] duration-200 motion-reduce:transition-none",
            EASE_CLASS,
            fileIn ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0",
          )}
        >
          <div className="flex items-center gap-1.5 border-b pb-1.5 text-xs">
            <DocumentText className="size-3.5 text-muted-foreground" />
            <span className="font-medium">tables.csv</span>
            <span className="ml-auto font-mono text-[10px] text-muted-foreground">
              {ROWS.length} rows
            </span>
          </div>
          {ROWS.map(([name, url], index) => (
            <div
              key={name}
              className={cn(
                "flex items-center justify-between gap-2 rounded-sm px-1 font-mono text-[10px] transition-colors duration-150",
                index < rowsRead
                  ? "bg-foreground/[0.06] text-foreground"
                  : "text-muted-foreground",
              )}
            >
              <span className="truncate">{name}</span>
              <span className="truncate text-muted-foreground">
                {url.replace("https://", "")}
              </span>
            </div>
          ))}
        </div>
        <span
          aria-hidden="true"
          className="hidden h-px w-8 shrink-0 bg-foreground/25 sm:block"
        />
        {/* The codes fill in row order: one row of six on phones, 3 × 2 from sm. */}
        <div
          role="img"
          aria-label={`${ROWS.length} QR codes made from the file's rows`}
          className="grid shrink-0 grid-cols-6 gap-1.5 sm:grid-cols-3 sm:gap-2"
        >
          {CODES.map((code, index) => (
            <div
              key={code.value}
              className={cn(
                "size-10 rounded-md bg-white p-1 ring-1 ring-black/5 transition-[opacity,transform] duration-150 motion-reduce:transition-none sm:size-14 [&_svg]:size-full",
                EASE_CLASS,
                index < codesDrawn
                  ? "scale-100 opacity-100"
                  : "scale-90 opacity-0",
              )}
            >
              <QRCodeSVG {...code} />
            </div>
          ))}
        </div>
      </div>
      <ControlBar className="justify-between">
        <Readout>
          {zipped
            ? `${ROWS.length} codes · zip`
            : codesDrawn > 0
              ? `${codesDrawn} of ${ROWS.length} codes`
              : rowsRead > 0
                ? `reading row ${rowsRead} of ${ROWS.length}`
                : "drop a csv"}
        </Readout>
        <span
          aria-hidden="true"
          className={cn(
            "grid size-5 place-items-center rounded-full bg-primary/15 text-primary transition-opacity duration-150",
            zipped ? "opacity-100" : "opacity-0",
          )}
        >
          <Tick className="size-3" />
        </span>
      </ControlBar>
    </div>
  );
}
