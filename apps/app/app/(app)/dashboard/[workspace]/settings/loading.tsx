import { Skeleton } from "@repo/design-system/components/ui/skeleton";
import type { ReactNode } from "react";
import {
  LoadingRegion,
  PageHeaderSkeleton,
} from "@/app/(app)/dashboard/_components/loading-skeletons";

/** One ruled row of the stack: the label and its line on the left, the controls on the right. */
function RowSkeleton({ children }: { children: ReactNode }) {
  return (
    <div className="grid gap-4 border-t py-7 lg:grid-cols-[17.5rem_minmax(0,1fr)] lg:gap-12">
      <div className="space-y-2">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-4 w-52 max-w-full" />
      </div>
      {children}
    </div>
  );
}

/**
 * The workspace settings skeleton (settings/page.tsx; its sub-pages share
 * it): the header with the workspace's avatar, then the page's ruled rows
 * (styles/clean-settings.css): the logo field, two inputs and Save, then
 * the danger zone's two actions.
 */
export default function WorkspaceSettingsLoading() {
  return (
    <LoadingRegion>
      <PageHeaderSkeleton
        title={
          <div className="flex min-w-0 items-center gap-3">
            <Skeleton className="size-10 shrink-0" />
            <Skeleton className="h-7 w-28 md:h-8" />
          </div>
        }
      />

      <div>
        <RowSkeleton>
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-4">
              <Skeleton className="size-16 shrink-0" />
              <div className="flex flex-wrap gap-2">
                <Skeleton className="h-8 w-28" />
                <Skeleton className="h-8 w-24" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-9 w-full" />
            </div>
            <div className="space-y-1.5">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-4 w-64 max-w-full" />
            </div>
            <Skeleton className="h-9 w-20" />
          </div>
        </RowSkeleton>

        <RowSkeleton>
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="w-full max-w-md space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-full" />
              </div>
              <Skeleton className="h-9 w-36" />
            </div>
            <div className="flex flex-wrap items-start justify-between gap-4 border-t pt-4">
              <div className="w-full max-w-md space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-full" />
              </div>
              <Skeleton className="h-9 w-40" />
            </div>
          </div>
        </RowSkeleton>
      </div>
    </LoadingRegion>
  );
}
