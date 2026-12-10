import { Skeleton } from "@repo/design-system/components/ui/skeleton";
import {
  LoadingRegion,
  PageHeaderSkeleton,
} from "@/app/(app)/dashboard/_components/loading-skeletons";

const CARDS = [0, 1, 2, 3, 4, 5, 6, 7];

/**
 * The themes page's skeleton (themes/_components/themes-manager.tsx and
 * theme-card.tsx): the header with its badges and New theme, the search
 * and sort toolbar, a section heading and the ruled grid of theme cells.
 */
export default function ThemesLoading() {
  return (
    <LoadingRegion>
      <PageHeaderSkeleton>
        <Skeleton className="h-5 w-20" />
        <Skeleton className="h-5 w-12" />
        <Skeleton className="h-9 w-32" />
      </PageHeaderSkeleton>

      <div className="space-y-10">
        <div className="qd-bar !mb-0">
          <Skeleton className="h-9 w-full sm:w-64" />
          <Skeleton className="qd-end h-9 w-44" />
        </div>

        <section className="space-y-4">
          <div className="qd-sh">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="mt-2 h-4 w-72 max-w-full" />
          </div>
          <div className="qd-grid qd-tiles">
            {CARDS.map((card) => (
              <div className="flex flex-col" key={card}>
                <div className="qd-well flex items-center justify-center p-6">
                  <Skeleton className="size-32" />
                </div>
                <div className="flex items-start justify-between gap-2 px-4 pt-3 pb-4">
                  <div className="min-w-0 space-y-1.5 py-0.5">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-3 w-16" />
                  </div>
                  <Skeleton className="size-9 shrink-0" />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </LoadingRegion>
  );
}
