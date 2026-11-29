// Pre-authored ASCII frames for the marketing pages: the format the
// generator writes (scripts/ascii-frames, into generated/ascii) and the
// player that feeds a set to the canvas renderer in ascii.ts as its ambient
// motion. A set is a fixed grid of cells, a palette of at most 64 cell
// looks (glyph, alpha, ink or accent) and one string per frame with one
// palette index per cell, so a frame that repeats the previous one gzips
// to a few bytes and the renderer repaints only the cells that change.

import type { AsciiAmbient, AsciiRegion, AsciiSpec, Cell } from "./ascii";

/** One character per cell: the palette index, 0 … 63. */
export const FRAME_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/** A cell look: glyph index into `chars`, alpha 0…1, 1 when it takes the accent colour. */
export type PaletteEntry = readonly [glyph: number, alpha: number, accent?: 1];

export interface FrameSet {
  /** The file name under generated/ascii. */
  name: string;
  cols: number;
  rows: number;
  /** Cell size, CSS px. */
  cellW: number;
  cellH: number;
  /** Every glyph the frames draw. Index 0 is a space. */
  chars: string;
  /** Cell looks; index 0 is the blank cell. At most 64. */
  palette: readonly PaletteEntry[];
  /** ms a frame shows, unless `dur` says otherwise. */
  step: number;
  /** Per-frame ms, when some frames hold longer than `step`. */
  dur?: readonly number[];
  /** The frame shown still: under reduced motion, before the set starts, as the base. */
  still: number;
  /** Start again after the last frame (otherwise it holds the last frame). */
  loop: boolean;
  /** One string per frame: rows × cols characters of FRAME_ALPHABET. */
  frames: readonly string[];
}

/** The still frame alone, small enough to render on the server as a <pre>. */
export interface FrameStill {
  name: string;
  cols: number;
  rows: number;
  cellW: number;
  cellH: number;
  /** One line per row, the glyphs themselves. */
  lines: readonly string[];
  /** The alpha most of its ink is drawn at. */
  ink: number;
}

/** Glyphs the atlas paints as shapes (glyphs.ts); the rest come from the font. */
const SOLID = new Set("▀▄█▪■●◆");

const INDEX = new Map(Array.from(FRAME_ALPHABET, (ch, i) => [ch, i]));

/** The palette index of every cell of frame `i`. */
export function decodeFrame(set: FrameSet, i: number): Uint8Array {
  const text = set.frames[i] ?? "";
  const out = new Uint8Array(set.cols * set.rows);
  for (let k = 0; k < out.length; k++) {
    out[k] = INDEX.get(text[k] ?? "A") ?? 0;
  }
  return out;
}

/** The still frame as lines of glyphs, for a server-rendered placeholder. */
export function stillOf(set: FrameSet): FrameStill {
  const cells = decodeFrame(set, set.still);
  const glyphs = Array.from(set.chars);
  const lines: string[] = [];
  let inkSum = 0;
  let inkCount = 0;
  for (let r = 0; r < set.rows; r++) {
    let line = "";
    for (let c = 0; c < set.cols; c++) {
      const entry = set.palette[cells[r * set.cols + c] ?? 0];
      const [g, a] = entry ?? [0, 0];
      line += glyphs[g] ?? " ";
      if (g > 0) {
        inkSum += a;
        inkCount++;
      }
    }
    lines.push(line.replace(/\s+$/, ""));
  }
  return {
    name: set.name,
    cols: set.cols,
    rows: set.rows,
    cellW: set.cellW,
    cellH: set.cellH,
    lines,
    ink: inkCount ? Math.round((inkSum / inkCount) * 100) / 100 : 0,
  };
}

/** When each frame ends, ms from the start of the cycle. */
export function frameEnds(set: FrameSet): number[] {
  const ends: number[] = [];
  let t = 0;
  for (let i = 0; i < set.frames.length; i++) {
    t += Math.max(1, set.dur?.[i] ?? set.step);
    ends.push(t);
  }
  return ends;
}

