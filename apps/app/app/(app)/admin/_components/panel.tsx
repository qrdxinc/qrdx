import { cn } from "@repo/design-system/lib/utils";
import { type ReactNode, Suspense } from "react";
import { PageSkeleton } from "@/components/clean/skeleton";
import { SectionBoundary } from "./section-boundary";

/**
 * A titled part of an admin page (styles/clean-app.css .qa-sec: its label
 * on a hairline, no box) whose content streams in on its own (Suspense,
 * with a skeleton while it loads) and fails on its own (error boundary), so
 * one slow or broken query never blocks or breaks the rest of the page.
 */
export function Panel({
  id,
  title,
  description,
  children,
  className,
}: {
  id: string;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-labelledby={`${id}-title`}
      className={cn("qa-sec min-w-0 scroll-mt-24 space-y-4", className)}
      id={id}
    >
      <div className="qa-sec-h space-y-1 pb-3">
        <h2 id={`${id}-title`}>{title}</h2>
        {description && <p className="qa-sec-d text-pretty">{description}</p>}
      </div>
      <div className="min-w-0">
        <SectionBoundary name={id}>
          <Suspense fallback={<PanelSkeleton />}>{children}</Suspense>
        </SectionBoundary>
      </div>
    </section>
  );
}

/** A panel's content while it loads: a few rows of text, drawn as bars. */
export function PanelSkeleton() {
  return (
    <PageSkeleton label="Loading…">
      <div className="space-y-3 text-sm">
        <p>Something about this account, one line long</p>
        <p>Another line, a little shorter</p>
        <p>A third line of about this length</p>
      </div>
    </PageSkeleton>
  );
}

export function LoadFailed() {
  return (
    <p className="qad-quiet">
      Couldn&apos;t load this section. The error is in the server log; reload to
      try again.
    </p>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="qad-quiet">{children}</p>;
}

/** Label / value pairs in a compact grid. */
export function Facts({
  items,
}: {
  items: { label: string; value: ReactNode }[];
}) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
      {items.map((item) => (
        <div className="min-w-0" key={item.label}>
          <dt className="text-muted-foreground text-xs">{item.label}</dt>
          <dd className="truncate font-medium tabular-nums">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** One line item: what it is, details under it, actions on the right. */
export function Row({
  title,
  meta,
  children,
  actions,
}: {
  title: ReactNode;
  meta?: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <li className="flex min-w-0 flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 space-y-0.5">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium">
          {title}
        </div>
        {meta && (
          <p className="text-muted-foreground text-xs break-words">{meta}</p>
        )}
        {children}
      </div>
      {actions && (
        <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
          {actions}
        </div>
      )}
    </li>
  );
}

export function Rows({ children }: { children: ReactNode }) {
  return <ul className="qad-rows">{children}</ul>;
}

/** A small uppercase heading inside a panel. */
export function SubHeading({ children }: { children: ReactNode }) {
  return <h3 className="qad-sub-h">{children}</h3>;
}
