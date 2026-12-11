import { cn } from "@repo/design-system/lib/utils";
import type { ReactNode } from "react";

interface PhoneFrameProps {
  children: ReactNode;
  className?: string;
  /** The screen's colour behind the status bar and the page (default: the theme's background) */
  background?: string;
}

/**
 * A phone (9:19.5) that scales with its width: a thin metal edge, a black
 * bezel, round screen corners, the island and the side buttons, all in
 * container units of its own width, drawn flat (no shadow). The screen
 * fills below a status-bar strip, so pass content that covers the area,
 * e.g. an image with `className="h-full object-cover object-top"`; content
 * moved up (a page scrolling) passes under the strip.
 * `data-device` keeps its corners, and the page's on its screen, round in
 * the clean look, which squares everything else (design-system clean.css).
 * Always left to right: the side buttons are drawn on fixed sides, and the
 * screen shows hosted pages, which are left to right.
 */
export function PhoneFrame({
  children,
  className,
  background,
}: PhoneFrameProps) {
  return (
    <div
      className={cn(
        "relative aspect-[9/19.5] [container-type:inline-size]",
        className,
      )}
      data-device="phone"
      dir="ltr"
    >
      {/* Side buttons: the action button and the volume keys on the left, the power key on the right */}
      <span
        aria-hidden="true"
        className="absolute top-[17%] -left-[0.9cqw] h-[4.5%] w-[1.2cqw] rounded-l-[0.6cqw] bg-zinc-300 dark:bg-zinc-700"
      />
      <span
        aria-hidden="true"
        className="absolute top-[24%] -left-[0.9cqw] h-[7.5%] w-[1.2cqw] rounded-l-[0.6cqw] bg-zinc-300 dark:bg-zinc-700"
      />
      <span
        aria-hidden="true"
        className="absolute top-[33%] -left-[0.9cqw] h-[7.5%] w-[1.2cqw] rounded-l-[0.6cqw] bg-zinc-300 dark:bg-zinc-700"
      />
      <span
        aria-hidden="true"
        className="absolute top-[26%] -right-[0.9cqw] h-[11%] w-[1.2cqw] rounded-r-[0.6cqw] bg-zinc-300 dark:bg-zinc-700"
      />
      {/* The body: a metal edge round a black bezel */}
      <div className="relative size-full rounded-[13.5cqw] bg-black p-[3.4cqw] shadow-[inset_0_0_0_0.8cqw_var(--color-zinc-300)] dark:shadow-[inset_0_0_0_0.8cqw_var(--color-zinc-700)]">
        <div
          className={cn(
            "relative flex size-full flex-col overflow-hidden rounded-[10.1cqw]",
            !background && "bg-background",
          )}
          style={background ? { backgroundColor: background } : undefined}
        >
          <div
            aria-hidden="true"
            className={cn(
              "relative z-[1] h-[12.5cqw] shrink-0",
              !background && "bg-background",
            )}
            style={background ? { backgroundColor: background } : undefined}
          >
            <span className="absolute top-[3cqw] left-1/2 h-[8cqw] w-[29cqw] -translate-x-1/2 rounded-full bg-black" />
          </div>
          <div className="relative min-h-0 flex-1">{children}</div>
        </div>
      </div>
    </div>
  );
}
