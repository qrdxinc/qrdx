/**
 * Where a code's fixed patterns sit (ISO/IEC 18004): the three finder
 * eyes, the alignment patterns and the two timing lines. A hero scene draws
 * them as parts of its own (a walled courtyard, a garden, a lane of pines),
 * so it needs to know which modules they own. Columns are `x`, rows `y`.
 */

export interface Cell {
  x: number;
  y: number;
}

/** Alignment pattern centres per version (row and column positions). */
const ALIGNMENT: Record<number, readonly number[]> = {
  2: [6, 18],
  3: [6, 22],
  4: [6, 26],
  5: [6, 30],
  6: [6, 34],
  7: [6, 22, 38],
  8: [6, 24, 42],
  9: [6, 26, 46],
  10: [6, 28, 50],
  11: [6, 30, 54],
  12: [6, 32, 58],
  13: [6, 34, 62],
  14: [6, 26, 46, 66],
  15: [6, 26, 48, 70],
  16: [6, 26, 50, 74],
  17: [6, 30, 54, 78],
  18: [6, 30, 56, 82],
  19: [6, 30, 58, 86],
  20: [6, 34, 62, 90],
};

/** The top-left module of each 7 × 7 finder eye. */
export function finderOrigins(size: number): Cell[] {
  return [
    { x: 0, y: 0 },
    { x: size - 7, y: 0 },
    { x: 0, y: size - 7 },
  ];
}

/**
 * The centres of the 5 × 5 alignment patterns that are really in this
 * matrix (each is checked against the modules, so a table slip draws a
 * house rather than a wrong garden).
 */
export function alignmentCentres(
  dark: readonly (readonly boolean[])[],
): Cell[] {
  const size = dark.length;
  const version = (size - 17) / 4;
  const spots = ALIGNMENT[version] ?? [];
  const last = spots.at(-1);
  const centres: Cell[] = [];
  for (const y of spots) {
    for (const x of spots) {
      const onFinder =
        (x === 6 && y === 6) ||
        (x === last && y === 6) ||
        (x === 6 && y === last);
      if (!onFinder && isAlignment(dark, x, y)) {
        centres.push({ x, y });
      }
    }
  }
  return centres;
}

function isAlignment(
  dark: readonly (readonly boolean[])[],
  cx: number,
  cy: number,
): boolean {
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const ring = Math.max(Math.abs(dx), Math.abs(dy));
      const want = ring !== 1;
      if (dark[cy + dy]?.[cx + dx] !== want) {
        return false;
      }
    }
  }
  return true;
}

/**
 * The timing lines' modules between the finders (row 6 and column 6), less
 * any that an alignment pattern covers. `dark` alternates along each line.
 */
export function timingCells(
  dark: readonly (readonly boolean[])[],
  alignments: readonly Cell[],
): (Cell & { dark: boolean })[] {
  const size = dark.length;
  const inAlignment = (x: number, y: number) =>
    alignments.some((a) => Math.abs(a.x - x) <= 2 && Math.abs(a.y - y) <= 2);
  const cells: (Cell & { dark: boolean })[] = [];
  for (let i = 8; i <= size - 9; i++) {
    if (!inAlignment(i, 6)) {
      cells.push({ x: i, y: 6, dark: dark[6][i] });
    }
    if (!inAlignment(6, i)) {
      cells.push({ x: 6, y: i, dark: dark[i][6] });
    }
  }
  return cells;
}

/**
 * Every module that belongs to a fixed pattern: the finder eyes with their
 * separators, the timing lines, the alignment patterns, the format areas
 * and (version 7 and up) the version areas. Decorations never sit on these.
 */
export function functionMask(
  dark: readonly (readonly boolean[])[],
): boolean[][] {
  const size = dark.length;
  const mask = dark.map((row) => row.map(() => false));
  const mark = (x0: number, y0: number, w: number, h: number) => {
    for (let y = Math.max(0, y0); y < Math.min(size, y0 + h); y++) {
      for (let x = Math.max(0, x0); x < Math.min(size, x0 + w); x++) {
        mask[y][x] = true;
      }
    }
  };
  // Finder eyes, separators and the format areas beside them
  mark(0, 0, 9, 9);
  mark(size - 8, 0, 8, 9);
  mark(0, size - 8, 9, 8);
  // Timing lines
  mark(8, 6, size - 16, 1);
  mark(6, 8, 1, size - 16);
  for (const a of alignmentCentres(dark)) {
    mark(a.x - 2, a.y - 2, 5, 5);
  }
  if ((size - 17) / 4 >= 7) {
    mark(size - 11, 0, 3, 6);
    mark(0, size - 11, 6, 3);
  }
  return mask;
}

/** How many accents a code may carry: a share of its data modules (see ACCENT_SHARE). */
export const ACCENT_SHARE = 0.05;

/**
 * Where the accents go: about ACCENT_SHARE of the data modules, spread out
 * (no two within 2 modules), never on a fixed pattern. `pick(x, y)` may
 * refuse a module (a scene with nothing to put it on); `rand` decides.
 */
export function accentCells(
  dark: readonly (readonly boolean[])[],
  rand: () => number,
  pick: (x: number, y: number) => boolean = () => true,
): (Cell & { dark: boolean })[] {
  const size = dark.length;
  const mask = functionMask(dark);
  const data: Cell[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!mask[y][x]) data.push({ x, y });
    }
  }
  const budget = Math.floor(data.length * ACCENT_SHARE);
  // A seeded shuffle, then take spread-out cells until the budget is used
  for (let i = data.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [data[i], data[j]] = [data[j], data[i]];
  }
  const chosen: (Cell & { dark: boolean })[] = [];
  for (const c of data) {
    if (chosen.length >= budget) break;
    if (chosen.some((o) => Math.abs(o.x - c.x) < 2 && Math.abs(o.y - c.y) < 2))
      continue;
    if (!pick(c.x, c.y)) continue;
    chosen.push({ ...c, dark: dark[c.y][c.x] });
  }
  return chosen;
}
