/** @jsxImportSource ./jsx */
/** biome-ignore-all lint/style/noMagicNumbers: finish geometry */
// The module finish on the finder eyes: `finish` covers each eye frame and
// centre as well as the dots, in shades of the eye's own colors
// (finishPaints on eyeColor, dotColor or the per-eye colors). The layers
// follow the dots' recipes (module-finish.tsx), with one difference: every
// layer stays inside the part's own outline. Where a dot's depth reaches
// past its edge (gloss's lower edge, clay's drop shadow, the blocks' side
// faces), an eye part shows it inside: the part is drawn in the darker (or
// side) shade under a face set in from its edges and moved up (and left,
// for blocks), so the depth shows along its lower (and right) edges. Clay's
// drop shadow is left out. So the finder's light gaps and its separator are
// exactly as wide as flat, which its 1:1:3:1:1 runs need: decoders missed
// marginal eye pairs when the eyes reached into them.
//
// - a highlight (gloss's spot, clay's centre, a keycap's top) is the
//   frame's band drawn thinner along its middle, or the centre scaled down
//   around its middle, sized and lifted like a dot's against the part;
// - studs sit one module apart along the middle of the band, and on the
//   centre's 3 × 3 cells, where they have room.
//
// Each layer is checked against the part's outline; a shape a layer
// doesn't fit inside is drawn flat, as are the shapes listed below and
// retired ones. tests/catalog-finish-eyes-*.test.ts reads every finish
// with every eye frame and centre.

import type { ColorConfig } from "../types";
import {
  CORNER_EYE_DOT_PATTERNS,
  CORNER_EYE_PATTERNS,
} from "../types/constants";
import type { CornerEyeDotPattern } from "../types/corner-dot";
import type { CornerEyePattern } from "../types/corner-eye";
import type { ModuleFinish } from "../types/module-finish";
import { DEFAULT_BGCOLOR } from "./constants";
import type { QRNode } from "./jsx/runtime";
import {
  BLOCK_DEPTH,
  CLAY_CENTRE,
  type FinishFill,
  type FinishFills,
  type FinishPaints,
  finishPaints,
  GLOSS_LIFT,
  GLOSS_SPOT,
  KEYCAP_LIFT,
  KEYCAP_TOP,
  STUD_LIFT,
  STUD_RADIUS,
  STUD_RIM,
  STUD_RIM_SHIFT,
} from "./module-finish";
import { circlePath } from "./shapes";
import { getSolidColor } from "./utils/color";
import { fmt } from "./utils/fmt";
import { parseColor } from "./utils/parse-color";
import { flattenSegments, type Point } from "./utils/polygon-clip";
import {
  applyMatrix,
  ellipseSegments,
  IDENTITY,
  type Matrix,
  multiply,
  parsePathData,
  parseTransform,
  rectSegments,
  type Segment,
} from "./utils/svg-geometry";

// ── Which shapes take a finish ─────────────────────────────────────────────

/**
 * How far apart (grey levels, 0 to 255) the shades on an eye part may be.
 * Decoders threshold each small block of the image on its own and treat a
 * block whose levels span less than about 24 as one tone; a ring or centre
 * in tones further apart (a grey rim with a white band, a darker base with
 * a lighter middle) was split into dark and light there, and its finder
 * lost reads. A finish with a darker and a lighter shade keeps each within
 * half of this of the color, one with a single shade within all of it.
 */
export const EYE_LUMA_RANGE = 20;

/** Finishes that draw both a darker and a lighter shade on an eye part. */
const TWO_SHADES: readonly DrawnFinish[] = ["clay", "keycap", "studs"];

/**
 * Room, in modules, between a layer drawn over the part and the part's
 * edge. A layer that shares the edge's pixels antialiases them a second
 * time and grows the eye by a fraction of a pixel, which marginal eye
 * pairs lost reads to: highlights keep a quarter module (a pixel at 4 px
 * per module), the blocks' top face a hair (its side shade differs enough
 * from the face that its reads held).
 */
