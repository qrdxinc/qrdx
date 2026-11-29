import { QrdxLogo } from "@repo/design-system/components/brand/qrdx-logo";
import { Close, Tick } from "@repo/design-system/components/icons";
import { cn } from "@repo/design-system/lib/utils";
import { Minus } from "iconsax-reactjs";
import type { ReactNode } from "react";
import { CompetitorLogo } from "@/components/sections/compare/competitor-logo";
import { SectionHeader } from "@/components/sections/section-header";
import { SECTION_LEDE, SECTION_TITLE } from "@/components/sections/type-scale";

export interface TableRow {
  feature: string;
  tooltip?: string;
  qrdx: string | boolean;
  competitor: string | boolean;
}

interface CompareTableProps {
  slug: string;
  competitor: string;
  qrdxPlan: string;
  competitorPlan: string;
  rows: TableRow[];
  /** Shown above the table, e.g. that npm doesn't have the version compared yet. */
  notice?: ReactNode;
}

function CellValue({ value }: { value: string | boolean }) {
  if (typeof value === "boolean") {
    return value ? (
      <>
        <Tick aria-hidden className="size-4 text-foreground" strokeWidth={2} />
        <span className="sr-only">Yes</span>
      </>
    ) : (
      <>
        <Close aria-hidden className="size-4 text-muted-foreground/70" />
        <span className="sr-only">No</span>
      </>
    );
  }

  if (value === "—") {
    return (
      <>
        <Minus aria-hidden className="size-4 text-muted-foreground/60" />
        <span className="sr-only">Not applicable</span>
      </>
    );
  }

  return <span className="text-sm text-foreground/90">{value}</span>;
}

const GRID =
  "grid grid-cols-2 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)] md:[&>*+*]:border-l max-md:[&>*:last-child]:border-l";

export function CompareTable({
  slug,
  competitor,
  qrdxPlan,
  competitorPlan,
  rows,
  notice,
}: CompareTableProps) {
  return (
    <section
      aria-labelledby="at-a-glance-heading"
      className="flex w-full scroll-mt-20 flex-col"
      id="at-a-glance"
    >
      <SectionHeader eyebrow="At a glance">
        <h2 className={SECTION_TITLE} id="at-a-glance-heading">
          QRdx vs {competitor} at a glance
        </h2>
        <p className={SECTION_LEDE}>
          Pricing, design options and developer tooling side by side. Where{" "}
          {competitor} is ahead, the table says so.
        </p>
      </SectionHeader>

      {notice && <div className="border-b px-10 py-6">{notice}</div>}

      {/* One table ruled by hairlines, rail to rail, with no box around it:
          a rule between the rows and between the columns. */}
      <div className="mx-6">
        <div className={cn(GRID, "items-stretch")}>
          <div className="p-4 text-sm font-medium text-muted-foreground max-md:hidden">
            Feature
          </div>
          <div className="flex flex-col items-start gap-2 p-4">
            <span className="flex items-center gap-2 text-sm font-semibold">
              <span className="grid size-8 place-items-center rounded-full bg-white p-1.5 text-neutral-950 ring-1 ring-black/5 dark:ring-white/10">
                <QrdxLogo className="size-full" />
              </span>
              QRdx
            </span>
            <span className="text-xs text-muted-foreground">{qrdxPlan}</span>
          </div>
          <div className="flex flex-col items-start gap-2 p-4">
            <span className="flex min-w-0 items-center gap-2 text-sm font-semibold">
              <CompetitorLogo name={competitor} size="sm" slug={slug} />
              <span className="truncate">{competitor}</span>
            </span>
            <span className="text-xs text-muted-foreground">
              {competitorPlan}
            </span>
          </div>
        </div>

        {rows.map((row) => (
          <div className={cn(GRID, "border-t")} key={row.feature}>
            <div className="p-4 text-sm font-medium max-md:col-span-2 max-md:pb-0">
              {row.feature}
            </div>
            <div className="flex items-start p-4">
              <CellValue value={row.qrdx} />
            </div>
            <div className="flex items-start p-4">
              <CellValue value={row.competitor} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
