import { Skeleton } from "@repo/design-system/components/ui/skeleton";
import {
  CapMeterSkeleton,
  LoadingRegion,
  PageHeaderSkeleton,
} from "@/app/(app)/dashboard/_components/loading-skeletons";

/**
 * The CSV import's skeleton (codes/import/page.tsx): the back link, the
 * header, the usage box and the wizard's first step.
 */
export default function ImportCodesLoading() {
  return (
    <LoadingRegion>
      <Skeleton className="h-8 w-24" />
      <PageHeaderSkeleton />
      <CapMeterSkeleton />
      <div className="space-y-3">
        <div className="flex h-6 items-center">
          <Skeleton className="h-5 w-48 max-w-full" />
        </div>
        <div className="flex items-center gap-3 rounded-lg border p-3">
          <Skeleton className="size-9 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1 space-y-1.5 py-0.5">
            <Skeleton className="h-4 w-56 max-w-full" />
            <Skeleton className="h-3 w-72 max-w-full" />
          </div>
          <Skeleton className="h-8 w-28 shrink-0" />
        </div>
      </div>
    </LoadingRegion>
  );
}
