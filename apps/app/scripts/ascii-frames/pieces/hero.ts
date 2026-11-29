// 6.1 The hero backdrop: a real code for /m/hero resolves out of a quiet
// scatter in the order a symbol is built (quiet zone, finder eyes, timing,
// data in bands from the top), holds, then dissolves back from the edges.
// Also the scatter alone, for the pages that want only the quiet state.

import { egg, matrix, regionOf } from "../qr";
import { Piece } from "../render";
import { modules, scatter } from "../shapes";
import { halfLooks, INK } from "./common";

const SCATTER_DENSITY = 0.06;

export interface HeroOptions {
  name: string;
  cols: number;
  rows: number;
  /** The cell of the code's top-left module; centred when omitted. */
  codeAt?: [number, number];
  pages?: string[];
}

export function heroResolve(o: HeroOptions): Piece {
  const code = matrix(egg("hero"), "M");
  const n = code.length; // 25
  const codeRows = Math.ceil(n / 2); // 13
  const cc = o.codeAt?.[0] ?? Math.floor((o.cols - n) / 2);
  const cr = o.codeAt?.[1] ?? Math.floor((o.rows - codeRows) / 2);
  const p = new Piece({
    name: o.name,
    depicts:
      "A real code for /m/hero resolves out of a quiet scatter the way a symbol is built: quiet zone, finder eyes, timing, then data in bands from the top; holds five seconds; dissolves back from the edges.",
    cols: o.cols,
    rows: o.rows,
    cellW: 8,
    cellH: 16,
    step: 120,
    loop: true,
    codes: [{ value: egg("hero"), size: n, col: cc, row: cr, mode: "half" }],
    pages: o.pages,
  });
  const speck = p.look("speck", "·", 0.12);
  const body = halfLooks(p, "mod", INK.backdrop, 0.07, 0.1);
  const eye = halfLooks(p, "eye", INK.eye, 0.07, 0.1);
  const eyeDim = halfLooks(p, "eye-dim", 0.11, 0.07, 0.1);
  const quietDot = p.look("quiet", "·", 0.1);

  // The quiet zone: two cells (four modules) around the code.
  const q0c = cc - 2;
  const q0r = cr - 2;
  const qw = n + 4;
  const qh = codeRows + 4;
  const inQuiet = (c: number, r: number) =>
    c >= q0c && c < q0c + qw && r >= q0r && r < q0r + qh;

  const isEye = (x: number, y: number) => regionOf(n, x, y) === "finder";
  const isFunction = (x: number, y: number) => regionOf(n, x, y) !== "data";

  let drift = 0;
  let clock = 0;
  const base = (dur: number) => {
    const g = p.grid();
    drift = Math.floor(clock / 2000);
    clock += dur;
    scatter(g, SCATTER_DENSITY, 11, speck, drift, 0, (c, r) => !inQuiet(c, r));
    // The quiet zone's edge: a sparse dotted ring.
    for (let c = q0c; c < q0c + qw; c++) {
      if (c % 2 === 0) {
        g.put(c, q0r, quietDot);
        g.put(c, q0r + qh - 1, quietDot);
      }
    }
    for (let r = q0r; r < q0r + qh; r++) {
      if (r % 2 === 0) {
        g.put(q0c, r, quietDot);
        g.put(q0c + qw - 1, r, quietDot);
      }
    }
    return g;
  };

  type Stage =
    | { kind: "empty" }
    | { kind: "eyes-settling" }
    | { kind: "eyes" }
    | { kind: "band"; rows: number }
    | { kind: "full" }
    | { kind: "dissolve"; ring: number }
    | { kind: "gone" };

  const draw = (stage: Stage, dur: number) => {
    const g = base(dur);
    if (stage.kind === "empty" || stage.kind === "gone") {
      p.add(g, dur);
      return;
    }
    const edge = (x: number, y: number) =>
      Math.min(
        x,
        n - 1 - x,
        Math.floor(y / 2),
        codeRows - 1 - Math.floor(y / 2),
      );
    const state = (x: number, y: number) => {
      if (stage.kind === "eyes-settling" || stage.kind === "eyes")
        return isEye(x, y) || (stage.kind === "eyes" && isFunction(x, y))
          ? "on"
          : "pending";
      if (stage.kind === "band")
        return isFunction(x, y) || Math.floor(y / 2) < stage.rows
          ? "on"
          : "pending";
      if (stage.kind === "dissolve")
        return edge(x, y) < stage.ring ? "pending" : "on";
      return "on";
    };
    // Body first, then the eyes at their own ink.
    modules(g, cc, cr, code, body, "half", state);
    modules(
      g,
      cc,
      cr,
      code,
      stage.kind === "eyes-settling" ? eyeDim : eye,
      "half",
      (x, y) => (isEye(x, y) && state(x, y) === "on" ? "on" : "off"),
    );
    p.add(g, dur);
  };

  // Resolve: 16 frames at 120 ms.
  draw({ kind: "empty" }, 120);
  draw({ kind: "eyes-settling" }, 120);
  draw({ kind: "eyes" }, 120);
  for (let rows = 1; rows <= codeRows; rows++)
    draw({ kind: "band", rows }, 120);
  // Hold five seconds, the scatter drifting.
  draw({ kind: "full" }, 1700);
  p.still();
  draw({ kind: "full" }, 1700);
  draw({ kind: "full" }, 1700);
  // Dissolve from the edges, then the quiet state for three seconds.
  for (let ring = 1; ring <= 7; ring++) draw({ kind: "dissolve", ring }, 150);
  draw({ kind: "gone" }, 150);
  draw({ kind: "gone" }, 1500);
  draw({ kind: "gone" }, 1500);
  return p;
}

/** The quiet scatter alone: the 404 and sign-in backdrop. */
export function scatterOnly(name: string, cols: number, rows: number): Piece {
  const p = new Piece({
    name,
    depicts:
      "The hero's quiet state alone: a six-percent scatter of light modules drifting one cell every two seconds.",
    cols,
    rows,
    cellW: 8,
    cellH: 16,
    step: 1500,
    loop: true,
    pages: ["404", "sign-in"],
  });
  const speck = p.look("speck", "·", 0.12);
  for (let k = 0; k < 4; k++) {
    const g = p.grid();
    scatter(g, SCATTER_DENSITY, 11, speck, k, 0);
    p.add(g, 1500);
    if (k === 0) p.still();
  }
  return p;
}
