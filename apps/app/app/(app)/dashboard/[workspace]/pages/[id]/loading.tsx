import { Skeleton } from "@repo/design-system/components/ui/skeleton";
import { LoadingRegion } from "@/app/(app)/dashboard/_components/loading-skeletons";

const BLOCKS = [0, 1, 2];

/**
 * The page editor's skeleton (components/landing/editor/page-editor.tsx):
 * the title row with its buttons, then the blocks column with the preview
 * column beside it from lg up.
 */
export default function PageEditorLoading() {
  return (
    <LoadingRegion className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Skeleton className="size-9 shrink-0 rounded-full" />
          <Skeleton className="h-7 w-56 max-w-full" />
          <Skeleton className="hidden h-5 w-16 shrink-0 rounded-full sm:block" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Skeleton className="h-9 w-28 rounded-full" />
          <Skeleton className="h-9 w-24 rounded-full" />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0">
          <Skeleton className="h-9 w-full rounded-lg sm:w-64" />
          <div className="mt-4 space-y-3">
            {BLOCKS.map((block) => (
              <div
                className="bg-card space-y-3 rounded-xl border p-4"
                key={block}
              >
                <div className="flex items-center justify-between gap-3">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="size-8 rounded-full" />
                </div>
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ))}
          </div>
        </div>
        <div className="hidden min-w-0 lg:block">
          <Skeleton className="mx-auto aspect-[9/16] w-full max-w-[300px] rounded-[2rem]" />
        </div>
      </div>
    </LoadingRegion>
  );
}
