import { cn } from "@repo/design-system/lib/utils";
import { TimingLine } from "@/components/sections/section-strip";

interface AsciiDividerProps {
  className?: string;
}

/**
 * A thin rule between sections in the frame's own vocabulary: the timing
 * line (components/sections/section-strip.tsx), rail to rail, in a box ten
 * units tall. Static, so it never shifts the layout and costs nothing. The
 * outer box is full width, so a page that centres its sections (the home
 * page's main) can't shrink it.
 */
export function AsciiDivider({ className }: AsciiDividerProps) {
  return (
    <div className={cn("w-full", className)}>
      <TimingLine className="mx-6 h-10 w-auto" />
    </div>
  );
}
