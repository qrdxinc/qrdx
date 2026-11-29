// Real QR codes for the frames, encoded with the engine's own encoder (the
// same calls components/fx/qr-matrix.ts was made with), plus the structure
// a resolve animation needs: which modules are function patterns and the
// order the encoder places data in.

import { encodeSymbol } from "../../../../packages/qrdx/src/symbol";

export type Level = "L" | "M" | "Q" | "H";

/** The site. A version-1 code at level L: the smallest real symbol. */
export const SITE = "https://qrdx.dev";

/** An easter-egg code, lib/easter-eggs.ts: https://qrdx.dev/m/<slug>. */
export const egg = (slug: string) => `https://qrdx.dev/m/${slug}`;

/** Rows of "0"/"1" ("1" dark) for `value` at `level` (boosted unless `exact`). */
export function matrix(value: string, level: Level, exact = false): string[] {
  const code = encodeSymbol(value, level, exact);
  const rows: string[] = [];
  for (let y = 0; y < code.size; y++) {
    let row = "";
    for (let x = 0; x < code.size; x++) row += code.getModule(x, y) ? "1" : "0";
    rows.push(row);
  }
  return rows;
}

/** Alignment pattern centres for versions 1 … 6 (one pattern, or none at v1). */
function alignmentCentre(size: number): number | null {
  const version = (size - 17) / 4;
  if (version < 2) return null;
  // ISO/IEC 18004 table E.1, versions 2 … 6.
  return [18, 22, 26, 30, 34][version - 2] ?? null;
}

/** Which region module (x, y) of a `size` symbol belongs to. */
export type Region =
  | "finder"
  | "separator"
  | "timing"
  | "alignment"
  | "format"
  | "data";

export function regionOf(size: number, x: number, y: number): Region {
  const inFinder = (x0: number, y0: number) =>
    x >= x0 && x < x0 + 7 && y >= y0 && y < y0 + 7;
  const inSep = (x0: number, y0: number) =>
    x >= x0 - 1 && x < x0 + 8 && y >= y0 - 1 && y < y0 + 8;
  if (inFinder(0, 0) || inFinder(size - 7, 0) || inFinder(0, size - 7))
    return "finder";
  if (inSep(0, 0) || inSep(size - 7, 0) || inSep(0, size - 7))
    return "separator";
  const a = alignmentCentre(size);
  if (a !== null && Math.abs(x - a) <= 2 && Math.abs(y - a) <= 2)
    return "alignment";
  if (y === 6 || x === 6) return "timing";
  // Format information: row 8 and column 8 beside the finders, plus the
  // dark module at (8, size - 8).
  if (
    (y === 8 && (x <= 8 || x >= size - 8)) ||
    (x === 8 && (y <= 8 || y >= size - 8))
  )
    return "format";
  return "data";
}

/** True for a function pattern, false for a data or error-correction module. */
export function isFunction(size: number, x: number, y: number): boolean {
  return regionOf(size, x, y) !== "data";
}

/**
 * The order the encoder places codeword bits: column pairs from the right,
 * zigzagging up and down, skipping function modules (ISO/IEC 18004 7.7.3).
 * Returns the rank 0 … n-1 of every data module, -1 for function ones.
 */
export function placementRank(size: number): number[][] {
  const rank: number[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => -1),
  );
  let i = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (!isFunction(size, x, y)) {
          const row = rank[y];
          if (row) row[x] = i++;
        }
      }
    }
  }
  return rank;
}

/** How many data modules a `size` symbol has. */
export function dataCount(size: number): number {
  let n = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) if (!isFunction(size, x, y)) n++;
  }
  return n;
}
