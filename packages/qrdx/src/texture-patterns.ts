/** biome-ignore-all lint/style/noMagicNumbers: module geometry */

// The body patterns added after 0.0.67: the stitch, drawn module by
// module, and the pixel style, whose modules merge like liquid's with
// stair-stepped corners instead of curves. Each shape is one sub-path of
// the body's single <path> (body-patterns.tsx unions them under the
// nonzero rule).
//
// Tried and dropped (29 Nov 2026, never shipped): a rounded tile with a
// round hole, a square tile with a tiny light dot, and a disc with a light
// ring around a dark centre. Decoders sample the middle of each module,
// so a hole there fails every sharp render from 6 to 9 px per module up,
// and the ring reads as a finder pattern to jsQR at 14 and 20 px.

import type { Point } from "./shapes";
import {
  circlePath,
  polygonPath,
  rotatePoints,
  roundedRectPath,
} from "./shapes";

/**
 * Width of each stroke of a stitch, as a share of the module: at 0.5 jsQR
 * still missed four 20 px sharp renders over 31 eye and centre partners
 * that circle, square and rounded read; at 0.54 none (29 Nov 2026).
 */
export const STITCH_WIDTH = 0.54;
/** One stair step of a pixel tile's corner, a share of the module. */
export const PIXEL_STEP = 0.2;

/**
 * A cross-stitch: two thick strokes along the module's diagonals, each
 * ending in a round cap that touches the module's corner, so the stitches
 * of neighbouring modules meet there and read as embroidery. The caps stay
 * inside the module: caps centred on the corners overlapped the neighbours
 * and lined every module edge with dark discs half a module apart, which
 * jsQR read as finder and alignment patterns at 14 to 20 px per module.
 */
export function stitchPath(cx: number, cy: number, unit: number): string {
  const w = unit * STITCH_WIDTH;
  const h = unit / 2;
  // From the centre to a corner, less the cap's radius
  const half = h * Math.SQRT2 - w / 2;
  const bar: Point[] = [
    [cx - half, cy - w / 2],
    [cx + half, cy - w / 2],
    [cx + half, cy + w / 2],
    [cx - half, cy + w / 2],
  ];
  // The cap centres, that far from the centre along each diagonal
  const inset = half / Math.SQRT2;
  return (
    polygonPath(rotatePoints(bar, cx, cy, 45)) +
    polygonPath(rotatePoints(bar, cx, cy, -45)) +
    circlePath(cx - inset, cy - inset, w / 2) +
    circlePath(cx + inset, cy - inset, w / 2) +
    circlePath(cx + inset, cy + inset, w / 2) +
    circlePath(cx - inset, cy + inset, w / 2)
  );
}

/**
 * A pixel tile: a square whose exposed corners (`open`, clockwise from the
 * top-left) are cut in two square steps of `step`, as a bitmap draws a
 * curve. Inside corners get the matching step from `pixelInsideStep`.
 */
export function pixelTilePath(
  x0: number,
  y0: number,
  size: number,
  open: readonly [boolean, boolean, boolean, boolean],
  step: number
): string {
  const x1 = x0 + size;
  const y1 = y0 + size;
  const s = Math.min(step, size / 4);
  const points: Point[] = [];
  if (open[0]) {
    points.push(
      [x0, y0 + 2 * s],
      [x0 + s, y0 + 2 * s],
      [x0 + s, y0 + s],
      [x0 + 2 * s, y0 + s],
      [x0 + 2 * s, y0]
    );
  } else {
    points.push([x0, y0]);
  }
  if (open[1]) {
    points.push(
      [x1 - 2 * s, y0],
      [x1 - 2 * s, y0 + s],
      [x1 - s, y0 + s],
      [x1 - s, y0 + 2 * s],
      [x1, y0 + 2 * s]
    );
  } else {
    points.push([x1, y0]);
  }
  if (open[2]) {
    points.push(
      [x1, y1 - 2 * s],
      [x1 - s, y1 - 2 * s],
      [x1 - s, y1 - s],
      [x1 - 2 * s, y1 - s],
      [x1 - 2 * s, y1]
    );
  } else {
    points.push([x1, y1]);
  }
  if (open[3]) {
    points.push(
      [x0 + 2 * s, y1],
      [x0 + 2 * s, y1 - s],
      [x0 + s, y1 - s],
      [x0 + s, y1 - 2 * s],
      [x0, y1 - 2 * s]
    );
  } else {
    points.push([x0, y1]);
  }
  return polygonPath(points);
}

/**
 * The square step that fills a light module's corner where the two
 * neighbours at that corner and the module between them are dark, so an
 * inside corner steps like an outside one. `corner` is clockwise from the
 * top-left; (x0, y0) to (x1, y1) is the light module.
 */
export function pixelInsideStep(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  corner: 0 | 1 | 2 | 3,
  step: number
): string {
  const s = Math.min(step, (x1 - x0) / 4);
  switch (corner) {
    case 0:
      return roundedRectPath(x0, y0, s, s);
    case 1:
      return roundedRectPath(x1 - s, y0, s, s);
    case 2:
      return roundedRectPath(x1 - s, y1 - s, s, s);
    default:
      return roundedRectPath(x0, y1 - s, s, s);
  }
}
