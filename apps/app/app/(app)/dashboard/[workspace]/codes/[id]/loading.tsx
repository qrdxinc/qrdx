import {
  Card,
  CardContent,
  CardHeader,
} from "@repo/design-system/components/ui/card";
import { Skeleton } from "@repo/design-system/components/ui/skeleton";
import { LoadingRegion } from "@/app/(app)/dashboard/_components/loading-skeletons";

const TABS = ["overview", "analytics", "settings"];
const STATS = [0, 1, 2];
const OPTIONS = [0, 1, 2, 3, 4, 5];

/**
 * One code's skeleton ([workspace]/codes/[id]/page.tsx, in its
 * Overview shape): the back link, the title with its buttons, the tabs,
 * then the details card with the QR card beside it from lg up, and the
 * scans and options cards under the details.
 */
export default function CodeDetailLoading() {
  return (
    <LoadingRegion>
      <div className="space-y-4">
        <Skeleton className="-ml-2 h-8 w-24" />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-1">
            <Skeleton className="h-7 w-64 max-w-full md:h-8" />
            <div className="flex h-5 items-center">
              <Skeleton className="h-4 w-40 max-w-full" />
            </div>
          </div>
          <div className="flex shrink-0 gap-1">
            <Skeleton className="h-8 w-24" />
            <Skeleton className="h-8 w-28" />
            <Skeleton className="size-8 rounded-full" />
          </div>
        </div>
        <div className="border-b">
          <div className="-mb-px flex gap-5">
            {TABS.map((tab) => (
              <div
                className="flex h-10 items-center border-b-2 border-transparent"
                key={tab}
              >
                <Skeleton className="h-4 w-16" />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_280px] lg:grid-rows-[auto_1fr]">
        <Card className="min-w-0 gap-4 py-5 lg:col-start-1">
          <CardContent className="space-y-4 px-5">
            <div className="space-y-1">
              <Skeleton className="h-4 w-44 max-w-full" />
              <Skeleton className="h-7 w-72 max-w-full" />
            </div>
            <div className="space-y-1">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-5 w-80 max-w-full" />
            </div>
          </CardContent>
        </Card>

        <Card className="h-fit gap-3 py-4 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <CardContent className="space-y-3 px-4">
            <Skeleton className="aspect-square w-full rounded-lg" />
            <div className="flex gap-2">
              <Skeleton className="h-8 flex-1" />
              <Skeleton className="h-8 flex-1" />
            </div>
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </CardContent>
        </Card>

        <div className="min-w-0 space-y-4 lg:col-start-1">
          <Card className="gap-3 py-4">
            <CardHeader className="flex flex-row items-center justify-between gap-2 px-4">
              <Skeleton className="h-4 w-16" />
              <Skeleton className="-my-1 h-8 w-32" />
            </CardHeader>
            <CardContent className="grid grid-cols-3 gap-3 px-4">
              {STATS.map((stat) => (
                <div className="min-w-0 space-y-1" key={stat}>
                  <Skeleton className="h-4 w-16 max-w-full" />
                  <Skeleton className="h-6 w-14 sm:h-7" />
                </div>
              ))}
            </CardContent>
          </Card>
          <Card className="gap-3 py-4">
            <CardHeader className="px-4">
              <Skeleton className="h-4 w-20" />
            </CardHeader>
            <CardContent className="px-4">
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {OPTIONS.map((option) => (
                  <div
                    className="flex items-start gap-3 rounded-lg border p-3"
                    key={option}
                  >
                    <Skeleton className="size-8 shrink-0 rounded-md" />
                    <div className="min-w-0 flex-1 space-y-1.5 py-0.5">
                      <Skeleton className="h-4 w-24 max-w-full" />
                      <Skeleton className="h-3 w-32 max-w-full" />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </LoadingRegion>
  );
}
