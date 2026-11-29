import { cn } from "@repo/design-system/lib/utils";
import type { ReactNode } from "react";
import { FRAME_LABEL } from "@/components/sections/type-scale";

// The small parts the product-page demos share (printed-once-demo.tsx,
// scan-landing-demo.tsx, api-request-demo.tsx). A demo fills a ruled cell of
// the page: a stage, then one row of controls along the bottom, so demos
// beside each other line up. Nothing here has a radius except the paper a
// code is printed on, which is an object, not a layout cell.

/** A mono caption inside a demo: a state, a unit, a readout. */
export function Readout({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "font-mono text-[11px] text-muted-foreground tabular-nums",
        className,
      )}
    >
      {children}
    </span>
  );
}

/**
 * A true fact about what the cell shows, in the frame's own voice:
 * `[ 25×25 · M ]` beside a real 25-module code at level M. Only where the
 * fact is true; never as decoration.
 */
export function CornerLabel({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(FRAME_LABEL, "text-foreground/35", className)}
    >
      [ {children} ]
    </span>
  );
}

/** Marks a demo whose numbers are made up. */
export function ExampleTag({ children }: { children: ReactNode }) {
  return (
    <Readout className="absolute top-4 right-4 border border-border/70 bg-background px-1 py-0.5">
      {children}
    </Readout>
  );
}

/**
 * The paper a code is printed on: white, with a hairline. The one rounded
 * thing in a demo, because a printed sticker is an object.
 */
export function Paper({
  children,
  className,
  label,
}: {
  children: ReactNode;
  className?: string;
  /** Accessible name of the picture. */
  label: string;
}) {
  return (
    <div
      role="img"
      aria-label={label}
      className={cn(
        "flex flex-col items-center gap-1.5 rounded-[6px] bg-white p-2 ring-1 ring-black/10 [&_svg]:size-full",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** The area a demo plays in, above its control row. */
export function Stage({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("relative flex min-h-0 flex-1 flex-col", className)}>
      {children}
    </div>
  );
}

/** One row of controls along the bottom of a demo, a fixed height so neighbours align. */
export function ControlBar({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex h-12 shrink-0 items-center gap-4 border-t px-6 md:px-8",
        className,
      )}
    >
      {children}
    </div>
  );
}

/**
 * The pointer the loop presses a control with: a ring that appears over the
 * control and shrinks for the press. Hidden unless `pressing`.
 */
export function PointerDot({ pressing }: { pressing: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "pointer-events-none absolute top-1/2 left-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-primary bg-primary/20 transition-[opacity,transform] duration-150 ease-out",
        pressing ? "scale-75 opacity-100" : "scale-100 opacity-0",
      )}
    />
  );
}
