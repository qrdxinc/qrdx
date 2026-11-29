"use client";

// Below-the-fold demos: their JS is fetched only when the slot nears the
// viewport. Until then (and on the server) a same-size slot holds the space,
// with a small code decoding in it (generated/ascii/loading, spec 6.7).

import { cn } from "@repo/design-system/lib/utils";
import dynamic from "next/dynamic";
import { AsciiFrames } from "@/components/fx/ascii-frames";
import { LazyMount } from "@/components/mockups/lazy-mount";
import loadingStill from "@/generated/ascii/loading.still";

const loadLoading = () =>
  import("@/generated/ascii/loading").then((mod) => mod.default);

function DemoSkeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("flex size-full items-center justify-center", className)}
    >
      <AsciiFrames source={loadLoading} still={loadingStill} />
    </div>
  );
}

// Not on the home page any more; apps/site's copy of the features still
// mounts it by name until it is synced.
const StudioDemo = dynamic(
  () => import("./demos/studio-demo").then((mod) => mod.StudioDemo),
  { ssr: false, loading: () => <DemoSkeleton /> },
);

const ScanScoreDemo = dynamic(
  () => import("./demos/scan-score-demo").then((mod) => mod.ScanScoreDemo),
  { ssr: false, loading: () => <DemoSkeleton /> },
);
const PrintSizeDemo = dynamic(
  () => import("./demos/print-size-demo").then((mod) => mod.PrintSizeDemo),
  { ssr: false, loading: () => <DemoSkeleton /> },
);
const DynamicDemo = dynamic(
  () => import("./demos/dynamic-demo").then((mod) => mod.DynamicDemo),
  { ssr: false, loading: () => <DemoSkeleton /> },
);
const AnalyticsDemo = dynamic(
  () => import("./demos/analytics-demo").then((mod) => mod.AnalyticsDemo),
  { ssr: false, loading: () => <DemoSkeleton /> },
);
const BulkDemo = dynamic(
  () => import("./demos/bulk-demo").then((mod) => mod.BulkDemo),
  { ssr: false, loading: () => <DemoSkeleton /> },
);
const HostedPageDemo = dynamic(
  () => import("./demos/hosted-page-demo").then((mod) => mod.HostedPageDemo),
  { ssr: false, loading: () => <DemoSkeleton /> },
);
const ApiDemo = dynamic(
  () => import("./demos/api-demo").then((mod) => mod.ApiDemo),
  { ssr: false, loading: () => <DemoSkeleton /> },
);

const DEMOS = {
  studio: StudioDemo,
  "scan-score": ScanScoreDemo,
  "print-size": PrintSizeDemo,
  dynamic: DynamicDemo,
  analytics: AnalyticsDemo,
  bulk: BulkDemo,
  "hosted-page": HostedPageDemo,
  api: ApiDemo,
};

export type LiveDemoName = keyof typeof DEMOS;

/** Fixed-size slot (set via className) that mounts the named demo when near view. */
export function LiveDemo({
  name,
  className,
}: {
  name: LiveDemoName;
  className?: string;
}) {
  const Demo = DEMOS[name];
  return (
    <LazyMount className={className} fallback={<DemoSkeleton />}>
      <Demo />
    </LazyMount>
  );
}
