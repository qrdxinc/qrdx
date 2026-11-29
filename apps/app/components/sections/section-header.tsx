import { cn } from "@repo/design-system/lib/utils";
import type { ReactNode } from "react";
import { AsciiField, type AsciiVariant } from "@/components/fx/ascii-field";
import { GridLines } from "@/components/fx/grid-lines";
import { SectionStrip } from "./section-strip";

interface SectionHeaderProps {
  children: ReactNode;
  /** The section's short name on its opening strip, e.g. "Use cases". */
  eyebrow?: string;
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
   * "center" (the home page's sections): the heading and its lede centred
   * in a narrow column. "start": left-aligned, for a section whose heading
   * is followed by a list or a grid rather than a feature.
   */
  align?: "center" | "start";
  /** A link or button at the end of a left-aligned header ("See all"). */
  action?: ReactNode;
  className?: string;
}

export function SectionHeader({
  children,
  eyebrow,
  grid = false,
  pattern,
  focus,
  align = "center",
  action,
  className,
}: SectionHeaderProps) {
  const centered = align === "center";
  return (
    <div className="flex h-full w-full flex-col">
      {/* Every section opens the same way: its number and name on a ruled
          strip, then the heading. */}
      <SectionStrip label={eyebrow} />
      <div
        className={cn(
          "relative w-full flex-1 border-b p-10 md:p-14",
          (grid || pattern) && "overflow-hidden",
          className,
        )}
      >
        {pattern ? (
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
        ) : (
          grid && <GridLines cell={40} />
        )}
        {centered ? (
          <div className="relative mx-auto flex max-w-xl flex-col items-center justify-center gap-2">
            {children}
          </div>
        ) : (
          <div className="relative flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="flex min-w-0 max-w-2xl flex-col gap-2">
              {children}
            </div>
            {action}
          </div>
        )}
      </div>
    </div>
  );
}
