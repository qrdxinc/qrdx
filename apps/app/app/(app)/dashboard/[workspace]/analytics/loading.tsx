import { Skeleton } from "@repo/design-system/components/ui/skeleton";
import {
  LoadingRegion,
  PageHeaderSkeleton,
} from "@/app/(app)/dashboard/_components/loading-skeletons";

const RANGES = [0, 1, 2, 3, 4, 5];
const METRICS = [
  { id: "codes", hint: false },
  { id: "scans", hint: true },
  { id: "range", hint: true },
  { id: "unique", hint: true },
];
const BREAKDOWNS = [0, 1, 2, 3];
const BREAKDOWN_ROWS = [0, 1, 2, 3, 4];

/** A cell's label row on its hairline, as PageSection draws it in the grid. */
function CellHead({ description = false }: { description?: boolean }) {
  return (
    <div className="space-y-1.5 border-b px-5 pt-3.5 pb-3">
      <Skeleton className="h-4 w-32 max-w-full" />
      {description && <Skeleton className="h-4 w-56 max-w-full" />}
    </div>
  );
}

/**
 * The workspace analytics skeleton (analytics/page.tsx): the header, the
 * ranges' toolbar, then the ruled grid: the four figures, the scan source,
 * scans over time and the breakdowns two by two.
 */
export default function AnalyticsLoading() {
  return (
    <LoadingRegion className="space-y-0">
      <PageHeaderSkeleton />

      <div className="qd-bar">
        <div className="qd-seg">
          {RANGES.map((range) => (
            <span key={range}>
              <Skeleton className="h-3.5 w-12" />
            </span>
          ))}
        </div>
      </div>

      <div className="qd-grid" data-cols="2">
        <div className="qd-kpis qd-span">
          {METRICS.map(({ id, hint }) => (
            <div className="qd-kpi" key={id}>
              <Skeleton className="h-4 w-24 max-w-full" />
              <Skeleton className="h-10 w-20" />
              {hint && <Skeleton className="h-3 w-28 max-w-full" />}
            </div>
          ))}
        </div>

        <div className="qd-span">
          <CellHead description />
          <div className="space-y-3 px-5 pt-4 pb-5">
            <Skeleton className="h-1.5 w-full" />
            <div className="grid grid-cols-2 gap-3">
              <Skeleton className="h-9 w-20" />
              <Skeleton className="h-9 w-20" />
            </div>
          </div>
        </div>

        <div className="qd-span">
          <CellHead description />
          <div className="px-5 pt-4 pb-5">
            <Skeleton className="h-[220px] w-full" />
          </div>
        </div>

        {BREAKDOWNS.map((card) => (
          <div key={card}>
            <CellHead />
            <div className="space-y-1.5 px-5 pt-4 pb-5">
              {BREAKDOWN_ROWS.map((row) => (
                <div
                  className="flex h-7 items-center justify-between gap-3"
                  key={row}
                >
                  <Skeleton className="h-4 w-1/2 max-w-40" />
                  <Skeleton className="h-4 w-8 shrink-0" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}
