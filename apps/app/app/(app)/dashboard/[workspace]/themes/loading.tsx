import { Skeleton } from "@repo/design-system/components/ui/skeleton";
import {
  LoadingRegion,
  PageHeaderSkeleton,
} from "@/app/(app)/dashboard/_components/loading-skeletons";

const CARDS = [0, 1, 2, 3, 4, 5, 6, 7];

/**
 * The themes page's skeleton (themes/_components/themes-manager.tsx and
 * theme-card.tsx): the header with its badges and New theme, the search
 * and sort row, a section heading and the grid of theme cards.
 */
export default function ThemesLoading() {
  return (
    <LoadingRegion>
      <PageHeaderSkeleton>
        <Skeleton className="h-5 w-20 rounded-full" />
        <Skeleton className="h-5 w-12 rounded-full" />
        <Skeleton className="h-8 w-28" />
      </PageHeaderSkeleton>

      <div className="space-y-8">
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Skeleton className="h-9 w-full sm:w-64" />
          <Skeleton className="h-9 w-44" />
        </div>

        <section className="space-y-4">
          <div className="space-y-0.5">
            <div className="flex h-6 items-center">
              <Skeleton className="h-4 w-32" />
            </div>
            <div className="flex h-5 items-center">
              <Skeleton className="h-4 w-72 max-w-full" />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {CARDS.map((card) => (
              <div
                className="bg-card overflow-hidden rounded-xl border shadow-sm"
                key={card}
              >
                <div className="bg-muted/40 flex items-center justify-center p-6">
                  <Skeleton className="size-32 rounded-md" />
                </div>
                <div className="bg-background flex items-center justify-between gap-2 border-t p-3">
                  <div className="min-w-0 space-y-1.5 py-0.5">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-3 w-16" />
                  </div>
                  <Skeleton className="size-9 shrink-0 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </LoadingRegion>
  );
}
