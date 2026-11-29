// 6.2 and 6.6 and the changelog ladder: one-row timing patterns. The strip
// walker (a wrong module walking along a strip's timing pattern), the
// footer line (a timing pattern with three alignment marks drifting along
// it between two finder rows) and the changelog ladder (marks for the
// latest three versions, the newest pulsing once).

import { Piece } from "../render";

export function stripTiming(): Piece {
  const cols = 16;
  const p = new Piece({
    name: "strip-timing",
    depicts:
      "A strip's timing pattern (alternating modules) with one wrong module walking along it every six seconds, as if a scanner were reading the strip.",
    cols,
    rows: 1,
    cellW: 7,
    cellH: 7,
    step: 6000,
    loop: true,
    pages: [
      "home",
      "pricing",
      "product",
      "use-case",
      "blog",
      "changelog",
      "tools",
    ],
  });
  const dark = p.look("dark", "▪", 0.45);
  const light = p.look("light", "▪", 0.1);
  const walker = p.look("walker", "▪", 0.85, true);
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
      "The footer's line: a finder row at each end, a timing pattern between them and three alignment marks drifting along it one cell every four seconds.",
    cols,
    rows: 1,
    cellW: 8,
    cellH: 24,
    step: 4000,
    loop: true,
    pages: [
      "home",
      "pricing",
      "product",
      "use-case",
      "blog",
      "changelog",
      "tools",
    ],
  });
  const dark = p.look("dark", "▪", 0.4);
  const light = p.look("light", "▪", 0.1);
  const mark = p.look("mark", "◘", 0.5);
  const finder = [1, 0, 1, 1, 1, 0, 1];
  const span = cols - 16; // between the finders and their separators
  const period = Math.round(span / 3);
  for (let k = 0; k < period; k++) {
    const g = p.grid();
    for (let i = 0; i < 7; i++) {
      g.put(i, 0, finder[i] ? dark : light);
      g.put(cols - 7 + i, 0, finder[i] ? dark : light);
    }
    for (let c = 8; c < cols - 8; c++) g.put(c, 0, c % 2 === 0 ? dark : light);
    for (let m = 0; m < 3; m++) {
      const at = 8 + ((m * period + k) % span);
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
      "A version ladder: a timing line with three alignment marks (the latest three versions, labelled by the page) and a tick under each; the newest mark pulses once when the page opens.",
    cols,
    rows: 2,
    cellW: 8,
    cellH: 16,
    step: 400,
    loop: false,
    pages: ["changelog"],
  });
  const dark = p.look("dark", "▪", 0.4);
  const light = p.look("light", "▪", 0.1);
  const mark = p.look("mark", "◘", 0.5);
  const lit = p.look("lit", "◉", 0.85, true);
  const tick = p.look("tick", "│", 0.2);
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
