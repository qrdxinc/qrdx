"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { useStory } from "@/components/fx/use-story";

/**
 * The scene and photo examples, one at a time: a cell wipes across to show
 * the plain code its picture was painted from, then back (a fine pointer's
 * hover does the same, in CSS). Only while the row is on screen; the server
 * HTML is every picture, nothing peeking.
 */
export function ArtPeeks({
  children,
  count,
}: {
  children: ReactNode;
  count: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const holds = Array.from({ length: count }, () => [1700, 1300]).flat();
  const { step, playing } = useStory(ref, { holds, startDelay: 600 });
  const cell = Math.floor(step / 2);
  const on = playing && step % 2 === 0;

  useEffect(() => {
    const items =
      ref.current?.querySelectorAll<HTMLElement>(":scope > ul > li");
    items?.forEach((item, index) => {
      if (on && index === cell) item.dataset.peek = "";
      else delete item.dataset.peek;
    });
  }, [cell, on]);

  return (
    <div className="qx-art-peeks" ref={ref}>
      {children}
    </div>
  );
}
