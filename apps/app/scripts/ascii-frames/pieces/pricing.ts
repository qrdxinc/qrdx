// 6.4 Pricing: the same real code (/m/pro) at the four error-correction
// levels. L and M fit version 2 (25 modules), Q and H need version 3 (29):
// a higher level is more redundancy and, for the same link, a bigger
// symbol. The recommended plan's code keeps a logo hole in the middle.

import { egg, type Level, matrix, placementRank, regionOf } from "../qr";
import { Piece } from "../render";
import { modules } from "../shapes";
import { halfLooks, INK } from "./common";

export const PRICING_LEVELS: readonly Level[] = ["L", "M", "Q", "H"];
/** The plan whose code shows the logo hole (the recommended one). */
export const PRICING_LOGO_LEVEL: Level = "M";
/** Modules knocked out for the logo, centred. */
export const PRICING_HOLE = 5;

export function pricing(level: Level): Piece {
  const value = egg("pro");
  const code = matrix(value, level, true);
  const n = code.length;
  const cols = 32;
  const rows = 16;
  const codeRows = Math.ceil(n / 2);
  const cc = Math.floor((cols - n) / 2);
  const cr = Math.floor((rows - codeRows) / 2);
  const logo = level === PRICING_LOGO_LEVEL;
  const p = new Piece({
    name: `pricing-${level.toLowerCase()}`,
    depicts: `The same real link (/m/pro) at error-correction level ${level}: ${n} modules across${logo ? ", with a logo in the middle the level survives" : ""}.`,
    cols,
    rows,
    cellW: 4,
    cellH: 8,
    step: 400,
    loop: false,
    codes: [{ value, size: n, col: cc, row: cr, mode: "half" }],
    pages: ["pricing"],
  });
  const body = halfLooks(p, "mod", INK.ornament, 0.08, INK.pending);
  const mark = p.look("mark", "◆", 0.5);
  const k0 = Math.floor((n - PRICING_HOLE) / 2);
  const hole = (x: number, y: number) =>
    logo &&
    x >= k0 &&
    x < k0 + PRICING_HOLE &&
    y >= k0 &&
    y < k0 + PRICING_HOLE;
  const rank = placementRank(n);
  const total = Math.max(...rank.flat()) + 1;
  const region = (x: number, y: number) => regionOf(n, x, y);
  const stages: ((x: number, y: number) => "on" | "pending" | "off")[] = [
    (x, y) => (region(x, y) !== "data" ? "on" : "pending"),
    (x, y) =>
      region(x, y) !== "data" || (rank[y]?.[x] ?? 0) < total / 2
        ? "on"
        : "pending",
    () => "on",
  ];
  stages.forEach((state, i) => {
    const g = p.grid();
    modules(g, cc, cr, code, body, "half", (x, y) =>
      hole(x, y) ? "off" : state(x, y),
    );
    if (logo && i === stages.length - 1) {
      // The mark sits on the hole's middle cell (the hole is 5 modules: two
      // and a half cells tall; the middle module row is the third).
      g.put(cc + k0 + 2, cr + Math.floor((k0 + 2) / 2), mark);
    }
    p.add(g);
  });
  p.still();
  return p;
}
