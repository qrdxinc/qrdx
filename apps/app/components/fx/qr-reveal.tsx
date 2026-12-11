"use client";

import { cn } from "@repo/design-system/lib/utils";
import { type ReactNode, useEffect, useRef } from "react";

/**
 * A code drawing itself in: the rendered SVG (children, drawn once by the
 * qrdx engine) is uncovered top to bottom a module row at a time, the order a
 * reader takes it in. `state` "hidden" covers it, "draw" plays the sweep,
 * "shown" shows it whole (the server HTML). A clip-path on one element, so
 * the code is never re-rendered. Reduced motion shows it at once.
 */
export function QrReveal({
  children,
  state,
  rows = 29,
  duration = 800,
  className,
}: {
  children: ReactNode;
  state: "hidden" | "draw" | "shown";
  /** Module rows across the code, for the sweep's steps. */
  rows?: number;
  duration?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || state !== "draw") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const animation = el.animate(
      [{ clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0% 0)" }],
      { duration, easing: `steps(${rows}, end)` },
    );
    return () => animation.cancel();
  }, [state, rows, duration]);

  return (
    <div className={cn("qx-reveal", className)} data-state={state} ref={ref}>
      {children}
    </div>
  );
}
