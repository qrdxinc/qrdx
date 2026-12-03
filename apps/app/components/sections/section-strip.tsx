import { cn } from "@repo/design-system/lib/utils";
import type { ReactNode } from "react";
import { QUIET_BAND, STRIP } from "./frame";
import styles from "./section-strip.module.css";
import { FRAME_LABEL } from "./type-scale";

/**
 * The ink of every timing ornament on the frame: quiet in the light theme,
 * and no brighter than a hairline in the dark one. The modules draw with
 * `currentColor`, so one class on the ornament colours all of them.
 */
export const ORNAMENT_INK = "text-foreground/25 dark:text-foreground/[0.09]";

/** The strip's pattern: this many dark modules from md, half on phones. */
const CELLS = 28;
const PHONE_CELLS = 14;
const CELL_INDEXES = Array.from({ length: CELLS }, (_, at) => at);

/**
 * The strip's ornament: a QR timing pattern on the half-module grid, a dark
 * half-module then a light one along the row (cells and gaps of one spacing
 * unit, so the pitch is one module and every cell sits on the frame's
 * grid), ending flush with the strip's content edge. This is the pattern at
 * rest; the live version, a module that walks along it as a scanner would
 * read it, takes its place through the strip's `ornament`.
 */
export function TimingPattern({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("flex items-center gap-1", ORNAMENT_INK, className)}
    >
      {CELL_INDEXES.map((at) => (
        <span
          key={at}
          className={cn(
            "size-1 bg-current",
            at >= PHONE_CELLS && "hidden md:block",
          )}
        />
      ))}
    </span>
  );
}

/**
 * A timing pattern rail to rail, in the same vocabulary: a three-module run
 * at each end (the most a rail mark may be), a light module, then the
 * alternating half-modules, with three alignment marks along it, each a
 * whole dark module, no heavier than the rest. The two halves draw their
 * pattern from their own end, so both ends are flush whatever the width,
 * and the middle mark covers where they meet. At rest; the drifting
 * version takes its place through the footer's `line`.
 */
export function TimingLine({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      data-frame="line"
      className={cn(
        "flex h-6 w-full items-center gap-2",
        ORNAMENT_INK,
        className,
      )}
    >
      <span className="h-1 w-6 shrink-0 bg-current" />
      <span className={cn(styles.track, "relative h-1 min-w-0 flex-1")}>
        <span
          className={cn(styles.markStartSide, "absolute h-1 w-2 bg-current")}
        />
      </span>
      <span className="h-1 w-2 shrink-0 bg-current" />
      <span className={cn(styles.trackEnd, "relative h-1 min-w-0 flex-1")}>
        <span
          className={cn(styles.markEndSide, "absolute h-1 w-2 bg-current")}
        />
      </span>
      <span className="h-1 w-6 shrink-0 bg-current" />
    </div>
  );
}

interface QuietBandProps {
  /**
   * A fact about what the section shows, in the band's corner: "25×25 · H"
   * beside a real 25-module code at error correction H. Only when it is
   * true of the section; otherwise none.
   */
  fact?: string;
  className?: string;
}

/**
 * The empty band between a section's last rule and the next section: the
 * symbol's own quiet zone, a finder tall (frame.ts). The rails run through
 * it, and an alignment mark sits where the rule above it crosses each rail
 * (marketing-shell.tsx).
 */
export function QuietBand({ fact, className }: QuietBandProps) {
  return (
    <div
      data-frame="band"
      className={cn("relative w-full", QUIET_BAND, className)}
    >
      <span
        aria-hidden
        data-mark="align"
        className={cn(styles.mark, styles.markStart)}
      />
      <span
        aria-hidden
        data-mark="align"
        className={cn(styles.mark, styles.markEnd)}
      />
      {fact ? (
        <span
          className={cn(
            FRAME_LABEL,
            "absolute inset-y-0 inset-s-10 flex items-center text-foreground/35",
          )}
        >
          [ {fact} ]
        </span>
      ) : null}
    </div>
  );
}

interface SectionStripProps {
  /** The section's short name, e.g. "Use cases". */
  label?: string;
  /**
   * The quiet band above the strip. Off for a strip that sits inside a
   * section's own content rather than opening one.
   */
  band?: boolean;
  /** A fact in the band's corner (QuietBand). */
  fact?: string;
  /** Replaces the timing pattern at the strip's right end. */
  ornament?: ReactNode;
  className?: string;
}

/**
 * The ruled strip every marketing section opens with, after the quiet band:
 * the section's number in page order, its name, and a timing pattern at the
 * right, with a finder eye where each of its two rules crosses each of the
 * page's rails (components/sections/marketing-shell.tsx).
 */
export function SectionStrip({
  label,
  band = true,
  fact,
  ornament,
  className,
}: SectionStripProps) {
  return (
    <div className={cn("w-full", className)}>
      {band && <QuietBand fact={fact} />}
      <div
        data-frame="strip"
        className={cn(
          styles.strip,
          FRAME_LABEL,
          STRIP,
          "relative flex w-full items-center gap-3 border-y px-10 text-muted-foreground",
        )}
      >
        <span aria-hidden className="flex items-center gap-1.5">
          <span className="text-muted-foreground/50">[</span>
          <span className={cn(styles.index, "text-primary")} />
          <span className="text-muted-foreground/50">]</span>
        </span>
        {label ? (
          <>
            <span aria-hidden className="text-muted-foreground/40">
              ·
            </span>
            {/* The label keeps one line; on a narrow screen the ornament gives way first. */}
            <span className="max-w-[70%] shrink-0 truncate">{label}</span>
          </>
        ) : null}
        <span
          className="ms-auto flex min-w-0 justify-end overflow-clip"
          data-frame="ornament"
        >
          {ornament ?? <TimingPattern />}
        </span>
        <span
          aria-hidden
          data-mark="eye"
          className={cn(styles.eye, styles.eyeTopStart)}
        />
        <span
          aria-hidden
          data-mark="eye"
          className={cn(styles.eye, styles.eyeTopEnd)}
        />
        <span
          aria-hidden
          data-mark="eye"
          className={cn(styles.eye, styles.eyeStart)}
        />
        <span
          aria-hidden
          data-mark="eye"
          className={cn(styles.eye, styles.eyeEnd)}
        />
      </div>
    </div>
  );
}
