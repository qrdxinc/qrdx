/** biome-ignore-all lint/style/noMagicNumbers: dither and noise constants */
/** biome-ignore-all lint/suspicious/noBitwiseOperators: the dither matrix and the seed's bits */
// The palette paint (`fgColor: { type: "palette" }`): which of its colors
// each dark module takes. Pure and deterministic: the same modules, paint
// and seed give the same map in every renderer (the SVG tree, the canvas,
// the exports drawn from the SVG), so a code looks the same wherever it is
// drawn. Finder modules are never colored here: the eyes keep their own
// paint (utils.tsx draws them apart). See PALETTE_MODES for the modes.

import type { PaletteMode, PalettePaint } from "../types/color";
import type { Modules } from "../types/common";
import { PALETTE_COLORS_MAX, PALETTE_GROUP_MAX } from "../types/constants";
import type { BodyPattern } from "../types/image-pattern";
import { clampModuleScale } from "./body-patterns";
import { hash2 } from "./shapes";
import { oklchToRgb, rgbToOklch } from "./utils/oklab";
import { parseColor } from "./utils/parse-color";

/** The map's value for a module that takes no palette color. */
export const PALETTE_NONE = 255;

/**
 * Smallest `moduleScale` each body pattern still decodes at when its dots
 * take a palette, where that is more than MODULE_SCALE_FLOOR: several
 * colors leave each one less margin under a decoder's local threshold
 * than one color alone, so thin shapes drop out sooner. Measured as the
 * plain floors were (jsQR through the camera model at 4, 6 and 9 px per
 * module) with the "spectrum" and "ink" presets in groups and modules mode
 * over four seeds, plus the same 0.05 margin. Unlisted patterns keep their
 * plain floor.
 */
export const PALETTE_MODULE_SCALE_FLOOR: Partial<Record<BodyPattern, number>> =
  {
    diamond: 1,
    pacman: 1,
    "vertical-line": 0.95,
    liquid: 0.85,
    "liquid-horizontal": 1,
    "liquid-vertical": 1,
    classy: 0.8,
    "classy-rounded": 0.8,
    plus: 0.9,
    hexagon: 0.9,
    star: 1,
    heart: 0.95,
    "random-dots": 1,
    mosaic: 0.9,
    // Measured 30 Nov 2026: the stitch reads from 0.75 with a palette
    stitch: 0.8,
  };

/**
 * The `moduleScale` a palette body is drawn at: `scale` clamped as
 * `clampModuleScale` does, and no smaller than the pattern's
 * PALETTE_MODULE_SCALE_FLOOR. Unset stays 1.
 */
export function paletteModuleScale(
  scale: number | undefined,
  pattern: BodyPattern
): number {
  const plain = clampModuleScale(scale, pattern);
  return Math.max(plain, PALETTE_MODULE_SCALE_FLOOR[pattern] ?? 0);
}

export interface PaletteMapOptions {
  /** Decorative modules (a circle code's ring): no finders to skip */
  plain?: boolean;
}

/** The mode a paint draws in ("groups" when unset). */
export function paletteModeOf(paint: PalettePaint): PaletteMode {
  return paint.mode ?? "groups";
}

/** The colors a paint hands out: at least one, at most PALETTE_COLORS_MAX. */
export function paletteColorsOf(paint: PalettePaint): string[] {
  const colors = paint.colors.slice(0, PALETTE_COLORS_MAX);
  return colors.length > 0 ? colors : ["#000000"];
}

const isFinder = (x: number, y: number, size: number) =>
  (x < 7 && y < 7) || (x >= size - 7 && y < 7) || (x < 7 && y >= size - 7);

/** The 4×4 Bayer matrix, thresholds 1/32 to 31/32. */
const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
] as const;

const bayer = (x: number, y: number) =>
  ((BAYER[y & 3] as readonly number[])[x & 3] as number) / 16 + 1 / 32;

/** The smoothstep curve, for value noise that doesn't show its grid. */
const smooth = (t: number) => t * t * (3 - 2 * t);

/**
 * Which color (its index in `paint.colors`) each dark module of `modules`
 * takes, row by row (`y * size + x`), PALETTE_NONE for light modules and
 * for the finders. Every mode is seeded by `paint.seed` (0 when unset).
 */
