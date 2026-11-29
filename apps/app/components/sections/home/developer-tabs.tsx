"use client";

import { type ReactNode, useState } from "react";
import { SegmentedControl } from "@/components/mockups/segmented-control";

// The developers block: the image API demo and the MCP conversation as two
// panels behind one switch (spec 7.9). Both panels come rendered from the
// server; this only shows one of them.

type Panel = "api" | "mcp";

export function DeveloperTabs({
  label,
  labels,
  api,
  mcp,
  captions,
}: {
  /** What the switch picks between, for screen readers. */
  label: string;
  labels: Record<Panel, string>;
  captions: Record<Panel, string>;
  api: ReactNode;
  mcp: ReactNode;
}) {
  const [panel, setPanel] = useState<Panel>("api");
  const options = [
    { value: "api" as const, label: labels.api },
    { value: "mcp" as const, label: labels.mcp },
  ];
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b px-4">
        <SegmentedControl
          label={label}
          options={options}
          value={panel}
          onChange={setPanel}
          size="sm"
        />
        <span className="hidden truncate font-mono text-[11px] text-muted-foreground sm:inline">
          {captions[panel]}
        </span>
      </div>
      <div hidden={panel !== "api"} className="flex min-h-0 flex-1 flex-col">
        {api}
      </div>
      <div hidden={panel !== "mcp"} className="min-h-0 flex-1 p-4">
        {mcp}
      </div>
    </div>
  );
}
