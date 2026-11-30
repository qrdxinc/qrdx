/** biome-ignore-all lint/style/noMagicNumbers: module geometry */
// The body painted with a palette (palette.ts), drawn without seams. Each
// color is one path (its modules, its alignment squares, its share of the
// joins), so neighbours of one color are a single shape. Where two colors
// meet on a shared edge, the one drawn first reaches PALETTE_OVERLAP of a
// module under the other: the edge pixel then shows the two colors, where
// two shapes that only touched let the background through (a hairline
// seam). Shapes that only touch at a point, overlap or leave a gap need
// nothing. Connected patterns (liquid, classy, pixel) bridge half way from
// each module and split their fillets (body-patterns.tsx `only`/`order`), so
// colors meet on the cell edge. Every output draws these paths: the SVG,
// the PNG rasterisers, the PDF and EPS exporters; the canvas fills its
// squares the same way (paletteCanvasOverlaps).
import type { PalettePaint } from "../types/color";
import type { Modules } from "../types/common";
import type { BodyPattern } from "../types/image-pattern";
import {
  alignmentMask,
  clampModuleScale,
  connectedLine,
  isShapedBodyPattern,
  shapedBodyPaths,
} from "./body-patterns";
import { originalModulePath } from "./module-finish";
import { PALETTE_NONE, paletteColorsOf, paletteIndexMap } from "./palette";
import { compact } from "./utils/fmt";

/** How far the color drawn first reaches under its neighbour, in modules. */
export const PALETTE_OVERLAP = 0.25;

export interface PaletteBodyOptions {
  margin: number;
  pixelSize: number;
  pattern: BodyPattern;
  scale?: number;
  /** Decorative modules (a circle code's ring): no finders or alignment */
  plain?: boolean;
}

const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/**
 * Half the length of the edge a module of `pattern` shares with its
 * neighbour on side (dx, dy), in modules (0 when they don't share one):
 * the band a color drawn first reaches under the next.
 */
function contactHalf(
  pattern: BodyPattern,
  scale: number,
  alignment: boolean,
  joined: boolean,
  dx: number
): number {
  if (alignment) {
    return 0.5;
  }
  const line = connectedLine(pattern);
  if (line) {
    const along = dx === 0 ? line.vertical : line.horizontal;
    return along && joined ? (line.thickness * scale) / 2 : 0;
  }
  if (scale < 1) {
    return 0;
  }
  switch (pattern) {
    case "square":
      return 0.5;
    case "rounded":
      return 0.3;
    case "vertical-line":
      return dx === 0 ? 0.357_143 : 0;
    case "horizontal-line":
      return dx === 0 ? 0 : 0.43;
    case "leaf":
      return 0.1;
    case "plus":
      return 0.22;
    default:
      return 0;
  }
}

/**
 * For each color, the overlaps it draws under later colors: rectangles
 * PALETTE_OVERLAP deep into each neighbour of a later color it shares an
 * edge with, as wide as the edge they share (`cell` is one module).
 */
function overlaps(
  map: Uint8Array,
  size: number,
  count: number,
  options: PaletteBodyOptions & { cell: number; margin: number }
): string[] {
  const { cell, margin, pattern } = options;
  const scale = clampModuleScale(options.scale, pattern);
  const isAlignment = options.plain ? () => false : alignmentMask(size);
  const colorAt = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < size && y < size
      ? (map[y * size + x] as number)
      : PALETTE_NONE;
  const out = Array.from({ length: count }, () => [] as string[]);
  const depth = PALETTE_OVERLAP * cell;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const color = colorAt(x, y);
      if (color === PALETTE_NONE) {
        continue;
      }
      const cx = (x + 0.5 + margin) * cell;
      const cy = (y + 0.5 + margin) * cell;
      for (const [dx, dy] of SIDES) {
        const next = colorAt(x + dx, y + dy);
        if (next === PALETTE_NONE || next <= color) {
          continue;
        }
        const half =
          Math.min(
            contactHalf(pattern, scale, isAlignment(x, y), true, dx),
            contactHalf(pattern, scale, isAlignment(x + dx, y + dy), true, dx)
          ) * cell;
        if (half <= 0) {
          continue;
        }
        const strip =
          dy === 0
            ? {
                x: dx > 0 ? cx + cell / 2 : cx - cell / 2 - depth,
                y: cy - half,
                w: depth,
                h: 2 * half,
              }
            : {
                x: cx - half,
                y: dy > 0 ? cy + cell / 2 : cy - cell / 2 - depth,
                w: 2 * half,
                h: depth,
              };
        out[color]?.push(
          compact`M${strip.x} ${strip.y}h${strip.w}v${strip.h}h${-strip.w}z`
        );
      }
    }
  }
  return out.map((parts) => parts.join(""));
}

