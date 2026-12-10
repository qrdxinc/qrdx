import { cn } from "@repo/design-system/lib/utils";
import { DeferredWallRows } from "@/components/community/deferred-community";
import type { DeferredLabels } from "@/components/infinite/deferred";
import { ShowcaseWall } from "@/components/showcase/showcase-wall";
import { WallHeading } from "@/components/showcase/wall-heading";
import { WALL_TILES } from "@/lib/landing/showcase-gallery";
import {
  COMMUNITY_WALL,
  chunkRows,
  wallChunkKey,
  wallShape,
} from "@/lib/landing/showcase-wall";
import { WALL_GAP } from "./wall-placeholder";

// The full "Made with QRdx" wall on /community/made-with-qrdx (where the
// home page's wall leads): every tile, in titled bands (themes, frames, art
// and logos, content types) with an anchor each, so the page reads as a
// catalogue rather than one 200-tile scroll. Every image is lazy, so only
// the tiles near the viewport load.
//
// Only the first rows are in the page's HTML: the rest load a few rows at a
// time as they near the screen (components/community/deferred-community.tsx),
// each in a placeholder of its exact size until then, so the anchors and
// the page's length don't change.

/** Chunks drawn on the server: the first band's first rows. */
const SERVER_CHUNKS = 1;

export function CommunityWall({ labels }: { labels: DeferredLabels }) {
  let drawn = 0;
  return (
    <section
      id="made-with-qrdx"
      aria-labelledby="made-with-qrdx-heading"
      className="scroll-mt-20"
    >
      {/* Rows of the public pages' clean frame (styles/clean-community.css):
          the heading, then one row per section, its wall inside it. */}
      <div className="hc-row">
        <div className="hc-in qx-cm-wall-head">
          <WallHeading
            as="h1"
            id="made-with-qrdx-heading"
            title="Made with QRdx"
            description={`${WALL_TILES.length} real codes made by QRdx with sample content: every theme, art style and content type, and the first official frames. Scan any of them.`}
            action={
              <nav aria-label="Wall sections" className="hidden md:block">
                <ul className="flex gap-4 text-sm">
                  {COMMUNITY_WALL.map((section) => (
                    <li key={section.id}>
                      <a
                        href={`#${section.id}`}
                        className="text-muted-foreground rounded-sm underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        {section.title.split(",")[0]}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            }
          />
        </div>
      </div>
      {COMMUNITY_WALL.map((section) => (
        <section
          key={section.id}
          id={section.id}
          aria-labelledby={`${section.id}-heading`}
          className="hc-row scroll-mt-20"
        >
          <div className="hc-in">
            <div className="qx-cm-row-head flex-wrap">
              <h2 id={`${section.id}-heading`}>
                {section.title}
                <span className="text-muted-foreground ms-2 text-sm font-normal tabular-nums">
                  {section.count}
                </span>
              </h2>
              <p className="text-muted-foreground text-sm">
                {section.description}
              </p>
            </div>
            <div className={cn("qx-cm-wall flex flex-col", WALL_GAP)}>
              {chunkRows(section.rows).map((rows, index) => {
                const key = wallChunkKey(section.band, index);
                drawn += 1;
                return drawn <= SERVER_CHUNKS ? (
                  <ShowcaseWall key={key} rows={rows} />
                ) : (
                  <DeferredWallRows
                    chunkKey={key}
                    key={key}
                    labels={labels}
                    shape={wallShape(rows)}
                  />
                );
              })}
            </div>
          </div>
        </section>
      ))}
    </section>
  );
}
