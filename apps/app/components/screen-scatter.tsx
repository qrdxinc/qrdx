"use client";

import { cn } from "@repo/design-system/lib/utils";
import { AsciiFrames } from "@/components/fx/ascii-frames";
import still from "@/generated/ascii/scatter.still";

const source = () => import("@/generated/ascii/scatter").then((m) => m.default);

/**
 * The quiet field behind a screen of its own (screen-frame.tsx): faint
 * modules that drift a cell at a time, the data before it is a code. It
 * stays between the rails, its middle is masked out so what the screen says
 * sits on a clean page, and phones, where the words fill the width, go
 * without it.
 */
export function ScreenScatter({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-x-6 inset-y-0 -z-10 hidden items-center justify-center overflow-hidden md:flex",
        "[mask-image:radial-gradient(ellipse_42%_55%_at_50%_50%,transparent_55%,black_100%)]",
        className,
      )}
    >
      <AsciiFrames className="shrink-0" source={source} still={still} />
    </div>
  );
}
