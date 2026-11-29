"use client";

import type { ReactNode } from "react";
import { AsciiFrames } from "@/components/fx/ascii-frames";
import { ScreenFrame } from "@/components/screen-frame";
import still from "@/generated/ascii/signin-resolve.still";

const source = () =>
  import("@/generated/ascii/signin-resolve").then((m) => m.default);

/**
 * The sign-in pages' layout: the marketing frame (screen-frame.tsx) around
 * one ruled column, rail to rail on phones. On top, a real code for
 * qrdx.dev resolves once in the order a scanner reads it
 * (generated/ascii/signin-resolve); under it the page's own rows; at the
 * bottom, the way back to the site. Layout only: the rows inside are the
 * same panels the sign-in dialog shows, without their mark (the code above
 * stands in for it).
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
          <AsciiFrames className="shrink-0" source={source} still={still} />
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
