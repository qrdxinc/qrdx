// 6.1 The hero backdrop: the field's scatter is the data before it is a
// code. A few hundred faint modules lie across the width, denser toward the
// middle; they step onto the grid band by band (finder eyes first at full
// ink, then the timing and format patterns, then data from the top), the
// last module placed is the accent and settles to ink, the code holds, and
// the modules travel back out to where they came from. Where the box is
// wide enough a module is two cells wide and one row tall (16 px square,
// a 400 px code); in the narrow box a module is half a cell (8 px).

import { egg, matrix, placementRank, regionOf } from "../qr";
import { Piece } from "../render";
import { hash } from "../shapes";

export interface HeroOptions {
  name: string;
  cols: number;
  rows: number;
  /** The cell of the code's top-left module; centred when omitted. */
  codeAt?: [number, number];
  pages?: string[];
}

interface Pos {
  x: number;
  y: number;
}

/** A dark module of the code: where it rests on the grid and where it comes from. */
interface Mod {
  target: Pos;
  origin: Pos;
  band: number;
  rank: number;
}

type Look = "backdrop" | "object" | "accent";
const STRENGTH: Record<Look, number> = { backdrop: 0, object: 1, accent: 2 };

const SCATTER_HOLD_MS = 1500;

export function heroResolve(o: HeroOptions): Piece {
  const code = matrix(egg("hero"), "M");
  const n = code.length; // 25
  // The field in module units.
  const wide = o.cols >= n * 2 + 12;
  const fieldW = wide ? Math.floor(o.cols / 2) : o.cols;
  const fieldH = wide ? o.rows : o.rows * 2;
  // The code's top-left module in field modules.
  const mx = o.codeAt
    ? wide
      ? Math.floor(o.codeAt[0] / 2)
      : o.codeAt[0]
    : Math.floor((fieldW - n) / 2);
  const my = o.codeAt
    ? wide
      ? o.codeAt[1]
      : o.codeAt[1] * 2
    : Math.floor((fieldH - n) / 2);
  const cc = wide ? mx * 2 : mx;
  const cr = wide ? my : Math.floor(my / 2);
  const quiet = 3; // modules kept clear around the code (the field's edge adds more)

  const p = new Piece({
    name: o.name,
    depicts:
      "The scatter is the data before it is a code: faint modules across the width, denser toward the middle, step onto the grid band by band (finder eyes first at full ink, then timing and format, then data from the top); the last module placed is the accent; the code holds; then they travel back out.",
    cols: o.cols,
    rows: o.rows,
    cellW: 8,
    cellH: 16,
    step: 120,
    loop: true,
    codes: [
      {
        value: egg("hero"),
        size: n,
        col: cc,
        row: cr,
        mode: wide ? "wide" : "half",
      },
    ],
    pages: o.pages,
  });
  const looks = {
    backdrop: {
      full: p.look("bd", "█", "backdrop"),
      top: p.look("bd-top", "▀", "backdrop"),
      bottom: p.look("bd-bottom", "▄", "backdrop"),
    },
    object: {
      full: p.look("obj", "█", "object"),
      top: p.look("obj-top", "▀", "object"),
      bottom: p.look("obj-bottom", "▄", "object"),
    },
    accent: {
      full: p.look("acc", "█", "accent"),
      top: p.look("acc-top", "▀", "accent"),
      bottom: p.look("acc-bottom", "▄", "accent"),
    },
  };
  const quietDot = p.look("quiet", "·", "backdrop");

  const inQuiet = (x: number, y: number) =>
    x >= mx - quiet &&
    x < mx + n + quiet &&
    y >= my - quiet &&
    y < my + n + quiet;
  const inField = (x: number, y: number) =>
    x >= 0 && x < fieldW && y >= 0 && y < fieldH;

  // A position near the code, more often than far from it; never in the
  // quiet zone or off the field.
  const near = (seed: number, k: number): Pos => {
    for (let t = 0; t < 40; t++) {
      const u = hash(k, t, seed) * 2 - 1;
      const v = hash(k + 7, t, seed + 3) * 2 - 1;
      // Cubing pulls the samples toward the centre.
      const x = Math.round(mx + n / 2 + u * u * u * fieldW * 0.9 + u * 4);
      const y = Math.round(my + n / 2 + v * v * v * fieldH * 0.7 + v * 3);
      if (inField(x, y) && !inQuiet(x, y)) return { x, y };
    }
    return { x: 0, y: 0 };
  };

  // Every dark module, its landing order (band) and where it starts.
  const rank = placementRank(n);
  const dataBands = 6;
  const mods: Mod[] = [];
  let k = 0;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (code[y]?.[x] !== "1") continue;
      const region = regionOf(n, x, y);
      const band =
        region === "finder"
          ? 0
          : region !== "data"
            ? 1
            : 2 + Math.min(dataBands - 1, Math.floor((y / n) * dataBands));
      mods.push({
        target: { x: mx + x, y: my + y },
        origin: near(1, k++),
        band,
        rank: rank[y]?.[x] ?? -1,
      });
    }
  }
  const bands = 2 + dataBands;
  const last = mods.reduce(
    (a, m) => (m.band === bands - 1 && m.rank > a.rank ? m : a),
    mods[0] as Mod,
  );
  // The ambient modules that never join the code (about half as many).
  const extras: Pos[] = [];
  for (let i = 0; i < Math.round(mods.length * 0.5); i++)
    extras.push(near(2, i));

  // Paints modules into a frame, half-cell aware; the strongest look wins a shared cell.
  const paint = (
    cells: Map<number, { top?: Look; bottom?: Look; wide?: Look }>,
    pos: Pos,
    look: Look,
  ) => {
    if (!inField(pos.x, pos.y)) return;
    if (wide) {
      const key = pos.y * o.cols + pos.x * 2;
      const cur = cells.get(key)?.wide;
      if (!cur || STRENGTH[look] > STRENGTH[cur])
        cells.set(key, { wide: look });
      return;
    }
    const row = Math.floor(pos.y / 2);
    const key = row * o.cols + pos.x;
    const cur = cells.get(key) ?? {};
    const half = pos.y % 2 === 0 ? "top" : "bottom";
    const old = cur[half];
    if (!old || STRENGTH[look] > STRENGTH[old]) cur[half] = look;
    cells.set(key, cur);
  };
  const flush = (
    cells: Map<number, { top?: Look; bottom?: Look; wide?: Look }>,
  ) => {
    const g = p.grid();
    // The quiet zone's edge: a sparse dotted ring, in cells.
    const ring = {
      c0: wide ? (mx - quiet) * 2 : mx - quiet,
      c1: wide ? (mx + n + quiet) * 2 - 1 : mx + n + quiet - 1,
      r0: wide ? my - quiet : Math.floor((my - quiet) / 2),
      r1: wide ? my + n + quiet - 1 : Math.floor((my + n + quiet - 1) / 2),
    };
    for (let c = ring.c0; c <= ring.c1; c += 2) {
      g.put(c, ring.r0, quietDot);
      g.put(c, ring.r1, quietDot);
    }
    for (let r = ring.r0; r <= ring.r1; r += 2) {
      g.put(ring.c0, r, quietDot);
      g.put(ring.c1, r, quietDot);
    }
    for (const [key, cell] of cells) {
      const r = Math.floor(key / o.cols);
      const c = key % o.cols;
      if (cell.wide) {
        g.put(c, r, looks[cell.wide].full);
        g.put(c + 1, r, looks[cell.wide].full);
        continue;
      }
      if (cell.top && cell.bottom) {
        const strong =
          STRENGTH[cell.top] >= STRENGTH[cell.bottom] ? cell.top : cell.bottom;
        g.put(c, r, looks[strong].full);
      } else if (cell.top) g.put(c, r, looks[cell.top].top);
      else if (cell.bottom) g.put(c, r, looks[cell.bottom].bottom);
    }
    return g;
  };

  const lerp = (a: Pos, b: Pos, t: number): Pos => ({
    x: Math.round(a.x + (b.x - a.x) * t),
    y: Math.round(a.y + (b.y - a.y) * t),
  });

  /**
   * One frame: bands below `landed` rest on the grid, band `moving` is
   * `t` of the way (0 … 1) from origin to target (or back when `out`),
   * the rest lie at their origins. The extras drift by `drift` modules.
   */
  const frame = (
    landed: number,
    moving: number,
    t: number,
    out: boolean,
    drift: number,
    accentLast: boolean,
    dur: number,
  ) => {
    const cells = new Map<number, { top?: Look; bottom?: Look; wide?: Look }>();
    for (const e of extras)
      paint(cells, { x: e.x + drift, y: e.y }, "backdrop");
    for (const m of mods) {
      let pos: Pos;
      let look: Look;
      if (m.band < landed) {
        pos = m.target;
        look = accentLast && m === last ? "accent" : "object";
      } else if (m.band === moving) {
        pos = out ? lerp(m.target, m.origin, t) : lerp(m.origin, m.target, t);
        look =
          t >= 1 && !out
            ? accentLast && m === last
              ? "accent"
              : "object"
            : "backdrop";
      } else {
        pos = { x: m.origin.x + drift, y: m.origin.y };
        look = "backdrop";
      }
      paint(cells, pos, look);
    }
    p.add(flush(cells), dur);
  };

  // The scatter at rest.
  frame(0, -1, 0, false, 0, false, SCATTER_HOLD_MS);
  // Resolve: the eyes in three steps, the function patterns in two, each
  // data band in two.
  const steps = (band: number) => (band === 0 ? 3 : band === 1 ? 2 : 2);
  for (let band = 0; band < bands; band++) {
    const k = steps(band);
    for (let s = 1; s <= k; s++) {
      frame(band, band, s / k, false, 0, band === bands - 1 && s === k, 120);
    }
  }
  // Hold: the accent settles to ink on the first hold frame (the still).
  frame(bands, -1, 0, false, 0, false, 1700);
  p.still();
  frame(bands, -1, 0, false, 0, false, 1700);
  frame(bands, -1, 0, false, 0, false, 1700);
  // Back out: the data bands from the bottom, then the patterns, then the eyes.
  for (let band = bands - 1; band >= 0; band--) {
    const k = 2;
    for (let s = 1; s <= k; s++) frame(band, band, s / k, true, 0, false, 100);
  }
  // The scatter again, drifting a module per frame.
  frame(0, -1, 0, false, 1, false, SCATTER_HOLD_MS);
  frame(0, -1, 0, false, 2, false, SCATTER_HOLD_MS);
  return p;
}