const HIGHLIGHT_ROOM = 0.25;
const EDGE_ROOM = 0.03;

type DrawnFinish = Exclude<ModuleFinish, "flat">;

/**
 * Eye frames and centres that stay flat under a finish, per finish: with
 * them finished, decoders missed reads (jsQR or ZXing through the camera
 * model) that the same code reads with flat eyes
 * (tests/catalog-finish-eyes-*.test.ts and tests/finish-eyes.test.ts' sharp
 * renders, 30 Nov 2026). Mostly centres with a
 * sharp corner (diya-reverse, message-reverse, rounded-triangle) and round
 * or pointed frames (circle, message). Keycap keeps every eye flat; blocks
 * keeps the default eyes (gear frame, circle centre) flat: finished, they
 * cost reads under the blocks shadow (tests/shadow-blocks.test.ts).
 */
export const FLAT_EYE_FRAMES: Record<DrawnFinish, readonly CornerEyePattern[]> =
  {
    gloss: ["message"],
    clay: ["circle"],
    // Every eye: keycap's darker plate and lighter top lost reads with one
    // eye shape after another, square frames included
    keycap: CORNER_EYE_PATTERNS,
    studs: [],
    blocks: ["gear"],
  };
export const FLAT_EYE_CENTRES: Record<
  DrawnFinish,
  readonly CornerEyeDotPattern[]
> = {
  gloss: ["diya-reverse", "message-reverse", "rounded-triangle", "heart"],
  clay: ["diya-reverse", "message-reverse"],
  keycap: CORNER_EYE_DOT_PATTERNS,
  studs: ["diya-reverse"],
  blocks: ["hexagon", "cushion", "circle"],
};

/**
 * Whether `finish` is drawn on an eye frame (`part` "frame") or centre of
 * this shape: offered shapes take it unless listed above; retired shapes,
 * which don't read reliably flat, stay flat.
 */
export function finishedEyeShape(
  finish: DrawnFinish,
  part: "frame",
  shape: CornerEyePattern
): boolean;
export function finishedEyeShape(
  finish: DrawnFinish,
  part: "centre",
  shape: CornerEyeDotPattern
): boolean;
export function finishedEyeShape(
  finish: DrawnFinish,
  part: "frame" | "centre",
  shape: string
): boolean {
  if (part === "frame") {
    return (
      (CORNER_EYE_PATTERNS as readonly string[]).includes(shape) &&
      !(FLAT_EYE_FRAMES[finish] as readonly string[]).includes(shape)
    );
  }
  return (
    (CORNER_EYE_DOT_PATTERNS as readonly string[]).includes(shape) &&
    !(FLAT_EYE_CENTRES[finish] as readonly string[]).includes(shape)
  );
}

/** The grey level (0 to 255) of a color as it shows over white paper. */
function lumaOf(color: string): number | null {
  const parsed = parseColor(color);
  if (!parsed) {
    return null;
  }
  const over = (channel: number) => channel * parsed.a + 255 * (1 - parsed.a);
  return (
    0.2126 * over(parsed.r) + 0.7152 * over(parsed.g) + 0.0722 * over(parsed.b)
  );
}

/**
 * The shades `finish` draws an eye part of `color` in on `bgColor`
 * (EYE_LUMA_RANGE apart at most), or null when the part stays flat:
 * no finish is drawn (finishPaints), or the eye is lighter than the
 * background. Light eyes on a dark code lost reads with any shading inside
 * them, at every size, so they stay flat.
 */
export function eyeFinishPaints(
  finish: DrawnFinish,
  color: ColorConfig,
  bgColor: ColorConfig | undefined
): FinishPaints | null {
  const eye = lumaOf(getSolidColor(color, "#000000"));
  const background = lumaOf(getSolidColor(bgColor, DEFAULT_BGCOLOR));
  if (eye === null || background === null || eye >= background) {
    return null;
  }
  return finishPaints(
    finish,
    color,
    bgColor,
    TWO_SHADES.includes(finish) ? EYE_LUMA_RANGE / 2 : EYE_LUMA_RANGE
  );
}

