import { cn } from "@repo/design-system/lib/utils";
import type { ReactNode } from "react";
import { PageSection } from "@/components/app-shell/page-section";

/**
 * A titled settings section: the label row with a hairline under it, then
 * rows separated by hairlines. No card around it; a destructive section
 * (`tone="danger"`) shows its title in the destructive colour and keeps its
 * destructive button, with no red box.
 */
export function SettingsSection({
  id,
  title,
  description,
  action,
  tone,
  children,
}: {
  id: string;
  title: ReactNode;
  description?: ReactNode;
  /** Shown at the top right (stacks under the title on phones) */
  action?: ReactNode;
  tone?: "danger";
  children: ReactNode;
}) {
  return (
    <PageSection
      action={action}
      className="space-y-0"
      description={description}
      id={id}
      title={title}
      tone={tone}
    >
      <div className="divide-y">{children}</div>
    </PageSection>
  );
}

/** Label and help on the left, the control on the right; stacked on phones. */
export function SettingsRow({
  label,
  description,
  htmlFor,
  className,
  children,
}: {
  label: ReactNode;
  description?: ReactNode;
  /** Id of the control the label names */
  htmlFor?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "grid gap-3 py-5 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] md:gap-10",
        className,
      )}
    >
      <div className="space-y-1">
        {htmlFor ? (
          <label className="text-sm font-medium" htmlFor={htmlFor}>
            {label}
          </label>
        ) : (
          <p className="text-sm font-medium">{label}</p>
        )}
        {description && (
          <p className="text-muted-foreground text-xs leading-relaxed text-pretty">
            {description}
          </p>
        )}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
