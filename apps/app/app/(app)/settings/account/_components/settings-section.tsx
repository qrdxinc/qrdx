import { cn } from "@repo/design-system/lib/utils";
import type { ReactNode } from "react";
import { PageSection } from "@/components/app-shell/page-section";

/**
 * A titled settings section: a hairline panel (styles/clean-account-settings.css,
 * inside a page's .qs root) with the label row on top and ruled rows under
 * it. A destructive section (`tone="danger"`) shows its title in the
 * destructive colour and keeps its destructive button, with no red box.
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
      <div className="qs-rows divide-y">{children}</div>
    </PageSection>
  );
}

/**
 * Label and help on the left, the control at the right (from 1024 px; stacked
 * below). `end` pushes a control that is a single button or a short group to
 * the right edge; wider controls (fields, a list) fill the control column.
 */
export function SettingsRow({
  label,
  description,
  htmlFor,
  className,
  end,
  children,
}: {
  label: ReactNode;
  description?: ReactNode;
  /** Id of the control the label names */
  htmlFor?: string;
  className?: string;
  /** Sit the control against the right edge instead of filling its column */
  end?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "qs-row grid gap-3 py-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-center lg:gap-10",
        className,
      )}
    >
      <div className="space-y-1">
        {htmlFor ? (
          <label className="qs-row-l text-sm font-medium" htmlFor={htmlFor}>
            {label}
          </label>
        ) : (
          <p className="qs-row-l text-sm font-medium">{label}</p>
        )}
        {description && (
          <p className="qs-row-d text-muted-foreground text-xs leading-relaxed text-pretty">
            {description}
          </p>
        )}
      </div>
      <div className={cn("min-w-0", end && "lg:flex lg:justify-end")}>
        {children}
      </div>
    </div>
  );
}

/**
 * A status: a small square and a word (the frame's .qa-status). `tone`
 * colours the square: ok (green), warn (amber), bad (red), blue, or the
 * default grey for "off".
 */
export function StatusMark({
  tone,
  children,
}: {
  tone?: "ok" | "warn" | "bad" | "blue";
  children: ReactNode;
}) {
  return (
    <span className="qa-status" data-tone={tone}>
      {children}
    </span>
  );
}
