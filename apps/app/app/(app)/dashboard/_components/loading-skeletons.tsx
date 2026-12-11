import { cn } from "@repo/design-system/lib/utils";
import { type ReactNode, use } from "react";
import { PageSkeleton } from "@/components/clean/skeleton";
import { getAppTranslations } from "@/lib/i18n/app-locale";

/**
 * The pieces the dashboard's loading.tsx files are built from. Each copies
 * the layout classes of the component it stands in for (named in its
 * comment), so a page's skeleton is the size of the page and nothing moves
 * when the page arrives. They're plain shapes: LoadingRegion is one measured
 * skeleton (components/clean/skeleton.tsx), which draws each shape as a bar
 * in the clean look, all in one shimmer. A page can instead render its own
 * view from sample data inside LoadingRegion (Home's loading.tsx does).
 */

/**
 * The busy region every dashboard skeleton sits in, with "Loading…" for
 * screen readers. `className` spaces the parts passed in (`space-y-6` by
 * default), so it goes on a box right round them, inside the skeleton: on
 * the skeleton itself it would only reach the library's own wrappers and
 * the parts would lose their gaps.
 */
export function LoadingRegion({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const t = use(getAppTranslations("app.dashboard.loading"));
  return (
    <PageSkeleton label={t("loading")}>
      <div className={cn("space-y-6", className)}>{children}</div>
    </PageSkeleton>
  );
}

/** One shape, drawn as a single bar by the skeleton around it. */
export function Skeleton({ className }: { className?: string }) {
  return <div className={className} skullet-block="" />;
}

/**
 * PageHeader (components/app-shell/page-header.tsx): a title, usually a
 * description, and the actions on the right. `title` replaces the title
 * bar when the real title holds more than text (an avatar).
 */
export function PageHeaderSkeleton({
  children,
  description = true,
  title,
}: {
  children?: ReactNode;
  description?: boolean;
  title?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 space-y-1">
        {title ?? <Skeleton className="h-7 w-40 md:h-8" />}
        {description && (
          <div className="flex h-5 items-center md:h-6">
            <Skeleton className="h-4 w-72 max-w-full" />
          </div>
        )}
      </div>
      {children && (
        <div className="flex shrink-0 flex-wrap gap-2">{children}</div>
      )}
    </div>
  );
}

/**
 * The list pages' title row (codes-header.tsx, pages/page.tsx,
 * barcodes-header.tsx): the title with the count beside it from sm up, and
 * the buttons on the right. `switcher` is for the codes and barcodes
 * titles, which sit in the folder switcher's button (40px tall).
 */
export function ListHeaderSkeleton({
  children,
  switcher = false,
}: {
  children?: ReactNode;
  switcher?: boolean;
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <Skeleton className={cn("h-8 w-36", switcher && "my-1 w-44")} />
        <Skeleton className="hidden h-4 w-16 sm:block" />
      </div>
      {children && (
        <div className="flex shrink-0 items-center gap-2">{children}</div>
      )}
    </div>
  );
}

/**
 * The usage meter (components/limits/cap-meter.tsx) the codes and pages
 * lists show under their title: a label row, the bar and a note.
 */
export function CapMeterSkeleton() {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex h-5 items-center justify-between gap-3">
          <Skeleton className="h-4 w-44 max-w-full" />
          <Skeleton className="h-4 w-16 shrink-0" />
        </div>
        <Skeleton className="h-1.5 w-full rounded-full" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
    </div>
  );
}

/**
 * The Filter and Display toolbar with its search field (codes-toolbar.tsx,
 * pages-toolbar.tsx, barcodes-toolbar.tsx): two pill buttons on the left,
 * the search field filling the rest of the row from sm up.
 */
export function ListToolbarSkeleton() {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <div className="flex gap-2">
        <Skeleton className="h-9 w-24 rounded-full" />
        <Skeleton className="h-9 w-24 rounded-full" />
      </div>
      <Skeleton className="h-9 flex-1 sm:ms-auto sm:max-w-sm" />
    </div>
  );
}

/** The one container a list's rows sit in (codes-cards.tsx, pages/page.tsx), divided by hairlines. */
export function ListRowsSkeleton({ children }: { children: ReactNode }) {
  return <div className="divide-y rounded-lg border">{children}</div>;
}

/**
 * One row of a list in its rows view (codes-cards.tsx, pages/page.tsx),
 * inside ListRowsSkeleton: the checkbox from sm up, the square code when
 * the list shows one (`code`, the codes list), the round icon, two lines
 * of text, then `children` (a date, a scans pill) and the row's menu on
 * the right.
 */
export function ListRowSkeleton({
  children,
  code = false,
}: {
  children?: ReactNode;
  code?: boolean;
}) {
  return (
    <div className="flex items-center gap-3 px-3 py-3 sm:px-4">
      <Skeleton className="size-4 shrink-0 rounded-[4px] max-sm:hidden" />
      {code && <Skeleton className="size-11 shrink-0 rounded-md" />}
      <Skeleton className="size-8 shrink-0 rounded-full" />
      <div className="min-w-0 flex-1 space-y-1.5 py-0.5">
        <Skeleton className="h-4 w-1/3 max-w-48" />
        <Skeleton className="h-3 w-1/2 max-w-64" />
      </div>
      {children}
      <Skeleton className="size-8 shrink-0 rounded-full" />
    </div>
  );
}

/** ListPagination (_components/list-pagination.tsx): the summary and the page-size and pager buttons. */
export function ListPaginationSkeleton() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <Skeleton className="h-4 w-36 max-w-full" />
      <div className="flex items-center gap-2">
        <Skeleton className="h-8 w-24" />
        <Skeleton className="h-8 w-20" />
        <Skeleton className="h-8 w-16" />
      </div>
    </div>
  );
}
