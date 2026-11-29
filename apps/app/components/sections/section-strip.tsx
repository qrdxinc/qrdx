import { cn } from "@repo/design-system/lib/utils";
import type { ReactNode } from "react";
import { QUIET_BAND, STRIP } from "./frame";
import styles from "./section-strip.module.css";
import { FRAME_LABEL } from "./type-scale";

/** The timing pattern's cells: all of them from md, the first half on phones. */
const CELLS = 28;
const PHONE_CELLS = 14;
const CELL_INDEXES = Array.from({ length: CELLS }, (_, at) => at);

/**
 * The strip's ornament: a QR timing pattern, a dark module then a light one
 * along the row, 4 px cells on a 7 px pitch. This is the pattern at rest;
 * the live version, a module that walks along it as a scanner would read
 * it, takes its place through the strip's `ornament`.
 */
export function TimingPattern({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("flex items-center gap-[3px]", className)}>
      {CELL_INDEXES.map((at) => (
        <span
          key={at}
          className={cn(
            "size-1 rounded-[1px]",
            at % 2 === 0 ? "bg-foreground/45" : "bg-foreground/10",
            at >= PHONE_CELLS && "hidden md:block",
          )}
        />
      ))}
    </span>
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
            "absolute inset-y-0 left-10 flex items-center text-foreground/35",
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
            <span>{label}</span>
          </>
        ) : null}
        <span className="ml-auto">{ornament ?? <TimingPattern />}</span>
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
