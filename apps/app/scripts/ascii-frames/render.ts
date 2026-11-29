// The generator's drawing surface and its output: a Piece holds a grid size,
// a palette of cell looks and the frames drawn on it, and writes itself as
// a generated/ascii/<name>.ts module in the format components/fx/frames.ts
// reads (one base-64 character per cell, index 0 blank).

import {
  FRAME_ALPHABET,
  type FrameSet,
  stillOf,
} from "../../components/fx/frames";

/**
 * The lead's two ink levels (DECISIONS 8 and the lane review): a backdrop
 * cell (scatter, quiet-zone dots, guide lines, an unresolved module) is at
 * 12–18 %; an object cell (a code's modules, a sticker, a label, a bar) at
 * 70–100 %; the accent marks the one live thing in a piece. Timing-pattern
 * dividers (DECISIONS 15) are a third, quiet class at 20–30 %. look()
 * refuses an alpha outside its role's band; tests/fx checks the output.
 */
export type Role = "backdrop" | "divider" | "object" | "accent";

export const INK_BANDS: Record<Role, readonly [number, number]> = {
  backdrop: [0.12, 0.18],
  divider: [0.2, 0.3],
  object: [0.7, 1],
  accent: [0.7, 1],
};

export const INK_DEFAULT: Record<Role, number> = {
  backdrop: 0.15,
  divider: 0.25,
  object: 0.85,
  accent: 1,
};

/** A frame's cells: one palette index per cell, row-major. */
export class Grid {
  readonly cells: Uint8Array;

  constructor(
    readonly cols: number,
    readonly rows: number,
    cells?: Uint8Array,
  ) {
    this.cells = cells ? Uint8Array.from(cells) : new Uint8Array(cols * rows);
  }

  clone(): Grid {
    return new Grid(this.cols, this.rows, this.cells);
  }

  /** Sets a cell; cells outside the grid are ignored. */
  put(c: number, r: number, look: number): void {
    if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return;
    this.cells[r * this.cols + c] = look;
  }

  get(c: number, r: number): number {
    if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return 0;
    return this.cells[r * this.cols + c] ?? 0;
  }

  clear(): void {
    this.cells.fill(0);
  }

  /** Blanks a rectangle. */
  erase(c: number, r: number, w: number, h: number): void {
    for (let y = r; y < r + h; y++) {
      for (let x = c; x < c + w; x++) this.put(x, y, 0);
    }
  }
}

/** Where a real code sits in a set, so a test can scan the still frame. */
export interface CodeInSet {
  /** What it encodes. */
  value: string;
  /** Modules across. */
  size: number;
  /** The cell of module (0, 0). */
  col: number;
  row: number;
  /**
   * "half": two modules per cell (▀▄█); "square": one per cell; "wide":
   * one module is two cells wide and one row tall (██).
   */
  mode: "half" | "square" | "wide";
  /** Glyph indices that mean a dark module in that cell: █ (both), ▀ (top), ▄ (bottom). */
  dark?: never;
}

export interface PieceOptions {
  name: string;
  /** One sentence: what the piece shows. */
  depicts: string;
  cols: number;
  rows: number;
  cellW: number;
  cellH: number;
  /** ms per frame. */
  step: number;
  loop: boolean;
  /** Set later with `still(index)` when it is not the last frame. */
  still?: number;
  /** Real codes drawn in the still frame. */
  codes?: CodeInSet[];
  /** Which pages are expected to load it (for the budget per page). */
  pages?: string[];
}

export class Piece {
  readonly name: string;
  readonly depicts: string;
  readonly cols: number;
  readonly rows: number;
  readonly cellW: number;
  readonly cellH: number;
  readonly step: number;
  readonly loop: boolean;
  readonly codes: CodeInSet[];
  readonly pages: string[];
  readonly chars: string[] = [" "];
  readonly palette: [number, number, 1?][] = [[0, 0]];
  readonly frames: Grid[] = [];
  readonly dur: number[] = [];
  private stillIndex: number | undefined;
  private readonly keys = new Map<string, number>();

  constructor(o: PieceOptions) {
    this.name = o.name;
    this.depicts = o.depicts;
    this.cols = o.cols;
    this.rows = o.rows;
    this.cellW = o.cellW;
    this.cellH = o.cellH;
    this.step = o.step;
    this.loop = o.loop;
    this.stillIndex = o.still;
    this.codes = o.codes ?? [];
    this.pages = o.pages ?? [];
  }

