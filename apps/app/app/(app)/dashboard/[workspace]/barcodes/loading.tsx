import { Skeleton } from "@repo/design-system/components/ui/skeleton";
import {
  ListHeaderSkeleton,
  ListPaginationSkeleton,
  ListToolbarSkeleton,
  LoadingRegion,
} from "@/app/(app)/dashboard/_components/loading-skeletons";

const CARDS = [0, 1, 2, 3, 4, 5, 6, 7];

/**
 * The barcodes grid's skeleton (barcodes/_components/barcodes-list-view.tsx
 * and barcodes-list.tsx): the folder switcher title with New barcode, the
 * usage line, the toolbar, a grid of picture cards and the pager.
 */
export default function BarcodesLoading() {
  return (
    <LoadingRegion className="space-y-5">
      <ListHeaderSkeleton switcher>
        <Skeleton className="h-9 w-20 rounded-full sm:w-32" />
      </ListHeaderSkeleton>
      <div className="flex h-5 items-center">
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="space-y-4">
        <ListToolbarSkeleton />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {CARDS.map((card) => (
            <div
              className="bg-card flex flex-col overflow-hidden rounded-xl border"
              key={card}
            >
              <div className="bg-muted/30 flex h-36 items-center justify-center border-b p-4">
                <Skeleton className="h-14 w-3/4" />
              </div>
              <div className="flex items-start gap-2 p-3">
                <div className="min-w-0 flex-1 space-y-1.5 py-0.5">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/2" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
                <Skeleton className="-mr-1 size-8 shrink-0 rounded-full" />
              </div>
            </div>
          ))}
        </div>
        <ListPaginationSkeleton />
      </div>
    </LoadingRegion>
  );
}
