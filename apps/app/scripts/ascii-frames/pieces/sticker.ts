// 6.5 The CTA sticker: the sticker (cut line, a real code for /m/footer,
// SCAN ME) is the object at full ink. It peels on in three steps, a scan
// line (the accent) crosses the code and a tick lands. Loops every eight
// seconds.

import { egg, matrix } from "../qr";
import { Piece } from "../render";
import { box, hline, modules, textHalf, textWidth } from "../shapes";
import { dashedBox, halfLooks } from "./common";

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
      "A printed sticker, at full ink: its cut line, a real code for /m/footer and SCAN ME peel on in three steps, a scan line crosses the code and a tick lands. Loops every eight seconds.",
    cols: o.cols,
    rows: o.rows,
    cellW: o.cellW,
    cellH: o.cellH,
    step: 160,
    loop: true,
    codes: [{ value, size: n, col: cc, row: cr, mode: "half" }],
    pages: o.pages ?? ["home", "pricing", "product", "use-case"],
  });
  const edge = dashedBox(p, "edge", "object");
  const body = halfLooks(p, "mod", "object", { dots: false });
  const text = halfLooks(p, "label", "object", { dots: false });
  const scan = p.look("scan", "═", "accent");
  const tickAccent = p.look("tick-accent", "✓", "accent");
  const tick = p.look("tick", "✓", "object");

  const whole = p.grid();
  box(whole, bc, br, bw, bh, edge);
  modules(whole, cc, cr, code, body, "half");
  textHalf(whole, labelCol, labelRow2, label, text);

  p.add(p.grid()); // nothing yet
  // The peel: the sticker lands in three steps from the top.
  for (let k = 1; k <= 3; k++) {
    const upto = br + Math.round((k / 3) * bh);
    const g = p.grid();
    for (let r = br; r < upto; r++) {
      for (let c = bc; c < bc + bw; c++) g.put(c, r, whole.get(c, r));
    }
    p.add(g);
  }
  // The scan line crosses the code, four rows per step.
  for (let row = cr; row < cr + codeRows; row += 4) {
    const g = whole.clone();
    hline(g, cc - 1, row, n + 2, scan);
    p.add(g);
  }
  const ticked = whole.clone();
  ticked.put(tickCol, tickRow, tickAccent);
  p.add(ticked);
  const rest = whole.clone();
  rest.put(tickCol, tickRow, tick);
  p.add(rest, 8000 - 160 * p.frames.length);
  p.still();
  return p;
}