/** The cells of frame `i` that differ from frame `base`, as row runs. */
export function frameDiff(
  set: FrameSet,
  i: number,
  base: Uint8Array,
): AsciiRegion[] {
  const next = decodeFrame(set, i);
  const out: AsciiRegion[] = [];
  for (let r = 0; r < set.rows; r++) {
    let start = -1;
    for (let c = 0; c <= set.cols; c++) {
      const k = r * set.cols + c;
      const differs = c < set.cols && next[k] !== base[k];
      if (differs && start < 0) start = c;
      if (!differs && start >= 0) {
        out.push({ c0: start, r0: r, c1: c - 1, r1: r });
        start = -1;
      }
    }
  }
  return out;
}

export interface FramePlayerOptions {
  /** Start when the host becomes visible (default) or wait for play(). */
  autoplay?: boolean;
  /** Overrides the set's loop flag. */
  loop?: boolean;
  /** Start this far into the cycle, ms (two copies of a loop can run out of step). */
  phase?: number;
  /** Called whenever the shown frame changes. */
  onFrame?: (index: number) => void;
  /** Pointer reach, CSS px. */
  radius?: number;
  /** CSS colour for cells flagged as accent, e.g. "var(--primary)". */
  accent?: string;
  /** Called after each paint with the time it took, ms. */
  onPaint?: (ms: number) => void;
}

export interface FramePlayer {
  /** The spec to mount with mountAscii. */
  spec: AsciiSpec;
  /** Starts, or resumes after pause(). */
  play(): void;
  pause(): void;
  /** Starts the cycle over from the first frame. */
  replay(): void;
  /** Shows frame `i` and pauses on it. */
  seek(i: number): void;
  /** The frame shown now. */
  frame(): number;
  /** Whether the clock is running. */
  playing(): boolean;
  /** The cycle's length, ms. */
  total: number;
}

/**
 * A player for one frame set: the clock, the ambient hooks the renderer in
 * ascii.ts calls (diff regions, live cells, how long to sleep) and the
 * controls the gallery and the frames variant of AsciiField use. The still
 * frame is the base; a frame is painted as its difference from the base.
 */
