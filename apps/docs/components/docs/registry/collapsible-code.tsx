"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { ArrowDown2, ArrowUp2 } from "iconsax-reactjs";
import { type ReactNode, useState } from "react";

/**
 * Shows the top of a long code block, faded out at its foot (a mask, so it
 * works on either theme's grey), with the expand button under it.
 */
export function CollapsibleCode({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <div>
      <div
        className={cn(
          !open &&
            "dx-cut max-h-72 overflow-hidden [&_[role=region]]:overflow-hidden",
        )}
      >
        {children}
      </div>
      <div className="mt-2 flex justify-center">
        {open ? (
          <Button onClick={() => setOpen(false)} size="sm" variant="ghost">
            <ArrowUp2 aria-hidden="true" />
            Collapse
          </Button>
        ) : (
          <Button onClick={() => setOpen(true)} size="sm" variant="outline">
            <ArrowDown2 aria-hidden="true" />
            Expand
          </Button>
        )}
      </div>
    </div>
  );
}
