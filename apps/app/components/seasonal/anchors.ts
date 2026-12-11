"use client";

import { useEffect, useState } from "react";

// Where the season's pieces attach to the page: the clean kit's real lines.
// The public pages are rows as wide as the window (.hc-row, a hairline under
// each) holding a 1312 px column (.hc-in, hairline sides, a small square
// mark where a row's line crosses a side). Pieces stand ON a row's line,
// hang FROM a line or a mark, or sit in a corner the lines make, always in
// the gutters beside the column, never over its content. Positions are in
// the layer's own coordinates (the page, or the sticky header for what hangs
// from it), measured from the layout, never from scrolling. A piece that
// can't attach at a width (no gutter wide enough) isn't shown.

/** Space between a piece and the column's side (the mark sticks out 4 px). */
export const SIDE_GAP = 8;
/** Space between a piece and the window's edge. */
export const EDGE_GAP = 8;
/** Space kept clear under a hanging piece's body. */
export const HANG_CLEAR = 12;
/** Space between the top of a standing piece and the line above it. */
const HEAD_ROOM = 4;

export interface Grid {
  /** The layer's width */
  width: number;
  /** The column's sides */
  left: number;
  right: number;
  /** Each row's line: the y of its 1 px rule, top to bottom */
  rules: number[];
  /**
   * The page's grid only: the header's rule in the page's coordinates, where
   * it is before the header sticks (what hangs from it is drawn in the
   * header's own layer)
   */
  header?: number;
}

export interface Size {
  width: number;
  height: number;
}

export type Side = "left" | "right";

/** The free width of a gutter. */
export const gutter = (grid: Grid, side: Side) =>
  side === "left" ? grid.left : grid.width - grid.right;

/** Whether a piece `width` wide fits in a gutter beside the column. */
export const fits = (grid: Grid, side: Side, width: number) =>
  gutter(grid, side) >= width + SIDE_GAP + EDGE_GAP;

/**
 * A piece standing on the rule at `y`, beside the column's side: its base on
 * the line (the rule's pixel stays visible under it), SIDE_GAP from the
 * corner mark. Null where the gutter can't hold it.
 */
export function standOn(
  grid: Grid,
  y: number | undefined,
  side: Side,
  size: Size,
): { x: number; y: number } | null {
  if (y === undefined || !fits(grid, side, size.width)) return null;
  const x =
    side === "left" ? grid.left - SIDE_GAP - size.width : grid.right + SIDE_GAP;
  return { x: Math.round(x), y: Math.round(y - size.height) };
}

/**
 * The x a hanging piece hangs at from a rule, in a gutter beside the column:
 * the thread's top is on the rule, the piece clear of the side and the edge.
 */
export function hangFrom(grid: Grid, side: Side, width: number): number | null {
  if (!fits(grid, side, width)) return null;
  return Math.round(
    side === "left"
      ? grid.left - SIDE_GAP - width / 2
      : grid.right + SIDE_GAP + width / 2,
  );
}

/**
 * The cells between two of the page's rules tall enough for `height` plus
 * `margin` above and below, top to bottom: where a free-moving piece (the
 * ghost) can stay without a line crossing it.
 */
export function cellsFor(
  grid: Grid,
  height: number,
  margin: number,
): { top: number; bottom: number }[] {
  const cells: { top: number; bottom: number }[] = [];
  for (const [i, top] of grid.rules.entries()) {
    const bottom = grid.rules[i + 1];
    if (bottom !== undefined && bottom - top >= height + margin * 2) {
      cells.push({ top, bottom });
    }
  }
  return cells;
}

/** The first of `cellsFor`. */
export const cellFor = (grid: Grid, height: number, margin: number) =>
  cellsFor(grid, height, margin)[0] ?? null;

/** A box: in viewport coordinates, or a layer's. */
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

type Rect = Box;

/** Whether two boxes share any area. */
export const meets = (a: Box, b: Box) =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/**
 * The column a piece hanging from the rule at `y` takes, thread included:
 * from the rule down to the bottom of its body (`drop`: the thread's longest
 * length and the body), plus HANG_CLEAR, as wide as the body about `x`.
 * Nothing else goes in it.
 */
export const hangingColumn = (
  x: number,
  y: number,
  width: number,
  drop: number,
): Box => ({
  left: Math.round(x - width / 2),
  top: y,
  right: Math.round(x + width / 2),
  bottom: Math.round(y + drop + HANG_CLEAR),
});

/** A standing piece's place: its top-left, the rule it stands on, its box. */
export interface Placed {
  x: number;
  y: number;
  side: Side;
  rule: number;
  box: Box;
}

/** Where a piece stands on the rule at `y` in a gutter (standOn's shape). */
export type Stand = (
  grid: Grid,
  y: number,
  side: Side,
  size: Size,
) => { x: number; y: number } | null;

/** The other gutter. */
const other = (side: Side): Side => (side === "left" ? "right" : "left");

/**
 * Where a standing piece goes when others are already in place (`taken`:
 * the columns of what hangs from the header, then the pieces placed before
 * it). It wants the rule at index `rule` in its gutter. If its box there
 * meets a taken box, or a line crosses it (its row is too short for it),
 * it moves to the next rule below in the same gutter where it's clear, else
 * to the first clear rule from there in the other gutter, else it isn't
 * shown.
 */
