"use client";

import {
  ScrollArea,
  ScrollBar,
} from "@repo/design-system/components/ui/scroll-area";
import { cn } from "@repo/design-system/lib/utils";
import { useScrollStartEnd } from "@/lib/hooks/use-scroll-start-end";

interface HorizontalScrollAreaProps
  extends React.ComponentPropsWithoutRef<typeof ScrollArea> {}

export function HorizontalScrollArea({
  className,
  children,
  ...props
}: HorizontalScrollAreaProps) {
  const { isScrollStart, isScrollEnd, scrollStartRef, scrollEndRef } =
    useScrollStartEnd();

  return (
    <div className="relative w-full">
      <div
        className={cn(
          "from-background/75 pointer-events-none absolute inset-e-0 inset-s-0 z-10 h-full bg-linear-to-r to-transparent to-10% opacity-0 transition-opacity rtl:bg-linear-to-l",
          isScrollStart ? "opacity-0" : "opacity-100",
        )}
      />
      <div
        className={cn(
          "from-background/75 pointer-events-none absolute inset-e-0 inset-s-0 z-10 h-full bg-linear-to-l to-transparent to-10% opacity-0 transition-opacity rtl:bg-linear-to-r",
          isScrollEnd ? "opacity-0" : "opacity-100",
        )}
      />

      <ScrollArea {...props}>
        <div
          className={cn(
            "relative flex w-fit flex-row items-center justify-start gap-2",
            className,
          )}
        >
          <div ref={scrollStartRef} className="absolute inset-y-0 inset-s-px" />
          {children}
          <div ref={scrollEndRef} className="absolute inset-y-0 inset-e-px" />
        </div>
        <ScrollBar orientation="horizontal" className="h-0" />
      </ScrollArea>
    </div>
  );
}