export function paletteIndexMap(
  modules: Modules,
  paint: PalettePaint,
  options: PaletteMapOptions = {}
): Uint8Array {
  const size = modules.length;
  const count = paletteColorsOf(paint).length;
  const seed = Math.max(0, Math.floor(paint.seed ?? 0));
  const finder = options.plain
    ? () => false
    : (x: number, y: number) => isFinder(x, y, size);
  const dark = (x: number, y: number) =>
    x >= 0 &&
    y >= 0 &&
    x < size &&
    y < size &&
    Boolean(modules[y]?.[x]) &&
    !finder(x, y);
  const map = new Uint8Array(size * size).fill(PALETTE_NONE);
  if (count === 1) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (dark(x, y)) {
          map[y * size + x] = 0;
        }
      }
    }
    return map;
  }
  switch (paletteModeOf(paint)) {
    case "modules":
      fillModules(map, size, count, seed, dark);
      break;
    case "rows":
      fillRows(map, size, count, seed, dark);
      break;
    case "tones":
      fillTones(map, size, count, seed, dark);
      break;
    default:
      fillGroups(map, size, count, seed, dark);
  }
  return map;
}

type Dark = (x: number, y: number) => boolean;

/** "modules": each module scattered by the seed. */
function fillModules(
  map: Uint8Array,
  size: number,
  count: number,
  seed: number,
  dark: Dark
) {
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (dark(x, y)) {
        map[y * size + x] = Math.min(
          count - 1,
          Math.floor(hash2(x, y, seed + 11) * count)
        );
      }
    }
  }
}

/**
 * "rows": bands of equal height, top to bottom, in the palette's order.
 * Where one band meets the next, the rows on either side are mixed module
 * by module through an ordered dither (shifted by the seed), so the edge
 * reads as crisp pixels rather than a blend.
 */
function fillRows(
  map: Uint8Array,
  size: number,
  count: number,
  seed: number,
  dark: Dark
) {
  const bandHeight = size / count;
  // Rows on each side of a boundary that mix: up to three, fewer on short bands
  const reach = Math.max(1, Math.min(3, Math.floor(bandHeight / 2)));
  const shiftX = seed & 3;
  const shiftY = (seed >> 2) & 3;
  for (let y = 0; y < size; y++) {
    const centre = y + 0.5;
    const band = Math.min(count - 1, Math.floor(centre / bandHeight));
    // Nearest boundary: the one below the band, or the one above it
    const below = (band + 1) * bandHeight;
    const above = band * bandHeight;
    let low = band;
    let mix = 0;
    if (band < count - 1 && below - centre < reach) {
      // Mixing into the next band: more of it the closer to the boundary
      mix = (centre - (below - reach)) / (2 * reach);
    } else if (band > 0 && centre - above < reach) {
      low = band - 1;
      mix = (centre - (above - reach)) / (2 * reach);
    }
    for (let x = 0; x < size; x++) {
      if (!dark(x, y)) {
        continue;
      }
      map[y * size + x] =
        mix > 0 && mix > bayer(x + shiftX, y + shiftY) ? low + 1 : low;
    }
  }
}

/**
 * "tones": soft patches across the code, from a seeded value-noise field
 * (random values on a coarse grid, blended between them) cut into as many
 * levels as there are colors, so neighbouring modules tend to share one.
 */
function fillTones(
  map: Uint8Array,
  size: number,
  count: number,
  seed: number,
  dark: Dark
) {
  // Grid cells of about four modules, finer on small codes
  const cell = size >= 33 ? 4 : 3;
  const salt = seed + 101;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!dark(x, y)) {
        continue;
      }
      const gx = x / cell;
      const gy = y / cell;
      const x0 = Math.floor(gx);
      const y0 = Math.floor(gy);
      const fx = smooth(gx - x0);
      const fy = smooth(gy - y0);
      const top = hash2(x0, y0, salt) * (1 - fx) + hash2(x0 + 1, y0, salt) * fx;
      const bottom =
        hash2(x0, y0 + 1, salt) * (1 - fx) + hash2(x0 + 1, y0 + 1, salt) * fx;
      const value = top * (1 - fy) + bottom * fy;
      // Blended noise crowds the middle: stretch it so every level shows
      const stretched = Math.min(
        0.999_99,
        Math.max(0, (value - 0.5) * 1.8 + 0.5)
      );
      map[y * size + x] = Math.min(count - 1, Math.floor(stretched * count));
    }
  }
}

/**
 * "groups": every 4-connected run of dark modules is one piece (a run
 * longer than PALETTE_GROUP_MAX is grown into pieces of that many), and
 * each piece takes a color none of the pieces touching it already has,
 * where the palette has one to spare; the seed picks among the rest.
 */
