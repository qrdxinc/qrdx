/** @jsxImportSource ./jsx */
/** biome-ignore-all lint/style/noMagicNumbers: finish geometry */
// The module finish on the finder eyes: `finish` covers each eye frame and
// centre as well as the dots, in shades of the eye's own colours
// (finishPaints on eyeColor, dotColor or the per-eye colours). The layers
// follow the dots' recipes (module-finish.tsx), fitted to the part:
//
// - offsets that stand for depth (gloss's lower edge, clay's drop shadow,
//   the blocks' side faces) move the whole part by the same fraction of a
//   module as a dot, so the light falls the same way on the dots and eyes;
// - a highlight (gloss's spot, clay's centre, a keycap's top) is the frame's
//   band drawn thinner along the middle of the ring, or the centre scaled
//   down around its middle, sized like a dot's against the part;
// - studs sit one module apart along the middle of the ring, and on the
//   centre's 3 × 3 cells.
//
// A highlight or a stud is only drawn where it fits inside the part with
// room to spare (checked on the part's own outline), so no shade lands on
// the light gaps the finder's 1:1:3:1:1 runs need. The part itself, drawn
// flat at full size, stays the base layer. Eye shapes a finish doesn't read
// on stay flat under it (finishedEyeShape); retired shapes stay flat too.
// tests/catalog-finish-eyes-*.test.ts reads every finish with every eye
// frame and centre.

import {
  CORNER_EYE_DOT_PATTERNS,
  CORNER_EYE_PATTERNS,
} from "../types/constants";
import type { CornerEyeDotPattern } from "../types/corner-dot";
import type { CornerEyePattern } from "../types/corner-eye";
import type { ModuleFinish } from "../types/module-finish";
import type { QRNode } from "./jsx/runtime";
import {
  BLOCK_DEPTH,
  BLOCK_STEPS,
  CLAY_CENTRE,
  CLAY_SHADOW,
  type FinishFill,
  type FinishFills,
  GLOSS_EDGE,
  GLOSS_LIFT,
  GLOSS_SPOT,
  KEYCAP_LIFT,
  KEYCAP_TOP,
  STUD_LIFT,
  STUD_RADIUS,
  STUD_RIM,
  STUD_RIM_SHIFT,
} from "./module-finish";
import { insidePolygons } from "./qr-outline";
import { circlePath } from "./shapes";
import { fmt } from "./utils/fmt";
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

type DrawnFinish = Exclude<ModuleFinish, "flat">;

/**
 * Eye frames and centres that stay flat under a finish, per finish: the
 * finish lost a read on them in the eye catalogue tests. Empty lists: every
 * offered shape reads with every finish.
 */
export const FLAT_EYE_FRAMES: Record<DrawnFinish, readonly CornerEyePattern[]> =
  {
    gloss: [],
    clay: [],
    keycap: [],
    studs: [],
    blocks: [],
  };
export const FLAT_EYE_CENTRES: Record<
  DrawnFinish,
  readonly CornerEyeDotPattern[]
> = {
  gloss: [],
  clay: [],
  keycap: [],
  studs: [],
  blocks: [],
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

function bounds(path: Segment[]) {
  let x0 = Number.POSITIVE_INFINITY;
  let y0 = Number.POSITIVE_INFINITY;
  let x1 = Number.NEGATIVE_INFINITY;
  let y1 = Number.NEGATIVE_INFINITY;
  for (const segment of path) {
    if (segment.op !== "Z") {
      x0 = Math.min(x0, segment.x);
      y0 = Math.min(y0, segment.y);
      x1 = Math.max(x1, segment.x);
      y1 = Math.max(y1, segment.y);
    }
  }
  return { width: x1 - x0, height: y1 - y0 };
}

/** Distance from (x, y) to the nearest edge of `polygons`. */
function edgeDistance(polygons: Point[][], x: number, y: number): number {
  let best = Number.POSITIVE_INFINITY;
  for (const polygon of polygons) {
    for (let i = 0; i < polygon.length; i++) {
      const [ax, ay] = polygon[i] as Point;
      const [bx, by] = polygon[(i + 1) % polygon.length] as Point;
      const dx = bx - ax;
      const dy = by - ay;
      const length = dx * dx + dy * dy;
      const t =
        length === 0
          ? 0
          : Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / length));
      best = Math.min(best, Math.hypot(ax + t * dx - x, ay + t * dy - y));
    }
  }
  return best;
}

/** Whether every point of `inner` lies inside `outer`, `room` from its edges. */
function fitsInside(outer: Point[][], inner: Point[][], room: number): boolean {
  return inner.every((polygon) =>
    polygon.every(
      ([x, y]) =>
        insidePolygons(outer, x, y) && edgeDistance(outer, x, y) >= room
    )
  );
}

// ── The part's shapes ──────────────────────────────────────────────────────

