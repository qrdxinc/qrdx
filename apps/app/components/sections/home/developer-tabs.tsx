"use client";

import { cn } from "@repo/design-system/lib/utils";
import { type ReactNode, useId, useState } from "react";
import { SegmentedControl } from "@/components/mockups/segmented-control";

// The developers block: the image API demo and the MCP conversation as two
// tabs over one panel (spec 7.9). Both panels come rendered from the
// server; this only switches between them.

type Tab = "api" | "mcp";

export function DeveloperTabs({
  labels,
  api,
  mcp,
  captions,
}: {
  labels: Record<Tab, string>;
  captions: Record<Tab, string>;
  api: ReactNode;
  mcp: ReactNode;
}) {
  const [tab, setTab] = useState<Tab>("api");
  const id = useId();
  const options = [
    { value: "api" as const, label: labels.api },
    { value: "mcp" as const, label: labels.mcp },
  ];
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b px-4">
        <SegmentedControl
          label="Developer tools"
          options={options}
          value={tab}
          onChange={setTab}
          size="sm"
        />
        <span className="hidden truncate font-mono text-[11px] text-muted-foreground sm:inline">
          {captions[tab]}
        </span>
      </div>
      <div
        id={`${id}-api`}
        role="tabpanel"
        hidden={tab !== "api"}
        className={cn("min-h-0 flex-1", tab === "api" && "flex flex-col")}
      >
        {api}
      </div>
      <div
        id={`${id}-mcp`}
        role="tabpanel"
        hidden={tab !== "mcp"}
        className={cn("min-h-0 flex-1 p-4", tab === "mcp" && "block")}
      >
        {mcp}
      </div>
    </div>
  );
}
