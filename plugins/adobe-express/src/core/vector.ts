// The code as vector shapes Adobe Express can draw: the SVG qrdx renders,
// flattened into filled paths in the code's own pixel coordinates, one path
// per color (per run of shapes that share one, when colors are layered over
// each other, so the paint order holds). Adobe Express's document API
// makes a path from SVG path data (`editor.createPath`) and fills it with a
// solid color only (no gradients, images, text, clips, masks or filters), so
// anything else in the SVG makes `svgToVector` refuse, and the add-on inserts
// a PNG instead. Pure string work: no DOM, so the tests run it under Node.

export interface RGBA {
  /** 0 to 1, as Adobe Express's `Color` takes them */
  red: number;
  green: number;
  blue: number;
  alpha: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

type FillRuleName = "nonzero" | "evenodd";

export interface VectorLayer {
  /**
   * Absolute SVG path data (M, L, C and Z only), to fill with the nonzero
   * rule: every contour is wound so that the nonzero rule paints exactly
   * what the SVG painted, whatever fill rule each shape had there.
   */
  d: string;
  color: RGBA;
  /** The tight bounds of the drawn shape, in the code's coordinates */
  bounds: Rect;
}

export interface VectorArt {
  width: number;
  height: number;
  layers: VectorLayer[];
}

export type VectorRefusal = "gradient" | "image" | "text" | "effect";

export type VectorResult =
  | { ok: true; art: VectorArt }
  | {
      ok: false;
      refusal: VectorRefusal;
      /** What in the SVG made it refuse, for the console and the tests */
      detail: string;
    };

/** Why a design goes in as a PNG, for the panel to say. */
export const REFUSAL_MESSAGES: Record<VectorRefusal, string> = {
  gradient:
    "It has a gradient, and shapes in Adobe Express take solid colors only.",
  image: "It has a logo or an image.",
  text: "Its frame has text.",
  effect: "It uses an effect that shapes in Adobe Express can't draw.",
};

// ── Markup ──────────────────────────────────────────────────────────────────

interface Element {
  name: string;
  attrs: Record<string, string>;
  children: Element[];
  /** Non-blank text directly inside the element */
  hasText: boolean;
}

class Refused extends Error {
  readonly refusal: VectorRefusal;

