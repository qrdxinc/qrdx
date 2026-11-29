import { cn } from "@repo/design-system/lib/utils";
import type { ReactNode } from "react";
import { AsciiField, type AsciiVariant } from "@/components/fx/ascii-field";
import { GridLines } from "@/components/fx/grid-lines";
import { HEADING_BOTTOM, HEADING_GAP, HEADING_TOP } from "./frame";
import { SectionStrip } from "./section-strip";

interface SectionHeaderProps {
  children: ReactNode;
  /** The section's short name on its opening strip, e.g. "Use cases". */
  eyebrow?: string;
  /**
   * A fact about what the section shows, in the quiet band's corner
   * (section-strip.tsx, QuietBand). Only when it is true of the section.
   */
  fact?: string;
  /** Hairline grid behind the header that lights up around the pointer. */
  grid?: boolean;
  /**
   * ASCII backdrop behind the header (instead of the grid). Neighbouring
   * sections should not share one; prefer the QR-themed "qr" and "scan".
   */
  pattern?: AsciiVariant;
  /** Focal point for "halo" and "ramp", as fractions [x, y]. */
  focus?: readonly [number, number];
  /**
   * The section's own animation behind the heading, in place of the
   * pattern or grid: it fills the block and is masked to the heading's
   * width, at a backdrop's ink.
   */
  backdrop?: ReactNode;
  /**
   * "center" (the home page's sections): the heading and its lede centred
   * in a narrow column. "start": left-aligned, for a section whose heading
   * is followed by a list or a grid rather than a feature.
   */
  align?: "center" | "start";
  /** A link or button at the end of a left-aligned header ("See all"). */
  action?: ReactNode;
  className?: string;
}

/** The lede's measure (frame.ts: LEDE_MEASURE), applied to the block's own paragraphs. */
const LEDE = "[&>p]:max-w-[44ch]";

/**
 * How every section opens: the quiet band and the numbered strip, then the
 * heading block, a finder under the strip, the lede 4 units under the h2,
 * and the quiet zone before the content (frame.ts).
 */
export function SectionHeader({
  children,
  eyebrow,
  fact,
  grid = false,
  pattern,
  focus,
  backdrop,
  align = "center",
  action,
  className,
}: SectionHeaderProps) {
  const centered = align === "center";
  let behind: ReactNode = null;
  if (backdrop) behind = backdrop;
  else if (pattern)
    behind = (
      <AsciiField
        variant={pattern}
        focus={focus}
        seed={11}
        className={
          centered
            ? "[mask-image:radial-gradient(ellipse_75%_95%_at_50%_50%,rgba(0,0,0,0.3)_20%,black_55%,transparent_88%)]"
            : "[mask-image:radial-gradient(ellipse_75%_95%_at_70%_50%,rgba(0,0,0,0.3)_20%,black_55%,transparent_88%)]"
        }
      />
    );
  else if (grid) behind = <GridLines cell={40} />;

  return (
    <div className="flex h-full w-full flex-col">
      <SectionStrip label={eyebrow} fact={fact} />
      <div
        className={cn(
          "relative w-full flex-1 border-b px-10",
          HEADING_TOP,
          HEADING_BOTTOM,
          behind && "overflow-hidden",
          className,
        )}
      >
        {behind}
        {centered ? (
          <div
            className={cn(
              "relative mx-auto flex max-w-xl flex-col items-center justify-center",
              HEADING_GAP,
              LEDE,
            )}
          >
            {children}
          </div>
        ) : (
          <div className="relative flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div
              className={cn(
                "flex min-w-0 max-w-2xl flex-col",
                HEADING_GAP,
                LEDE,
              )}
            >
              {children}
            </div>
            {action}
          </div>
        )}
      </div>
    </div>
  );
}
