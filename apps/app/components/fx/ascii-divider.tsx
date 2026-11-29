"use client";

import { cn } from "@repo/design-system/lib/utils";
import { useEffect, useRef } from "react";
import { type AsciiSpec, mountAscii } from "./ascii";

interface AsciiDividerProps {
  className?: string;
}

// One glyph table: a blank, a square module (the lower half of a cell, so a
// module is as tall as it is wide) and a full cell.
const CHARS = " ▄█";
const MODULE = 1;
const FULL = 2;
/** A finder pattern is seven modules wide. */
const FINDER = 7;
/** Where the three alignment marks sit along the timing pattern. */
const MARKS = [0.25, 0.5, 0.75];

const spec: AsciiSpec = {
  chars: CHARS,
  cellW: 8,
  cellH: 16,
  radius: 170,
  scramble: [MODULE, FULL],
  grid: (w) => ({ cols: Math.floor(w / 8), rows: 1 }),
  base(c, _r, cols, _rows, out) {
    // A finder's row at each end, then a one-module separator, then the
    // timing pattern: a dark module, a light one, along the whole rule.
    if (c < FINDER || c >= cols - FINDER) {
      out.g = MODULE;
      out.a = 0.24;
      return;
    }
    const first = FINDER + 1;
    const last = cols - FINDER - 2;
    if (c < first || c > last) return;
    const k = c - first;
    const span = last - first;
    if (MARKS.some((at) => k === Math.round(at * span))) {
      // An alignment mark: a taller cell, as a mark stands out of the pattern.
      out.g = FULL;
      out.a = 0.3;
      return;
    }
    if (k % 2 === 0) {
      out.g = MODULE;
      out.a = 0.14;
    }
  },
  hot(_c, _r, t, wave, out) {
    // The lens brightens the modules under the pointer.
    if (out.g === 0) return;
    out.a = out.a + (0.6 - out.a) * t * (0.45 + 0.55 * wave);
  },
};

/**
 * A thin rule in the frame's own vocabulary: a QR timing pattern between a
 * finder's row at each rail, with three alignment marks along it. It decodes
 * in on first view and the modules brighten under the pointer. Static on
 * touch and with reduced motion. Fixed height, so it never shifts the
 * layout; rail to rail by default (frame.ts: RAIL_INSET).
 */
export function AsciiDivider({ className }: AsciiDividerProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    return mountAscii(canvas, host, spec);
  }, []);

  return (
    <div
      aria-hidden="true"
      className={cn("relative mx-6 h-10 select-none", className)}
    >
      <canvas
        ref={ref}
        className="pointer-events-none absolute inset-0 size-full text-foreground"
      />
    </div>
  );
}
