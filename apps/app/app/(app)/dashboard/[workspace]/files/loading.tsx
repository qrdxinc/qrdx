import {
  Card,
  CardContent,
  CardHeader,
} from "@repo/design-system/components/ui/card";
import { Skeleton } from "@repo/design-system/components/ui/skeleton";
import {
  LoadingRegion,
  PageHeaderSkeleton,
} from "@/app/(app)/dashboard/_components/loading-skeletons";

const ROWS = [0, 1, 2, 3];

/**
 * The files page's skeleton (files/_components/files-manager.tsx): the
 * header with the plan badge, the storage card, the drop zone, the kind
 * tabs and the file rows.
 */
export default function FilesLoading() {
  return (
    <LoadingRegion>
      <PageHeaderSkeleton>
        <Skeleton className="h-5 w-12 rounded-full" />
      </PageHeaderSkeleton>

      <Card className="gap-3 py-4">
        <CardHeader className="px-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <div className="flex h-6 items-center">
                <Skeleton className="h-4 w-20" />
              </div>
              <div className="flex h-5 items-center">
                <Skeleton className="h-4 w-80 max-w-full" />
              </div>
            </div>
            <Skeleton className="h-8 w-32" />
          </div>
        </CardHeader>
        <CardContent className="px-4">
          <Skeleton className="h-2 w-full rounded-full" />
        </CardContent>
      </Card>

      <div className="flex flex-col items-center gap-3 rounded-lg border-2 border-dashed p-6">
        <Skeleton className="size-6 rounded-md" />
        <div className="flex flex-col items-center space-y-1">
          <div className="flex h-5 items-center">
            <Skeleton className="h-4 w-56 max-w-full" />
          </div>
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <Skeleton className="h-8 w-28" />
      </div>

      <div className="space-y-3">
        <Skeleton className="h-9 w-64 max-w-full rounded-lg" />
        <div className="divide-y rounded-lg border">
          {ROWS.map((row) => (
            <div className="flex items-center gap-3 p-3" key={row}>
              <Skeleton className="size-12 shrink-0 rounded-md" />
              <div className="min-w-0 flex-1 space-y-1.5 py-0.5">
                <Skeleton className="h-4 w-1/3 max-w-56" />
                <Skeleton className="h-3 w-2/3 max-w-80" />
              </div>
              <Skeleton className="size-8 shrink-0 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </LoadingRegion>
  );
}
