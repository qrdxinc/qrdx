// 6.5 The CTA sticker: a dashed cut line draws itself, a real code (/m/footer)
// resolves inside it under a SCAN ME label, a scan line crosses it and a
// tick lands. Loops every eight seconds.

import { egg, matrix, placementRank, regionOf } from "../qr";
import { Piece } from "../render";
import { box, boxPath, hline, modules, textHalf, textWidth } from "../shapes";
import { dashedBox, halfLooks, INK } from "./common";

export interface StickerOptions {
  name: string;
  cols: number;
  rows: number;
  cellW: number;
  cellH: number;
  pages?: string[];
}

export function sticker(o: StickerOptions): Piece {
  const value = egg("footer");
  const code = matrix(value, "M");
  const n = code.length; // 25
  const codeRows = Math.ceil(n / 2); // 13
  const label = "SCAN ME";
  const lw = textWidth(label);
  // The sticker's box: the code with a two-cell quiet zone, the label under it.
  const bw = Math.max(n + 6, lw + 8);
  const bh = codeRows + 7;
  const bc = Math.floor((o.cols - bw) / 2);
  const br = Math.floor((o.rows - bh) / 2);
  const cc = bc + Math.floor((bw - n) / 2);
  const cr = br + 2;
  const labelCol = bc + Math.floor((bw - lw - 2) / 2);
  const labelRow2 = (cr + codeRows + 1) * 2; // half rows
  const tickCol = labelCol + lw + 1;
  const tickRow = cr + codeRows + 2;
  if (bc < 0 || br < 0 || bc + bw > o.cols || br + bh > o.rows)
    throw new Error(`${o.name}: the sticker does not fit`);
  const p = new Piece({
    name: o.name,
    depicts:
      "A sticker: the dashed cut line draws itself, a real code for /m/footer resolves inside it, SCAN ME appears under it, a scan line crosses the code and a tick lands. Loops every eight seconds.",
    cols: o.cols,
    rows: o.rows,
    cellW: o.cellW,
    cellH: o.cellH,
    step: 160,
    loop: true,
    codes: [{ value, size: n, col: cc, row: cr, mode: "half" }],
    pages: o.pages ?? ["home", "pricing", "product", "use-case"],
  });
  const edge = dashedBox(p, "edge", INK.line);
  const body = halfLooks(p, "mod", INK.backdrop, 0.07, 0.1);
  const eye = halfLooks(p, "eye", INK.eye, 0.07, 0.1);
  const text = halfLooks(p, "label", INK.label, 0, 0.1);
  const scan = p.look("scan", "═", INK.accent, true);
  const tickAccent = p.look("tick-accent", "✓", INK.accent, true);
  const tick = p.look("tick", "✓", 0.4);

  const rank = placementRank(n);
  const total = Math.max(...rank.flat()) + 1;
  const region = (x: number, y: number) => regionOf(n, x, y);
  const isEye = (x: number, y: number) => region(x, y) === "finder";

  const path = boxPath(bc, br, bw, bh);
  const g = p.grid();
  p.add(g); // blank
  // The cut line draws clockwise over four frames.
  for (let k = 1; k <= 4; k++) {
    const upto = Math.round((k / 4) * path.length);
    const h = p.grid();
    const full = p.grid();
    box(full, bc, br, bw, bh, edge);
    for (const [x, y] of path.slice(0, upto)) h.put(x, y, full.get(x, y));
    p.add(h);
  }
  const withBox = p.grid();
  box(withBox, bc, br, bw, bh, edge);
  const drawCode = (
    state: (x: number, y: number) => "on" | "pending" | "off",
    into: typeof g,
  ) => {
    modules(into, cc, cr, code, body, "half", state);
    modules(into, cc, cr, code, eye, "half", (x, y) =>
      isEye(x, y) && state(x, y) === "on" ? "on" : "off",
    );
  };
  const stages: ((x: number, y: number) => "on" | "pending" | "off")[] = [
    (x, y) => (isEye(x, y) ? "on" : "pending"),
    (x, y) => (region(x, y) !== "data" ? "on" : "pending"),
    (x, y) =>
      region(x, y) !== "data" || (rank[y]?.[x] ?? 0) < total / 2
        ? "on"
        : "pending",
    () => "on",
  ];
  for (const state of stages) {
    const h = withBox.clone();
    drawCode(state, h);
    p.add(h);
  }
  const resolved = withBox.clone();
  drawCode(() => "on", resolved);
  const labelled = resolved.clone();
  textHalf(labelled, labelCol, labelRow2, label, text);
  p.add(labelled);
  // The scan line crosses the code, four rows per step.
  for (let row = cr; row < cr + codeRows; row += 4) {
    const h = labelled.clone();
    hline(h, cc - 1, row, n + 2, scan);
    p.add(h);
  }
  const ticked = labelled.clone();
  ticked.put(tickCol, tickRow, tickAccent);
  p.add(ticked);
  const rest = labelled.clone();
  rest.put(tickCol, tickRow, tick);
  p.add(rest, 8000 - 160 * p.frames.length);
  p.still();
  return p;
}
