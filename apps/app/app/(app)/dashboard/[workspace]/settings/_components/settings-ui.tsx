import { cn } from "@repo/design-system/lib/utils";
import type { ReactNode } from "react";

/**
 * The parts every workspace settings page shares (styles/clean-settings.css,
 * under the .qs-set scope settings/layout.tsx puts round them). Sections are
 * the frame's PageSection: put them in a SettingsStack so each starts on a
 * hairline, and give a field section `className="qs-row"` so it reads label
 * left, control right.
 */
export function SettingsStack({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <div className={cn("qs-stack", className)}>{children}</div>;
}

export type StatusTone = "ok" | "warn" | "bad" | "blue" | "off";

/**
 * A status: a small square in the status colour and the word (the frame's
 * .qa-status, styles/clean-app.css; "off" is its dim square).
 */
export function StatusMark({
  tone,
  className,
  title,
  children,
}: {
  tone: StatusTone;
  className?: string;
  title?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn("qa-status", className)}
      data-tone={tone === "off" ? "dim" : tone}
      title={title}
    >
      {children}
    </span>
  );
}

/** A plain tag beside a title: a role, a plan, a count. */
export function SettingsTag({
  tone,
  title,
  children,
}: {
  tone?: "blue";
  title?: string;
  children: ReactNode;
}) {
  return (
    <span className="qs-tag" data-tone={tone} title={title}>
      {children}
    </span>
  );
}

/**
 * A notice in the page's stack (a plan that no longer includes a feature,
 * the billing portal being down): a small square, the sentence, its button
 * at the end. No coloured box.
 */
export function SettingsNotice({
  tone = "warn",
  action,
  className,
  children,
}: {
  tone?: "warn" | "info" | "bad";
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn("qs-notice qs-block", className)}
      data-tone={tone}
      role={tone === "info" ? undefined : "status"}
    >
      <p>
        <span>{children}</span>
      </p>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** The danger zone's actions, one ruled row each. */
export function DangerRows({ children }: { children: ReactNode }) {
  return <div className="qs-dz">{children}</div>;
}

/** One action of the danger zone: what it does on the left, its button on the right. */
export function DangerRow({
  title,
  description,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  /** The button; left out when the action isn't open (the description says why) */
  children?: ReactNode;
}) {
  return (
    <div className="qs-dz-row">
      <div>
        <b>{title}</b>
        {description && <small>{description}</small>}
      </div>
      {children && <div className="shrink-0">{children}</div>}
    </div>
  );
}