export function placeStanding(
  grid: Grid,
  want: { side: Side; rule: number },
  size: Size,
  taken: readonly Box[],
  stand: Stand = standOn,
): Placed | null {
  const lines =
    grid.header === undefined ? grid.rules : [grid.header, ...grid.rules];
  const clear = (side: Side, rule: number): Placed | null => {
    const at = stand(grid, rule, side, size);
    if (!at) return null;
    const box = {
      left: at.x,
      top: at.y,
      right: at.x + size.width,
      bottom: rule,
    };
    if (taken.some((block) => meets(box, block))) return null;
    if (lines.some((line) => line > box.top - HEAD_ROOM && line < rule)) {
      return null;
    }
    return { ...at, side, rule, box };
  };
  for (const side of [want.side, other(want.side)]) {
    for (const rule of grid.rules.slice(want.rule)) {
      const placed = clear(side, rule);
      if (placed) return placed;
    }
  }
  return null;
}

/**
 * Places a page's standing pieces one by one, in the order they're asked
 * for, each clear of `taken` (the header's columns) and of those placed
 * before it.
 */
export function standingPlacer(grid: Grid, taken: readonly Box[]) {
  const placed: Box[] = [...taken];
  return (
    want: { side: Side; rule: number },
    size: Size,
    stand?: Stand,
  ): Placed | null => {
    const at = placeStanding(grid, want, size, placed, stand);
    if (at) placed.push(at.box);
    return at;
  };
}

/**
 * `grid` as the header's layer sees it, from the page's: its one rule is the
 * header's. For working out, on the page, where the header's pieces hang.
 */
export const headerOf = (grid: Grid): Grid | null =>
  grid.header === undefined
    ? null
    : {
        width: grid.width,
        left: grid.left,
        right: grid.right,
        rules: [grid.header],
      };

/**
 * The grid under `layer` from the layout around it: the column is the first
 * `.hc-in` (every row's column is the same), the rules are the bottoms of the
 * rows inside `root` that lie below `from` (in the layer's coordinates).
 * `headerBottom`, the bottom of the header where it rests, gives the
 * header's rule.
 */
export function measureGrid(
  layer: Rect,
  column: Rect | null,
  rows: Rect[],
  from = 0,
  headerBottom?: number,
): Grid | null {
  if (!column) return null;
  const width = layer.right - layer.left;
  const rules = rows
    .map((row) => Math.round(row.bottom - layer.top - 1))
    .filter((y) => y > from)
    .sort((a, b) => a - b);
  const grid: Grid = {
    width,
    left: Math.round(column.left - layer.left),
    right: Math.round(column.right - layer.left),
    rules: [...new Set(rules)],
  };
  if (headerBottom !== undefined) {
    grid.header = Math.round(headerBottom - layer.top - 1);
  }
  return grid;
}

/**
 * Where the sticky header's bottom is while it rests in the flow: the top
 * of the next box after it (once it sticks, its own box moves with the
 * scroll). Skips what's out of the flow or has no box.
 */
function restingBottom(header: HTMLElement): number | undefined {
  for (
    let next = header.nextElementSibling;
    next;
    next = next.nextElementSibling
  ) {
    const { position } = getComputedStyle(next);
    if (position === "absolute" || position === "fixed") continue;
    if (next.getClientRects().length === 0) continue;
    return next.getBoundingClientRect().top;
  }
  return undefined;
}

/** The sticky header of the layout (.hc-top), if it is one of the kit's. */
export const findHeader = (root: ParentNode | null | undefined) =>
  root?.querySelector<HTMLElement>(".hc-top") ?? null;

/**
 * The page's grid in `stage`'s coordinates: the column and the rules of the
 * rows after the header (the header's own line belongs to the header layer;
 * `header` says where it is, so the page keeps clear of what hangs from it).
 * Follows the layout's size, never the scroll.
 */
export function usePageGrid(stage: HTMLElement | null): Grid | null {
  const [grid, setGrid] = useState<Grid | null>(null);
  useEffect(() => {
    const root = stage?.parentElement;
    if (!stage || !root) return;
    const header = findHeader(root);
    const measure = () => {
      const box = stage.getBoundingClientRect();
      // The rows after the header in the page's order (the sticky header's
      // own box moves as the page scrolls, so it isn't a measure).
      const rows = [...root.querySelectorAll<HTMLElement>(".hc-row")]
        .filter(
          (row) =>
            !header ||
            (header.compareDocumentPosition(row) &
              Node.DOCUMENT_POSITION_FOLLOWING &&
              !header.contains(row)),
        )
        .map((row) => row.getBoundingClientRect());
      const next = measureGrid(
        box,
        root.querySelector(".hc-in")?.getBoundingClientRect() ?? null,
        rows,
        0,
        header ? restingBottom(header) : undefined,
      );
      setGrid((current) =>
        JSON.stringify(current) === JSON.stringify(next) ? current : next,
      );
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(root);
    window.addEventListener("resize", measure);
    // Images and fonts settle the rows after the first paint.
    const settle = window.setInterval(measure, 2000);
    return () => {
      resize.disconnect();
      window.removeEventListener("resize", measure);
      window.clearInterval(settle);
    };
  }, [stage]);
  return grid;
}

/** The header's grid in its own coordinates: its column and its bottom rule. */
export function useHeaderGrid(header: HTMLElement | null): Grid | null {
  const [grid, setGrid] = useState<Grid | null>(null);
  useEffect(() => {
    if (!header) return;
    const measure = () => {
      const box = header.getBoundingClientRect();
      const next = measureGrid(
        box,
        header.querySelector(".hc-in")?.getBoundingClientRect() ?? null,
        [box],
      );
      setGrid((current) =>
        JSON.stringify(current) === JSON.stringify(next) ? current : next,
      );
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(header);
    window.addEventListener("resize", measure);
    return () => {
      resize.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [header]);
  return grid;
}