  constructor(refusal: VectorRefusal, detail: string) {
    super(detail);
    this.refusal = refusal;
  }
}

const refuse = (refusal: VectorRefusal, detail: string): never => {
  throw new Refused(refusal, detail);
};

const TOKEN =
  /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>|<!\[CDATA\[[\s\S]*?\]\]>|<\/([A-Za-z][\w:.-]*)\s*>|<([A-Za-z][\w:.-]*)((?:\s+[A-Za-z_:][\w:.-]*\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)|</g;
const ATTRIBUTE = /([A-Za-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;

function decodeEntities(value: string): string {
  return value.replace(
    /&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi,
    (_match, entity: string) => {
      const lower = entity.toLowerCase();
      if (lower === "amp") return "&";
      if (lower === "lt") return "<";
      if (lower === "gt") return ">";
      if (lower === "quot") return '"';
      if (lower === "apos") return "'";
      const code = lower.startsWith("#x")
        ? Number.parseInt(lower.slice(2), 16)
        : Number.parseInt(lower.slice(1), 10);
      return String.fromCodePoint(code);
    }
  );
}

function parseMarkup(markup: string): Element {
  const root: Element = {
    name: "#root",
    attrs: {},
    children: [],
    hasText: false,
  };
  const stack: Element[] = [root];
  for (const match of markup.matchAll(TOKEN)) {
    const [token, closing, opening, rawAttrs, selfClosing, text] = match;
    const current = stack.at(-1) as Element;
    if (text !== undefined) {
      if (text.trim()) current.hasText = true;
      continue;
    }
    if (closing !== undefined) {
      if (stack.length < 2 || current.name !== closing) {
        refuse("effect", `unbalanced </${closing}>`);
      }
      stack.pop();
      continue;
    }
    if (opening === undefined) {
      if (token.startsWith("<![CDATA[")) refuse("effect", "CDATA section");
      if (token === "<") refuse("effect", "stray <");
      continue; // a comment, a processing instruction or a doctype
    }
    const attrs: Record<string, string> = {};
    for (const [, name, double, single] of (rawAttrs ?? "").matchAll(
      ATTRIBUTE
    )) {
      attrs[name as string] = decodeEntities(double ?? single ?? "");
    }
    const element: Element = {
      name: opening,
      attrs,
      children: [],
      hasText: false,
    };
    current.children.push(element);
    if (!selfClosing) stack.push(element);
  }
  if (stack.length !== 1) refuse("effect", "unclosed element");
  const [svg, ...rest] = root.children;
  if (svg?.name !== "svg" || rest.length > 0) {
    refuse("effect", "not a single <svg> element");
  }
  return svg as Element;
}

// ── Numbers, colors and transforms ─────────────────────────────────────────

type Matrix = [number, number, number, number, number, number];

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

function multiply(m: Matrix, n: Matrix): Matrix {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

function apply(m: Matrix, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

const NUMBER = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?$/;

/** A length attribute in user units ("12", "12.5", "12px"); refuses percentages and other units. */
function length(value: string | undefined, fallback: number): number {
  if (value === undefined) return fallback;
  const text = value.trim().replace(/px$/i, "");
  if (!NUMBER.test(text)) refuse("effect", `length "${value}"`);
  return Number(text);
}

function numberList(text: string): number[] {
  const parts = text
    .trim()
    .split(/[\s,]+/)
    .filter(Boolean);
  return parts.map((part) => {
    if (!NUMBER.test(part)) refuse("effect", `number "${part}"`);
    return Number(part);
  });
}

const DEG = Math.PI / 180;

function parseTransform(value: string | undefined): Matrix {
  if (value === undefined || !value.trim()) return IDENTITY;
  let matrix = IDENTITY;
  const ITEM = /\s*([a-zA-Z]+)\s*\(([^)]*)\)\s*,?/y;
  let rest = value.trim();
  while (rest) {
    ITEM.lastIndex = 0;
    const match = ITEM.exec(rest);
    if (!match) refuse("effect", `transform "${value}"`);
    const [whole, name, rawArgs] = match as RegExpExecArray;
    const args = numberList(rawArgs as string);
    let step: Matrix | null = null;
    if (name === "matrix" && args.length === 6) step = args as Matrix;
    else if (name === "translate" && (args.length === 1 || args.length === 2)) {
      step = [1, 0, 0, 1, args[0] as number, args[1] ?? 0];
    } else if (name === "scale" && (args.length === 1 || args.length === 2)) {
      step = [args[0] as number, 0, 0, args[1] ?? (args[0] as number), 0, 0];
    } else if (name === "rotate" && (args.length === 1 || args.length === 3)) {
      const a = (args[0] as number) * DEG;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const cx = args[1] ?? 0;
      const cy = args[2] ?? 0;
      step = [
        cos,
        sin,
        -sin,
        cos,
        cx - cos * cx + sin * cy,
        cy - sin * cx - cos * cy,
      ];
    } else if (name === "skewX" && args.length === 1) {
      step = [1, 0, Math.tan((args[0] as number) * DEG), 1, 0, 0];
    } else if (name === "skewY" && args.length === 1) {
      step = [1, Math.tan((args[0] as number) * DEG), 0, 1, 0, 0];
    }
    if (!step) refuse("effect", `transform "${value}"`);
    matrix = multiply(matrix, step as Matrix);
    rest = rest.slice(whole.length).trim();
  }
  return matrix;
}

/** CSS's basic named colors; anything rarer makes the add-on insert a PNG. */
const NAMED_COLORS: Record<string, string> = {
  black: "#000000",
  white: "#ffffff",
  silver: "#c0c0c0",
  gray: "#808080",
  grey: "#808080",
  maroon: "#800000",
  red: "#ff0000",
  purple: "#800080",
  fuchsia: "#ff00ff",
  magenta: "#ff00ff",
  green: "#008000",
  lime: "#00ff00",
  olive: "#808000",
  yellow: "#ffff00",
  navy: "#000080",
  blue: "#0000ff",
  teal: "#008080",
  aqua: "#00ffff",
  cyan: "#00ffff",
  orange: "#ffa500",
};

function channel(text: string, scale: number): number {
  const value = text.trim();
  if (value.endsWith("%")) {
    const number = value.slice(0, -1);
    if (!NUMBER.test(number)) refuse("effect", `color channel "${text}"`);
    return Math.min(1, Math.max(0, Number(number) / 100));
  }
  if (!NUMBER.test(value)) refuse("effect", `color channel "${text}"`);
  return Math.min(1, Math.max(0, Number(value) / scale));
}

/** A CSS color as 0–1 channels, or null for "none" and "transparent". */
export function parseColor(raw: string): RGBA | null {
  const value = raw.trim().toLowerCase();
  if (value === "none" || value === "transparent") return null;
  const hex = NAMED_COLORS[value] ?? value;
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])([0-9a-f])?$/.exec(hex);
  if (short) {
    const [, r, g, b, a = "f"] = short;
    return {
      red: Number.parseInt(`${r}${r}`, 16) / 255,
      green: Number.parseInt(`${g}${g}`, 16) / 255,
      blue: Number.parseInt(`${b}${b}`, 16) / 255,
      alpha: Number.parseInt(`${a}${a}`, 16) / 255,
    };
  }
  const long = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})?$/.exec(
    hex
  );
  if (long) {
    const [, r, g, b, a = "ff"] = long;
    return {
      red: Number.parseInt(r as string, 16) / 255,
      green: Number.parseInt(g as string, 16) / 255,
      blue: Number.parseInt(b as string, 16) / 255,
      alpha: Number.parseInt(a, 16) / 255,
    };
  }
  const functional = /^rgba?\(([^)]*)\)$/.exec(value);
  if (functional) {
    const body = (functional[1] as string).trim();
    const [rgbPart, slashAlpha] = body.split("/");
    const parts = (rgbPart as string).split(/[\s,]+/).filter(Boolean);
    const alphaText =
      slashAlpha?.trim() ?? (parts.length === 4 ? parts[3] : undefined);
    if (parts.length < 3 || parts.length > 4) {
      refuse("effect", `color "${raw}"`);
    }
    return {
      red: channel(parts[0] as string, 255),
      green: channel(parts[1] as string, 255),
      blue: channel(parts[2] as string, 255),
      alpha: alphaText === undefined ? 1 : channel(alphaText, 1),
    };
  }
  return refuse("effect", `color "${raw}"`);
}

// ── Geometry ───────────────────────────────────────────────────────────────

type Point = [number, number];
type Segment =
  | { kind: "M"; to: Point }
  | { kind: "L"; to: Point }
  | { kind: "C"; c1: Point; c2: Point; to: Point }
  | { kind: "Z" };

/** Cubic Bézier handle length for a quarter circle. */
const KAPPA = 0.552_284_749_830_793_6;

