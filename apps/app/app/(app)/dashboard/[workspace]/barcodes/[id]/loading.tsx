import { Skeleton } from "@repo/design-system/components/ui/skeleton";
import { LoadingRegion } from "@/app/(app)/dashboard/_components/loading-skeletons";

const FIELDS = [0, 1, 2, 3];

/**
 * One saved barcode's skeleton (barcodes/[id]/page.tsx): the back link, the
 * title with its menu, then the editor's two cells: the form, and the
 * picture with its downloads.
 */
export default function BarcodeDetailLoading() {
  return (
    <LoadingRegion className="space-y-0">
      <Skeleton className="mb-5 h-4 w-28" />
      <div className="mb-7 flex items-end gap-3">
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-8 w-64 max-w-full" />
          <Skeleton className="h-4 w-48 max-w-full" />
        </div>
        <Skeleton className="size-10 shrink-0" />
      </div>
      <div className="qd-grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="space-y-5 p-5">
          {FIELDS.map((field) => (
            <div className="space-y-1.5" key={field}>
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-9 w-full" />
            </div>
          ))}
        </div>
        <div className="space-y-4 p-5">
          <div className="qd-well flex h-56 items-center justify-center p-6">
            <Skeleton className="h-24 w-full max-w-md" />
          </div>
          <Skeleton className="h-9 w-full" />
        </div>
      </div>
    </LoadingRegion>
  );
}
