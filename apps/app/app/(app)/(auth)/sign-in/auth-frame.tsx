"use client";

import type { CSSProperties, ReactNode } from "react";
import { AsciiFrames } from "@/components/fx/ascii-frames";
import { ScreenFrame } from "@/components/screen-frame";
import still from "@/generated/ascii/signin-resolve.still";

const source = () =>
  import("@/generated/ascii/signin-resolve").then((m) => m.default);

/**
 * Where the code's ink sits in the set, in CSS px: the still frame's
 * inked cells (every frame of the set stays inside them).
 */
const INK = (() => {
  let left = still.cols;
  let right = -1;
  let top = still.rows;
  let bottom = -1;
  still.lines.forEach((line, row) => {
    Array.from(line).forEach((glyph, col) => {
      if (glyph === " ") return;
      left = Math.min(left, col);
      right = Math.max(right, col);
      top = Math.min(top, row);
      bottom = Math.max(bottom, row);
    });
  });
  return {
    x: left * still.cellW,
    y: top * still.cellH,
    width: (right - left + 1) * still.cellW,
    height: (bottom - top + 1) * still.cellH,
  };
})();

const CODE_BOX = {
  "--box-w": `${still.cols * still.cellW}px`,
  "--box-h": `${still.rows * still.cellH}px`,
  "--ink-x": `${INK.x}px`,
  "--ink-y": `${INK.y}px`,
  "--ink-w": `${INK.width}px`,
  "--ink-h": `${INK.height}px`,
} as CSSProperties;

/**
 * The sign-in pages' layout: the marketing frame (screen-frame.tsx) around
 * one ruled column, rail to rail on phones. On top, a real code for
 * qrdx.dev resolves once in the order a scanner reads it
 * (generated/ascii/signin-resolve); under it the page's own rows; at the
 * bottom, the way back to the site. Layout only: the rows inside are the
 * same panels the sign-in dialog shows, without their mark (the code above
 * stands in for it).
 *
 * The code is drawn on the page in the light theme. In the dark one it
 * sits on a white sticker, cropped to its ink with a four-module quiet
 * zone, so a phone reads dark modules on a light ground, as on the 404's
 * card.
 */
export function AuthFrame({
  label,
  back,
  children,
}: {
  /** The name on the frame's strip. */
  label: string;
  /** The way-back link's text. */
  back: string;
  children: ReactNode;
}) {
  return (
    <ScreenFrame
      brand={false}
      // The quiet zone above and below the column at every width, so the
      // whole column fits a laptop's window.
      className="px-6 md:px-10 md:py-8"
      label={label}
      scatter
    >
      <div className="w-full border bg-background md:max-w-[25rem]">
        <div className="flex justify-center overflow-hidden border-b py-5">
          <div className="shrink-0 dark:rounded-[18px] dark:bg-white dark:p-4">
            <div
              className="relative h-(--box-h) w-(--box-w) overflow-hidden dark:h-(--ink-h) dark:w-(--ink-w)"
              style={CODE_BOX}
            >
              <div className="absolute top-0 inset-s-0 dark:-top-(--ink-y) dark:-inset-s-(--ink-x)">
                <AsciiFrames
                  className="dark:text-neutral-950"
                  source={source}
                  still={still}
                />
              </div>
            </div>
          </div>
        </div>
        {children}
        <a
          className="flex min-h-12 items-center justify-center border-t text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
          href="/"
        >
          {back}
        </a>
      </div>
    </ScreenFrame>
  );
}