interface EyePartGeometry {
  /** The part's outline, every subpath oriented for the nonzero rule */
  segments: Segment[];
  /** The outline flattened, for the fit checks */
  polygons: Point[][];
  /** The eye's centre */
  cx: number;
  cy: number;
  /** One module, in output units */
  m: number;
  /** Flattening tolerance */
  tolerance: number;
}

/**
 * A frame's ring: the outer outline clockwise, the hole counter-clockwise,
 * so copies of it union under the nonzero rule. Null when the outline isn't
 * one ring (every offered frame is).
 */
function ringOf(geometry: EyePartGeometry) {
  const paths = subpaths(geometry.segments);
  if (paths.length !== 2) {
    return null;
  }
  const [outer, inner] = paths
    .map((path) => ({ path, ...bounds(path) }))
    .sort((a, b) => b.width * b.height - a.width * a.height) as [
    { path: Segment[]; width: number; height: number },
    { path: Segment[]; width: number; height: number },
  ];
  return {
    outer: { ...outer, path: oriented(outer.path, true, geometry.tolerance) },
    inner: { ...inner, path: oriented(inner.path, false, geometry.tolerance) },
  };
}

/**
 * The ring drawn `thickness` as thick, along the middle of its band, and
 * lifted `lift` modules: the outer outline scaled in and the hole scaled
 * out around the eye's centre, each by the band's width.
 */
function ringBand(
  geometry: EyePartGeometry,
  thickness: number,
  lift: number
): Segment[] | null {
  const ring = ringOf(geometry);
  if (!ring) {
    return null;
  }
  const { cx, cy, m } = geometry;
  const { outer, inner } = ring;
  const barX = (outer.width - inner.width) / 2;
  const barY = (outer.height - inner.height) / 2;
  const insetX = (barX * (1 - thickness)) / 2;
  const insetY = (barY * (1 - thickness)) / 2;
  const shift = translate(0, -lift * m);
  return [
    ...transformed(
      outer.path,
      multiply(
        shift,
        scaleAbout(
          cx,
          cy,
          (outer.width - 2 * insetX) / outer.width,
          (outer.height - 2 * insetY) / outer.height
        )
      )
    ),
    ...transformed(
      inner.path,
      multiply(
        shift,
        scaleAbout(
          cx,
          cy,
          (inner.width + 2 * insetX) / inner.width,
          (inner.height + 2 * insetY) / inner.height
        )
      )
    ),
  ];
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
    const t =
      (lengths[edge] ?? 0) > 0 ? (target - walked) / (lengths[edge] ?? 1) : 0;
    points.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return points;
}

/** Where studs go on a frame: a module apart along the middle of its band. */
function frameStuds(geometry: EyePartGeometry): Point[] {
  const ring = ringOf(geometry);
  if (!ring) {
    return [];
  }
  const { cx, cy, m, tolerance } = geometry;
  const { outer, inner } = ring;
  const middle = transformed(
    outer.path,
    scaleAbout(
      cx,
      cy,
      (outer.width + inner.width) / 2 / outer.width,
      (outer.height + inner.height) / 2 / outer.height
    )
  );
  const polygon = flattenSegments(middle, tolerance)[0];
  return polygon ? alongPolygon(polygon, m) : [];
}

/** Where studs go on a centre: its 3 × 3 cells. */
function centreStuds({ cx, cy, m }: EyePartGeometry): Point[] {
  const points: Point[] = [];
  for (const dy of [-1, 0, 1]) {
    for (const dx of [-1, 0, 1]) {
      points.push([cx + dx * m, cy + dy * m]);
    }
  }
  return points;
}

// ── Layers ─────────────────────────────────────────────────────────────────

interface Layer {
  /** Unset: the part as drawn flat */
  d?: string;
  fill?: FinishFill;
  /** Part of the dark footprint (the halo and the shadow look copy it) */
  footprint: boolean;
}

/** Clearance a stud needs from the part's edges: its rim and the rim's shift. */
const STUD_ROOM = STUD_RIM + Math.hypot(STUD_RIM_SHIFT[0], STUD_RIM_SHIFT[1]);

