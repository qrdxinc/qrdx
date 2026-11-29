// 6.9 Blog header: three printed things (a card, a poster, a label) drawn
// as outlines, each with a real version-1 code, one of them resolving at a
// time. The printed things are the object; an unresolved band is backdrop.

import { matrix, regionOf, SITE } from "../qr";
import { Piece } from "../render";
import { box, hline, modules } from "../shapes";
import { halfLooks, solidBox } from "./common";

export function blogHeader(): Piece {
  const code = matrix(SITE, "L", true);
  const n = code.length; // 21
  const codeRows = Math.ceil(n / 2); // 11
  const cols = 308;
  const rows = 16;
  const p = new Piece({
    name: "blog-header",
    depicts:
      "Three printed things, a card, a poster and a label, each carrying a real code for qrdx.dev; one of them is still resolving at a time.",
    cols,
    rows,
    cellW: 4,
    cellH: 8,
    step: 2000,
    loop: true,
    pages: ["blog"],
  });
  const edge = solidBox(p, "edge", "object", 0.7);
  const line = p.look("line", "─", "object", 0.7);
  const body = halfLooks(p, "mod", "object", { dots: false });
  const things: {
    c: number;
    r: number;
    w: number;
    h: number;
    code: [number, number];
    lines: [number, number, number][];
  }[] = [
    // A card: the code at the left, four lines of text.
    {
      c: 12,
      r: 1,
      w: 62,
      h: 14,
      code: [15, 2],
      lines: [
        [40, 4, 30],
        [40, 6, 26],
        [40, 8, 30],
        [40, 10, 18],
      ],
    },
    // A poster: the code high, one line under it.
    { c: 112, r: 0, w: 29, h: 16, code: [116, 2], lines: [[116, 14, 21]] },
    // A label: the code at the left, two lines beside it.
    {
      c: 180,
      r: 1,
      w: 100,
      h: 14,
      code: [183, 2],
      lines: [
        [208, 5, 64],
        [208, 8, 44],
      ],
    },
  ];
  for (const t of things) {
    if (t.code[1] + codeRows > t.r + t.h - 1)
      throw new Error("blog: code fits");
  }
  p.codes.push(
    ...things.map((t) => ({
      value: SITE,
      size: n,
      col: t.code[0],
      row: t.code[1],
      mode: "half" as const,
    })),
  );
  const draw = (resolving: number) => {
    const g = p.grid();
    things.forEach((t, i) => {
      box(g, t.c, t.r, t.w, t.h, edge);
      for (const [lc, lr, lw] of t.lines) hline(g, lc, lr, lw, line);
      modules(g, t.code[0], t.code[1], code, body, "half", (x, y) =>
        i === resolving && regionOf(n, x, y) === "data" && y >= 10
          ? "pending"
          : "on",
      );
    });
    p.add(g);
  };
  draw(-1);
  p.still();
  draw(0);
  draw(1);
  draw(2);
  return p;
}
