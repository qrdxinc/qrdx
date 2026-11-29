"use client";

import { cn } from "@repo/design-system/lib/utils";
import { useEffect, useState } from "react";
import { AsciiFrames, type FrameSource } from "@/components/fx/ascii-frames";
import type { FrameStill } from "@/components/fx/frames";
import analyticsStill from "@/generated/ascii/orn-analytics.still";
import apiStill from "@/generated/ascii/orn-api.still";
import bulkStill from "@/generated/ascii/orn-bulk.still";
import dynamicStill from "@/generated/ascii/orn-dynamic.still";
import frameStill from "@/generated/ascii/orn-frame.still";
import hostedPageStill from "@/generated/ascii/orn-hosted-page.still";
import printSizeStill from "@/generated/ascii/orn-print-size.still";
import scanScoreStill from "@/generated/ascii/orn-scan-score.still";
import { type FeatureName, featureChannel } from "./demos/demo-signals";

// The ornament under a feature's demo (spec 6.3): a small frame set from
// generated/ascii that depicts that feature's own fact, played once when
// the cell scrolls into view, again whenever the demo's loop moves on
// (demo-signals.ts) and on hover; the still frame under reduced motion.

/** The ornaments the home page places, one per feature, plus "frame" for the People header. */
export type OrnamentName = FeatureName | "frame";

const ORNAMENTS: Record<
  OrnamentName,
  { still: FrameStill; load: FrameSource }
> = {
  dynamic: {
    still: dynamicStill,
    load: () => import("@/generated/ascii/orn-dynamic").then((m) => m.default),
  },
  "scan-score": {
    still: scanScoreStill,
    load: () =>
      import("@/generated/ascii/orn-scan-score").then((m) => m.default),
  },
  "print-size": {
    still: printSizeStill,
    load: () =>
      import("@/generated/ascii/orn-print-size").then((m) => m.default),
  },
  analytics: {
    still: analyticsStill,
    load: () =>
      import("@/generated/ascii/orn-analytics").then((m) => m.default),
  },
  bulk: {
    still: bulkStill,
    load: () => import("@/generated/ascii/orn-bulk").then((m) => m.default),
  },
  "hosted-page": {
    still: hostedPageStill,
    load: () =>
      import("@/generated/ascii/orn-hosted-page").then((m) => m.default),
  },
  api: {
    still: apiStill,
    load: () => import("@/generated/ascii/orn-api").then((m) => m.default),
  },
  frame: {
    still: frameStill,
    load: () => import("@/generated/ascii/orn-frame").then((m) => m.default),
  },
};

export function FeatureOrnament({
  name,
  className,
}: {
  name: OrnamentName;
  className?: string;
}) {
  const { still, load } = ORNAMENTS[name];
  // The channel exists only in the browser; the server renders the still.
  const [channel, setChannel] = useState<EventTarget | null>(null);
  useEffect(() => {
    if (name !== "frame") setChannel(featureChannel(name));
  }, [name]);
  return (
    <div className={cn("flex", className)} data-ornament={name}>
      <AsciiFrames
        source={load}
        still={still}
        replayOn={channel}
        replayOnHover
        className="max-w-full"
      />
    </div>
  );
}
