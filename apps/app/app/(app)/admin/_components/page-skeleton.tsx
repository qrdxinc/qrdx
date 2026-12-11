import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@repo/design-system/components/ui/table";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/app-shell/page-header";
import { PageSkeleton } from "@/components/clean/skeleton";
import { LIST_TABLE, LIST_WRAP } from "./list";

// An admin page's loading.tsx: the page's own head, bar and list drawn from
// a sample, in the page's own markup (styles/clean-admin.css), so the bars
// sit where the content will and nothing moves when it arrives. Never above
// a record page (users/[userId], affiliates/[affiliateId]): a loading.tsx
// there would stream a 200 before the page's notFound(), so unknown ids
// would stop being 404s. Those lists keep theirs in a route group.

/** One sample row: a cell per column, typical length. */
export type SampleRow = readonly string[];

export function AdminPageSkeleton({
  title,
  description,
  filters,
  search = false,
  columns,
  sample,
  rows = 10,
  wide = [],
  list,
  before,
}: {
  title: string;
  description?: string;
  /** The bar's filters, by their labels. */
  filters?: readonly (readonly string[])[];
  /** The list has its own search at the end of the bar. */
  search?: boolean;
  /** The list's column heads. */
  columns?: readonly string[];
  /** A row of typical content, repeated. */
  sample?: SampleRow;
  rows?: number;
  /** The columns (by index) the page marks data-wide: they go between 1024 and 1279 px, as on the page. */
  wide?: readonly number[];
  /** The page's own list when it isn't a table (the abuse page's report rows), drawn from samples. */
  list?: ReactNode;
  /** Anything the page shows above the bar (its figures). */
  before?: ReactNode;
}) {
  return (
    <PageSkeleton label="Loading…">
      <div>
        <PageHeader description={description} title={title} />
        {before}
        {(filters || search) && (
          <div className="qd-bar qad-listbar">
            {filters && (
              <div className="qad-filters">
                {filters.map((labels) => (
                  <div className="qd-seg" key={labels.join()}>
                    {labels.map((label) => (
                      <span key={label}>{label}</span>
                    ))}
                  </div>
                ))}
              </div>
            )}
            {search && (
              <div className="qad-listbar-search">
                <input aria-hidden readOnly tabIndex={-1} type="search" />
              </div>
            )}
          </div>
        )}
        {list ??
          (columns && sample && (
            <div className={LIST_WRAP}>
              <Table className={LIST_TABLE}>
                <TableHeader>
                  <TableRow>
                    {columns.map((column, index) => (
                      <TableHead
                        data-wide={wide.includes(index) ? "" : undefined}
                        key={column}
                      >
                        {column}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {Array.from({ length: rows }, (_, row) => (
                    <TableRow key={row}>
                      {sample.map((cell, index) => (
                        <TableCell
                          data-label={index === 0 ? undefined : columns[index]}
                          data-primary={index === 0 ? "" : undefined}
                          data-wide={wide.includes(index) ? "" : undefined}
                          key={index}
                        >
                          {cell}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ))}
      </div>
    </PageSkeleton>
  );
}

/** A page of panels (health, growth, search): its head and a few sections of text. */
export function PanelsPageSkeleton({
  title,
  description,
  panels,
  columns = 2,
  twoFrom = "lg",
}: {
  title: string;
  description?: string;
  panels: readonly string[];
  columns?: 1 | 2;
  /** Where two columns start, as on the page (AI usage's lists sit side by side from 1280). */
  twoFrom?: "lg" | "xl";
}) {
  return (
    <PageSkeleton label="Loading…">
      <div>
        <PageHeader description={description} title={title} />
        <div
          className={
            columns === 2
              ? twoFrom === "xl"
                ? "grid gap-10 xl:grid-cols-2"
                : "grid gap-10 lg:grid-cols-2"
              : "qad-stackpage"
          }
        >
          {panels.map((panel) => (
            <section className="qa-sec space-y-4" key={panel}>
              <div className="qa-sec-h pb-3">
                <h2>{panel}</h2>
              </div>
              <div className="space-y-3 text-sm">
                <p>A line of what this part shows, about this long</p>
                <p>A second line, a little shorter</p>
                <p>A third line of about this length here</p>
              </div>
            </section>
          ))}
        </div>
      </div>
    </PageSkeleton>
  );
}
