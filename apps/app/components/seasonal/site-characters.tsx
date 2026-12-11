"use client";

import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  type Box,
  cellsFor,
  EDGE_GAP,
  findHeader,
  fits,
  type Grid,
  gutter,
  HANG_CLEAR,
  hangingColumn,
  headerOf,
  meets,
  SIDE_GAP,
  standingPlacer,
  useHeaderGrid,
  usePageGrid,
} from "./anchors";
import { BatRoost, ROOST_HEIGHT, ROOST_WIDTH } from "./bats";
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
const SPIDER_REST = 64;
/** How far the spider drops when the cursor comes near (rope.tsx). */
const SPIDER_DROP = 30;
const WEB_SIZE = 56;
const NO_COLUMNS: readonly Box[] = [];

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
 * A page piece, with the snow it stands in, kept out of the columns of what
 * hangs from the sticky header (`columns`, in the page's coordinates where
 * the header rests). Once the header sticks and the page scrolls under it,
 * those columns move down the page with it: the piece is hidden while it
 * would be in one.
 */
export function ClearOfHeader({
  stage,
  grid,
  columns,
  children,
}: {
  stage: HTMLElement;
  grid: Grid;
  columns: readonly Box[];
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const piece = ref.current;
    const header = findHeader(stage.parentElement);
    const rest = grid.header;
    if (!(piece && header) || rest === undefined || columns.length === 0) {
      return;
    }
    let frame = 0;
    const check = () => {
      frame = 0;
      const page = stage.getBoundingClientRect();
      const shift = header.getBoundingClientRect().bottom - 1 - page.top - rest;
      const moved = columns.map((column) => ({
        ...column,
        top: column.top + shift,
        bottom: column.bottom + shift,
      }));
      const inside =
        shift > 0.5 &&
        [...piece.children].some((part) => {
          const box = part.getBoundingClientRect();
          const at = {
            left: box.left - page.left,
            top: box.top - page.top,
            right: box.right - page.left,
            bottom: box.bottom - page.top,
          };
          return moved.some((column) => meets(at, column));
        });
      piece.style.visibility = inside ? "hidden" : "";
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    check();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [stage, grid, columns]);
  // No box of its own: its pieces stay placed in the stage.
  return (
    <div ref={ref} className="contents">
      {children}
    </div>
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

/**
 * What hangs from the header's rule in `grid` (the header's, or the page's
 * seen as the header's): the web and its spider in the left gutter, the
 * bats in the right, and the boxes they take, which nothing on the page may
 * stand in (the spider's whole thread, dropped as far as it drops).
 */
function halloweenHangs(grid: Grid) {
  const web = cornerWeb(grid);
  const top = grid.rules[0];
  const spider = web && fits(grid, "left", SPIDER_WIDTH) ? web.anchor : null;
  const bats =
    top !== undefined && fits(grid, "right", ROOST_WIDTH) ? top : null;
  const columns: Box[] = [];
  if (web) {
    columns.push({
      left: web.left,
      top: web.top,
      right: web.left + web.size,
      bottom: web.top + web.size,
    });
  }
  if (spider) {
    columns.push(
      hangingColumn(
        spider.x,
        spider.y,
        SPIDER_WIDTH,
        SPIDER_REST + SPIDER_DROP + spriteHeight("spider", SPIDER_WIDTH),
      ),
    );
  }
  if (bats !== null) {
    columns.push({
      left: grid.right + SIDE_GAP,
      top: bats,
      right: grid.right + SIDE_GAP + ROOST_WIDTH,
      bottom: bats + ROOST_HEIGHT + HANG_CLEAR,
    });
  }
  return { web, spider, bats, columns };
}

/** What hangs from the header's rule: the web, its spider, the bats. */
function HalloweenHeader({ layer, grid }: { layer: HTMLElement; grid: Grid }) {
  const { web, spider, bats } = halloweenHangs(grid);
  return (
    <>
      {web && <CornerWeb left={web.left} top={web.top} size={web.size} />}
      {spider && (
        <SpiderRope stage={layer} anchor={spider} rest={SPIDER_REST} />
      )}
      {bats !== null && (
        // Feet on the rule, beside the corner mark.
        <BatRoost
          stage={layer}
          roost={{
            x: grid.right + SIDE_GAP + ROOST_WIDTH,
            y: bats,
            minX: grid.right + SIDE_GAP,
            maxX: grid.width - EDGE_GAP,
            minY: bats + 4,
            maxY: bats + 220,
          }}
        />
      )}
    </>
  );
}

/**
 * What's on the page: the cat sitting on the first row's rule, the ghost in
 * a cell, both clear of what hangs from the header (the cat moves down its
 * gutter, or across, or isn't shown; the ghost takes the next cell).
 */
function HalloweenPage({ stage }: { stage: HTMLDivElement }) {
  const grid = usePageGrid(stage);
  const plan = useMemo(() => {
    if (!grid) return null;
    const header = headerOf(grid);
    const taken = header ? halloweenHangs(header).columns : [];
    const cat = standingPlacer(grid, taken)(
      { side: "right", rule: 0 },
      { width: CAT_SIZE, height: spriteHeight("cat", CAT_SIZE) },
    );
    return { cat, columns: taken, taken: cat ? [...taken, cat.box] : taken };
  }, [grid]);
  const columns = plan?.columns ?? NO_COLUMNS;
  const ghostPlacement: GhostPlacement = useCallback(() => {
    // It haunts the left gutter of the first cell between two rules tall
    // enough that no line crosses it as it drifts and flees, and clear of
    // the spider's thread and the cat.
    if (!(grid && plan)) return null;
    if (!fits(grid, "left", GHOST_SIZE + GHOST_DRIFT * 2)) return null;
    const height = GHOST_SIZE * spriteRatio("ghost");
    for (const cell of cellsFor(grid, height + GHOST_SLACK_Y * 2, 24)) {
      const y = Math.round((cell.top + cell.bottom - height) / 2);
      const haunt = {
        left: 0,
        top: y - GHOST_SLACK_Y,
        right: grid.left,
        bottom: y + height + GHOST_SLACK_Y,
      };
      if (plan.taken.some((box) => meets(haunt, box))) continue;
      return {
        x: grid.left - SIDE_GAP - GHOST_DRIFT - GHOST_SIZE,
        y,
        slackX: Math.max(0, grid.left - SIDE_GAP - GHOST_SIZE - EDGE_GAP * 2),
        slackY: GHOST_SLACK_Y,
      };
    }
    return null;
  }, [grid, plan]);
  if (!grid) return null;
  return (
    <>
      <ClearOfHeader stage={stage} grid={grid} columns={columns}>
        <FloatGhost
          placement={ghostPlacement}
          size={GHOST_SIZE}
          drift={GHOST_DRIFT}
        />
      </ClearOfHeader>
      {plan?.cat && (
        <ClearOfHeader stage={stage} grid={grid} columns={columns}>
          <SittingCat
            stage={stage}
            at={{ x: plan.cat.x, y: plan.cat.y }}
            size={CAT_SIZE}
          />
        </ClearOfHeader>
      )}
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