function ellipseSegments(cx: number, cy: number, rx: number, ry: number) {
  const kx = rx * KAPPA;
  const ky = ry * KAPPA;
  const segments: Segment[] = [
    { kind: "M", to: [cx + rx, cy] },
    {
      kind: "C",
      c1: [cx + rx, cy + ky],
      c2: [cx + kx, cy + ry],
      to: [cx, cy + ry],
    },
    {
      kind: "C",
      c1: [cx - kx, cy + ry],
      c2: [cx - rx, cy + ky],
      to: [cx - rx, cy],
    },
    {
      kind: "C",
      c1: [cx - rx, cy - ky],
      c2: [cx - kx, cy - ry],
      to: [cx, cy - ry],
    },
    {
      kind: "C",
      c1: [cx + kx, cy - ry],
      c2: [cx + rx, cy - ky],
      to: [cx + rx, cy],
    },
    { kind: "Z" },
  ];
  return segments;
}

function rectSegments(
  x: number,
  y: number,
  w: number,
  h: number,
  rxIn: number,
  ryIn: number
): Segment[] {
  const rx = Math.min(rxIn, w / 2);
  const ry = Math.min(ryIn, h / 2);
  if (rx <= 0 || ry <= 0) {
    return [
      { kind: "M", to: [x, y] },
      { kind: "L", to: [x + w, y] },
      { kind: "L", to: [x + w, y + h] },
      { kind: "L", to: [x, y + h] },
      { kind: "Z" },
    ];
  }
  const kx = rx * KAPPA;
  const ky = ry * KAPPA;
  const right = x + w;
  const bottom = y + h;
  return [
    { kind: "M", to: [x + rx, y] },
    { kind: "L", to: [right - rx, y] },
    {
      kind: "C",
      c1: [right - rx + kx, y],
      c2: [right, y + ry - ky],
      to: [right, y + ry],
    },
    { kind: "L", to: [right, bottom - ry] },
    {
      kind: "C",
      c1: [right, bottom - ry + ky],
      c2: [right - rx + kx, bottom],
      to: [right - rx, bottom],
    },
    { kind: "L", to: [x + rx, bottom] },
    {
      kind: "C",
      c1: [x + rx - kx, bottom],
      c2: [x, bottom - ry + ky],
      to: [x, bottom - ry],
    },
    { kind: "L", to: [x, y + ry] },
    { kind: "C", c1: [x, y + ry - ky], c2: [x + rx - kx, y], to: [x + rx, y] },
    { kind: "Z" },
  ];
}

/** SVG arc (endpoint form) as cubic Béziers, per SVG 1.1 appendix F.6. */
function arcSegments(
  from: Point,
  rxIn: number,
  ryIn: number,
  angle: number,
  largeArc: boolean,
  sweep: boolean,
  to: Point
): Segment[] {
  const [x1, y1] = from;
  const [x2, y2] = to;
  if (x1 === x2 && y1 === y2) return [];
  let rx = Math.abs(rxIn);
  let ry = Math.abs(ryIn);
  if (rx === 0 || ry === 0) return [{ kind: "L", to }];
  const phi = angle * DEG;
  const cos = Math.cos(phi);
  const sin = Math.sin(phi);
  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const x1p = cos * dx + sin * dy;
  const y1p = -sin * dx + cos * dy;
  const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lambda > 1) {
    const scale = Math.sqrt(lambda);
    rx *= scale;
    ry *= scale;
  }
  const numerator =
    rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  const denominator = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  let factor = Math.sqrt(Math.max(0, numerator / denominator));
  if (largeArc === sweep) factor = -factor;
  const cxp = (factor * rx * y1p) / ry;
  const cyp = (-factor * ry * x1p) / rx;
  const cx = cos * cxp - sin * cyp + (x1 + x2) / 2;
  const cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
  const vectorAngle = (ux: number, uy: number, vx: number, vy: number) => {
    const sign = ux * vy - uy * vx < 0 ? -1 : 1;
    const dot = ux * vx + uy * vy;
    const lengths = Math.hypot(ux, uy) * Math.hypot(vx, vy);
    return sign * Math.acos(Math.min(1, Math.max(-1, dot / lengths)));
  };
  const theta1 = vectorAngle(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let delta = vectorAngle(
    (x1p - cxp) / rx,
    (y1p - cyp) / ry,
    (-x1p - cxp) / rx,
    (-y1p - cyp) / ry
  );
  if (!sweep && delta > 0) delta -= 2 * Math.PI;
  if (sweep && delta < 0) delta += 2 * Math.PI;
  const count = Math.max(1, Math.ceil(Math.abs(delta) / (Math.PI / 2) - 1e-9));
  const step = delta / count;
  const handle = (4 / 3) * Math.tan(step / 4);
  const point = (t: number): Point => [
    cx + rx * cos * Math.cos(t) - ry * sin * Math.sin(t),
    cy + rx * sin * Math.cos(t) + ry * cos * Math.sin(t),
  ];
  const derivative = (t: number): Point => [
    -rx * cos * Math.sin(t) - ry * sin * Math.cos(t),
    -rx * sin * Math.sin(t) + ry * cos * Math.cos(t),
  ];
  const segments: Segment[] = [];
  let t = theta1;
  for (let i = 0; i < count; i++) {
    const next = t + step;
    const [p0x, p0y] = point(t);
    const [d0x, d0y] = derivative(t);
    const [p1x, p1y] = i === count - 1 ? to : point(next);
    const [d1x, d1y] = derivative(next);
    segments.push({
      kind: "C",
      c1: [p0x + handle * d0x, p0y + handle * d0y],
      c2: [p1x - handle * d1x, p1y - handle * d1y],
      to: [p1x, p1y],
    });
    t = next;
  }
  return segments;
}

