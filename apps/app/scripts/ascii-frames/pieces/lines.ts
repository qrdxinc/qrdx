// 6.2 and 6.6 and the changelog ladder: one-row timing patterns, kept
// quiet (DECISIONS 15): half-module squares at 20–30 % ink, never solid
// blocks, finder runs at the ends at most three modules wide. The strip
// walker (a wrong module walking along a strip's timing pattern), the
// footer line (three alignment marks drifting along it) and the changelog
// ladder (marks for the latest three versions, the newest pulsing once).

import { Piece } from "../render";

const PAGES = [
  "home",
  "pricing",
  "product",
  "use-case",
  "blog",
  "changelog",
  "tools",
];

export function stripTiming(): Piece {
  const cols = 16;
  const p = new Piece({
    name: "strip-timing",
    depicts:
      "A strip's timing pattern (alternating half-module squares at quiet ink) with one wrong module walking along it every six seconds, as if a scanner were reading the strip.",
    cols,
    rows: 1,
    cellW: 7,
    cellH: 7,
    step: 6000,
    loop: true,
    pages: PAGES,
  });
  const dark = p.look("dark", "▪", "divider", 0.3);
  const light = p.look("light", "▪", "backdrop", 0.12);
  const walker = p.look("walker", "▪", "accent");
  const clean = p.grid();
  for (let c = 0; c < cols; c++) clean.put(c, 0, c % 2 === 0 ? dark : light);
  p.add(clean);
  p.still();
  for (let c = 1; c < cols; c += 2) {
    const g = clean.clone();
    g.put(c, 0, walker);
    p.add(g);
  }
  return p;
}

export function footerTiming(): Piece {
  const cols = 154;
  const p = new Piece({
    name: "footer-timing",
    depicts:
      "The footer's line: a three-module run at each end, a timing pattern between them and three alignment marks drifting along it one cell every four seconds, all at quiet ink.",
    cols,
    rows: 1,
    cellW: 8,
    cellH: 24,
    step: 4000,
    loop: true,
    pages: PAGES,
  });
  const dark = p.look("dark", "▪", "divider", 0.3);
  const light = p.look("light", "▪", "backdrop", 0.12);
  const mark = p.look("mark", "◘", "divider", 0.3);
  const run = 3;
  const span = cols - (run + 1) * 2; // between the runs and their separators
  const period = Math.round(span / 3);
  for (let k = 0; k < period; k++) {
    const g = p.grid();
    for (let i = 0; i < run; i++) {
      g.put(i, 0, dark);
      g.put(cols - 1 - i, 0, dark);
    }
    for (let c = run + 1; c < cols - run - 1; c++)
      g.put(c, 0, c % 2 === 0 ? dark : light);
    for (let m = 0; m < 3; m++) {
      const at = run + 1 + ((m * period + k) % span);
      g.put(at, 0, mark);
    }
    p.add(g);
    if (k === 0) p.still();
  }
  return p;
}

export function changelogLadder(): Piece {
  const cols = 154;
  const p = new Piece({
    name: "changelog-ladder",
    depicts:
      "A version ladder: a quiet timing line with three alignment marks (the latest three versions, labelled by the page) and a tick under each; the newest mark pulses once in the accent when the page opens.",
    cols,
    rows: 2,
    cellW: 8,
    cellH: 16,
    step: 400,
    loop: false,
    pages: ["changelog"],
  });
  const dark = p.look("dark", "▪", "divider", 0.3);
  const light = p.look("light", "▪", "backdrop", 0.12);
  const mark = p.look("mark", "◘", "divider", 0.3);
  const lit = p.look("lit", "◉", "accent");
  const tick = p.look("tick", "│", "backdrop");
  const marks = [38, 77, 116];
  const draw = (pulse: boolean) => {
    const g = p.grid();
    for (let c = 0; c < cols; c++) g.put(c, 0, c % 2 === 0 ? dark : light);
    marks.forEach((at, i) => {
      g.put(at, 0, pulse && i === marks.length - 1 ? lit : mark);
      g.put(at, 1, tick);
    });
    p.add(g);
  };
  draw(false);
  draw(true);
  draw(false);
  p.still();
  return p;
}
