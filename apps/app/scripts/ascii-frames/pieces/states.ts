// 6.7 and 6.8: the loading code (a real version-1 code decoding left to
// right, its eyes blinking once per loop), the sign-in code resolving in
// the order a scanner reads it, and the 404 code resolving once with its
// "404" knockout.

import { egg, matrix, placementRank, regionOf, SITE } from "../qr";
import { Piece } from "../render";
import { modules } from "../shapes";
import { halfLooks, INK, squareLooks } from "./common";

export function loading(): Piece {
  const code = matrix(SITE, "L", true);
  const n = code.length; // 21
  const p = new Piece({
    name: "loading",
    depicts:
      "A real version-1 code for qrdx.dev decodes column by column from the left; its finder eyes blink once per loop. Replaces the pulsing square while a demo loads.",
    cols: n + 2,
    rows: n + 2,
    cellW: 4,
    cellH: 4,
    step: 120,
    loop: true,
    codes: [{ value: SITE, size: n, col: 1, row: 1, mode: "square" }],
    pages: ["home", "community", "dashboard"],
  });
  const body = squareLooks(p, "mod", 0.3);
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
    modules(g, 1, 1, code, body, "square", (x, y) =>
      isFinder(x, y) || x < k * 2 + 2 ? "on" : "off",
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
      "A real version-1 code for qrdx.dev resolves in the order a scanner reads it: the finder eyes, then the format and timing patterns, then the data in column pairs from the right.",
    cols,
    rows,
    cellW: 4,
    cellH: 8,
    step: 150,
    loop: false,
    codes: [{ value: SITE, size: n, col: cc, row: cr, mode: "half" }],
    pages: ["sign-in"],
  });
  const body = halfLooks(p, "mod", INK.eye, 0.1, INK.pending);
  const rank = placementRank(n);
  const total = Math.max(...rank.flat()) + 1;
  const region = (x: number, y: number) => regionOf(n, x, y);
  const frames: ((x: number, y: number) => "on" | "pending" | "off")[] = [
    (x, y) => (region(x, y) === "finder" ? "on" : "off"),
    (x, y) => (region(x, y) !== "data" ? "on" : "pending"),
  ];
  for (let k = 1; k <= 6; k++) {
    const limit = Math.round((k / 6) * total);
    frames.push((x, y) =>
      region(x, y) !== "data" || (rank[y]?.[x] ?? 0) < limit ? "on" : "pending",
    );
  }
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
      "The 404 page's real code for /m/lost (level H, which survives the 11 × 5 hole where the page writes 404) resolves once when the page opens.",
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
  const body = squareLooks(p, "mod", INK.object, "█", 0.16, 0.2);
  // The same knockout as components/not-found-code.tsx: [11, 5] modules.
  const kw = 11;
  const kh = 5;
  const k0x = Math.floor((n - kw) / 2);
  const k0y = Math.floor((n - kh) / 2);
  const hole = (x: number, y: number) =>
    x >= k0x && x < k0x + kw && y >= k0y && y < k0y + kh;
  const region = (x: number, y: number) => regionOf(n, x, y);
  const stages: ((x: number, y: number) => "on" | "pending" | "off")[] = [
    (x, y) => (region(x, y) === "finder" ? "on" : "off"),
    (x, y) => (region(x, y) !== "data" ? "on" : "pending"),
  ];
  for (let band = 1; band <= 5; band++) {
    stages.push((x, y) =>
      region(x, y) !== "data" || y < band * 6 ? "on" : "pending",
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