/** Reads SVG path data, every command and its short forms, as absolute segments. */
function pathSegments(d: string): Segment[] {
  const segments: Segment[] = [];
  let i = 0;
  const skip = () => {
    while (i < d.length && /[\s,]/.test(d[i] as string)) i++;
  };
  const NUM = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/y;
  const readNumber = (): number => {
    skip();
    NUM.lastIndex = i;
    const match = NUM.exec(d);
    if (!match) refuse("effect", `path data near "${d.slice(i, i + 12)}"`);
    i = NUM.lastIndex;
    return Number((match as RegExpExecArray)[0]);
  };
  const readFlag = (): boolean => {
    skip();
    const char = d[i];
    if (char !== "0" && char !== "1") refuse("effect", "arc flag");
    i++;
    return char === "1";
  };
  const hasNumber = () => {
    skip();
    return i < d.length && /[-+.\d]/.test(d[i] as string);
  };

  let current: Point = [0, 0];
  let start: Point = [0, 0];
  let lastCubic: Point | null = null;
  let lastQuad: Point | null = null;
  let command = "";
  /** A coordinate pair, relative to the current point when `relative` */
  const readPoint = (relative: boolean): Point => {
    const x = readNumber();
    const y = readNumber();
    return relative ? [current[0] + x, current[1] + y] : [x, y];
  };
  skip();
  if (i < d.length && !/[Mm]/.test(d[i] as string)) {
    refuse("effect", "path data that doesn't start with M");
  }
  while (true) {
    skip();
    if (i >= d.length) break;
    const char = d[i] as string;
    if (/[MmLlHhVvCcSsQqTtAaZz]/.test(char)) {
      command = char;
      i++;
    } else if (!(command && hasNumber())) {
      refuse("effect", `path data near "${d.slice(i, i + 12)}"`);
    } else if (command === "M") {
      command = "L";
    } else if (command === "m") {
      command = "l";
    } else if (command === "Z" || command === "z") {
      refuse("effect", "numbers after Z");
    }
    const relative = command === command.toLowerCase();
    let nextCubic: Point | null = null;
    let nextQuad: Point | null = null;
    switch (command.toUpperCase()) {
      case "M": {
        current = readPoint(relative);
        start = current;
        segments.push({ kind: "M", to: current });
        break;
      }
      case "L": {
        current = readPoint(relative);
        segments.push({ kind: "L", to: current });
        break;
      }
      case "H": {
        current = [(relative ? current[0] : 0) + readNumber(), current[1]];
        segments.push({ kind: "L", to: current });
        break;
      }
      case "V": {
        current = [current[0], (relative ? current[1] : 0) + readNumber()];
        segments.push({ kind: "L", to: current });
        break;
      }
      case "C": {
        const c1 = readPoint(relative);
        const c2 = readPoint(relative);
        const to = readPoint(relative);
        segments.push({ kind: "C", c1, c2, to });
        nextCubic = c2;
        current = to;
        break;
      }
      case "S": {
        const c1: Point = lastCubic
          ? [2 * current[0] - lastCubic[0], 2 * current[1] - lastCubic[1]]
          : current;
        const c2 = readPoint(relative);
        const to = readPoint(relative);
        segments.push({ kind: "C", c1, c2, to });
        nextCubic = c2;
        current = to;
        break;
      }
      case "Q":
      case "T": {
        const q: Point =
          command.toUpperCase() === "Q"
            ? readPoint(relative)
            : lastQuad
              ? [2 * current[0] - lastQuad[0], 2 * current[1] - lastQuad[1]]
              : current;
        const to = readPoint(relative);
        segments.push({
          kind: "C",
          c1: [
            current[0] + (2 / 3) * (q[0] - current[0]),
            current[1] + (2 / 3) * (q[1] - current[1]),
          ],
          c2: [
            to[0] + (2 / 3) * (q[0] - to[0]),
            to[1] + (2 / 3) * (q[1] - to[1]),
          ],
          to,
        });
        nextQuad = q;
        current = to;
        break;
      }
      case "A": {
        const rx = readNumber();
        const ry = readNumber();
        const rotation = readNumber();
        const large = readFlag();
        const sweep = readFlag();
        const to = readPoint(relative);
        segments.push(
          ...arcSegments(current, rx, ry, rotation, large, sweep, to)
        );
        current = to;
        break;
      }
      case "Z": {
        segments.push({ kind: "Z" });
        current = start;
        break;
      }
      default:
        refuse("effect", `path command ${command}`);
    }
    lastCubic = nextCubic;
    lastQuad = nextQuad;
  }
  return segments;
}

function polygonSegments(points: string, close: boolean): Segment[] {
  const numbers = numberList(points);
  if (numbers.length < 4 || numbers.length % 2 !== 0) return [];
  const segments: Segment[] = [];
  for (let k = 0; k < numbers.length; k += 2) {
    segments.push({
      kind: k === 0 ? "M" : "L",
      to: [numbers[k] as number, numbers[k + 1] as number],
    });
  }
  // A filled polyline paints as if closed.
  if (close || segments.length > 2) segments.push({ kind: "Z" });
  return segments;
}

function transformSegments(segments: Segment[], m: Matrix): Segment[] {
  return segments.map((segment) => {
    if (segment.kind === "Z") return segment;
    if (segment.kind === "C") {
      return {
        kind: "C",
        c1: apply(m, ...segment.c1),
        c2: apply(m, ...segment.c2),
        to: apply(m, ...segment.to),
      };
    }
    return { kind: segment.kind, to: apply(m, ...segment.to) };
  });
}

