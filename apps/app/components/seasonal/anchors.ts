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

export interface Grid {
  /** The layer's width */
  width: number;
  /** The column's sides */
  left: number;
  right: number;
  /** Each row's line: the y of its 1 px rule, top to bottom */
  rules: number[];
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
 * The first cell between two of the page's rules tall enough for `height`
 * plus `margin` above and below: where a free-moving piece (the ghost) can
 * stay without a line crossing it. The last rule's cell runs to `end`.
 */
export function cellFor(
  grid: Grid,
  height: number,
  margin: number,
): { top: number; bottom: number } | null {
  for (const [i, top] of grid.rules.entries()) {
    const bottom = grid.rules[i + 1];
    if (bottom !== undefined && bottom - top >= height + margin * 2) {
      return { top, bottom };
    }
  }
  return null;
}

/** A box in viewport coordinates. */
interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * The grid under `layer` from the layout around it: the column is the first
 * `.hc-in` (every row's column is the same), the rules are the bottoms of the
 * rows inside `root` that lie below `from` (in the layer's coordinates).
 */
export function measureGrid(
  layer: Rect,
  column: Rect | null,
  rows: Rect[],
  from = 0,
): Grid | null {
  if (!column) return null;
  const width = layer.right - layer.left;
  const rules = rows
    .map((row) => Math.round(row.bottom - layer.top - 1))
    .filter((y) => y > from)
    .sort((a, b) => a - b);
  return {
    width,
    left: Math.round(column.left - layer.left),
    right: Math.round(column.right - layer.left),
    rules: [...new Set(rules)],
  };
}

/** The sticky header of the layout (.hc-top), if it is one of the kit's. */
export const findHeader = (root: ParentNode | null | undefined) =>
  root?.querySelector<HTMLElement>(".hc-top") ?? null;

/**
 * The page's grid in `stage`'s coordinates: the column and the rules of the
 * rows after the header (the header's own line belongs to the header layer).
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
