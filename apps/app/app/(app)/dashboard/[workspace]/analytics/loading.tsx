import {
  Card,
  CardContent,
  CardHeader,
} from "@repo/design-system/components/ui/card";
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
 * date range pills, four metric tiles, the scan source card, the
 * scans-over-time chart and the breakdown cards in two columns.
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

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {METRICS.map(({ id, hint }) => (
          <Card className="gap-1 py-4" key={id}>
            <CardHeader className="px-4">
              <div className="flex h-5 items-center">
                <Skeleton className="h-4 w-24 max-w-full" />
              </div>
              <Skeleton className="h-8 w-16" />
            </CardHeader>
            {hint && (
              <CardContent className="px-4">
                <Skeleton className="h-4 w-28 max-w-full" />
              </CardContent>
            )}
          </Card>
        ))}
      </div>

      <Card className="gap-3 py-4">
        <CardHeader className="px-4">
          <div className="space-y-1">
            <Skeleton className="h-4 w-40 max-w-full" />
            <div className="flex h-5 items-center">
              <Skeleton className="h-4 w-56 max-w-full" />
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 px-4">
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
        </CardContent>
      </Card>

      <Card className="gap-4 py-4">
        <CardHeader className="px-4">
          <Skeleton className="h-4 w-36" />
          <div className="flex h-5 items-center">
            <Skeleton className="h-4 w-64 max-w-full" />
          </div>
        </CardHeader>
        <CardContent className="px-2 sm:px-4">
          <Skeleton className="h-[220px] w-full" />
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {BREAKDOWNS.map((card) => (
          <Card className="gap-3 py-4" key={card}>
            <CardHeader className="px-4">
              <Skeleton className="h-4 w-28" />
            </CardHeader>
            <CardContent className="px-4">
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
            </CardContent>
          </Card>
        ))}
      </div>
    </LoadingRegion>
  );
}