/** Where a cubic's derivative is 0 along one axis, for t strictly inside (0, 1). */
function cubicExtrema(
  p0: number,
  p1: number,
  p2: number,
  p3: number
): number[] {
  const a = -p0 + 3 * p1 - 3 * p2 + p3;
  const b = 2 * (p0 - 2 * p1 + p2);
  const c = p1 - p0;
  const roots: number[] = [];
  if (Math.abs(a) < 1e-12) {
    if (Math.abs(b) > 1e-12) roots.push(-c / b);
  } else {
    const discriminant = b * b - 4 * a * c;
    if (discriminant >= 0) {
      const sqrt = Math.sqrt(discriminant);
      roots.push((-b + sqrt) / (2 * a), (-b - sqrt) / (2 * a));
    }
  }
  return roots.filter((t) => t > 0 && t < 1);
}

function cubicAt(p0: number, p1: number, p2: number, p3: number, t: number) {
  const u = 1 - t;
  return (
    u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3
  );
}

function segmentBounds(segments: Segment[]): Rect | null {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  const add = ([x, y]: Point) => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  };
  let current: Point = [0, 0];
  let start: Point = [0, 0];
  for (const segment of segments) {
    if (segment.kind === "Z") {
      current = start;
      continue;
    }
    if (segment.kind === "M") {
      // A move alone draws nothing; its point counts once a segment follows.
      current = segment.to;
      start = segment.to;
      continue;
    }
    add(current);
    add(segment.to);
    if (segment.kind === "C") {
      const xs = [
        current[0],
        segment.c1[0],
        segment.c2[0],
        segment.to[0],
      ] as const;
      const ys = [
        current[1],
        segment.c1[1],
        segment.c2[1],
        segment.to[1],
      ] as const;
      for (const t of cubicExtrema(...xs))
        add([cubicAt(...xs, t), cubicAt(...ys, t)]);
      for (const t of cubicExtrema(...ys))
        add([cubicAt(...xs, t), cubicAt(...ys, t)]);
    }
    current = segment.to;
  }
  if (minX > maxX) return null;
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/** A coordinate for path data: at most 3 decimals, no "-0", no exponent. */
function fmt(value: number): string {
  const rounded = Math.round(value * 1000) / 1000;
  return Object.is(rounded, -0) || rounded === 0 ? "0" : String(rounded);
}

function pathData(segments: Segment[]): string {
  const parts: string[] = [];
  for (const segment of segments) {
    if (segment.kind === "Z") parts.push("Z");
    else if (segment.kind === "C") {
      parts.push(
        `C${fmt(segment.c1[0])} ${fmt(segment.c1[1])} ${fmt(segment.c2[0])} ${fmt(segment.c2[1])} ${fmt(segment.to[0])} ${fmt(segment.to[1])}`
      );
    } else
      parts.push(`${segment.kind}${fmt(segment.to[0])} ${fmt(segment.to[1])}`);
  }
  return parts.join("");
}

// ── The walk ───────────────────────────────────────────────────────────────

/** How far (px) a shape may reach past the box it's drawn in before the add-on refuses. */
const OVERFLOW_TOLERANCE = 0.5;

interface Paint {
  matrix: Matrix;
  fill: string;
  fillRule: FillRuleName;
  stroke: string;
}

/** Elements that never draw by themselves: definitions and descriptions. */
const NON_RENDERING = new Set([
  "defs",
  "title",
  "desc",
  "metadata",
  "linearGradient",
  "radialGradient",
  "pattern",
  "clipPath",
  "mask",
  "filter",
  "symbol",
  "marker",
]);

const SHAPES = new Set([
  "rect",
  "circle",
  "ellipse",
  "path",
  "polygon",
  "polyline",
  "line",
]);

/** Attributes that change nothing about a filled shape without a stroke. */
const INERT_ATTRIBUTES = new Set([
  "id",
  "class",
  "role",
  "focusable",
  "version",
  "xmlns",
  "xmlns:xlink",
  "shape-rendering",
  "color-rendering",
  "clip-rule",
  "pathLength",
  "vector-effect",
  "stroke-width",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-miterlimit",
  "stroke-dasharray",
  "stroke-dashoffset",
  "stroke-opacity",
]);

const GEOMETRY: Record<string, readonly string[]> = {
  svg: ["width", "height", "viewBox", "preserveAspectRatio", "x", "y"],
  g: [],
  rect: ["x", "y", "width", "height", "rx", "ry"],
  circle: ["cx", "cy", "r"],
  ellipse: ["cx", "cy", "rx", "ry"],
  path: ["d"],
  polygon: ["points"],
  polyline: ["points"],
  line: ["x1", "y1", "x2", "y2"],
};

const REFERENCES = [
  "clip-path",
  "mask",
  "filter",
  "marker-start",
  "marker-mid",
  "marker-end",
];

interface Collected {
  segments: Segment[];
  color: RGBA;
  fillRule: FillRuleName;
}

function collectIds(element: Element, ids: Map<string, string>) {
  if (element.attrs.id) ids.set(element.attrs.id, element.name);
  for (const child of element.children) collectIds(child, ids);
}

function checkAttributes(element: Element) {
  const geometry = GEOMETRY[element.name] ?? [];
  for (const [name, value] of Object.entries(element.attrs)) {
    if (
      geometry.includes(name) ||
      INERT_ATTRIBUTES.has(name) ||
      name.startsWith("data-") ||
      name.startsWith("aria-") ||
      name === "fill" ||
      name === "fill-rule" ||
      name === "transform" ||
      name === "stroke" ||
      name === "display"
    ) {
      continue;
    }
    if (REFERENCES.includes(name)) {
      if (value.trim() === "none") continue;
      refuse("effect", `${name} on <${element.name}>`);
    }
    if (name === "opacity" || name === "fill-opacity") {
      if (Number(value) === 1) continue;
      refuse("effect", `${name}="${value}" on <${element.name}>`);
    }
    if (name === "visibility" && value.trim() === "visible") continue;
    if (name === "style" && !value.trim()) continue;
    refuse("effect", `${name} on <${element.name}>`);
  }
}

