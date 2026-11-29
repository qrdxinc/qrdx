// 6.3 The feature ornaments: one 240 × 112 piece per feature, each showing a
// fact only a QR product has. No real symbol fits fourteen modules of
// height, so the code in them is the eye motif of shapes.ts (finder eyes
// and data copied from a real code), never a random grid. The thing shown
// is at object ink, guides at backdrop ink, the one live thing in the accent.

import { egg, matrix } from "../qr";
import { Piece } from "../render";
import {
  asRows,
  box,
  boxPath,
  hash,
  hline,
  miniCode,
  modules,
  rect,
  text,
} from "../shapes";
import { dashedBox, solidBox, squareLooks } from "./common";

const COLS = 30;
const ROWS = 14;
const DATA = matrix(egg("hero"), "M");
/** Stand-in lines inside an object (a page's text), the object band's floor. */
const INNER = 0.7;

function ornament(name: string, depicts: string, cols = COLS): Piece {
  return new Piece({
    name: `orn-${name}`,
    depicts,
    cols,
    rows: ROWS,
    cellW: 8,
    cellH: 8,
    step: 200,
    loop: false,
    pages: ["home"],
  });
}

const m11 = asRows(miniCode(11, DATA));
const m7 = asRows(miniCode(7, DATA));
const m5 = asRows(miniCode(5, DATA));

export function design(): Piece {
  const p = ornament(
    "design",
    "Modules change shape as a style is picked: square, rounded, dots; the picked swatch is the live mark.",
  );
  const shapes = ["█", "■", "●"];
  const looks = shapes.map((ch, i) => squareLooks(p, `mod-${i}`, "object", ch));
  const dim = shapes.map((ch, i) => p.look(`sw-${i}`, ch, "backdrop", 0.18));
  const lit = shapes.map((ch, i) => p.look(`sw-lit-${i}`, ch, "accent"));
  shapes.forEach((_, s) => {
    for (let k = 0; k < 4; k++) {
      const g = p.grid();
      modules(g, 1, 1, m11, looks[s] ?? looks[0]!, "square");
      shapes.forEach((_ch, i) => {
        g.put(18 + i * 4, 6, i === s ? (lit[i] ?? 0) : (dim[i] ?? 0));
      });
      p.add(g);
    }
  });
  p.still();
  return p;
}

export function scanScore(): Piece {
  const p = ornament(
    "scan-score",
    "A scan line passes down the code while the score bar fills; a tick lands when it has read.",
  );
  const mod = squareLooks(p, "mod", "object");
  const scan = p.look("scan", "═", "accent");
  const barOn = p.look("bar", "▪", "object");
  const barOff = p.look("bar-off", "▪", "backdrop");
  const tickLit = p.look("tick-lit", "✓", "accent");
  const tick = p.look("tick", "✓", "object");
  const base = (filled: number) => {
    const g = p.grid();
    modules(g, 1, 1, m11, mod, "square");
    for (let i = 0; i < 10; i++) g.put(16 + i, 6, i < filled ? barOn : barOff);
    return g;
  };
  for (let row = 1; row <= 11; row++) {
    const g = base(Math.round(((row - 1) / 10) * 9));
    hline(g, 0, row, 13, scan);
    p.add(g);
  }
  const lit = base(9);
  lit.put(14, 6, tickLit);
  p.add(lit);
  const rest = base(9);
  rest.put(14, 6, tick);
  p.add(rest, 600);
  p.still();
  return p;
}

export function printSize(): Piece {
  const p = ornament(
    "print-size",
    "The code on a sheet grows with the scanning distance, 1 m, 3 m, 6 m; the sheet's dashed edge stays.",
  );
  const paper = dashedBox(p, "paper", "backdrop");
  const mod = squareLooks(p, "mod", "object");
  const label = p.look("label", "█", "object");
  const stages: [readonly string[], string][] = [
    [m5, "1M"],
    [m7, "3M"],
    [m11, "6M"],
  ];
  stages.forEach(([code, caption]) => {
    for (let k = 0; k < 4; k++) {
      const g = p.grid();
      box(g, 0, 0, COLS, ROWS, paper);
      const size = code.length;
      modules(
        g,
        8 - Math.floor(size / 2),
        7 - Math.floor(size / 2),
        code,
        mod,
        "square",
      );
      text(g, 19, 4, caption, label);
      p.add(g);
    }
  });
  p.still();
  return p;
}