function eyeLayers(
  finish: DrawnFinish,
  part: "frame" | "centre",
  geometry: EyePartGeometry,
  fills: FinishFills
): Layer[] {
  const { segments, polygons, cx, cy, m, tolerance } = geometry;
  /** The part moved by (dx, dy) modules */
  const moved = (dx: number, dy: number) =>
    segmentsPath(transformed(segments, translate(dx * m, dy * m)));
  /**
   * The highlight: the band `size` as thick (a frame) or the centre `size`
   * as large, lifted `lift` of the part's own size; null when it doesn't
   * fit inside the part.
   */
  const highlight = (size: number, lift: number): string | null => {
    const shape =
      part === "frame"
        ? ringBand(geometry, size, lift)
        : transformed(
            segments,
            multiply(translate(0, -lift * 3 * m), scaleAbout(cx, cy, size))
          );
    if (!shape) {
      return null;
    }
    const fits = fitsInside(
      polygons,
      flattenSegments(shape, tolerance),
      tolerance
    );
    return fits ? segmentsPath(shape) : null;
  };
  const studs = (radius: number, dx: number, dy: number) => {
    const spots = (part === "frame" ? frameStuds : centreStuds)(
      geometry
    ).filter(
      ([x, y]) =>
        insidePolygons(polygons, x, y) &&
        edgeDistance(polygons, x, y) >= STUD_ROOM * m
    );
    return spots
      .map(([x, y]) => circlePath(x + dx * m, y + dy * m, radius * m))
      .join("");
  };
  const optional = (layer: Omit<Layer, "d"> & { d: string | null }): Layer[] =>
    layer.d ? [{ ...layer, d: layer.d }] : [];

  switch (finish) {
    case "gloss":
      return [
        { d: moved(0, GLOSS_EDGE), fill: fills.dark, footprint: false },
        { footprint: true },
        ...optional({
          d: highlight(GLOSS_SPOT, GLOSS_LIFT),
          fill: fills.light,
          footprint: false,
        }),
      ];
    case "clay":
      return [
        {
          d: moved(CLAY_SHADOW[0], CLAY_SHADOW[1]),
          fill: fills.shadow,
          footprint: true,
        },
        { fill: fills.dark, footprint: true },
        ...optional({
          d: highlight(CLAY_CENTRE, 0),
          fill: fills.light,
          footprint: false,
        }),
      ];
    case "keycap":
      return [
        { fill: fills.dark, footprint: true },
        ...optional({
          d: highlight(KEYCAP_TOP, KEYCAP_LIFT),
          fill: fills.light,
          footprint: false,
        }),
      ];
    case "studs":
      return [
        { footprint: true },
        ...optional({
          d: studs(STUD_RIM, STUD_RIM_SHIFT[0], STUD_RIM_SHIFT[1]),
          fill: fills.dark,
          footprint: false,
        }),
        ...optional({
          d: studs(STUD_RADIUS, 0, -STUD_LIFT),
          fill: fills.light,
          footprint: false,
        }),
      ];
    case "blocks": {
      // The side faces: the part swept down and right, back to front
      const sweep: string[] = [];
      for (let step = BLOCK_STEPS; step >= 1; step--) {
        const shift = (BLOCK_DEPTH * step) / BLOCK_STEPS;
        sweep.push(moved(shift, shift));
      }
      return [
        { d: sweep.join(""), fill: fills.side, footprint: true },
        { footprint: true },
      ];
    }
    default:
      return [{ footprint: true }];
  }
}

export interface FinishedEye {
  /** The layers to draw in the part's group, in place of the flat part */
  layers: QRNode[];
  /**
   * The footprint the finish adds around the part (side faces, a drop
   * shadow), unfilled, for the halo and the shadow look, which draw the
   * part itself as before
   */
  footprint: QRNode[];
}

/**
 * An eye frame or centre with a finish: `base` (the part as drawn flat) in
 * the part's colour, which it takes from its group, plus the finish's
 * layers in `fills` around and inside it. `module` is one module in output
 * units, (cx, cy) the eye's centre.
 */
export function renderFinishedEye(options: {
  part: "frame" | "centre";
  base: QRNode;
  finish: DrawnFinish;
  fills: FinishFills;
  cx: number;
  cy: number;
  module: number;
  key: string;
}): FinishedEye {
  const { part, base, finish, fills, cx, cy, key } = options;
  const m = options.module;
  const tolerance = m / 40;
  const raw = nodeSegments(base);
  // A frame's ring is re-oriented for the nonzero rule; a centre already
  // unions its pieces under it, as it is drawn
  const ring =
    part === "frame"
      ? ringOf({ segments: raw, polygons: [], cx, cy, m, tolerance })
      : null;
  const segments = ring ? [...ring.outer.path, ...ring.inner.path] : raw;
  const geometry: EyePartGeometry = {
    segments,
    polygons: flattenSegments(segments, tolerance),
    cx,
    cy,
    m,
    tolerance,
  };
  const layers = eyeLayers(finish, part, geometry, fills);
  return {
    layers: layers.map((layer, index) => {
      const id = `${key}-${finish}-${index}`;
      return layer.d === undefined ? (
        <g key={id} {...layer.fill}>
          {base}
        </g>
      ) : (
        <path d={layer.d} key={id} {...layer.fill} />
      );
    }),
    footprint: layers
      .filter(
        (layer): layer is Layer & { d: string } =>
          layer.footprint && layer.d !== undefined
      )
      .map((layer, index) => (
        <path d={layer.d} key={`${key}-${finish}-footprint-${index}`} />
      )),
  };
}
