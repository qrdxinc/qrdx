import { Skeleton } from "@repo/design-system/components/ui/skeleton";
import { LoadingRegion } from "@/app/(app)/dashboard/_components/loading-skeletons";

/**
 * One saved barcode's skeleton (barcodes/[id]/page.tsx): the back link,
 * the title with its menu, then the editor's title and folder fields and
 * the picture under them.
 */
export default function BarcodeDetailLoading() {
  return (
    <LoadingRegion>
      <div className="space-y-4">
        <Skeleton className="-ml-2 h-8 w-28" />
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <Skeleton className="h-8 w-64 max-w-full" />
            <div className="flex h-5 items-center">
              <Skeleton className="h-4 w-48 max-w-full" />
            </div>
          </div>
          <Skeleton className="size-9 shrink-0 rounded-full" />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,12rem)]">
        <div className="flex min-w-0 flex-col gap-1.5">
          <Skeleton className="h-3.5 w-10" />
          <Skeleton className="h-9 w-full" />
        </div>
        <div className="flex min-w-0 flex-col gap-1.5">
          <Skeleton className="h-3.5 w-12" />
          <Skeleton className="h-9 w-full" />
        </div>
      </div>
      <div className="bg-muted/30 flex h-56 items-center justify-center rounded-xl border p-6">
        <Skeleton className="h-24 w-full max-w-md" />
      </div>
    </LoadingRegion>
  );
}
