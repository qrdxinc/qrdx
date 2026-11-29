"use client";

import { cn } from "@repo/design-system/lib/utils";
import { AsciiFrames } from "@/components/fx/ascii-frames";
import type { FrameSet } from "@/components/fx/frames";
import { FRAME_LABEL } from "@/components/sections/type-scale";
import wideStill from "@/generated/ascii/hero-resolve.still";
import narrowStill from "@/generated/ascii/hero-resolve-narrow.still";

// The hero's one texture: a real code for /m/hero resolving out of a quiet
// scatter (generated/ascii/hero-resolve, spec 6.1), drawn as a band under
// the editor block, so the animation and the editor's real preview never
// share a spot. The band is a window on the set: it starts a row above the
// code, so the code resolves a row under the editor's rule, whole and
// scannable, and it ends two rows under it. The scatter fades out toward
// the rails, so the code is what the band shows.

/** The wide set's first row in the band (the code starts on row 3). */
export const FIRST_ROW = 2;
/** The wide set's rows the band shows: the code's 25, one above, two under. */
export const VISIBLE_ROWS = 28;

/**
 * The code in the set is 25 modules square (tests/home/hero-resolve.test.ts
 * checks it against the manifest), which the field says in its corner.
 */
export const HERO_CODE_SIZE = 25;

/**
 * The set, turned so it starts on its still frame, the resolved code: the
 * server draws that frame, so the canvas takes over on the same picture and
 * the loop goes on from there (hold, back out, resolve again) instead of
 * jumping to the scatter when the page loads. Every frame is stored whole,
 * so turning the list is safe.
 */
export function startOnStill(set: FrameSet): FrameSet {
  const turn = <T,>(list: readonly T[]) => [
    ...list.slice(set.still),
    ...list.slice(0, set.still),
  ];
  return {
    ...set,
    frames: turn(set.frames),
    dur: set.dur ? turn(set.dur) : undefined,
    still: 0,
  };
}

const loadWide = () =>
  import("@/generated/ascii/hero-resolve").then((m) => startOnStill(m.default));
const loadNarrow = () =>
  import("@/generated/ascii/hero-resolve-narrow").then((m) =>
    startOnStill(m.default),
  );

export function HeroResolve({ className }: { className?: string }) {
  const wideHeight = VISIBLE_ROWS * wideStill.cellH;
  const narrowHeight = narrowStill.rows * narrowStill.cellH;
  return (
    <div
      aria-hidden="true"
      data-hero-resolve=""
      className={cn("relative mx-6 overflow-hidden", className)}
    >
      {/* From md: the wide set, through the band's window. */}
      <div
        className="relative hidden w-full [mask-image:linear-gradient(to_right,transparent,black_22%,black_78%,transparent)] md:block"
        style={{ height: wideHeight }}
      >
        <div
          className="absolute left-1/2 -translate-x-1/2"
          style={{ top: -FIRST_ROW * wideStill.cellH }}
        >
          <AsciiFrames source={loadWide} still={wideStill} />
        </div>
      </div>
      {/* On phones: the narrow set, whole. */}
      <div
        className="relative w-full md:hidden"
        style={{ height: narrowHeight }}
      >
        <div className="absolute top-0 left-1/2 -translate-x-1/2">
          <AsciiFrames source={loadNarrow} still={narrowStill} />
        </div>
      </div>
      <span
        className={cn(
          FRAME_LABEL,
          "pointer-events-none absolute bottom-0 left-4 text-foreground/35",
        )}
      >
        [ {HERO_CODE_SIZE}×{HERO_CODE_SIZE} ]
      </span>
    </div>
  );
}
