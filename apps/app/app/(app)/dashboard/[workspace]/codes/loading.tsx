import { Skeleton } from "@repo/design-system/components/ui/skeleton";
import {
  CapMeterSkeleton,
  ListHeaderSkeleton,
  ListPaginationSkeleton,
  ListRowSkeleton,
  ListRowsSkeleton,
  ListToolbarSkeleton,
  LoadingRegion,
} from "@/app/(app)/dashboard/_components/loading-skeletons";

const ROWS = [0, 1, 2, 3, 4, 5];

/**
 * The codes list's skeleton (codes/_components/codes-view.tsx): the folder
 * switcher title with New code and its menu, the usage meter, the toolbar,
 * then the rows in their one container (the square code, the round icon,
 * two lines, a date and a scans pill) and the pager.
 */
export default function CodesLoading() {
  return (
    <LoadingRegion className="space-y-5">
      <ListHeaderSkeleton switcher>
        <Skeleton className="h-9 w-28 rounded-full" />
        <Skeleton className="size-9 rounded-full" />
      </ListHeaderSkeleton>
      <CapMeterSkeleton />
      <div className="space-y-4">
        <ListToolbarSkeleton />
        <ListRowsSkeleton>
          {ROWS.map((row) => (
            <ListRowSkeleton code key={row}>
              <Skeleton className="hidden h-3 w-16 shrink-0 md:block" />
              <Skeleton className="h-7 w-12 shrink-0 rounded-full sm:w-20" />
            </ListRowSkeleton>
          ))}
        </ListRowsSkeleton>
        <ListPaginationSkeleton />
      </div>
    </LoadingRegion>
  );
}
