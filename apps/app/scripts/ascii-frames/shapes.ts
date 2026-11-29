// Drawing helpers for the pieces: rectangles, rules and boxes, a dashed cut
// line, a scan line, labels in a 3 × 5 module font, a seeded scatter, QR
// matrices as half-block or square cells, and the small eye motif the
// feature ornaments use where a real symbol would not fit.

import { Grid } from "./render";

/** Cheap deterministic hash → 0…1 (the same as components/fx/engine.ts). */
export function hash(x: number, y: number, seed = 0): number {
  let h =
    Math.imul((x + seed * 7919) | 0, 374761393) +
    Math.imul((y - seed * 104729) | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function rect(
  g: Grid,
  c: number,
  r: number,
  w: number,
  h: number,
  look: number,
): void {
  for (let y = r; y < r + h; y++) {
    for (let x = c; x < c + w; x++) g.put(x, y, look);
  }
}

export function hline(g: Grid, c: number, r: number, w: number, look: number) {
  for (let x = c; x < c + w; x++) g.put(x, r, look);
}

export function vline(g: Grid, c: number, r: number, h: number, look: number) {
  for (let y = r; y < r + h; y++) g.put(c, y, look);
}

export interface BoxLooks {
  h: number;
  v: number;
  tl: number;
  tr: number;
  bl: number;
  br: number;
}

/** The outline of a w × h box whose top-left cell is (c, r). */
export function box(
  g: Grid,
  c: number,
  r: number,
  w: number,
  h: number,
  L: BoxLooks,
): void {
  hline(g, c + 1, r, w - 2, L.h);
  hline(g, c + 1, r + h - 1, w - 2, L.h);
  vline(g, c, r + 1, h - 2, L.v);
  vline(g, c + w - 1, r + 1, h - 2, L.v);
  g.put(c, r, L.tl);
  g.put(c + w - 1, r, L.tr);
  g.put(c, r + h - 1, L.bl);
  g.put(c + w - 1, r + h - 1, L.br);
}

/**
 * The cells of a box outline in clockwise order from the top-left corner,
 * so a border can draw itself over a few frames.
 */
export function boxPath(
  c: number,
  r: number,
  w: number,
  h: number,
): [number, number][] {
  const out: [number, number][] = [];
  for (let x = c; x < c + w; x++) out.push([x, r]);
  for (let y = r + 1; y < r + h; y++) out.push([c + w - 1, y]);
  for (let x = c + w - 2; x >= c; x--) out.push([x, r + h - 1]);
  for (let y = r + h - 2; y > r; y--) out.push([c, y]);
  return out;
}

// A 3 × 5 module font for labels: digits, capitals and a few marks.
const FONT: Record<string, string[]> = {
  "0": ["###", "#.#", "#.#", "#.#", "###"],
  "1": [".#.", "##.", ".#.", ".#.", "###"],
  "2": ["###", "..#", "###", "#..", "###"],
  "3": ["###", "..#", ".##", "..#", "###"],
  "4": ["#.#", "#.#", "###", "..#", "..#"],
  "5": ["###", "#..", "###", "..#", "###"],
  "6": ["###", "#..", "###", "#.#", "###"],
  "7": ["###", "..#", ".#.", ".#.", ".#."],
  "8": ["###", "#.#", "###", "#.#", "###"],
  "9": ["###", "#.#", "###", "..#", "###"],
  A: [".#.", "#.#", "###", "#.#", "#.#"],
  B: ["##.", "#.#", "##.", "#.#", "##."],
  C: ["###", "#..", "#..", "#..", "###"],
  D: ["##.", "#.#", "#.#", "#.#", "##."],
  E: ["###", "#..", "##.", "#..", "###"],
  F: ["###", "#..", "##.", "#..", "#.."],
  G: ["###", "#..", "#.#", "#.#", "###"],
  H: ["#.#", "#.#", "###", "#.#", "#.#"],
  I: ["###", ".#.", ".#.", ".#.", "###"],
  J: ["..#", "..#", "..#", "#.#", "###"],
  K: ["#.#", "#.#", "##.", "#.#", "#.#"],
  L: ["#..", "#..", "#..", "#..", "###"],
  M: ["#.#", "###", "###", "#.#", "#.#"],
  N: ["#.#", "###", "###", "###", "#.#"],
  O: ["###", "#.#", "#.#", "#.#", "###"],
  P: ["###", "#.#", "###", "#..", "#.."],
  Q: ["###", "#.#", "#.#", "###", "..#"],
  R: ["###", "#.#", "##.", "#.#", "#.#"],
  S: ["###", "#..", "###", "..#", "###"],
  T: ["###", ".#.", ".#.", ".#.", ".#."],
  U: ["#.#", "#.#", "#.#", "#.#", "###"],
  V: ["#.#", "#.#", "#.#", "#.#", ".#."],
  W: ["#.#", "#.#", "###", "###", "#.#"],
  X: ["#.#", "#.#", ".#.", "#.#", "#.#"],
  Y: ["#.#", "#.#", ".#.", ".#.", ".#."],
  Z: ["###", "..#", ".#.", "#..", "###"],
  "/": ["..#", "..#", ".#.", "#..", "#.."],
  ".": ["...", "...", "...", "...", ".#."],
  ":": ["...", ".#.", "...", ".#.", "..."],
  "-": ["...", "...", "###", "...", "..."],
  "?": ["###", "..#", ".##", "...", ".#."],
  " ": ["...", "...", "...", "...", "..."],
};

/** The width in cells of `text` in the 3 × 5 font (1-cell gaps). */
export function textWidth(text: string): number {
  return text.length * 4 - 1;
}

/** Writes `text` (upper-cased) at (c, r) in the 3 × 5 font; returns its width. */
export function text(
  g: Grid,
  c: number,
  r: number,
  str: string,
  look: number,
): number {
  let x = c;
  for (const raw of str.toUpperCase()) {
    const glyph = FONT[raw] ?? FONT["?"] ?? [];
    glyph.forEach((row, dy) => {
      Array.from(row).forEach((px, dx) => {
        if (px === "#") g.put(x + dx, r + dy, look);
      });
    });
    x += 4;
  }
  return x - c - 1;
}

/**
 * Specks over the grid at `density` (0…1), fixed by `seed` and shifted by
 * (dx, dy) so a later frame can drift them. `keep` says where they may go.
 */
export function scatter(
  g: Grid,
  density: number,
  seed: number,
  look: number,
  dx = 0,
  dy = 0,
  keep: (c: number, r: number) => boolean = () => true,
): void {
  for (let r = 0; r < g.rows; r++) {
    for (let c = 0; c < g.cols; c++) {
      if (!keep(c, r)) continue;
      if (hash(c + dx, r + dy, seed) < density) g.put(c, r, look);
    }
  }
}

/** "live": a dark module being placed right now, drawn in the accent. */
export type ModuleState = "on" | "live" | "pending" | "off";

export interface ModuleLooks {
  /** Both modules of a half-block cell dark (█), or the module of a square cell. */
  full: number;
  /** Half blocks: only the top (▀) or bottom (▄) module dark. */
  top?: number;
  bottom?: number;
  /** A light module (both light in half mode). 0 draws nothing. */
  light: number;
  /** A module not resolved yet. */
  pending: number;
  /** The accent looks for a "live" module; `full` when missing. */
  accent?: number;
  accentTop?: number;
  accentBottom?: number;
}

/**
 * Draws a QR matrix (rows of "0"/"1", or booleans) with module (0, 0) at
 * cell (c, r). In "half" mode a cell holds two modules, the top and the
 * bottom half; in "square" mode one. `state` can hide modules or mark them
 * as still resolving, for the resolve animations.
 */
export function modules(
  g: Grid,
  c: number,
  r: number,
  matrix: readonly (string | readonly boolean[])[],
  looks: ModuleLooks,
  mode: "half" | "square",
  state: (x: number, y: number) => ModuleState = () => "on",
): void {
  const n = matrix.length;
  const dark = (x: number, y: number) => {
    const row = matrix[y];
    if (!row) return false;
    return typeof row === "string" ? row[x] === "1" : Boolean(row[x]);
  };
  if (mode === "square") {
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const s = state(x, y);
        if (s === "off") continue;
        if (s === "pending") g.put(c + x, r + y, looks.pending);
        else if (!dark(x, y)) g.put(c + x, r + y, looks.light);
        else if (s === "live") g.put(c + x, r + y, looks.accent ?? looks.full);
        else g.put(c + x, r + y, looks.full);
      }
    }
    return;
  }
  const rows = Math.ceil(n / 2);
  for (let ry = 0; ry < rows; ry++) {
    const y0 = ry * 2;
    const y1 = y0 + 1;
    for (let x = 0; x < n; x++) {
      const s0 = state(x, y0);
      const s1 = y1 < n ? state(x, y1) : "off";
      if (s0 === "off" && s1 === "off") continue;
      if (s0 === "pending" || s1 === "pending") {
        g.put(c + x, r + ry, looks.pending);
        continue;
      }
      const d0 = (s0 === "on" || s0 === "live") && dark(x, y0);
      const d1 = (s1 === "on" || s1 === "live") && dark(x, y1);
      // A cell with a live module shows the accent for its dark half or halves.
      const live = (d0 && s0 === "live") || (d1 && s1 === "live");
      const full = live ? (looks.accent ?? looks.full) : looks.full;
      const top = live ? (looks.accentTop ?? full) : (looks.top ?? full);
      const bottom = live
        ? (looks.accentBottom ?? full)
        : (looks.bottom ?? full);
      const look = d0 && d1 ? full : d0 ? top : d1 ? bottom : looks.light;
      g.put(c + x, r + ry, look);
    }
  }
}