/** The quiet scatter alone: the 404 and sign-in backdrop. */
export function scatterOnly(name: string, cols: number, rows: number): Piece {
  const p = new Piece({
    name,
    depicts:
      "The hero's quiet state alone: faint modules across the field, denser toward the middle, drifting a cell every one and a half seconds.",
    cols,
    rows,
    cellW: 8,
    cellH: 16,
    step: SCATTER_HOLD_MS,
    loop: true,
    pages: ["404", "sign-in"],
  });
  const bd = p.look("bd", "█", "backdrop");
  const bdTop = p.look("bd-top", "▀", "backdrop");
  const bdBottom = p.look("bd-bottom", "▄", "backdrop");
  const count = Math.round((cols * rows) / 24);
  const spots: Pos[] = [];
  for (let i = 0; i < count; i++) {
    const u = hash(i, 1, 9) * 2 - 1;
    const v = hash(i, 2, 9) * 2 - 1;
    spots.push({
      x: Math.round(cols / 2 + u * u * u * cols * 0.9 + u * 4),
      y: Math.round(rows + v * v * v * rows * 1.8 + v * 3),
    });
  }
  for (let k = 0; k < 4; k++) {
    const g = p.grid();
    const halves = new Map<number, number>();
    for (const s of spots) {
      const x = s.x + k;
      const row = Math.floor(s.y / 2);
      if (x < 0 || x >= cols || row < 0 || row >= rows) continue;
      const key = row * cols + x;
      halves.set(key, (halves.get(key) ?? 0) | (s.y % 2 === 0 ? 1 : 2));
    }
    for (const [key, h] of halves) {
      g.put(
        key % cols,
        Math.floor(key / cols),
        h === 3 ? bd : h === 1 ? bdTop : bdBottom,
      );
    }
    p.add(g, SCATTER_HOLD_MS);
    if (k === 0) p.still();
  }
  return p;
}