function resolveFill(fill: string, ids: Map<string, string>): RGBA | null {
  const value = fill.trim();
  const url = /^url\(\s*['"]?#([^'")\s]+)['"]?\s*\)/.exec(value);
  if (url) {
    const target = ids.get(url[1] as string);
    if (target === "linearGradient" || target === "radialGradient") {
      refuse("gradient", `fill="${value}"`);
    }
    refuse("effect", `fill="${value}"`);
  }
  if (value === "currentColor" || value === "context-fill") {
    refuse("effect", `fill="${value}"`);
  }
  return parseColor(value);
}

function shapeSegments(element: Element): Segment[] {
  const a = element.attrs;
  switch (element.name) {
    case "rect": {
      const w = length(a.width, 0);
      const h = length(a.height, 0);
      if (w <= 0 || h <= 0) return [];
      const rxAttr =
        a.rx === undefined || a.rx === "auto" ? undefined : length(a.rx, 0);
      const ryAttr =
        a.ry === undefined || a.ry === "auto" ? undefined : length(a.ry, 0);
      const rx = rxAttr ?? ryAttr ?? 0;
      const ry = ryAttr ?? rxAttr ?? 0;
      return rectSegments(length(a.x, 0), length(a.y, 0), w, h, rx, ry);
    }
    case "circle": {
      const r = length(a.r, 0);
      return r > 0
        ? ellipseSegments(length(a.cx, 0), length(a.cy, 0), r, r)
        : [];
    }
    case "ellipse": {
      const rx = length(a.rx, 0);
      const ry = length(a.ry, 0);
      return rx > 0 && ry > 0
        ? ellipseSegments(length(a.cx, 0), length(a.cy, 0), rx, ry)
        : [];
    }
    case "path":
      return a.d ? pathSegments(a.d) : [];
    case "polygon":
      return polygonSegments(a.points ?? "", true);
    case "polyline":
      return polygonSegments(a.points ?? "", false);
    default:
      // <line> has no area: with no stroke it draws nothing.
      return [];
  }
}

function walk(
  element: Element,
  paint: Paint,
  ids: Map<string, string>,
  out: Collected[]
) {
  const { name } = element;
  if (NON_RENDERING.has(name)) return;
  if (name === "image" || name === "feImage") refuse("image", `<${name}>`);
  if (name === "text" || name === "tspan" || name === "textPath") {
    refuse("text", `<${name}>`);
  }
  if (name !== "g" && name !== "svg" && !SHAPES.has(name)) {
    refuse("effect", `<${name}>`);
  }
  if (element.hasText) refuse("text", `text inside <${name}>`);
  checkAttributes(element);
  if (element.attrs.display?.trim() === "none") return;

  const next: Paint = {
    matrix: multiply(paint.matrix, parseTransform(element.attrs.transform)),
    fill:
      element.attrs.fill === undefined || element.attrs.fill === "inherit"
        ? paint.fill
        : element.attrs.fill,
    fillRule:
      element.attrs["fill-rule"] === "evenodd"
        ? "evenodd"
        : element.attrs["fill-rule"] === "nonzero"
          ? "nonzero"
          : paint.fillRule,
    stroke:
      element.attrs.stroke === undefined || element.attrs.stroke === "inherit"
        ? paint.stroke
        : element.attrs.stroke,
  };

  if (name === "g") {
    for (const child of element.children) walk(child, next, ids, out);
    return;
  }
  if (name === "svg") {
    walkNestedSvg(element, next, ids, out);
    return;
  }
  if (element.children.length > 0) refuse("effect", `children of <${name}>`);
  const stroke = next.stroke.trim();
  if (stroke !== "none" && stroke !== "transparent") {
    refuse("effect", `stroke="${stroke}" on <${name}>`);
  }
  const color = resolveFill(next.fill, ids);
  if (!color || color.alpha === 0) return;
  const segments = shapeSegments(element);
  if (segments.length === 0) return;
  out.push({
    segments: transformSegments(segments, next.matrix),
    color,
    fillRule: next.fillRule,
  });
}

/**
 * The transform from an `<svg>`'s viewBox to its own viewport (`width` ×
 * `height` at 0,0); refuses a viewBox that would stretch the drawing.
 */
function viewBoxMatrix(svg: Element, width: number, height: number): Matrix {
  if (!svg.attrs.viewBox) return IDENTITY;
  const viewBox = numberList(svg.attrs.viewBox);
  const [minX, minY, vbWidth, vbHeight] = viewBox as [
    number,
    number,
    number,
    number,
  ];
  if (viewBox.length !== 4 || vbWidth <= 0 || vbHeight <= 0) {
    refuse("effect", `viewBox="${svg.attrs.viewBox}"`);
  }
  const sx = width / vbWidth;
  const sy = height / vbHeight;
  if (
    Math.abs(sx - sy) > 1e-6 &&
    svg.attrs.preserveAspectRatio?.trim() !== "none"
  ) {
    refuse("effect", "a viewBox with another aspect ratio");
  }
  return [sx, 0, 0, sy, -minX * sx, -minY * sy];
}

/**
 * An `<svg>` inside the code's (qrdx puts the code in one inside a frame):
 * its shapes, which must stay inside its viewport, since an inner `<svg>`
 * clips what it draws to it.
 */
