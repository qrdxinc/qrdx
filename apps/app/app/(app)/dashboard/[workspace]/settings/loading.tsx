import { Skeleton } from "@repo/design-system/components/ui/skeleton";
import {
  LoadingRegion,
  PageHeaderSkeleton,
} from "@/app/(app)/dashboard/_components/loading-skeletons";

/**
 * The workspace settings skeleton (settings/page.tsx; its sub-pages share
 * it): the header with the workspace's avatar, then two labelled sections
 * (a label row with a hairline under it, no boxes): the form with the logo
 * field, two inputs and Save, and the second section's buttons.
 */
export default function WorkspaceSettingsLoading() {
  return (
    <LoadingRegion>
      <PageHeaderSkeleton
        title={
          <div className="flex min-w-0 items-center gap-3">
            <Skeleton className="size-10 shrink-0 rounded-lg" />
            <Skeleton className="h-7 w-28 md:h-8" />
          </div>
        }
      />

      <div className="space-y-4">
        <div className="border-b pb-3">
          <Skeleton className="h-5 w-28" />
        </div>
        <div className="space-y-6">
          <div className="space-y-3">
            <Skeleton className="h-3.5 w-10" />
            <div className="flex flex-wrap items-center gap-4">
              <Skeleton className="size-16 shrink-0 rounded-xl" />
              <div className="flex flex-wrap gap-2">
                <Skeleton className="h-8 w-28" />
                <Skeleton className="h-8 w-24" />
              </div>
            </div>
          </div>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-9 w-full" />
            </div>
            <div className="space-y-1.5">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-4 w-64 max-w-full" />
            </div>
            <Skeleton className="h-9 w-20 rounded-full" />
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div className="border-b pb-3">
          <Skeleton className="h-5 w-28" />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Skeleton className="h-9 w-36 rounded-full" />
          <Skeleton className="h-9 w-40 rounded-full" />
        </div>
      </div>
    </LoadingRegion>
  );
}