export function dynamic(): Piece {
  const p = ornament(
    "dynamic",
    "The printed code never changes; the page it opens does. Three destinations, one code.",
  );
  const mod = squareLooks(p, "mod", "object");
  const page = solidBox(p, "page", "object", INNER);
  const line = p.look("text", "─", "object", INNER);
  const guide = p.look("guide", "─", "backdrop");
  const arrow = p.look("arrow", "▸", "backdrop");
  const arrowLit = p.look("arrow-lit", "▸", "accent");
  const bar = p.look("bar", "▪", "object");
  const fill = p.look("fill", "░", "backdrop");
  const pages: ((g: ReturnType<Piece["grid"]>) => void)[] = [
    (g) => {
      hline(g, 18, 2, 8, bar);
      hline(g, 18, 5, 10, line);
      hline(g, 18, 7, 8, line);
      hline(g, 18, 9, 10, line);
      hline(g, 18, 11, 6, line);
    },
    (g) => {
      rect(g, 18, 2, 10, 4, fill);
      hline(g, 18, 8, 10, line);
      hline(g, 18, 11, 5, bar);
    },
    (g) => {
      rect(g, 18, 2, 4, 5, fill);
      rect(g, 23, 2, 5, 5, fill);
      hline(g, 18, 9, 10, line);
      hline(g, 18, 11, 7, line);
    },
  ];
  pages.forEach((draw) => {
    for (let k = 0; k < 4; k++) {
      const g = p.grid();
      modules(g, 0, 1, m11, mod, "square");
      hline(g, 12, 6, 2, guide);
      g.put(14, 6, k === 0 ? arrowLit : arrow);
      box(g, 16, 0, 14, ROWS, page);
      draw(g);
      p.add(g);
    }
  });
  p.still();
  return p;
}

export function analytics(): Piece {
  const p = ornament(
    "analytics",
    "Scans land on four printed codes and stack into bars above them; the newest scan is the live mark.",
  );
  const mod = squareLooks(p, "mod", "object");
  const bar = p.look("bar", "▪", "object");
  const newest = p.look("new", "▪", "accent");
  const cols = [2, 9, 16, 23];
  const counts = [0, 0, 0, 0];
  for (let k = 0; k < 16; k++) {
    let which = Math.floor(hash(k, 1, 5) * 4);
    while ((counts[which] ?? 0) >= 8) which = (which + 1) % 4;
    counts[which] = (counts[which] ?? 0) + 1;
    const g = p.grid();
    cols.forEach((c, i) => {
      modules(g, c, 9, m5, mod, "square");
      for (let h = 0; h < (counts[i] ?? 0); h++) {
        const latest = i === which && h === (counts[i] ?? 0) - 1;
        g.put(c + 2, 8 - h, latest ? newest : bar);
      }
    });
    p.add(g, k === 15 ? 600 : 200);
  }
  p.still();
  return p;
}

export function bulk(): Piece {
  const p = ornament(
    "bulk",
    "One code becomes ten: a grid of codes fills in one by one, as a CSV's rows become codes; the one just made is the live mark.",
  );
  const mod = squareLooks(p, "mod", "object");
  const spots: [number, number][] = [];
  for (const r of [1, 8])
    for (const c of [1, 7, 13, 19, 25]) spots.push([c, r]);
  for (let k = 1; k <= spots.length; k++) {
    const g = p.grid();
    spots.slice(0, k).forEach(([c, r], i) => {
      modules(g, c, r, m5, mod, "square", () => (i === k - 1 ? "live" : "on"));
    });
    p.add(g);
  }
  const g = p.grid();
  for (const [c, r] of spots) modules(g, c, r, m5, mod, "square");
  p.add(g, 600);
  p.still();
  return p;
}

export function hostedPage(): Piece {
  const p = ornament(
    "hosted-page",
    "A hosted page assembles on a phone beside its code: header, two lines, a button, a map.",
  );
  const mod = squareLooks(p, "mod", "object");
  const phone = solidBox(p, "phone", "object", INNER);
  const line = p.look("text", "─", "object", INNER);
  const bar = p.look("bar", "▪", "object");
  const button = p.look("button", "▪", "accent");
  const buttonRest = p.look("button-rest", "▪", "object");
  const fill = p.look("fill", "░", "backdrop");
  const steps: ((g: ReturnType<Piece["grid"]>, live: boolean) => void)[] = [
    () => {},
    (g) => hline(g, 18, 1, 8, bar),
    (g) => hline(g, 18, 3, 8, line),
    (g) => hline(g, 18, 5, 6, line),
    (g, live) => rect(g, 18, 7, 4, 1, live ? button : buttonRest),
    (g) => rect(g, 18, 9, 8, 3, fill),
  ];
  for (let k = 0; k <= steps.length; k++) {
    const g = p.grid();
    modules(g, 0, 1, m11, mod, "square");
    box(g, 16, 0, 12, ROWS, phone);
    steps.slice(0, Math.min(k + 1, steps.length)).forEach((step, i) => {
      step(g, i === 4 && k === 4);
    });
    p.add(g, k === steps.length ? 600 : 200);
  }
  p.still();
  return p;
}