function walkNestedSvg(
  svg: Element,
  paint: Paint,
  ids: Map<string, string>,
  out: Collected[]
) {
  const [a, b, c, d] = paint.matrix;
  if (b !== 0 || c !== 0 || a <= 0 || d <= 0) {
    refuse("effect", "a rotated or flipped nested <svg>");
  }
  const x = length(svg.attrs.x, 0);
  const y = length(svg.attrs.y, 0);
  const width = length(svg.attrs.width, Number.NaN);
  const height = length(svg.attrs.height, Number.NaN);
  if (!(width > 0 && height > 0))
    refuse("effect", "a nested <svg> without a size");
  const matrix = multiply(
    multiply(paint.matrix, [1, 0, 0, 1, x, y]),
    viewBoxMatrix(svg, width, height)
  );
  const [left, top] = apply(paint.matrix, x, y);
  const [right, bottom] = apply(paint.matrix, x + width, y + height);
  const inner: Collected[] = [];
  for (const child of svg.children) {
    walk(child, { ...paint, matrix }, ids, inner);
  }
  for (const shape of inner) {
    const bounds = segmentBounds(shape.segments);
    if (
      bounds &&
      (bounds.x < left - OVERFLOW_TOLERANCE ||
        bounds.y < top - OVERFLOW_TOLERANCE ||
        bounds.x + bounds.width > right + OVERFLOW_TOLERANCE ||
        bounds.y + bounds.height > bottom + OVERFLOW_TOLERANCE)
    ) {
      refuse("effect", "a shape outside its nested <svg>");
    }
    out.push(shape);
  }
}

// ── Winding ────────────────────────────────────────────────────────────────
// Adobe Express fills a path with one rule, and a color's shapes come from
// SVG shapes with either rule. Each shape is rewound so the nonzero rule
// paints what its own rule did, with every filled area wound the same way
// (positive), so shapes of one color can share a path: where they overlap,
// their windings add up instead of cancelling out.

type Edge =
  | { kind: "L"; to: Point }
  | { kind: "C"; c1: Point; c2: Point; to: Point };

interface Contour {
  start: Point;
  edges: Edge[];
}

function samePoint(a: Point, b: Point): boolean {
  return Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9;
}

/** The contours of a shape (a filled contour is closed whether or not it ends in Z). */
function contoursOf(segments: Segment[]): Contour[] {
  const contours: Contour[] = [];
  let current: Contour | null = null;
  let lastStart: Point = [0, 0];
  for (const segment of segments) {
    if (segment.kind === "M") {
      current = { start: segment.to, edges: [] };
      lastStart = segment.to;
      contours.push(current);
    } else if (segment.kind === "Z") {
      current = null;
    } else {
      if (!current) {
        // Drawing on after Z starts a new contour where the last one began.
        current = { start: lastStart, edges: [] };
        contours.push(current);
      }
      current.edges.push(segment);
    }
  }
  return contours.filter((contour) => contour.edges.length > 0);
}

/** The contour as points along it, its curves sampled. */
function polygonOf(contour: Contour): Point[] {
  const points: Point[] = [contour.start];
  let from = contour.start;
  for (const edge of contour.edges) {
    if (edge.kind === "C") {
      for (const t of [0.25, 0.5, 0.75]) {
        points.push([
          cubicAt(from[0], edge.c1[0], edge.c2[0], edge.to[0], t),
          cubicAt(from[1], edge.c1[1], edge.c2[1], edge.to[1], t),
        ]);
      }
    }
    points.push(edge.to);
    from = edge.to;
  }
  return points;
}

function signedArea(polygon: Point[]): number {
  let sum = 0;
  for (let k = 0; k < polygon.length; k++) {
    const [x1, y1] = polygon[k] as Point;
    const [x2, y2] = polygon[(k + 1) % polygon.length] as Point;
    sum += x1 * y2 - x2 * y1;
  }
  return sum / 2;
}

function inside(point: Point, polygon: Point[]): boolean {
  const [px, py] = point;
  let crossings = false;
  for (let k = 0, j = polygon.length - 1; k < polygon.length; j = k++) {
    const [xk, yk] = polygon[k] as Point;
    const [xj, yj] = polygon[j] as Point;
    if (yk > py !== yj > py && px < ((xj - xk) * (py - yk)) / (yj - yk) + xk) {
      crossings = !crossings;
    }
  }
  return crossings;
}

function reverseContour(contour: Contour): Contour {
  const edges: Edge[] = [...contour.edges];
  const end = (edges.at(-1) as Edge).to;
  if (!samePoint(end, contour.start))
    edges.push({ kind: "L", to: contour.start });
  const reversed: Edge[] = [];
  for (let k = edges.length - 1; k >= 0; k--) {
    const edge = edges[k] as Edge;
    const from = k === 0 ? contour.start : (edges[k - 1] as Edge).to;
    reversed.push(
      edge.kind === "L"
        ? { kind: "L", to: from }
        : { kind: "C", c1: edge.c2, c2: edge.c1, to: from }
    );
  }
  return { start: contour.start, edges: reversed };
}

/**
 * The shape's contours, wound for the nonzero rule. An even-odd shape's
 * contours alternate direction by how deep each sits inside the others (a
 * hole winds against its outline), which paints the same as even-odd for
 * contours that don't cross each other, as qrdx's never do; the tests and
 * the panel's own check (compare.ts) hold every drawing to that.
 */
function windShape(shape: Collected): Contour[] {
  const contours = contoursOf(shape.segments);
  const polygons = contours.map(polygonOf);
  const areas = polygons.map(signedArea);
  if (shape.fillRule === "evenodd") {
    return contours.map((contour, k) => {
      const polygon = polygons[k] as Point[];
      const [ax, ay] = polygon[0] as Point;
      const [bx, by] = polygon[1] as Point;
      const probe: Point = [(ax + bx) / 2, (ay + by) / 2];
      let depth = 0;
      for (let j = 0; j < polygons.length; j++) {
        if (j !== k && inside(probe, polygons[j] as Point[])) depth++;
      }
      const positive = (areas[k] as number) >= 0;
      return positive === (depth % 2 === 0) ? contour : reverseContour(contour);
    });
  }
  const total = areas.reduce((sum, area) => sum + area, 0);
  return total < 0 ? contours.map(reverseContour) : contours;
}