export function createFramePlayer(
  set: FrameSet,
  options: FramePlayerOptions = {},
): FramePlayer {
  const autoplay = options.autoplay ?? true;
  const loop = options.loop ?? set.loop;
  const ends = frameEnds(set);
  const total = ends.at(-1) ?? 1;
  const count = set.frames.length;
  const base = decodeFrame(set, set.still);
  const glyphs = Array.from(set.chars);
  // Block glyphs read heavier on a light page; the palette alpha is for dark.
  const solid = glyphs.map((g) => SOLID.has(g));
  let lightScale = 1;
  const frames = new Map<number, Uint8Array>([[set.still, base]]);
  const diffs = new Map<number, AsciiRegion[]>([[set.still, []]]);
  const cellsOf = (i: number) => {
    let cells = frames.get(i);
    if (!cells) {
      cells = decodeFrame(set, i);
      frames.set(i, cells);
    }
    return cells;
  };
  const diffOf = (i: number) => {
    let d = diffs.get(i);
    if (!d) {
      d = frameDiff(set, i, base);
      diffs.set(i, d);
    }
    return d;
  };

  // The clock: elapsed ms into the cycle, or -1 before the set has started.
  let started = false;
  let running = false;
  let t0 = 0;
  let held = 0; // elapsed while paused
  let ended = false;
  let allowed = false; // on screen and the tab is visible
  let wake: (() => void) | null = null;
  let repaint: (() => void) | null = null;
  let shown = set.still;
  // Stopped by the host leaving the screen (resumes on return), as opposed
  // to pause() and seek(), which stay stopped until play().
  let suspended = false;

  const elapsedAt = (now: number) => {
    if (!started) return -1;
    if (!running) return held;
    return now - t0;
  };
  const indexAt = (elapsed: number) => {
    if (elapsed < 0) return set.still;
    let e = elapsed;
    if (e >= total) {
      if (!loop) return count - 1;
      e %= total;
    }
    for (let i = 0; i < count; i++) {
      if (e < (ends[i] ?? 0)) return i;
    }
    return count - 1;
  };
  const notify = (i: number) => {
    if (i === shown) return;
    shown = i;
    options.onFrame?.(i);
  };
  const start = (now: number, phase = 0) => {
    started = true;
    running = true;
    ended = false;
    t0 = now - phase;
    held = 0;
  };

  const ambient: AsciiAmbient = {
    step: Math.min(set.step, ...(set.dur ?? [set.step])),
    still: -1,
    bind(ctl) {
      wake = ctl.wake;
      repaint = ctl.repaint;
    },
    playing(on, now) {
      allowed = on;
      if (on) {
        if (!started && autoplay) start(now, options.phase ?? 0);
        else if (suspended) {
          // Resume where the clock stopped when the host left the screen.
          t0 = now - held;
          running = true;
          suspended = false;
        }
      } else if (running) {
        held = now - t0;
        running = false;
        suspended = true;
      }
    },
    wait(now) {
      if (!running) return Number.POSITIVE_INFINITY;
      const e = now - t0;
      if (e >= total && !loop) {
        running = false;
        ended = true;
        held = total;
        return Number.POSITIVE_INFINITY;
      }
      const i = indexAt(e);
      const left = (ends[i] ?? total) - (e >= total ? e % total : e);
      return Math.max(0, left);
    },
    regions(now) {
      const i = indexAt(elapsedAt(now));
      notify(i);
      return diffOf(i);
    },
    live(col, row, now, out: Cell) {
      const i = indexAt(elapsedAt(now));
      const entry = set.palette[cellsOf(i)[row * set.cols + col] ?? 0];
      if (!entry) return;
      const [g, a, accent] = entry;
      out.g = g;
      out.a = solid[g] ? a * lightScale : a;
      out.t = accent ? 1 : 0;
    },
  };

  const spec: AsciiSpec = {
    chars: set.chars,
    cellW: set.cellW,
    cellH: set.cellH,
    radius: options.radius ?? 120,
    intro: false,
    accent: options.accent ?? "var(--primary)",
    grid: () => ({ cols: set.cols, rows: set.rows }),
    tone(dark) {
      lightScale = dark ? 1 : 0.9;
    },
    base(col, row, _cols, _rows, out) {
      const entry = set.palette[base[row * set.cols + col] ?? 0];
      if (!entry) return;
      const [g, a, accent] = entry;
      out.g = g;
      out.a = solid[g] ? a * lightScale : a;
      out.t = accent ? 1 : 0;
    },
    hot(_col, _row, t, _wave, out) {
      // The pointer's lens lifts backdrop ink a little; object cells and
      // blank cells stay as they are.
      if (out.g === 0) return;
      const target = Math.max(out.a, Math.min(0.55, out.a * 2.6));
      out.a += (target - out.a) * t;
    },
    ambient,
    onPaint: options.onPaint,
  };

  return {
    spec,
    total,
    play() {
      const now = performance.now();
      suspended = false;
      if (!started || ended) start(now);
      else if (!running) {
        t0 = now - held;
        running = true;
      }
      repaint?.();
      wake?.();
    },
    pause() {
      suspended = false;
      if (!running) return;
      held = performance.now() - t0;
      running = false;
      repaint?.();
      wake?.();
    },
    replay() {
      suspended = false;
      start(performance.now());
      repaint?.();
      if (allowed) wake?.();
    },
    seek(i) {
      const k = Math.max(0, Math.min(count - 1, Math.floor(i)));
      suspended = false;
      started = true;
      running = false;
      ended = false;
      held = k > 0 ? (ends[k - 1] ?? 0) : 0;
      notify(k);
      repaint?.();
      wake?.();
    },
    frame() {
      return indexAt(elapsedAt(performance.now()));
    },
    playing() {
      return running;
    },
  };
}
