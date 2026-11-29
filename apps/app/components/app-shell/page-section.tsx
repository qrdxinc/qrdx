import { cn } from "@repo/design-system/lib/utils";
import { type ReactNode, useId } from "react";

/**
 * A titled part of an app page with no box of its own: the label row (the
 * heading, anything beside it such as a badge or an info hint, and an action
 * on the right), one hairline under it, then the content. Pages, settings
 * and the code page's panels compose it instead of a card, so a page reads
 * top to bottom as sections separated by space and a hairline.
 */
export function PageSection({
  id,
  title,
  description,
  aside,
  action,
  tone,
  size = "default",
  className,
  children,
}: {
  /** The section's id (anchor links); made up when left out */
  id?: string;
  title: ReactNode;
  description?: ReactNode;
  /** Beside the title: a badge, an info hint */
  aside?: ReactNode;
  /** At the right of the label row (under it on phones) */
  action?: ReactNode;
  /** Destructive sections: the title in the destructive colour, no red box */
  tone?: "danger";
  /** `sm`: a small label, for several sections side by side (breakdowns) */
  size?: "default" | "sm";
  className?: string;
  children?: ReactNode;
}) {
  const generated = useId();
  const sectionId = id ?? generated;
  const titleId = `${sectionId}-title`;
  const small = size === "sm";
  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        "scroll-mt-24",
        small ? "space-y-3" : "space-y-4",
        className,
      )}
      id={sectionId}
    >
      <div
        className={cn(
          "flex flex-col gap-3 border-b sm:flex-row sm:items-start sm:justify-between sm:gap-6",
          small ? "pb-2" : "pb-3",
        )}
      >
        <div className="min-w-0 space-y-1">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h2
              className={cn(
                small ? "text-sm font-medium" : "text-base font-semibold",
                tone === "danger" && "text-destructive",
              )}
              id={titleId}
            >
              {title}
            </h2>
            {aside}
          </div>
          {description && (
            <p className="text-muted-foreground text-sm text-pretty">
              {description}
            </p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {children}
    </section>
  );
}
