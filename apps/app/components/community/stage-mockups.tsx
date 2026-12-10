// A page on a phone, standing on the community's stage (no "use client":
// the page renders on the server and never goes to the browser). The phone
// is the one every page draws (components/mockups/phone-frame.tsx), so the
// page on its screen is what you see.

import { cn } from "@repo/design-system/lib/utils";
import { TemplatePreview } from "@/components/landing/template-preview";
import { PhoneFrame } from "@/components/mockups/phone-frame";
import type { LandingPageContent } from "@/types/landing";
import stage from "./stage.module.css";

/**
 * `content` on a phone. Size and place it with `className` (a width, or a
 * height: it keeps a phone's shape); its bezel, corners and island scale
 * with it. On a card its page scrolls a little when the card is hovered
 * (./stage.module.css), under the status bar; `still` keeps it put.
 */
export function LightPhone({
  content,
  className,
  still = false,
}: {
  content: LandingPageContent;
  className?: string;
  still?: boolean;
}) {
  return (
    <div
      className={cn("aspect-[9/19.5]", stage.phone, className)}
      data-light-phone=""
    >
      <PhoneFrame
        background={content.theme.colors.background}
        className="size-full"
      >
        <div
          className={cn("absolute inset-0", !still && stage.pageScroll)}
          data-page-scroll=""
        >
          <TemplatePreview className="size-full" content={content} />
        </div>
      </PhoneFrame>
    </div>
  );
}
