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
 * The pages list's skeleton (pages/page.tsx): the title with New page, the
 * usage meter, the toolbar, the rows in their one container with their
 * updated date, and the pager.
 */
export default function PagesLoading() {
  return (
    <LoadingRegion className="space-y-5">
      <ListHeaderSkeleton>
        <Skeleton className="h-9 w-28 rounded-full" />
      </ListHeaderSkeleton>
      <CapMeterSkeleton />
      <div className="space-y-4">
        <ListToolbarSkeleton />
        <ListRowsSkeleton>
          {ROWS.map((row) => (
            <ListRowSkeleton key={row}>
              <Skeleton className="hidden h-3 w-28 shrink-0 md:block" />
            </ListRowSkeleton>
          ))}
        </ListRowsSkeleton>
        <ListPaginationSkeleton />
      </div>
    </LoadingRegion>
  );
}
