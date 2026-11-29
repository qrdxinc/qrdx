"use client";

import { cn } from "@repo/design-system/lib/utils";
import type { CSSProperties } from "react";
import { AsciiFrames } from "@/components/fx/ascii-frames";
import { RAIL_INSET } from "@/components/sections/frame";
import still from "@/generated/ascii/changelog-ladder.still";

const source = () =>
  import("@/generated/ascii/changelog-ladder").then((m) => m.default);

/** The set's alignment marks: the columns of the ticks on its second row. */
const MARKS = Array.from(still.lines[1] ?? "").flatMap((glyph, col) =>
  glyph === "│" ? [col] : [],
);
const WIDTH = still.cols * still.cellW;
const LINE_HEIGHT = still.rows * still.cellH;

export interface LadderVersion {
  version: string;
  /** The entry's id on the page (lib/changelog-feed.ts: changelogAnchor). */
  anchor: string;
}

/**
 * The changelog's one animation, in the row that closes its hero: a timing
 * line whose alignment marks are the latest versions, each labelled under
 * its tick and linked to its entry; the newest mark pulses once in the
 * accent when the page opens (generated/ascii/changelog-ladder). The line is
 * drawn at its own size between the rails: from md it is centred, on phones
 * the window is centred on the newest mark and shows that one alone.
 */
export function VersionLadder({ versions }: { versions: LadderVersion[] }) {
  // Oldest on the left, newest on the set's last mark.
  const placed = versions.slice(0, MARKS.length).reverse();
  const first = MARKS.length - placed.length;
  const newest = MARKS.at(-1) ?? 0;
  const style = {
    width: WIDTH,
    "--newest": `${newest * still.cellW + still.cellW / 2}px`,
    "--half": `${WIDTH / 2}px`,
  } as CSSProperties;
  return (
    <div className={cn(RAIL_INSET, "py-8")}>
      <div
        className="relative overflow-hidden"
        style={{ height: LINE_HEIGHT + 24 }}
      >
        <div
          className="absolute top-0 left-1/2 -ml-(--newest) md:-ml-(--half)"
          style={style}
        >
          {/* In the dark theme the line drops to the frame's ornament ink, no brighter than a hairline. */}
          <AsciiFrames
            className="dark:opacity-40"
            source={source}
            still={still}
          />
          {placed.map((entry, i) => {
            const col = MARKS[first + i] ?? 0;
            const isNewest = i === placed.length - 1;
            return (
              <a
                className={cn(
                  "absolute -translate-x-1/2 rounded-sm px-1 font-mono text-xs transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  isNewest
                    ? "text-foreground"
                    : "hidden text-muted-foreground md:block",
                )}
                href={`#${entry.anchor}`}
                key={entry.anchor}
                style={{
                  left: col * still.cellW + still.cellW / 2,
                  top: LINE_HEIGHT + 4,
                }}
              >
                v{entry.version}
              </a>
            );
          })}
        </div>
      </div>
    </div>
  );
}
