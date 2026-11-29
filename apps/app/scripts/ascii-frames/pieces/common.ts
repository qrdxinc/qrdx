// What every piece shares: the ink levels (the owner's rule: 12–18 % for a
// backdrop, more only for the object being shown, the accent for the one
// live mark) and the looks a piece registers for modules, marks and lines.

import type { Piece } from "../render";
import type { BoxLooks, HalfLooks, ModuleLooks } from "../shapes";

export const INK = {
  /** A backdrop under content. */
  backdrop: 0.16,
  /** An ornament beside content. */
  ornament: 0.18,
  /** The thing a page is about (the 404 code). */
  object: 0.9,
  /** A finder eye, a touch above the body so the code reads. */
  eye: 0.22,
  dot: 0.08,
  pending: 0.12,
  line: 0.14,
  label: 0.2,
  accent: 0.85,
} as const;

/** Module looks for a half-block grid (two modules per 8 × 16 cell). */
export function halfLooks(
  p: Piece,
  key: string,
  ink: number,
  dot: number = INK.dot,
  pending: number = INK.pending,
): ModuleLooks & HalfLooks {
  return {
    full: p.look(`${key}-full`, "█", ink),
    top: p.look(`${key}-top`, "▀", ink),
    bottom: p.look(`${key}-bottom`, "▄", ink),
    light: dot > 0 ? p.look(`${key}-dot`, "·", dot) : 0,
    pending: p.look(`${key}-pending`, "░", pending),
  };
}

/** Module looks for a square grid (one module per cell), with `ch` as the module. */
export function squareLooks(
  p: Piece,
  key: string,
  ink: number,
  ch = "█",
  dot = 0,
  pending: number = INK.pending,
): ModuleLooks {
  return {
    full: p.look(`${key}-${ch}`, ch, ink),
    light: dot > 0 ? p.look(`${key}-dot`, "·", dot) : 0,
    pending: p.look(`${key}-pending`, "░", pending),
  };
}

/** A solid box outline. */
export function solidBox(
  p: Piece,
  key: string,
  ink: number = INK.line,
): BoxLooks {
  return {
    h: p.look(`${key}-h`, "─", ink),
    v: p.look(`${key}-v`, "│", ink),
    tl: p.look(`${key}-tl`, "┌", ink),
    tr: p.look(`${key}-tr`, "┐", ink),
    bl: p.look(`${key}-bl`, "└", ink),
    br: p.look(`${key}-br`, "┘", ink),
  };
}

/** A dashed cut line with corners: a sticker's edge. */
export function dashedBox(
  p: Piece,
  key: string,
  ink: number = INK.line,
): BoxLooks {
  return {
    h: p.look(`${key}-h`, "╌", ink),
    v: p.look(`${key}-v`, "╎", ink),
    tl: p.look(`${key}-tl`, "┌", ink),
    tr: p.look(`${key}-tr`, "┐", ink),
    bl: p.look(`${key}-bl`, "└", ink),
    br: p.look(`${key}-br`, "┘", ink),
  };
}
