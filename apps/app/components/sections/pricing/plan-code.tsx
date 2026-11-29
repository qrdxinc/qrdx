"use client";

import { cn } from "@repo/design-system/lib/utils";
import { AsciiFrames } from "@/components/fx/ascii-frames";
import type { FrameSet, FrameStill } from "@/components/fx/frames";
import stillH from "@/generated/ascii/pricing-h.still";
import stillL from "@/generated/ascii/pricing-l.still";
import stillM from "@/generated/ascii/pricing-m.still";
import stillQ from "@/generated/ascii/pricing-q.still";
import type { Plan } from "@/lib/pricing";

/** A QR code's error-correction level. */
export type PlanCodeLevel = "L" | "M" | "Q" | "H";

/**
 * The level each plan's code is drawn at: Free, Pro and Business at L, M
 * and Q, Enterprise at H (enterprise-card.tsx). One level up is more
 * redundancy, and the same link at Q or H needs a bigger symbol, so the
 * codes grow across the row. The recommended plan's code carries a logo
 * hole its level survives.
 */
export const PLAN_CODE_LEVELS: Record<Plan, PlanCodeLevel> = {
  free: "L",
  pro: "M",
  business: "Q",
};

interface Set {
  source: () => Promise<FrameSet>;
  still: FrameStill;
  /**
   * The 25-module codes (L and M) end four cells (16 px) short of their
   * box's right and bottom edges, the 29-module ones (Q and H) two (8 px):
   * pushed out by that much (three quarters of it behind the price, where
   * the code is drawn at three quarters) so every code meets the cell's
   * text edge.
   */
  price: string;
  foot: string;
}

const SETS: Record<PlanCodeLevel, Set> = {
  L: {
    source: () => import("@/generated/ascii/pricing-l").then((m) => m.default),
    still: stillL,
    price: "-right-3",
    foot: "-mr-4 -mb-4",
  },
  M: {
    source: () => import("@/generated/ascii/pricing-m").then((m) => m.default),
    still: stillM,
    price: "-right-3",
    foot: "-mr-4 -mb-4",
  },
  Q: {
    source: () => import("@/generated/ascii/pricing-q").then((m) => m.default),
    still: stillQ,
    price: "-right-1",
    foot: "-mr-2 -mb-2",
  },
  H: {
    source: () => import("@/generated/ascii/pricing-h").then((m) => m.default),
    still: stillH,
    price: "-right-1",
    foot: "-mr-2 -mb-2",
  },
};

/**
 * Where the code sits in its plan cell. "price": behind the price block,
 * at its right and centred on it (the parent is `relative` and puts the
 * price after it, above it), at three quarters of its size so the tallest
 * code stays clear of the tagline above and the notes beside it on a
 * phone; wherever a cell is wide enough for both, so below xl. "foot": in
 * the four-column row, where a cell is too narrow to keep the code clear
 * of the price, at the cell's bottom right instead, full size, on the same
 * baseline in every cell. Each cell renders both; the hidden one never
 * loads its frames.
 */
type Place = "price" | "foot";

const PLACES: Record<Place, string> = {
  price: "absolute top-1/2 origin-right -translate-y-1/2 scale-75 xl:hidden",
  foot: "mt-auto hidden self-end xl:block",
};

/**
 * A plan's ornament: the same real link (/m/pro) drawn at the plan's
 * error-correction level (generated/ascii/pricing-*), resolving once when
 * the cell scrolls into view, still under reduced motion. At a backdrop's
 * ink: a fifth of what the set draws, which measures about 18 % on the
 * light page (the engine draws block glyphs heavier there) and 16 % on
 * the dark one, so the price stays the thing you read.
 */
export function PlanCode({
  level,
  place,
}: {
  level: PlanCodeLevel;
  place: Place;
}) {
  const set = SETS[level];
  return (
    <AsciiFrames
      className={cn(
        "pointer-events-none opacity-20",
        PLACES[place],
        set[place],
      )}
      source={set.source}
      still={set.still}
    />
  );
}
