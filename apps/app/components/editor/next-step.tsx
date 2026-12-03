"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { ArrowRight } from "iconsax-reactjs";

/**
 * The hand-off at the end of a panel tab: the next step of the work (what
 * it opens → how it looks → get it), numbered so a newcomer reads the
 * panel as steps. One row on the panel's surface, under a hairline.
 */
export function NextStep({
  step,
  label,
  onClick,
  disabled,
  className,
}: {
  /** The step the button leads to (2 or 3). */
  step: number;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("border-t px-4 py-4", className)}>
      <Button
        className="w-full justify-between"
        disabled={disabled}
        onClick={onClick}
        type="button"
        variant="outline"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden
            className="bg-foreground text-background grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-semibold tabular-nums"
          >
            {step}
          </span>
          <span className="truncate">{label}</span>
        </span>
        <ArrowRight className="size-4 shrink-0 rtl:-scale-x-100" />
      </Button>
    </div>
  );
}