/**
 * The palette body as one path per color, in drawing order: `index` (the
 * color's place in the palette), its `color`, and its path data `d` (empty
 * colors are left out). `overlap` is each color's overlaps on their own,
 * for a module finish's base layer.
 */
export function paletteBodyPaths(
  modules: Modules,
  paint: PalettePaint,
  options: PaletteBodyOptions
): { index: number; color: string; d: string; overlap: string }[] {
  const size = modules.length;
  const colors = paletteColorsOf(paint);
  const map = paletteIndexMap(modules, paint, { plain: options.plain });
  const { margin, pixelSize: cell, pattern } = options;
  const order = (x: number, y: number) => map[y * size + x] as number;
  const extra = overlaps(map, size, colors.length, {
    ...options,
    cell,
    margin,
  });
  const isAlignment = options.plain ? () => false : alignmentMask(size);
  const unit = cell * clampModuleScale(options.scale, pattern);
  return colors.flatMap((color, index) => {
    if (!map.includes(index)) {
      return [];
    }
    const only = (x: number, y: number) => map[y * size + x] === index;
    let body: string;
    if (isShapedBodyPattern(pattern)) {
      const { shapes, solid } = shapedBodyPaths(modules, {
        margin,
        pixelSize: cell,
        pattern,
        scale: options.scale,
        plain: options.plain,
        only,
        order,
      });
      body = shapes.join("") + solid.join("");
    } else {
      const parts: string[] = [];
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          if (!only(x, y)) {
            continue;
          }
          const cx = (x + 0.5 + margin) * cell;
          const cy = (y + 0.5 + margin) * cell;
          parts.push(
            isAlignment(x, y)
              ? compact`M${cx - cell / 2} ${cy - cell / 2}h${cell}v${cell}h${-cell}z`
              : originalModulePath(pattern, cx, cy, unit, x, y)
          );
        }
      }
      body = parts.join("");
    }
    const overlap = extra[index] ?? "";
    return [{ index, color, d: body + overlap, overlap }];
  });
}

/**
 * The canvas's overlaps for color `index` (the canvas fills whole squares,
 * in module units, offset by `offset`): PALETTE_OVERLAP into each
 * neighbour of a later color.
 */
export function paletteCanvasOverlaps(
  mask: Modules,
  map: Uint8Array,
  index: number,
  offset: number
): string {
  const size = mask.length;
  const parts: string[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (map[y * size + x] !== index) {
        continue;
      }
      for (const [dx, dy] of SIDES) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= size || ny >= size) {
          continue;
        }
        const next = map[ny * size + nx] as number;
        if (next === PALETTE_NONE || next <= index) {
          continue;
        }
        const left =
          dx > 0 ? x + 1 : dx < 0 ? x - PALETTE_OVERLAP : x;
        const top = dy > 0 ? y + 1 : dy < 0 ? y - PALETTE_OVERLAP : y;
        const w = dx === 0 ? 1 : PALETTE_OVERLAP;
        const h = dy === 0 ? 1 : PALETTE_OVERLAP;
        parts.push(
          `M${left + offset} ${top + offset}h${w}v${h}h${-w}z`
        );
      }
    }
  }
  return parts.join("");
}
