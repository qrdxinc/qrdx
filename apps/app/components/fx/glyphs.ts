// A glyph atlas: every character drawn once into an offscreen canvas, so a
// frame blits glyphs with drawImage instead of calling fillText per cell.
// Blocks, modules, marks and lines are painted as shapes rather than taken
// from the font, so they tile without gaps, join across cells and look the
// same whatever monospace font the machine has.

import { type RGB, rgba } from "./engine";

/** Light to dense. Index 0 is blank. */
export const RAMP = " .:-=+*#%@";
/** Half blocks for QR modules, painted as rects so they tile without gaps. */
export const BLOCKS = " ▀▄█";
/**
 * The glyphs the frame sets (frames.ts) add: modules and marks on one line
 * (▪ dark, ▫ light, ◘ an alignment mark, ◉ the same lit), module shapes
 * (■ rounded, ● dot, ◆ a logo mark), a light module ·, an unresolved one ░,
 * rules and corners, a dashed cut line, a scan line ═, a caret ▌, an arrow
 * ▸ and a tick ✓.
 */
export const SHAPES = "▪▫◘◉■●◆·░─│┌┐└┘╌╎═▌▸✓";

export interface Atlas {
  canvas: HTMLCanvasElement;
  /** Cell size in device px. */
  cw: number;
  ch: number;
  index: Map<string, number>;
}

export function monoFamily(el: Element): string {
  const probe = document.createElement("span");
  probe.className = "font-mono";
  probe.style.position = "absolute";
  probe.style.visibility = "hidden";
  el.appendChild(probe);
  const family = getComputedStyle(probe).fontFamily || "monospace";
  probe.remove();
  return family;
}

/**
 * Paints one of SHAPES into the cell at `x`; returns false for a glyph the
 * font draws instead.
 */
