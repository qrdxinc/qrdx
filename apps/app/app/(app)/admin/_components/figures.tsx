import { cn } from "@repo/design-system/lib/utils";
import { ArrowLeft, ArrowRight } from "iconsax-reactjs";
import Link from "next/link";
import type { ReactNode } from "react";

// The parts an admin page leads with: its key figures (the dashboard's
// strip, styles/clean-dash.css .qd-kpis, numbers in Doto), the to-do list
// of what waits, and a record's head and body.

/** Figures in one hairline box: four across from 1024 px, two on phones. */
export function Figures({
  children,
  rows = false,
  few,
  label,
}: {
  children: ReactNode;
  /** More than four: every row of four on its own hairline. */
  rows?: boolean;
  /** One or two figures: the box only as wide as they need. */
  few?: 1 | 2;
  /** What the figures are, for screen readers. */
  label?: string;
}) {
  return (
    <section
      aria-label={label}
      className="qd-kpis qad-kpis"
      data-few={few}
      data-rows={rows ? "" : undefined}
    >
      {children}
    </section>
  );
}

/** One figure: its label, the number, a line under it; the list behind it when `href` is set. */
export function Figure({
  label,
  value,
  hint,
  href,
  crossZone = false,
  alert = false,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  href?: string;
  /** `href` is served by the other zone: a plain <a> (a full page load). */
  crossZone?: boolean;
  /** Something needs a look: a small square before the label. */
  alert?: boolean;
}) {
  const body = (
    <>
      <span className="qd-kpi-l">{label}</span>
      <span className="qd-kpi-n">{value}</span>
      {hint && <span className="qd-kpi-h">{hint}</span>}
    </>
  );
  const props = {
    className: "qd-kpi",
    "data-alert": alert ? "" : undefined,
  };
  if (!href) return <div {...props}>{body}</div>;
  return crossZone ? (
    <a {...props} href={href}>
      {body}
    </a>
  ) : (
    <Link {...props} href={href}>
      {body}
    </Link>
  );
}

export interface AttentionItem {
  label: string;
  value: number;
  /** One line under the label: what it means, or what to do. */
  hint?: ReactNode;
  /** The list where it's done. */
  href: string;
}

/** `items` with the ones waiting first, each group in the order given. */
export function waitingFirst(items: AttentionItem[]): AttentionItem[] {
  return [
    ...items.filter((item) => item.value > 0),
    ...items.filter((item) => item.value <= 0),
  ];
}

/**
 * What waits for an admin, as a to-do list: each row says what and how
 * many, opens the list where it's done, and carries a square while anything
 * waits. Rows with nothing waiting stay, after the others and dimmed, so
 * the list always reads the same.
 */
export function AttentionList({ items }: { items: AttentionItem[] }) {
  return (
    <ul className="qad-todo">
      {waitingFirst(items).map((item) => {
        const waiting = item.value > 0;
        return (
          <li key={item.label}>
            <Link
              className="qad-todo-row"
              data-clear={waiting ? undefined : ""}
              href={item.href}
            >
              <span
                aria-hidden
                className="qad-sq"
                data-off={waiting ? undefined : ""}
              />
              <span className="min-w-0">
                <span className="qad-todo-label">{item.label}</span>
                {item.hint && (
                  <span className="qad-todo-hint">{item.hint}</span>
                )}
              </span>
              <span className="qad-todo-n">
                {item.value.toLocaleString("en-US")}
              </span>
              <ArrowRight aria-hidden className="qad-todo-go" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The head of a page about one record (a user, an affiliate): a way back to
 * its list, its name with its status marks beside it, one line of what
 * identifies it, and the everyday actions at the right (under it on
 * phones). Actions that take something away don't go here: they sit in the
 * side column, away from the everyday ones.
 */
export function RecordHead({
  backHref,
  backLabel,
  title,
  marks,
  meta,
  actions,
}: {
  backHref: string;
  backLabel: string;
  title: ReactNode;
  marks?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="qad-record">
      <Link className="qad-back" href={backHref}>
        <ArrowLeft aria-hidden />
        {backLabel}
      </Link>
      <div className="qad-record-row">
        <div className="min-w-0">
          <div className="qad-record-name">
            <h1>{title}</h1>
            {marks && <div className="qad-marks">{marks}</div>}
          </div>
          {meta && <div className="qad-record-meta">{meta}</div>}
        </div>
        {actions && <div className="qad-record-actions">{actions}</div>}
      </div>
    </header>
  );
}

/** A record page's body: the main column, and from 1280 px a side column beside it (after it, narrower). */
export function RecordBody({
  children,
  side,
  className,
}: {
  children: ReactNode;
  side: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("qad-record-body", className)}>
      <div className="qad-record-main">{children}</div>
      <aside aria-label="Details and access" className="qad-record-side">
        {side}
      </aside>
    </div>
  );
}

/** A labelled block in the side column (its facts, one kind of action). */
export function SideBlock({
  title,
  note,
  children,
}: {
  title: string;
  note?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section>
      <h2 className="qad-side-h">{title}</h2>
      {children}
      {note && <p className="qad-side-n">{note}</p>}
    </section>
  );
}

/** A status: a small square and a word (styles/clean-app.css .qa-status). */
export function Status({
  tone,
  children,
}: {
  tone?: "ok" | "warn" | "bad" | "blue" | "dim";
  children: ReactNode;
}) {
  return (
    <span className="qa-status" data-tone={tone}>
      {children}
    </span>
  );
}