export function api(): Piece {
  const p = ornament(
    "api",
    "A request is typed, then the SVG's rect lines stream in while the code on the right fills in the same order; the row just drawn is the live mark.",
  );
  const mod = squareLooks(p, "mod", "object");
  const label = p.look("label", "█", "object");
  const caret = p.look("caret", "▌", "object");
  const line = p.look("line", "─", "object", INNER);
  const typed = ["G", "GE", "GET"];
  typed.forEach((s) => {
    const g = p.grid();
    const w = text(g, 0, 0, s, label);
    g.put(w + 1, 2, caret);
    p.add(g);
  });
  const lines: [number, number][] = [
    [7, 13],
    [9, 10],
    [11, 12],
    [13, 8],
  ];
  let before = 0;
  for (let k = 0; k <= lines.length; k++) {
    const g = p.grid();
    text(g, 0, 0, "GET", label);
    for (const [r, w] of lines.slice(0, k)) hline(g, 0, r, w, line);
    const rowsOn = Math.round((k / lines.length) * 11);
    modules(g, 18, 1, m11, mod, "square", (_x, y) =>
      y === rowsOn - 1 && rowsOn > before ? "live" : y < rowsOn ? "on" : "off",
    );
    before = rowsOn;
    p.add(g);
  }
  const g = p.grid();
  text(g, 0, 0, "GET", label);
  for (const [r, w] of lines) hline(g, 0, r, w, line);
  modules(g, 18, 1, m11, mod, "square");
  p.add(g, 600);
  p.still();
  return p;
}

export function logo(): Piece {
  const p = ornament(
    "logo",
    "The centre of the code clears and a mark drops in; the code still reads because error correction covers the hole.",
  );
  const mod = squareLooks(p, "mod", "object");
  const markLit = p.look("mark-lit", "◆", "accent");
  const mark = p.look("mark", "◆", "object");
  const at = 9;
  const hole = (x: number, y: number, size: number) =>
    size > 0 && Math.abs(x - 5) <= size - 1 && Math.abs(y - 5) <= size - 1;
  const draw = (
    holeSize: number,
    markLook: number,
    markRow: number,
    dur = 200,
  ) => {
    const g = p.grid();
    modules(g, at, 1, m11, mod, "square", (x, y) =>
      hole(x, y, holeSize) ? "off" : "on",
    );
    if (markLook) g.put(at + 5, markRow, markLook);
    p.add(g, dur);
  };
  draw(0, 0, 0);
  draw(1, 0, 0);
  draw(2, 0, 0);
  // The mark drops in over three steps: above the code, through it, home.
  draw(2, markLit, 0);
  draw(2, markLit, 3);
  draw(2, markLit, 6);
  draw(2, mark, 6, 600);
  p.still();
  return p;
}

export function frame(): Piece {
  // Two cells wider than the others: the code, its label and the frame
  // each get a cell of air.
  const width = COLS + 2;
  const p = ornament(
    "frame",
    "A frame draws itself around the code (the stretch being drawn is the live mark), then its label is written beside it.",
    width,
  );
  const mod = squareLooks(p, "mod", "object");
  const edge = solidBox(p, "edge", "object");
  const edgeLit = solidBox(p, "edge-lit", "accent");
  const label = p.look("label", "█", "object");
  const full = p.grid();
  box(full, 0, 0, width, ROWS, edge);
  const lit = p.grid();
  box(lit, 0, 0, width, ROWS, edgeLit);
  const path = boxPath(0, 0, width, ROWS);
  const base = () => {
    const g = p.grid();
    modules(g, 2, 1, m11, mod, "square");
    return g;
  };
  p.add(base());
  let before = 0;
  for (let k = 1; k <= 6; k++) {
    const g = base();
    const upto = Math.round((k / 6) * path.length);
    path.slice(0, upto).forEach(([x, y], i) => {
      g.put(x, y, i < before ? full.get(x, y) : lit.get(x, y));
    });
    before = upto;
    p.add(g);
  }
  const word = "SCAN";
  for (let k = 1; k <= word.length; k++) {
    const g = base();
    box(g, 0, 0, width, ROWS, edge);
    text(g, 15, 4, word.slice(0, k), label);
    p.add(g, k === word.length ? 600 : 200);
  }
  p.still();
  return p;
}

export const ORNAMENTS = [
  design,
  scanScore,
  printSize,
  dynamic,
  analytics,
  bulk,
  hostedPage,
  api,
  logo,
  frame,
] as const;