function contourSegments(contours: Contour[]): Segment[] {
  return contours.flatMap((contour): Segment[] => [
    { kind: "M", to: contour.start },
    ...contour.edges,
    { kind: "Z" },
  ]);
}

function overlaps(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.width &&
    b.x < a.x + a.width &&
    a.y < b.y + b.height &&
    b.y < a.y + a.height
  );
}

function union(a: Rect, b: Rect): Rect {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return {
    x,
    y,
    width: Math.max(a.x + a.width, b.x + b.width) - x,
    height: Math.max(a.y + a.height, b.y + b.height) - y,
  };
}

function sameColor(a: RGBA, b: RGBA): boolean {
  return (
    a.red === b.red &&
    a.green === b.green &&
    a.blue === b.blue &&
    a.alpha === b.alpha
  );
}

/**
 * The code's SVG markup (as qrdx's `toSVGString` writes it) as filled vector
 * layers, or why it can't be one: one layer per opaque color, as long as
 * that keeps what shows where shapes of different colors overlap.
 */
export function svgToVector(markup: string): VectorResult {
  try {
    const svg = parseMarkup(markup);
    checkAttributes(svg);
    for (const name of REFERENCES) {
      if (svg.attrs[name] && svg.attrs[name] !== "none") {
        refuse("effect", `${name} on <svg>`);
      }
    }
    const viewBox = svg.attrs.viewBox ? numberList(svg.attrs.viewBox) : null;
    const width = length(svg.attrs.width, viewBox?.[2] ?? 0);
    const height = length(svg.attrs.height, viewBox?.[3] ?? 0);
    if (!(width > 0 && height > 0)) refuse("effect", "a code without a size");
    const root = viewBoxMatrix(svg, width, height);
    const ids = new Map<string, string>();
    collectIds(svg, ids);
    const collected: Collected[] = [];
    const paint: Paint = {
      matrix: multiply(root, parseTransform(svg.attrs.transform)),
      fill: svg.attrs.fill ?? "#000000",
      fillRule: svg.attrs["fill-rule"] === "evenodd" ? "evenodd" : "nonzero",
      stroke: svg.attrs.stroke ?? "none",
    };
    for (const child of svg.children) walk(child, paint, ids, collected);

    // Each shape joins the latest path of its color unless a shape of
    // another color painted since then overlaps it (moving it under that
    // shape would change what shows), so a code with colored eyes still
    // gets one path per color.
    const runs: { segments: Segment[]; color: RGBA; bounds: Rect }[] = [];
    for (const shape of collected) {
      const segments = contourSegments(windShape(shape));
      const bounds = segmentBounds(segments);
      if (!bounds) continue;
      let target: (typeof runs)[number] | undefined;
      // A translucent shape stays on its own: shapes sharing a path are
      // painted once where they overlap, where the SVG painted twice.
      if (shape.color.alpha === 1) {
        for (let k = runs.length - 1; k >= 0; k--) {
          const run = runs[k] as (typeof runs)[number];
          if (run.color.alpha === 1 && sameColor(run.color, shape.color)) {
            target = run;
            break;
          }
          if (overlaps(run.bounds, bounds)) break;
        }
      }
      if (target) {
        target.segments.push(...segments);
        target.bounds = union(target.bounds, bounds);
      } else {
        runs.push({ segments, color: shape.color, bounds });
      }
    }
    const layers: VectorLayer[] = runs.map((run) => {
      const { bounds } = run;
      if (
        bounds.x < -OVERFLOW_TOLERANCE ||
        bounds.y < -OVERFLOW_TOLERANCE ||
        bounds.x + bounds.width > width + OVERFLOW_TOLERANCE ||
        bounds.y + bounds.height > height + OVERFLOW_TOLERANCE
      ) {
        refuse("effect", "a shape outside the code's box");
      }
      return { d: pathData(run.segments), color: run.color, bounds };
    });
    if (layers.length === 0) refuse("effect", "nothing to draw");
    return { ok: true, art: { width, height, layers } };
  } catch (error) {
    if (error instanceof Refused) {
      return { ok: false, refusal: error.refusal, detail: error.message };
    }
    throw error;
  }
}

/** A CSS color for one layer's fill. */
export function cssColor(color: RGBA): string {
  const byte = (value: number) => Math.round(value * 255);
  return `rgba(${byte(color.red)},${byte(color.green)},${byte(color.blue)},${fmt(color.alpha)})`;
}

/** The layers as an SVG again: what Adobe Express will draw, for tests and the panel's check. */
export function vectorToSvg(art: VectorArt): string {
  const paths = art.layers
    .map((layer) => `<path d="${layer.d}" fill="${cssColor(layer.color)}"/>`)
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${art.width}" height="${art.height}" viewBox="0 0 ${art.width} ${art.height}">${paths}</svg>`;
}

/** The width and height on an SVG's root element, or null without both. */
export function svgSize(
  markup: string
): { width: number; height: number } | null {
  const root = /<svg\b[^>]*>/.exec(markup)?.[0];
  if (!root) return null;
  const read = (name: string) => {
    const match = new RegExp(`\\s${name}\\s*=\\s*["']([^"']*)["']`).exec(root);
    const value = match
      ? Number((match[1] as string).replace(/px$/i, ""))
      : Number.NaN;
    return Number.isFinite(value) && value > 0 ? value : null;
  };
  const width = read("width");
  const height = read("height");
  return width && height ? { width, height } : null;
}
