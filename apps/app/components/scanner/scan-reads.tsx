"use client";

import { type ReactNode, useRef } from "react";
import { useStory } from "@/components/fx/use-story";

/**
 * The "What it reads" cells' codes draw themselves in once, one after
 * another, when the grid comes into view (again on the next visit). The
 * drawing is CSS (styles/clean-pages.css .qx-reads); the server HTML shows
 * every code.
 */
export function ScanReads({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const { step, playing } = useStory(ref, {
    holds: [150, 1600],
    loop: false,
    threshold: 0.2,
  });
  const draw = !playing ? "shown" : step === 0 ? "hidden" : "draw";
  return (
    <div className="qx-reads" data-draw={draw} ref={ref}>
      {children}
    </div>
  );
}
