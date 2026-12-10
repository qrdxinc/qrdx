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
 * usage line, the toolbar, the ruled grid of picture cells and the pager.
 */
export default function BarcodesLoading() {
  return (
    <LoadingRegion className="space-y-5">
      <ListHeaderSkeleton switcher>
        <Skeleton className="h-10 w-20 sm:w-36" />
      </ListHeaderSkeleton>
      <div className="flex h-5 items-center">
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="space-y-4">
        <ListToolbarSkeleton />
        <div className="qd-grid qd-tiles">
          {CARDS.map((card) => (
            <div className="flex flex-col" key={card}>
              <div className="qd-well flex h-36 items-center justify-center p-4">
                <Skeleton className="h-14 w-3/4" />
              </div>
              <div className="flex items-start gap-2 px-4 pt-3 pb-4">
                <div className="min-w-0 flex-1 space-y-1.5 py-0.5">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/2" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
                <Skeleton className="-me-1 size-8 shrink-0" />
              </div>
            </div>
          ))}
        </div>
        <ListPaginationSkeleton />
      </div>
    </LoadingRegion>
  );
}
