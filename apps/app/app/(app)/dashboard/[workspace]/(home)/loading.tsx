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

const TILES = [0, 1, 2];
const ROWS = [0, 1, 2, 3, 4];

/**
 * Home's skeleton (_components/home/home-view.tsx): the header, three stat
 * tiles and the recent codes card with its grid of code cards.
 *
 * It lives in the (home) route group with Home's page so that it wraps Home
 * alone. A loading.tsx straight under [workspace] would be the first
 * boundary on every section's path, and the one a navigation shows, so the
 * sections' own skeletons would never appear. Every section keeps its own
 * loading.tsx beside its page.
 */
export default function DashboardLoading() {
  return (
    <LoadingRegion>
      <PageHeaderSkeleton>
        <Skeleton className="h-9 w-28 rounded-full" />
      </PageHeaderSkeleton>
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {TILES.map((tile) => (
          <div
            className="bg-card min-w-0 rounded-xl border p-3 sm:p-4"
            key={tile}
          >
            <Skeleton className="h-3 w-20 max-w-full sm:h-4" />
            <Skeleton className="mt-1 h-7 w-16 sm:h-8" />
          </div>
        ))}
      </div>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-4 w-14" />
        </CardHeader>
        <CardContent className="pt-0">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {ROWS.map((row) => (
              <div
                className="flex items-center gap-3 rounded-xl border p-3"
                key={row}
              >
                <Skeleton className="size-16 shrink-0 rounded-lg" />
                <div className="min-w-0 flex-1 py-0.5">
                  <Skeleton className="h-4 w-2/3 max-w-40" />
                  <Skeleton className="mt-1 h-3 w-full max-w-48" />
                  <Skeleton className="mt-1.5 h-3 w-14" />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </LoadingRegion>
  );
}
