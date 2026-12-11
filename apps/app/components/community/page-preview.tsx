import {
  PhoneFrame,
  TemplatePreview,
} from "@/components/landing/template-preview";
import type { LandingPageContent } from "@/types/landing";

/**
 * A page on a phone (the publish dialog). The status bar under the phone's
 * island is in the page's own background, as on a real phone, so the top of
 * a page without a cover photo stays readable.
 */
export function PagePreview({
  content,
  className,
}: {
  content: LandingPageContent;
  className?: string;
}) {
  return (
    <PhoneFrame
      background={content.theme.colors.background}
      className={className ?? "w-full"}
    >
      <TemplatePreview className="size-full" content={content} />
    </PhoneFrame>
  );
}
