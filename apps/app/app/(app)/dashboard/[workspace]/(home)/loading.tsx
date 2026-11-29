import { Skeleton } from "@repo/design-system/components/ui/skeleton";
import {
  LoadingRegion,
  PageHeaderSkeleton,
} from "@/app/(app)/dashboard/_components/loading-skeletons";

const TILES = [0, 1, 2];
const ROWS = [0, 1, 2, 3, 4];

/**
 * Home's skeleton (_components/home/home-view.tsx): the header, the strip
 * of three figures and the recent codes' rows under their heading.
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
      <div className="grid grid-cols-3 divide-x border-y">
        {TILES.map((tile) => (
          <div className="min-w-0 px-3 py-3 sm:px-4" key={tile}>
            <Skeleton className="h-3 w-20 max-w-full sm:h-4" />
            <Skeleton className="mt-1 h-7 w-16 sm:h-8" />
          </div>
        ))}
      </div>
      <section>
        <div className="flex h-6 items-center justify-between gap-4">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-4 w-14" />
        </div>
        <div className="mt-2 divide-y">
          {ROWS.map((row) => (
            <div className="-mx-2 flex items-center gap-3 px-2 py-3" key={row}>
              <Skeleton className="size-14 shrink-0 rounded-md" />
              <div className="min-w-0 flex-1 py-0.5">
                <Skeleton className="h-4 w-2/3 max-w-40" />
                <Skeleton className="mt-1 h-3 w-full max-w-48" />
              </div>
              <Skeleton className="h-3 w-14 shrink-0" />
            </div>
          ))}
        </div>
      </section>
    </LoadingRegion>
  );
}