function fillGroups(
  map: Uint8Array,
  size: number,
  count: number,
  seed: number,
  dark: Dark
) {
  const group = new Int32Array(size * size).fill(-1);
  let groups = 0;
  const queue: number[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!dark(x, y) || group[y * size + x] >= 0) {
        continue;
      }
      // Grow one piece from here, breadth first, up to the cap
      const id = groups++;
      group[y * size + x] = id;
      let grown = 1;
      queue.length = 0;
      queue.push(y * size + x);
      for (let head = 0; head < queue.length && grown < PALETTE_GROUP_MAX; ) {
        const at = queue[head++] as number;
        const ax = at % size;
        const ay = (at - ax) / size;
        for (const [dx, dy] of NEIGHBOURS) {
          const nx = ax + dx;
          const ny = ay + dy;
          if (!dark(nx, ny) || group[ny * size + nx] >= 0) {
            continue;
          }
          group[ny * size + nx] = id;
          grown++;
          queue.push(ny * size + nx);
          if (grown >= PALETTE_GROUP_MAX) {
            break;
          }
        }
      }
    }
  }
  // Which pieces touch
  const touching: Set<number>[] = Array.from(
    { length: groups },
    () => new Set<number>()
  );
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const own = group[y * size + x] as number;
      if (own < 0) {
        continue;
      }
      for (const [dx, dy] of [
        [1, 0],
        [0, 1],
      ] as const) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= size || ny >= size) {
          continue;
        }
        const other = group[ny * size + nx] as number;
        if (other >= 0 && other !== own) {
          touching[own]?.add(other);
          touching[other]?.add(own);
        }
      }
    }
  }
  // Each piece, in the order they were grown: a color its neighbours lack
  const colorOf = new Int16Array(groups).fill(-1);
  for (let id = 0; id < groups; id++) {
    const taken = new Set<number>();
    for (const other of touching[id] ?? []) {
      const color = colorOf[other] as number;
      if (color >= 0) {
        taken.add(color);
      }
    }
    const free: number[] = [];
    for (let color = 0; color < count; color++) {
      if (!taken.has(color)) {
        free.push(color);
      }
    }
    const choices =
      free.length > 0 ? free : Array.from({ length: count }, (_, at) => at);
    const pick = Math.min(
      choices.length - 1,
      Math.floor(hash2(id, groups, seed + 23) * choices.length)
    );
    colorOf[id] = choices[pick] as number;
  }
  for (let at = 0; at < map.length; at++) {
    const id = group[at] as number;
    if (id >= 0) {
      map[at] = colorOf[id] as number;
    }
  }
}

const NEIGHBOURS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** The finder modules of `modules` alone (what paletteMasks leaves out). */
export function finderModules(modules: Modules): Modules {
  const size = modules.length;
  return modules.map((row, y) =>
    row.map((cell, x) => Boolean(cell) && isFinder(x, y, size))
  );
}

/**
 * One module grid per palette color: the dark modules that take that color
 * (finders excluded), for renderers that fill a grid at a time (the canvas).
 */
export function paletteMasks(
  modules: Modules,
  paint: PalettePaint,
  options: PaletteMapOptions = {}
): Modules[] {
  const size = modules.length;
  const map = paletteIndexMap(modules, paint, options);
  return paletteColorsOf(paint).map((_, index) =>
    Array.from({ length: size }, (_row, y) =>
      Array.from({ length: size }, (_cell, x) => map[y * size + x] === index)
    )
  );
}

/**
 * `count` shades of `color` for a "tones" palette: its OKLab hue and chroma
 * kept, its lightness stepped from the color itself down to a deeper
 * shade. The top stays no lighter than a mid tone (so every shade reads
 * on white) and no darker than a dark one (so a black or near-black still
 * gets shades that can be told apart). Null when `color` doesn't parse.
 */
export function paletteShades(color: string, count: number): string[] | null {
  const parsed = parseColor(color);
  if (!parsed) {
    return null;
  }
  const steps = Math.max(2, Math.min(PALETTE_COLORS_MAX, Math.floor(count)));
  const base = rgbToOklch(parsed);
  // Lightness from the color's own (between a dark and a mid tone) down to
  // a deep shade, evenly
  const top = Math.min(0.55, Math.max(base.l, 0.3));
  const bottom = Math.max(top - 0.3, 0.12);
  const hex = (channel: number) =>
    Math.round(channel).toString(16).padStart(2, "0");
  return Array.from({ length: steps }, (_, index) => {
    const l = top - ((top - bottom) * index) / (steps - 1);
    const { r, g, b } = oklchToRgb({ l, c: base.c, h: base.h });
    return `#${hex(r)}${hex(g)}${hex(b)}`;
  });
}
