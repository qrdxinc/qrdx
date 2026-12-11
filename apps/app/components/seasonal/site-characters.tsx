"use client";

import { type ReactNode, useCallback, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  cellFor,
  EDGE_GAP,
  findHeader,
  fits,
  type Grid,
  gutter,
  SIDE_GAP,
  standOn,
  useHeaderGrid,
  usePageGrid,
} from "./anchors";
import { BatRoost, ROOST_WIDTH } from "./bats";
import { SittingCat } from "./cat";
import { FloatGhost, type GhostPlacement } from "./ghost";
import { cornerWebPoint, SpiderWeb } from "./glyphs";
import { HalloweenHeaderChrome } from "./header-chrome";
import { SpiderRope } from "./spider-rope";
import { spriteHeight, spriteRatio } from "./sprite";
import { useHalloweenOn } from "./use-halloween";

const GHOST_SIZE = 36;
const GHOST_DRIFT = 4;
const GHOST_SLACK_Y = 24;
const CAT_SIZE = 48;
const SPIDER_WIDTH = 22;
const WEB_SIZE = 56;

/**
 * The layer every marketing season draws its standing pieces on: over the
 * whole layout and scrolling with it, so a piece stays on the line it stands
 * on. Above the kit's lines and corner marks (z-30), under the sticky header.
 * Not aria-hidden: its characters are buttons; the purely decorative pieces
 * (webs, threads) hide themselves.
 */
export function SeasonStage({
  children,
}: {
  children: (stage: HTMLDivElement) => ReactNode;
}) {
  const [stage, setStage] = useState<HTMLDivElement | null>(null);
  return (
    <div
      ref={setStage}
      className="pointer-events-none absolute inset-0 z-30 overflow-hidden select-none"
    >
      {stage && children(stage)}
    </div>
  );
}

/**
 * A layer inside the layout's sticky header (.hc-top) for what hangs from its
 * bottom rule: it moves with the header, above its glass and lines. Nothing
 * when the layout has no kit header.
 */
export function HeaderStage({
  page,
  children,
}: {
  /** The page's SeasonStage: the header is found in its layout */
  page: HTMLElement;
  children: (layer: HTMLDivElement, grid: Grid) => ReactNode;
}) {
  const header = useMemo(() => findHeader(page.parentElement), [page]);
  const grid = useHeaderGrid(header);
  const [layer, setLayer] = useState<HTMLDivElement | null>(null);
  if (!header) return null;
  return createPortal(
    <div
      ref={setLayer}
      className="pointer-events-none absolute inset-0 z-10 select-none"
    >
      {layer && grid && children(layer, grid)}
    </div>,
    header,
  );
}

/**
 * A fine web fitted into the corner the header's rule makes with the
 * column's left side, in the left gutter (its spokes start at that corner).
 * Returns the web and the point on it a spider can hang from.
 */
export function cornerWeb(grid: Grid) {
  const size = Math.min(WEB_SIZE, gutter(grid, "left") - EDGE_GAP);
  const top = grid.rules[0];
  if (size < 32 || top === undefined) return null;
  const point = cornerWebPoint(size, 2, 3);
  return {
    size,
    left: grid.left - size,
    top,
    anchor: { x: grid.left - point.x, y: top + point.y },
  };
}

/** Fine web in a corner of the grid (mirrored: its corner on the right). */
export function CornerWeb({
  left,
  top,
  size,
}: {
  left: number;
  top: number;
  size: number;
}) {
  return (
    <SpiderWeb
      className="absolute -scale-x-100 text-foreground/25"
      style={{ left, top, width: size, height: size }}
    />
  );
}

/** What hangs from the header's rule: the web, its spider, the bats. */
function HalloweenHeader({ layer, grid }: { layer: HTMLElement; grid: Grid }) {
  const web = cornerWeb(grid);
  const top = grid.rules[0] ?? 0;
  return (
    <>
      {web && (
        <>
          <CornerWeb left={web.left} top={web.top} size={web.size} />
          {fits(grid, "left", SPIDER_WIDTH) && (
            <SpiderRope stage={layer} anchor={web.anchor} rest={64} />
          )}
        </>
      )}
      {fits(grid, "right", ROOST_WIDTH) && (
        // Feet on the rule, beside the corner mark.
        <BatRoost
          stage={layer}
          roost={{
            x: grid.right + SIDE_GAP + ROOST_WIDTH,
            y: top,
            minX: grid.right + SIDE_GAP,
            maxX: grid.width - EDGE_GAP,
            minY: top + 4,
            maxY: top + 220,
          }}
        />
      )}
    </>
  );
}

/** What stands on the page: the cat on the first row's rule, the ghost by it. */
function HalloweenPage({ stage }: { stage: HTMLDivElement }) {
  const grid = usePageGrid(stage);
  const first = grid?.rules[0];
  const ghostPlacement: GhostPlacement = useCallback(() => {
    // It haunts the left gutter of the first cell between two rules tall
    // enough that no line crosses it as it drifts and flees.
    if (!grid) return null;
    if (!fits(grid, "left", GHOST_SIZE + GHOST_DRIFT * 2)) return null;
    const height = GHOST_SIZE * spriteRatio("ghost");
    const cell = cellFor(grid, height + GHOST_SLACK_Y * 2, 24);
    if (!cell) return null;
    return {
      x: grid.left - SIDE_GAP - GHOST_DRIFT - GHOST_SIZE,
      y: Math.round((cell.top + cell.bottom - height) / 2),
      slackX: Math.max(0, grid.left - SIDE_GAP - GHOST_SIZE - EDGE_GAP * 2),
      slackY: GHOST_SLACK_Y,
    };
  }, [grid]);
  if (!grid) return null;
  const cat = standOn(grid, first, "right", {
    width: CAT_SIZE,
    height: spriteHeight("cat", CAT_SIZE),
  });
  return (
    <>
      <FloatGhost
        placement={ghostPlacement}
        size={GHOST_SIZE}
        drift={GHOST_DRIFT}
      />
      {cat && <SittingCat stage={stage} at={cat} size={CAT_SIZE} />}
    </>
  );
}

/**
 * Halloween on marketing pages, every piece on the page's lines: a web in
 * the corner of the header's rule and the column, its spider on a thread,
 * bats roosting from the header's rule in the right gutter, a black cat
 * sitting on the first row's rule beside its corner mark and a ghost in the
 * cell below. A piece whose gutter is too narrow isn't shown.
 */
export function HalloweenSiteCharacters() {
  const on = useHalloweenOn();
  if (!on) return null;
  return (
    <>
      <HalloweenHeaderChrome />
      <SeasonStage>
        {(stage) => (
          <>
            <HeaderStage page={stage}>
              {(layer, grid) => <HalloweenHeader layer={layer} grid={grid} />}
            </HeaderStage>
            <HalloweenPage stage={stage} />
          </>
        )}
      </SeasonStage>
    </>
  );
}
