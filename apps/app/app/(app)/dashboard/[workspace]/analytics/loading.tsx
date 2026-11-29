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

/**
 * The workspace analytics skeleton (analytics/page.tsx): the header, the
 * date range pills, the strip of four figures, the scan source section, the
 * scans-over-time section and the breakdown sections in two columns. Each
 * section is a label row with a hairline under it, no boxes.
 */
export default function AnalyticsLoading() {
  return (
    <LoadingRegion>
      <PageHeaderSkeleton />

      <div className="flex flex-wrap gap-1">
        {RANGES.map((range) => (
          <Skeleton className="h-8 w-16" key={range} />
        ))}
      </div>

      <div className="grid grid-cols-2 gap-px border-y bg-border lg:grid-cols-4">
        {METRICS.map(({ id, hint }) => (
          <div className="bg-background min-w-0 space-y-1 px-4 py-3" key={id}>
            <div className="flex h-5 items-center">
              <Skeleton className="h-4 w-24 max-w-full" />
            </div>
            <Skeleton className="h-8 w-16" />
            {hint && (
              <div className="flex h-4 items-center">
                <Skeleton className="h-3 w-28 max-w-full" />
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="space-y-3">
        <div className="space-y-1 border-b pb-2">
          <Skeleton className="h-4 w-40 max-w-full" />
          <div className="flex h-5 items-center">
            <Skeleton className="h-4 w-56 max-w-full" />
          </div>
        </div>
        <div className="space-y-3">
          <Skeleton className="h-1.5 w-full rounded-full" />
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-5 w-14" />
            </div>
            <div className="space-y-1.5">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-5 w-14" />
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div className="space-y-1 border-b pb-3">
          <Skeleton className="h-5 w-36" />
          <div className="flex h-5 items-center">
            <Skeleton className="h-4 w-64 max-w-full" />
          </div>
        </div>
        <Skeleton className="h-[220px] w-full" />
      </div>

      <div className="grid gap-x-8 gap-y-6 md:grid-cols-2">
        {BREAKDOWNS.map((card) => (
          <div className="space-y-3" key={card}>
            <div className="border-b pb-2">
              <Skeleton className="h-4 w-28" />
            </div>
            <div className="space-y-1.5">
              {BREAKDOWN_ROWS.map((row) => (
                <div
                  className="flex h-7 items-center justify-between gap-3 px-2"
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
