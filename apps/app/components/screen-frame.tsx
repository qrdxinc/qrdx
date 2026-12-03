import { QrdxLogo } from "@repo/design-system/components/brand/qrdx-logo";
import { cn } from "@repo/design-system/lib/utils";
import type { ReactNode } from "react";
import { SectionStrip } from "@/components/sections/section-strip";
import { ScreenScatter } from "./screen-scatter";

interface ScreenFrameProps {
  /** The name on the screen's strip: "Not found", "Sign in". */
  label: string;
  /**
   * The number the strip shows (it counts with the marketing pages' CSS
   * counter, so it is set here rather than typed): 404 on the not-found
   * screen, where it is the response's status. 1 otherwise.
   */
  index?: number;
  /** The quiet field behind the screen (screen-scatter.tsx). */
  scatter?: boolean;
  /**
   * The row with the logo above the strip. Off where the screen shows the
   * logo itself (the sign-in panels): the strip then opens under a quiet
   * band, as a section does.
   */
  brand?: boolean;
  /** Classes for the area under the strip, which centres what it holds. */
  className?: string;
  children: ReactNode;
}

/**
 * The marketing frame for a screen that stands alone, outside the marketing
 * shell (the 404, the route error screen, the sign-in pages): the ruled
 * edges with a rail six spacing units inside each (frame.ts: RAIL), a row
 * with the logo (or a quiet band), then the numbered strip with its finder
 * eyes on the rails, and the screen's own content centred in the rest of
 * the window.
 */
export function ScreenFrame({
  label,
  index = 1,
  scatter = false,
  brand = true,
  className,
  children,
}: ScreenFrameProps) {
  return (
    <div
      className="relative mx-auto flex min-h-dvh w-full max-w-7xl flex-col border-x"
      style={{ counterReset: `qsec ${index - 1}` }}
    >
      <div className="pointer-events-none absolute top-0 inset-s-6 z-10 h-full w-px border-s" />
      <div className="pointer-events-none absolute top-0 inset-e-6 z-10 h-full w-px border-e" />
      {brand && (
        <div className="flex h-14 shrink-0 items-center px-10">
          <a
            className="flex w-fit items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
            href="/"
          >
            <QrdxLogo className="block size-5 fill-secondary-foreground" />
            <span className="text-lg font-semibold tracking-tight text-secondary-foreground">
              QRdx
            </span>
          </a>
        </div>
      )}
      <SectionStrip
        band={!brand}
        // The band's alignment marks sit on the rule above it, and at the
        // top of the window there is none.
        className="[&_[data-mark=align]]:hidden"
        label={label}
      />
      <main
        className={cn(
          "relative isolate flex w-full flex-1 flex-col items-center justify-center px-10 py-8 md:py-14",
          className,
        )}
      >
        {scatter && <ScreenScatter />}
        {children}
      </main>
    </div>
  );
}
