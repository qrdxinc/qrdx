// What every piece shares: the looks a piece registers for modules, marks
// and lines, each with its role (render.ts: backdrop, divider, object or
// accent), so the two ink levels hold everywhere.

import type { Piece, Role } from "../render";
import type { BoxLooks, HalfLooks, ModuleLooks } from "../shapes";

/** Module looks for a half-block grid (two modules per 8 × 16 cell). */
export function halfLooks(
  p: Piece,
  key: string,
  role: Role = "object",
  options: { dots?: boolean; alpha?: number } = {},
): ModuleLooks & HalfLooks {
  const dots = options.dots ?? true;
  return {
    full: p.look(`${key}-full`, "█", role, options.alpha),
    top: p.look(`${key}-top`, "▀", role, options.alpha),
    bottom: p.look(`${key}-bottom`, "▄", role, options.alpha),
    light: dots ? p.look(`${key}-dot`, "·", "backdrop") : 0,
    pending: p.look(`${key}-pending`, "░", "backdrop"),
    accent: p.look(`${key}-live`, "█", "accent"),
    accentTop: p.look(`${key}-live-top`, "▀", "accent"),
    accentBottom: p.look(`${key}-live-bottom`, "▄", "accent"),
  };
}

/** Module looks for a square grid (one module per cell), with `ch` as the module. */
export function squareLooks(
  p: Piece,
  key: string,
  role: Role = "object",
  ch = "█",
  options: { dots?: boolean; alpha?: number } = {},
): ModuleLooks {
  return {
    full: p.look(`${key}-${ch}`, ch, role, options.alpha),
    light: options.dots ? p.look(`${key}-dot`, "·", "backdrop") : 0,
    pending: p.look(`${key}-pending`, "░", "backdrop"),
    accent: p.look(`${key}-live`, ch, "accent"),
  };
}

/** A solid box outline. */
export function solidBox(
  p: Piece,
  key: string,
  role: Role = "backdrop",
  alpha?: number,
): BoxLooks {
  return {
    h: p.look(`${key}-h`, "─", role, alpha),
    v: p.look(`${key}-v`, "│", role, alpha),
    tl: p.look(`${key}-tl`, "┌", role, alpha),
    tr: p.look(`${key}-tr`, "┐", role, alpha),
    bl: p.look(`${key}-bl`, "└", role, alpha),
    br: p.look(`${key}-br`, "┘", role, alpha),
  };
}

/** A dashed cut line with corners: a sticker's edge. */
export function dashedBox(
  p: Piece,
  key: string,
  role: Role = "backdrop",
  alpha?: number,
): BoxLooks {
  return {
    h: p.look(`${key}-h`, "╌", role, alpha),
    v: p.look(`${key}-v`, "╎", role, alpha),
    tl: p.look(`${key}-tl`, "┌", role, alpha),
    tr: p.look(`${key}-tr`, "┐", role, alpha),
    bl: p.look(`${key}-bl`, "└", role, alpha),
    br: p.look(`${key}-br`, "┘", role, alpha),
  };
}
