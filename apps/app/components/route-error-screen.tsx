"use client";

import { Button } from "@repo/design-system/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@repo/design-system/components/ui/tooltip";
import { Home2, RefreshCircle } from "iconsax-reactjs";
import { useEffect } from "react";
import { AsciiQr } from "@/components/fx/ascii-qr";
import { EGG_QR } from "@/components/fx/qr-matrix";
import { ScreenFrame } from "@/components/screen-frame";
import { siteConfig } from "@/config/site";

/**
 * The route error screen; app/(app)/error.tsx loads it only when a page
 * throws. Its copy stays in this file: the boundary sits outside the
 * layouts that send each page its messages, and it must show even when one
 * of them is what failed.
 */
export function RouteErrorScreen({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <ScreenFrame label="Error" scatter>
      <div className="flex max-w-md flex-col items-center gap-8 text-center">
        <Tooltip delayDuration={500}>
          <TooltipTrigger asChild>
            <div className="rounded-[22px] bg-white p-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.06),0_24px_48px_-24px_rgba(0,0,0,0.35)] ring-1 ring-black/5">
              <AsciiQr code={EGG_QR.oops} cell={6} />
            </div>
          </TooltipTrigger>
          <TooltipContent side="bottom">Go on, scan it</TooltipContent>
        </Tooltip>
        <div className="flex flex-col items-center gap-4">
          <h1 className="text-balance text-3xl font-semibold tracking-tighter md:text-4xl">
            Something went wrong
          </h1>
          <p className="text-pretty text-muted-foreground">
            This page hit an error on our side. Try again, and if it keeps
            happening, email{" "}
            <a
              className="font-medium text-foreground underline decoration-foreground/30 underline-offset-4 transition-colors hover:decoration-foreground"
              href={`mailto:${siteConfig.links.email}`}
            >
              {siteConfig.links.email}
            </a>
            .
          </p>
          {error.digest && (
            <p className="font-mono text-xs text-muted-foreground">
              Reference: {error.digest}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button onClick={reset} type="button">
            <RefreshCircle className="size-4" />
            Try again
          </Button>
          <Button asChild variant="outline">
            <a href="/">
              <Home2 className="size-4" />
              Go home
            </a>
          </Button>
        </div>
      </div>
    </ScreenFrame>
  );
}
