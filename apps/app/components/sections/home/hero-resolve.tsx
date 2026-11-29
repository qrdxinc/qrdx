"use client";

import { cn } from "@repo/design-system/lib/utils";
import { AsciiFrames } from "@/components/fx/ascii-frames";
import { FRAME_LABEL } from "@/components/sections/type-scale";
import wideStill from "@/generated/ascii/hero-resolve.still";
import narrowStill from "@/generated/ascii/hero-resolve-narrow.still";

// The hero's one texture: a real code for /m/hero resolving out of a quiet
// scatter (generated/ascii/hero-resolve, spec 6.1), drawn as a band under
// the editor block, so the animation and the editor's real preview never
// share a spot. The field's top rows run on under the block's bottom edge,
// so the code resolves out from beneath the editor, 16 px under its rule.

/** Rows of the wide set that sit behind the editor block. */
const HIDDEN_ROWS = 6;

/**
 * The code in the set is 25 modules square (tests/home/hero-resolve.test.ts
 * checks it against the manifest), which the field says in its corner.
 */
export const HERO_CODE_SIZE = 25;

const loadWide = () =>
  import("@/generated/ascii/hero-resolve").then((m) => m.default);
const loadNarrow = () =>
  import("@/generated/ascii/hero-resolve-narrow").then((m) => m.default);

export function HeroResolve({ className }: { className?: string }) {
  const wideHeight = (wideStill.rows - HIDDEN_ROWS) * wideStill.cellH;
  const narrowHeight = narrowStill.rows * narrowStill.cellH;
  return (
    <div
      aria-hidden="true"
      data-hero-resolve=""
      className={cn("relative mx-6 overflow-hidden", className)}
    >
      {/* From md: the wide set, its first rows under the editor. */}
      <div
        className="relative hidden w-full md:block"
        style={{ height: wideHeight }}
      >
        <div
          className="absolute left-1/2 -translate-x-1/2"
          style={{ top: -HIDDEN_ROWS * wideStill.cellH }}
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
