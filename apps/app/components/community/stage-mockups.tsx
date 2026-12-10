// A page on a phone, standing on the community's stage (no "use client":
// the page renders on the server and never goes to the browser). The phone
// is the one every page draws (components/mockups/phone-frame.tsx), so the
// page on its screen is what you see. A page template shows example content
// where it holds neutral samples (lib/landing/preview-fill.ts).

import { cn } from "@repo/design-system/lib/utils";
import { TemplatePreview } from "@/components/landing/template-preview";
import { PhoneFrame } from "@/components/mockups/phone-frame";
import {
  fillTemplatePreview,
  type PreviewFillOptions,
} from "@/lib/landing/preview-fill";
import type { LandingPageContent } from "@/types/landing";
import stage from "./stage.module.css";

/**
 * `content` on a phone. Size and place it with `className` (a width, or a
 * height: it keeps a phone's shape); its bezel, corners and island scale
 * with it. On a card its page scrolls a little when the card is hovered
 * (./stage.module.css), under the status bar; `still` keeps it put.
 * `example` (a page template's type, id, name and description) shows
 * example content over its samples.
 */
export function LightPhone({
  content,
  className,
  still = false,
  example,
}: {
  content: LandingPageContent;
  className?: string;
  still?: boolean;
  example?: PreviewFillOptions;
}) {
  const shown = example ? fillTemplatePreview(content, example) : content;
  return (
    <div
      className={cn("aspect-[9/19.5]", stage.phone, className)}
      data-light-phone=""
    >
      <PhoneFrame
        background={shown.theme.colors.background}
        className="size-full"
      >
        <div
          className={cn("absolute inset-0", !still && stage.pageScroll)}
          data-page-scroll=""
        >
          <TemplatePreview className="size-full" content={shown} />
        </div>
      </PhoneFrame>
    </div>
  );
}
