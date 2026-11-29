// 6.7 and 6.8: the loading code (a real version-1 code decoding left to
// right, its eyes blinking once per loop), the sign-in code resolving in
// the order a scanner reads it, and the 404 code resolving once with its
// "404" knockout. The modules just placed are the accent.

import { egg, matrix, placementRank, regionOf, SITE } from "../qr";
import { Piece } from "../render";
import { modules } from "../shapes";
import { halfLooks, squareLooks } from "./common";

type State = "on" | "live" | "pending" | "off";

export function loading(): Piece {
  const code = matrix(SITE, "L", true);
  const n = code.length; // 21
  const p = new Piece({
    name: "loading",
    depicts:
      "A real version-1 code for qrdx.dev decodes column by column from the left (the column just placed is the accent); its finder eyes blink once per loop. Replaces the pulsing square while a demo loads.",
    cols: n + 2,
    rows: n + 2,
    cellW: 4,
    cellH: 4,
    step: 120,
    loop: true,
    codes: [{ value: SITE, size: n, col: 1, row: 1, mode: "square" }],
    pages: ["home", "community", "dashboard"],
  });
  const body = squareLooks(p, "mod", "object");
  const isFinder = (x: number, y: number) => regionOf(n, x, y) === "finder";
  // The 3 × 3 centre of each finder: local coordinates 2 … 4 in its 7 × 7.
  const isCentre = (x: number, y: number) => {
    if (!isFinder(x, y)) return false;
    const lx = x % (n - 7);
    const ly = y % (n - 7);
    return lx >= 2 && lx <= 4 && ly >= 2 && ly <= 4;
  };
  for (let k = 0; k <= 10; k++) {
    const g = p.grid();
    const upto = k * 2 + 2;
    modules(g, 1, 1, code, body, "square", (x, y) =>
      isFinder(x, y) ? "on" : x === upto - 1 ? "live" : x < upto ? "on" : "off",
    );
    p.add(g);
  }
  // Blink: the eye centres go out for one frame.
  const off = p.grid();
  modules(off, 1, 1, code, body, "square", (x, y) =>
    isCentre(x, y) ? "off" : "on",
  );
  p.add(off);
  const on = p.grid();
  modules(on, 1, 1, code, body, "square");
  p.add(on, 240);
  p.still();
  return p;
}

export function signIn(): Piece {
  const code = matrix(SITE, "L", true);
  const n = code.length; // 21
  const cols = 100;
  const rows = 12;
  const cc = Math.floor((cols - n) / 2);
  const cr = 0;
  const p = new Piece({
    name: "signin-resolve",
    depicts:
      "A real version-1 code for qrdx.dev resolves in the order a scanner reads it: the finder eyes, then the format and timing patterns, then the data in column pairs from the right; the module just placed is the accent.",
    cols,
    rows,
    cellW: 4,
    cellH: 8,
    step: 150,
    loop: false,
    codes: [{ value: SITE, size: n, col: cc, row: cr, mode: "half" }],
    pages: ["sign-in"],
  });
  const body = halfLooks(p, "mod", "object", { dots: true });
  const rank = placementRank(n);
  const total = Math.max(...rank.flat()) + 1;
  const region = (x: number, y: number) => regionOf(n, x, y);
  const at = (x: number, y: number) => rank[y]?.[x] ?? -1;
  const frames: ((x: number, y: number) => State)[] = [
    (x, y) => (region(x, y) === "finder" ? "on" : "off"),
    (x, y) => (region(x, y) !== "data" ? "on" : "pending"),
  ];
  for (let k = 1; k <= 6; k++) {
    const limit = Math.round((k / 6) * total);
    frames.push((x, y) =>
      region(x, y) !== "data"
        ? "on"
        : at(x, y) === limit - 1
          ? "live"
          : at(x, y) < limit
            ? "on"
            : "pending",
    );
  }
  frames.push(() => "on");
  frames.forEach((state) => {
    const g = p.grid();
    modules(g, cc, cr, code, body, "half", state);
    p.add(g);
  });
  p.still();
  return p;
}

export function lostResolve(): Piece {
  const code = matrix(egg("lost"), "H");
  const n = code.length; // 29
  const quiet = 2;
  const p = new Piece({
    name: "lost-resolve",
    depicts:
      "The 404 page's real code for /m/lost (level H, which survives the 11 × 5 hole where the page writes 404) resolves once when the page opens; the module just placed is the accent.",
    cols: n + quiet * 2,
    rows: n + quiet * 2,
    cellW: 8,
    cellH: 8,
    step: 150,
    loop: false,
    codes: [
      { value: egg("lost"), size: n, col: quiet, row: quiet, mode: "square" },
    ],
    pages: ["404"],
  });
  const body = squareLooks(p, "mod", "object", "█", { dots: true, alpha: 0.9 });
  // The same knockout as components/not-found-code.tsx: [11, 5] modules.
  const kw = 11;
  const kh = 5;
  const k0x = Math.floor((n - kw) / 2);
  const k0y = Math.floor((n - kh) / 2);
  const hole = (x: number, y: number) =>
    x >= k0x && x < k0x + kw && y >= k0y && y < k0y + kh;
  const region = (x: number, y: number) => regionOf(n, x, y);
  const rank = placementRank(n);
  const at = (x: number, y: number) => rank[y]?.[x] ?? -1;
  /** The highest-ranked data module of rows below `rowEnd`, outside the hole. */
  const lastIn = (rowEnd: number) => {
    let best = -1;
    for (let y = 0; y < Math.min(n, rowEnd); y++) {
      for (let x = 0; x < n; x++) {
        if (!hole(x, y) && region(x, y) === "data")
          best = Math.max(best, at(x, y));
      }
    }
    return best;
  };
  const stages: ((x: number, y: number) => State)[] = [
    (x, y) => (region(x, y) === "finder" ? "on" : "off"),
    (x, y) => (region(x, y) !== "data" ? "on" : "pending"),
  ];
  for (let band = 1; band <= 5; band++) {
    const rowEnd = band * 6;
    const live = lastIn(rowEnd);
    stages.push((x, y) =>
      region(x, y) !== "data"
        ? "on"
        : y < rowEnd
          ? at(x, y) === live
            ? "live"
            : "on"
          : "pending",
    );
  }
  stages.push(() => "on");
  stages.forEach((state) => {
    const g = p.grid();
    modules(g, quiet, quiet, code, body, "square", (x, y) =>
      hole(x, y) ? "off" : state(x, y),
    );
    p.add(g);
  });
  p.still();
  return p;
}