  /**
   * Registers a cell look and returns its palette index. The same key
   * always returns the same index; a glyph is added to `chars` once. The
   * alpha defaults to the role's ink and must stay inside the role's band.
   */
  look(
    key: string,
    ch: string,
    role: Role,
    alpha: number = INK_DEFAULT[role],
  ): number {
    const known = this.keys.get(key);
    if (known !== undefined) return known;
    if (Array.from(ch).length !== 1) throw new Error(`look ${key}: one glyph`);
    const [lo, hi] = INK_BANDS[role];
    if (alpha < lo || alpha > hi)
      throw new Error(
        `${this.name}: look ${key} is ${role} at ${alpha}, outside ${lo}–${hi}`,
      );
    let g = this.chars.indexOf(ch);
    if (g < 0) {
      g = this.chars.length;
      this.chars.push(ch);
    }
    const index = this.palette.length;
    if (index >= FRAME_ALPHABET.length)
      throw new Error(`${this.name}: more than 64 looks`);
    const a = Math.round(alpha * 1000) / 1000;
    this.palette.push(role === "accent" ? [g, a, 1] : [g, a]);
    this.keys.set(key, index);
    return index;
  }

  /** A blank grid of this piece's size. */
  grid(): Grid {
    return new Grid(this.cols, this.rows);
  }

  /** Adds a copy of `grid` as the next frame, shown for `dur` ms. */
  add(grid: Grid, dur = this.step): Grid {
    if (grid.cols !== this.cols || grid.rows !== this.rows)
      throw new Error(`${this.name}: frame size`);
    this.frames.push(grid.clone());
    this.dur.push(Math.round(dur));
    return grid;
  }

  /** Marks the frame last added as the still one. */
  still(): void {
    this.stillIndex = this.frames.length - 1;
  }

  toSet(): FrameSet {
    const n = this.frames.length;
    if (n === 0) throw new Error(`${this.name}: no frames`);
    const still = this.stillIndex ?? n - 1;
    if (still < 0 || still >= n) throw new Error(`${this.name}: still frame`);
    const uniform = this.dur.every((d) => d === this.step);
    return {
      name: this.name,
      cols: this.cols,
      rows: this.rows,
      cellW: this.cellW,
      cellH: this.cellH,
      chars: this.chars.join(""),
      palette: this.palette,
      step: this.step,
      ...(uniform ? {} : { dur: this.dur }),
      still,
      loop: this.loop,
      frames: this.frames.map((f) =>
        Array.from(f.cells, (i) => FRAME_ALPHABET[i] ?? "A").join(""),
      ),
    };
  }
}

const HEADER = (source: string) =>
  `// Generated by \`bun run ascii:frames\` from scripts/ascii-frames/pieces/${source}.\n// Do not edit by hand: change the piece and run the script again.\n`;

const json = (v: unknown) => JSON.stringify(v);

/** The set as a TypeScript module. */
export function setModule(set: FrameSet, source: string): string {
  const lines = [
    HEADER(source),
    'import type { FrameSet } from "@/components/fx/frames";',
    "",
    "const set: FrameSet = {",
    `  name: ${json(set.name)},`,
    `  cols: ${set.cols},`,
    `  rows: ${set.rows},`,
    `  cellW: ${set.cellW},`,
    `  cellH: ${set.cellH},`,
    `  chars: ${json(set.chars)},`,
    `  palette: ${json(set.palette)},`,
    `  step: ${set.step},`,
    ...(set.dur ? [`  dur: ${json(set.dur)},`] : []),
    `  still: ${set.still},`,
    `  loop: ${set.loop},`,
    "  frames: [",
    ...set.frames.map((f) => `    ${json(f)},`),
    "  ],",
    "};",
    "",
    "export default set;",
    "",
  ];
  return lines.join("\n");
}

/** The still frame as a small module a server component can render. */
export function stillModule(set: FrameSet, source: string): string {
  const still = stillOf(set);
  const lines = [
    HEADER(source),
    'import type { FrameStill } from "@/components/fx/frames";',
    "",
    "const still: FrameStill = {",
    `  name: ${json(still.name)},`,
    `  cols: ${still.cols},`,
    `  rows: ${still.rows},`,
    `  cellW: ${still.cellW},`,
    `  cellH: ${still.cellH},`,
    `  ink: ${still.ink},`,
    "  lines: [",
    ...still.lines.map((l) => `    ${json(l)},`),
    "  ],",
    "};",
    "",
    "export default still;",
    "",
  ];
  return lines.join("\n");
}
