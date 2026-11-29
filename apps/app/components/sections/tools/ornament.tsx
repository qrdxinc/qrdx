"use client";

import { cn } from "@repo/design-system/lib/utils";
import { AsciiFrames, type FrameSource } from "@/components/fx/ascii-frames";
import type { FrameStill } from "@/components/fx/frames";
import apiStill from "@/generated/ascii/orn-api.still";
import bulkStill from "@/generated/ascii/orn-bulk.still";
import dynamicStill from "@/generated/ascii/orn-dynamic.still";
import printSizeStill from "@/generated/ascii/orn-print-size.still";
import scanScoreStill from "@/generated/ascii/orn-scan-score.still";

// A section's ornament (spec 6.3): a small frame set from generated/ascii
// that depicts the one fact the section is about, beside its heading or on
// top of its cell. It plays once when it scrolls into view and again on
// hover, and holds its still frame under reduced motion
// (components/fx/ascii-frames.tsx). These abstract sets show at 40 % in
// every placement, a cell's or a heading's: at the set's object ink they
// read as heavy blocks (DECISIONS 17). Real codes and the component demos
// are what show at full ink, and a row that has a demo takes no ornament.

const ORNAMENTS = {
  /** A CSV's rows become a grid of codes. */
  bulk: {
    still: bulkStill,
    load: () => import("@/generated/ascii/orn-bulk").then((m) => m.default),
  },
  /** A scan line reads the code while the score fills. */
  "scan-score": {
    still: scanScoreStill,
    load: () =>
      import("@/generated/ascii/orn-scan-score").then((m) => m.default),
  },
  /** The code on a sheet grows with the scanning distance. */
  "print-size": {
    still: printSizeStill,
    load: () =>
      import("@/generated/ascii/orn-print-size").then((m) => m.default),
  },
  /** A request returns an SVG, drawn rect by rect. */
  api: {
    still: apiStill,
    load: () => import("@/generated/ascii/orn-api").then((m) => m.default),
  },
  /** The printed code stays; the page it opens changes. */
  dynamic: {
    still: dynamicStill,
    load: () => import("@/generated/ascii/orn-dynamic").then((m) => m.default),
  },
} satisfies Record<string, { still: FrameStill; load: FrameSource }>;

export type OrnamentName = keyof typeof ORNAMENTS;

/**
 * Beside a heading, the ornament goes in SectionHeader's `backdrop` with
 * `placement="heading"`: it sits in the block's bottom-right corner, on the
 * lede's baseline, and never changes the block's height, so the gaps under
 * the strip stay the frame's (section-header.tsx). It shows from lg, where
 * the heading's measure leaves room for it.
 */
const HEADING = "absolute right-10 bottom-8 z-10 hidden lg:flex";

export function SectionOrnament({
  name,
  placement,
  className,
}: {
  name: OrnamentName;
  /** "heading": in a SectionHeader's `backdrop`. In a cell by default. */
  placement?: "heading";
  className?: string;
}) {
  const { still, load } = ORNAMENTS[name];
  return (
    <div
      className={cn(
        "flex shrink-0 opacity-40",
        placement === "heading" && HEADING,
        className,
      )}
      data-ornament={name}
    >
      <AsciiFrames
        source={load}
        still={still}
        replayOnHover
        className="max-w-full"
      />
    </div>
  );
}