function paintShape(
  ctx: CanvasRenderingContext2D,
  c: string,
  x: number,
  cw: number,
  ch: number,
): boolean {
  const t = Math.max(1, Math.round(cw / 8)); // one CSS px at the usual cell
  const mx = x + cw / 2;
  const my = ch / 2;
  const square = (side: number) => {
    const s = Math.round(side);
    ctx.fillRect(Math.round(mx - s / 2), Math.round(my - s / 2), s, s);
  };
  const ring = (side: number, stroke: number) => {
    const s = Math.round(side);
    const x0 = Math.round(mx - s / 2);
    const y0 = Math.round(my - s / 2);
    ctx.fillRect(x0, y0, s, stroke);
    ctx.fillRect(x0, y0 + s - stroke, s, stroke);
    ctx.fillRect(x0, y0, stroke, s);
    ctx.fillRect(x0 + s - stroke, y0, stroke, s);
  };
  const hline = (x0: number, x1: number, thick = t) =>
    ctx.fillRect(x0, Math.round(my - thick / 2), x1 - x0, thick);
  const vline = (y0: number, y1: number, thick = t) =>
    ctx.fillRect(Math.round(mx - thick / 2), y0, thick, y1 - y0);
  const mod = Math.min(cw, ch);
  switch (c) {
    case "▪":
      square(mod * 0.62);
      return true;
    case "▫":
      ring(mod * 0.62, t);
      return true;
    case "◘":
      ring(mod * 0.95, t);
      square(mod * 0.3);
      return true;
    case "◉":
      ring(mod * 0.95, t);
      square(mod * 0.55);
      return true;
    case "■": {
      const s = Math.round(mod * 0.92);
      ctx.beginPath();
      ctx.roundRect(mx - s / 2, my - s / 2, s, s, s * 0.32);
      ctx.fill();
      return true;
    }
    case "●":
      ctx.beginPath();
      ctx.arc(mx, my, mod * 0.42, 0, Math.PI * 2);
      ctx.fill();
      return true;
    case "◆": {
      const r = mod * 0.46;
      ctx.beginPath();
      ctx.moveTo(mx, my - r);
      ctx.lineTo(mx + r, my);
      ctx.lineTo(mx, my + r);
      ctx.lineTo(mx - r, my);
      ctx.closePath();
      ctx.fill();
      return true;
    }
    case "·":
      square(t * 1.5);
      return true;
    case "░": {
      // A light stipple: four specks on a half-cell grid.
      const d = Math.max(1, Math.round(t * 0.9));
      for (const fx of [0.28, 0.72]) {
        for (const fy of [0.28, 0.72]) {
          ctx.fillRect(
            Math.round(x + cw * fx - d / 2),
            Math.round(ch * fy - d / 2),
            d,
            d,
          );
        }
      }
      return true;
    }
    case "─":
      hline(x, x + cw);
      return true;
    case "│":
      vline(0, ch);
      return true;
    case "┌":
      hline(Math.round(mx - t / 2), x + cw);
      vline(Math.round(my - t / 2), ch);
      return true;
    case "┐":
      hline(x, Math.round(mx + t / 2));
      vline(Math.round(my - t / 2), ch);
      return true;
    case "└":
      hline(Math.round(mx - t / 2), x + cw);
      vline(0, Math.round(my + t / 2));
      return true;
    case "┘":
      hline(x, Math.round(mx + t / 2));
      vline(0, Math.round(my + t / 2));
      return true;
    case "╌":
      hline(x + Math.round(cw * 0.08), x + Math.round(cw * 0.42));
      hline(x + Math.round(cw * 0.58), x + Math.round(cw * 0.92));
      return true;
    case "╎":
      vline(Math.round(ch * 0.08), Math.round(ch * 0.42));
      vline(Math.round(ch * 0.58), Math.round(ch * 0.92));
      return true;
    case "═":
      hline(x, x + cw, t * 2);
      return true;
    case "▌":
      ctx.fillRect(
        x + Math.round(cw * 0.3),
        Math.round(ch * 0.1),
        t * 2,
        Math.round(ch * 0.8),
      );
      return true;
    case "▸": {
      const w = mod * 0.5;
      const h = mod * 0.6;
      ctx.beginPath();
      ctx.moveTo(mx - w / 2, my - h / 2);
      ctx.lineTo(mx + w / 2, my);
      ctx.lineTo(mx - w / 2, my + h / 2);
      ctx.closePath();
      ctx.fill();
      return true;
    }
    case "✓": {
      ctx.lineWidth = t * 1.5;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(x + cw * 0.18, my + mod * 0.05);
      ctx.lineTo(x + cw * 0.42, my + mod * 0.3);
      ctx.lineTo(x + cw * 0.84, my - mod * 0.32);
      ctx.stroke();
      return true;
    }
    default:
      return false;
  }
}

export function buildAtlas(
  chars: string,
  cw: number,
  ch: number,
  family: string,
  color: RGB,
): Atlas {
  const list = Array.from(new Set(Array.from(chars)));
  const canvas = document.createElement("canvas");
  canvas.width = cw * list.length;
  canvas.height = ch;
  const ctx = canvas.getContext("2d");
  const index = new Map<string, number>();
  if (!ctx) return { canvas, cw, ch, index };
  ctx.fillStyle = rgba(color, 1);
  ctx.strokeStyle = rgba(color, 1);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `500 ${Math.round(cw / 0.62)}px ${family}`;
  list.forEach((c, i) => {
    index.set(c, i);
    const x = i * cw;
    const half = Math.round(ch / 2);
    if (c === "▀") ctx.fillRect(x, 0, cw, half);
    else if (c === "▄") ctx.fillRect(x, half, cw, ch - half);
    else if (c === "█") ctx.fillRect(x, 0, cw, ch);
    else if (c === " ") return;
    else if (!paintShape(ctx, c, x, cw, ch))
      ctx.fillText(c, x + cw / 2, ch / 2 + 0.5);
  });
  return { canvas, cw, ch, index };
}