/**
 * The motif that stands for a code where a real symbol cannot fit. All
 * three sizes are real parts of a QR symbol, never a random grid: 5 is a
 * finder's inner eye (ring, light ring, centre), 7 the whole finder
 * pattern, 11 a tiny code with three 5 × 5 eyes, their separators and a
 * 5 × 5 patch of data copied from a real code.
 */
export function miniCode(
  size: 5 | 7 | 11,
  data: readonly string[],
): boolean[][] {
  const m: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false),
  );
  const set = (x: number, y: number, v = true) => {
    if (x >= 0 && y >= 0 && x < size && y < size) {
      const row = m[y];
      if (row) row[x] = v;
    }
  };
  /** A ring of `side` with its centre filled, at (x0, y0). */
  const eye = (x0: number, y0: number, side: number) => {
    for (let i = 0; i < side; i++) {
      set(x0 + i, y0);
      set(x0 + i, y0 + side - 1);
      set(x0, y0 + i);
      set(x0 + side - 1, y0 + i);
    }
    const inner = side - 4;
    for (let y = 0; y < inner; y++) {
      for (let x = 0; x < inner; x++) set(x0 + 2 + x, y0 + 2 + y);
    }
  };
  if (size === 5 || size === 7) {
    eye(0, 0, size);
    return m;
  }
  // Data from a real code's inner region in the bottom-right 5 × 5.
  for (let y = 6; y < 11; y++) {
    for (let x = 6; x < 11; x++) {
      const row = data[8 + y] ?? "";
      set(x, y, row[8 + x] === "1");
    }
  }
  eye(0, 0, 5);
  eye(6, 0, 5);
  eye(0, 6, 5);
  return m;
}