// ── Outlines ───────────────────────────────────────────────────────────────

const num = (value: unknown, fallback = 0): number => {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

function transformed(segments: Segment[], matrix: Matrix): Segment[] {
  return segments.map((segment) => {
    if (segment.op === "Z") {
      return segment;
    }
    const [x, y] = applyMatrix(matrix, segment.x, segment.y);
    if (segment.op === "C") {
      const [x1, y1] = applyMatrix(matrix, segment.x1, segment.y1);
      const [x2, y2] = applyMatrix(matrix, segment.x2, segment.y2);
      return { op: "C", x1, y1, x2, y2, x, y };
    }
    return { op: segment.op, x, y };
  });
}

/**
 * The outline of an eye part as drawn (corner-dot.tsx draws centres as
 * paths, rects, circles or a transformed group), in absolute segments. It
 * reads the element tree the renderer built, whichever element functions
 * built it (plain nodes or React's): both carry `type` and `props`.
 */
export function nodeSegments(node: unknown, matrix: Matrix = IDENTITY) {
  const out: Segment[] = [];
  const walk = (child: unknown, parent: Matrix) => {
    if (Array.isArray(child)) {
      for (const item of child) {
        walk(item, parent);
      }
      return;
    }
    if (!child || typeof child !== "object" || !("props" in child)) {
      return;
    }
    const { type, props } = child as {
      type: unknown;
      props: Record<string, unknown>;
    };
    const own = multiply(
      parent,
      parseTransform(props.transform as string | undefined)
    );
    switch (type) {
      case "path":
        out.push(...transformed(parsePathData(String(props.d ?? "")), own));
        return;
      case "rect":
        out.push(
          ...transformed(
            rectSegments(
              num(props.x),
              num(props.y),
              num(props.width),
              num(props.height),
              num(props.rx ?? props.ry),
              num(props.ry ?? props.rx)
            ),
            own
          )
        );
        return;
      case "circle":
        out.push(
          ...transformed(
            ellipseSegments(
              num(props.cx),
              num(props.cy),
              num(props.r),
              num(props.r)
            ),
            own
          )
        );
        return;
      default:
        walk(props.children, own);
    }
  };
  walk(node, matrix);
  return out;
}

/** The segments split at each move. */
function subpaths(segments: Segment[]): Segment[][] {
  const out: Segment[][] = [];
  for (const segment of segments) {
    if (segment.op === "M" || out.length === 0) {
      out.push([]);
    }
    out.at(-1)?.push(segment);
  }
  return out.filter((path) => path.length > 1);
}

/** Signed area of a closed polygon (positive: clockwise on screen). */
function signedArea(polygon: Point[]): number {
  let area = 0;
  for (let i = 0; i < polygon.length; i++) {
    const [x1, y1] = polygon[i] as Point;
    const [x2, y2] = polygon[(i + 1) % polygon.length] as Point;
    area += x1 * y2 - x2 * y1;
  }
  return area / 2;
}

/** A closed subpath run the other way round (same outline). */
function reversed(path: Segment[]): Segment[] {
  const first = path[0];
  if (first?.op !== "M") {
    return path;
  }
  const points: Point[] = [[first.x, first.y]];
  const edges = path
    .slice(1)
    .filter(
      (segment): segment is Exclude<Segment, { op: "Z" }> => segment.op !== "Z"
    );
  for (const edge of edges) {
    points.push([edge.x, edge.y]);
  }
  const last = points.at(-1) as Point;
  const out: Segment[] = [{ op: "M", x: first.x, y: first.y }];
  if (last[0] !== first.x || last[1] !== first.y) {
    out.push({ op: "L", x: last[0], y: last[1] });
  }
  for (let i = edges.length - 1; i >= 0; i--) {
    const edge = edges[i] as Exclude<Segment, { op: "Z" }>;
    const [x, y] = points[i] as Point;
    if (edge.op === "C") {
      out.push({
        op: "C",
        x1: edge.x2,
        y1: edge.y2,
        x2: edge.x1,
        y2: edge.y1,
        x,
        y,
      });
    } else {
      out.push({ op: "L", x, y });
    }
  }
  out.push({ op: "Z" });
  return out;
}

/** A subpath turned to run clockwise (`clockwise`) or counter-clockwise. */
function oriented(path: Segment[], clockwise: boolean, tolerance: number) {
  const polygon = flattenSegments(path, tolerance)[0];
  if (!polygon) {
    return path;
  }
  return signedArea(polygon) > 0 === clockwise ? path : reversed(path);
}

/** Path data of segments, absolute. */
function segmentsPath(segments: Segment[]): string {
  return segments
    .map((segment) => {
      switch (segment.op) {
        case "M":
        case "L":
          return `${segment.op}${fmt(segment.x)} ${fmt(segment.y)}`;
        case "C":
          return `C${fmt(segment.x1)} ${fmt(segment.y1)} ${fmt(segment.x2)} ${fmt(segment.y2)} ${fmt(segment.x)} ${fmt(segment.y)}`;
        default:
          return "Z";
      }
    })
    .join("");
}

const translate = (dx: number, dy: number): Matrix => [1, 0, 0, 1, dx, dy];
const scaleAbout = (cx: number, cy: number, sx: number, sy = sx): Matrix => [
  sx,
  0,
  0,
  sy,
  cx * (1 - sx),
  cy * (1 - sy),
];

/** The box around a path's flattened outline, and its middle. */
function bounds(path: Segment[], tolerance: number) {
  let x0 = Number.POSITIVE_INFINITY;
  let y0 = Number.POSITIVE_INFINITY;
  let x1 = Number.NEGATIVE_INFINITY;
  let y1 = Number.NEGATIVE_INFINITY;
  for (const polygon of flattenSegments(path, tolerance)) {
    for (const [x, y] of polygon) {
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  }
  return {
    width: x1 - x0,
    height: y1 - y0,
    midX: (x0 + x1) / 2,
    midY: (y0 + y1) / 2,
  };
}

/**
 * Whether (x, y) is inside `polygons` under the nonzero rule (a centre's
 * pieces overlap and union; a frame's hole runs the other way round).
 */
function inside(polygons: Point[][], x: number, y: number): boolean {
  let winding = 0;
  for (const polygon of polygons) {
    for (let i = 0; i < polygon.length; i++) {
      const [ax, ay] = polygon[i] as Point;
      const [bx, by] = polygon[(i + 1) % polygon.length] as Point;
      const side = (bx - ax) * (y - ay) - (x - ax) * (by - ay);
      if (ay <= y && by > y && side > 0) {
        winding++;
      } else if (ay > y && by <= y && side < 0) {
        winding--;
      }
    }
  }
  return winding !== 0;
}

/**
 * Whether (x, y) lies inside `polygons` with `room` around it: it and the
 * points `room` away in 16 directions are inside (the distance to the
 * outline, measured so overlapping pieces of a centre count as one shape).
 */
function insideWithRoom(
  polygons: Point[][],
  x: number,
  y: number,
  room: number
): boolean {
  if (!inside(polygons, x, y)) {
    return false;
  }
  for (let k = 0; k < 16; k++) {
    const angle = (k * Math.PI) / 8;
    if (
      !inside(polygons, x + room * Math.cos(angle), y + room * Math.sin(angle))
    ) {
      return false;
    }
  }
  return true;
}

/** Whether every point of `inner` lies inside `outer`, `room` from its edges. */
function fitsInside(
  outer: Point[][],
  inner: Point[][],
  room: number,
  tolerance = 0
): boolean {
  return inner.every((polygon) =>
    polygon.every(([x, y]) => insideWithRoom(outer, x, y, room - tolerance))
  );
}

// ── The part's shapes ──────────────────────────────────────────────────────

interface EyePartGeometry {
  part: "frame" | "centre";
  /** The part's outline, every subpath oriented for the nonzero rule */
  segments: Segment[];
  /** The outline flattened, for the fit checks */
  polygons: Point[][];
  /** One module, in output units */
  m: number;
  /** Flattening tolerance */
  tolerance: number;
}

type Box = ReturnType<typeof bounds>;

/**
 * A frame's ring: the outer outline clockwise, the hole counter-clockwise,
 * so its copies union under the nonzero rule. Null when the outline isn't
 * one ring (every offered frame is).
 */
function ringOf(segments: Segment[], tolerance: number) {
  const paths = subpaths(segments);
  if (paths.length !== 2) {
    return null;
  }
  const [outer, inner] = paths
    .map((path) => ({ path, box: bounds(path, tolerance) }))
    .sort(
      (a, b) => b.box.width * b.box.height - a.box.width * a.box.height
    ) as [{ path: Segment[]; box: Box }, { path: Segment[]; box: Box }];
  return {
    outer: { ...outer, path: oriented(outer.path, true, tolerance) },
    inner: { ...inner, path: oriented(inner.path, false, tolerance) },
  };
}

/** `path` scaled around the middle of `box` so each side moves by `grow`. */
function grown(path: Segment[], box: Box, grow: number): Segment[] {
  return transformed(
    path,
    scaleAbout(
      box.midX,
      box.midY,
      (box.width + 2 * grow) / box.width,
      (box.height + 2 * grow) / box.height
    )
  );
}

/**
 * The part drawn `inset` in from its edges and moved by (dx, dy): a frame's
 * outer outline scaled in and its hole scaled out, a centre scaled in, each
 * around its own middle. Null when the result doesn't sit inside the part.
 */
function insetShape(
  geometry: EyePartGeometry,
  inset: number,
  dx: number,
  dy: number,
  room: number
): string | null {
  const { segments, tolerance } = geometry;
  let shape: Segment[];
  if (geometry.part === "frame") {
    const ring = ringOf(segments, tolerance);
    if (!ring) {
      return null;
    }
    shape = [
      ...grown(ring.outer.path, ring.outer.box, -inset),
      ...grown(ring.inner.path, ring.inner.box, inset),
    ];
  } else {
    shape = grown(segments, bounds(segments, tolerance), -inset);
  }
  shape = transformed(shape, translate(dx, dy));
  const fits = fitsInside(
    geometry.polygons,
    flattenSegments(shape, tolerance),
    room,
    tolerance
  );
  return fits ? segmentsPath(shape) : null;
}

/**
 * A band inside a frame that follows its hole: between the hole grown by
 * `near` and by `far`, moved by (dx, dy). Null when it doesn't sit inside
 * the frame, `room` from its edges (a frame's outer outline can have teeth
 * or points its hole doesn't).
 */
function holeBand(
  geometry: EyePartGeometry,
  near: number,
  far: number,
  dx: number,
  dy: number,
  room: number
): string | null {
  const { segments, tolerance } = geometry;
  const ring = ringOf(segments, tolerance);
  if (!ring) {
    return null;
  }
  const { path, box } = ring.inner;
  const shape = transformed(
    [...reversed(grown(path, box, far)), ...grown(path, box, near)],
    translate(dx, dy)
  );
  const fits = fitsInside(
    geometry.polygons,
    flattenSegments(shape, tolerance),
    room,
    tolerance
  );
  return fits ? segmentsPath(shape) : null;
}

/** The width of a frame's band (or a centre's size), for its highlight. */
function partSize(geometry: EyePartGeometry): number {
  const { segments, tolerance } = geometry;
  if (geometry.part === "frame") {
    const ring = ringOf(segments, tolerance);
    return ring
      ? (ring.outer.box.height - ring.inner.box.height) / 2
      : geometry.m;
  }
  return bounds(segments, tolerance).height;
}

/** Points `step` apart (roughly) along a closed polygon, from its top-left. */
function alongPolygon(polygon: Point[], step: number): Point[] {
  let start = 0;
  for (let i = 1; i < polygon.length; i++) {
    const [x, y] = polygon[i] as Point;
    const [bx, by] = polygon[start] as Point;
    if (x + y < bx + by - 1e-9) {
      start = i;
    }
  }
  const ring = [...polygon.slice(start), ...polygon.slice(0, start)];
  const lengths = ring.map((point, i) => {
    const next = ring[(i + 1) % ring.length] as Point;
    return Math.hypot(next[0] - point[0], next[1] - point[1]);
  });
  const perimeter = lengths.reduce((sum, length) => sum + length, 0);
  // A multiple of four, so square and round rings come out symmetric
  const count = 4 * Math.max(1, Math.round(perimeter / (4 * step)));
  const spacing = perimeter / count;
  const points: Point[] = [];
  let edge = 0;
  let walked = 0;
  for (let k = 0; k < count; k++) {
    const target = k * spacing;
    while (edge < ring.length - 1 && walked + (lengths[edge] ?? 0) < target) {
      walked += lengths[edge] ?? 0;
      edge++;
    }
    const a = ring[edge] as Point;
    const b = ring[(edge + 1) % ring.length] as Point;
    const length = lengths[edge] ?? 0;
    const t = length > 0 ? (target - walked) / length : 0;
    points.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return points;
}

/** Clearance a stud needs from the part's edges: its rim and the rim's shift. */
const STUD_ROOM = STUD_RIM + Math.hypot(STUD_RIM_SHIFT[0], STUD_RIM_SHIFT[1]);

/**
 * Where studs go: a module apart along the middle of a frame's band, or on
 * a centre's 3 × 3 cells; only those with room for the stud and its rim.
 */
function studSpots(geometry: EyePartGeometry): Point[] {
  const { segments, polygons, m, tolerance } = geometry;
  let spots: Point[] = [];
  if (geometry.part === "frame") {
    const ring = ringOf(segments, tolerance);
    if (ring) {
      const { outer, inner } = ring;
      const middle = grown(
        outer.path,
        outer.box,
        -(outer.box.height - inner.box.height) / 4
      );
      const polygon = flattenSegments(middle, tolerance)[0];
      spots = polygon ? alongPolygon(polygon, m) : [];
    }
  } else {
    const { midX, midY } = bounds(segments, tolerance);
    for (const dy of [-1, 0, 1]) {
      for (const dx of [-1, 0, 1]) {
        spots.push([midX + dx * m, midY + dy * m]);
      }
    }
  }
  return spots.filter(([x, y]) =>
    insideWithRoom(polygons, x, y, STUD_ROOM * m)
  );
}

// ── Layers ─────────────────────────────────────────────────────────────────

interface Layer {
  /** Unset: the part as drawn flat */
  d?: string;
  fill?: FinishFill;
}

/**
 * The finish's layers on one eye part, every one inside the part's own
 * outline: the part's depth is drawn as a darker (or, for blocks, side)
 * shade under a face inset from its edges, instead of reaching past them
 * as a dot's does, so the finder's light gaps stay exactly as wide as
 * flat. Null when a layer doesn't fit this shape: the part is drawn flat.
 */
function eyeLayers(
  finish: DrawnFinish,
  geometry: EyePartGeometry,
  fills: FinishFills
): Layer[] | null {
  const { m } = geometry;
  const size = partSize(geometry);
  const room = HIGHLIGHT_ROOM * m;
  /**
   * A highlight `share` of the part's size (a frame's band, a centre's
   * height), lifted `lift` of it, as a dot's is, but kept HIGHLIGHT_ROOM
   * from every edge: smaller, and lifted less (or not at all), where the
   * part is too thin for that
   */
  const highlight = (share: number, lift: number) => {
    // Thinner (a frame) or smaller (a centre) until it fits, down to half;
    // a frame's band along the middle of the ring, else along its hole
    const most = size - 2 * room - 2 * geometry.tolerance;
    for (const scale of [1, 0.8, 0.65, 0.5]) {
      const thickness = Math.min(share * scale * size, most);
      if (thickness <= 0) {
        return null;
      }
      const middle = (size - thickness) / 2;
      const nears =
        geometry.part === "frame"
          ? [middle, room + geometry.tolerance]
          : [middle];
      for (const raise of [lift, lift / 2, 0]) {
        for (const near of nears) {
          const shape =
            geometry.part === "frame"
              ? holeBand(
                  geometry,
                  near,
                  near + thickness,
                  0,
                  -raise * size,
                  room
                )
              : insetShape(geometry, near, 0, -raise * size, room);
          if (shape) {
            return shape;
          }
        }
      }
    }
    return null;
  };
  const studs = (radius: number, dx: number, dy: number) =>
    studSpots(geometry)
      .map(([x, y]) => circlePath(x + dx * m, y + dy * m, radius * m))
      .join("");
  const all = (
    layers: (Omit<Layer, "d"> & { d?: string | null })[]
  ): Layer[] | null =>
    layers.some((layer) => layer.d === null) ? null : (layers as Layer[]);

  switch (finish) {
    case "gloss":
      // The spot only: a dot's darker lower edge would sit on the part's
      // edge (see HIGHLIGHT_ROOM)
      return all([
        {},
        { d: highlight(GLOSS_SPOT, GLOSS_LIFT), fill: fills.light },
      ]);
    case "clay":
      return all([
        { fill: fills.dark },
        { d: highlight(CLAY_CENTRE, 0), fill: fills.light },
      ]);
    case "keycap":
      return all([
        { fill: fills.dark },
        { d: highlight(KEYCAP_TOP, KEYCAP_LIFT), fill: fills.light },
      ]);
    case "studs": {
      const rims = studs(STUD_RIM, STUD_RIM_SHIFT[0], STUD_RIM_SHIFT[1]);
      return rims
        ? [
            {},
            { d: rims, fill: fills.dark },
            { d: studs(STUD_RADIUS, 0, -STUD_LIFT), fill: fills.light },
          ]
        : null;
    }
    case "blocks": {
      // The side faces: the part in the side shade, under a top face that
      // stops the blocks' depth short of the bottom and right edges and a
      // hair short of the top and left, so the sides show below and right
      // (moved less, down to not at all, where the part's outline has teeth
      // or points a moved face would cross)
      const depth = BLOCK_DEPTH * m;
      const gap = EDGE_ROOM * m;
      let face: string | null = null;
      for (const reach of [1, 0.5, 0]) {
        const shift = (-(depth - gap) / 2) * reach;
        face = insetShape(geometry, (depth + gap) / 2, shift, shift, gap / 2);
        if (face) {
          break;
        }
      }
      return all([{ fill: fills.side }, { d: face }]);
    }
    default:
      return null;
  }
}

/**
 * An eye frame or centre with a finish: the finish's layers, drawn in the
 * part's group in place of `base` (the part as drawn flat, which a layer
 * with no fill of its own takes the part's color from). `module` is one
 * module in output units. Null when the finish doesn't fit this shape:
 * the part is drawn flat.
 */
export function renderFinishedEye(options: {
  part: "frame" | "centre";
  base: QRNode;
  finish: DrawnFinish;
  fills: FinishFills;
  module: number;
  key: string;
}): QRNode[] | null {
  const { part, base, finish, fills, key } = options;
  const m = options.module;
  const tolerance = m / 100;
  const raw = nodeSegments(base);
  // A frame's ring is turned for the nonzero rule; a centre already unions
  // its pieces under it, as it is drawn
  const ring = part === "frame" ? ringOf(raw, tolerance) : null;
  if (part === "frame" && !ring) {
    return null;
  }
  const segments = ring ? [...ring.outer.path, ...ring.inner.path] : raw;
  const layers = eyeLayers(
    finish,
    {
      part,
      segments,
      polygons: flattenSegments(segments, tolerance),
      m,
      tolerance,
    },
    fills
  );
  if (!layers) {
    return null;
  }
  return layers.map((layer, index) => {
    const id = `${key}-${finish}-${index}`;
    return layer.d === undefined ? (
      <g key={id} {...layer.fill}>
        {base}
      </g>
    ) : (
      <path d={layer.d} key={id} {...layer.fill} />
    );
  });
}