/** Boolean rows as "0"/"1" strings. */
export function asRows(m: readonly (readonly boolean[])[]): string[] {
  return m.map((row) => row.map((v) => (v ? "1" : "0")).join(""));
}

export interface HalfLooks {
  full: number;
  top: number;
  bottom: number;
}

/**
 * Writes `text` in the 3 × 5 font on a half-block grid at half-cell
 * resolution: `r2` is the top row in half cells (two per cell), so a label
 * is two and a half cells tall. Returns the width in cells.
 */
export function textHalf(
  g: Grid,
  c: number,
  r2: number,
  str: string,
  looks: HalfLooks,
): number {
  const width = textWidth(str);
  const px = new Grid(width, 5);
  text(px, 0, 0, str, 1);
  const first = Math.floor(r2 / 2);
  const last = Math.floor((r2 + 4) / 2);
  for (let x = 0; x < width; x++) {
    for (let cr = first; cr <= last; cr++) {
      // The two font rows this cell shows, as rows of the 5-row glyph.
      const topY = cr * 2 - r2;
      const botY = topY + 1;
      const t = topY >= 0 && topY < 5 && px.get(x, topY) > 0;
      const b = botY >= 0 && botY < 5 && px.get(x, botY) > 0;
      if (t && b) g.put(c + x, cr, looks.full);
      else if (t) g.put(c + x, cr, looks.top);
      else if (b) g.put(c + x, cr, looks.bottom);
    }
  }
  return width;
}
