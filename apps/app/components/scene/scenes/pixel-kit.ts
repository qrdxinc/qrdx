import * as THREE from "three";
import { accentCells, finderOrigins, functionMask } from "../qr-layout";
import { paintTexture } from "./parts";
import { createTile, quietHalf, SLAB, tileHalf } from "./tile";
import type { BuildContext, SceneDefinition } from "./types";

/**
 * The picture-first scenes: seen from straight above, the square is a
 * picture drawn with the code's own modules. Every dark module is one tile
 * in the subject's one colour family (deep greens for a fir, teals for a
 * pond), split on a diagonal into two facets a shade apart, and
 * neighbouring tiles drift a little in hue and depth, so a run of modules
 * reads as foliage or water rather than flat fill. Every light module is
 * the cream floor, never tinted. A few small things sit on top (ornaments,
 * flowers, a gift in each finder eye) and a thin pale border runs round.
 *
 * At an angle each tile stands over its own module at the height the
 * subject has there. Nothing travels sideways, nothing fades, nothing
 * glows: the camera is the only thing that moves.
 *
 * This file is the shared part. A scene is a `PixelSubject`: its palettes,
 * its height and tone for each module, and the small things it puts on top
 * (tree-pixel.ts, lotus-pixel.ts, maple-pixel.ts, pizza-pixel.ts).
 *
 * FROZEN (19 Dec): scenes are added beside this file, several at a time,
 * and each was rendered and scored against it as it stands. A change here
 * moves every one of them, so a new scene does not edit this file: it
 * says what it needs in its own plan, things and inlays.
 */

/**
 * What a named colour is for, which decides how it is held:
 * `base` lies on dark modules as part of the picture (a gift in a finder
 * eye): deep. `bright` does too, as deep as a tile and no deeper (a bauble
 * over a block of dark modules). `pale` lies on light modules as part of
 * the picture: as light as the floor needs. `dark` is a small accent on a
 * dark module: fairly deep. `light` is a small accent on a light module:
 * fairly pale. `free` is never seen from above (or lies outside the code):
 * as given.
 */
export type PixelSlot = "base" | "bright" | "dark" | "free" | "light" | "pale";
export type PixelMaterials = Record<string, THREE.MeshStandardMaterial>;

export interface PixelPalette {
  /** The border's hairline and motifs: a pale tone of the family */
  border: number;
  /** The finder eyes' rings: the family's deepest */
  eye: number;
  /** The one colour family, from one end to the other */
  family: readonly [number, number, number];
  /** The small things on top, by slot name */
  things: Record<string, number>;
}

/** A module, as a subject's plan sees it (`dx`, `dz` from the subject's middle). */
export interface PixelCell {
  dark: boolean;
  dx: number;
  dz: number;
  r: number;
  theta: number;
  x: number;
  y: number;
}

/** What a subject says about a module. */
export interface PixelSpot {
  /** Where the tile's sides start: above 0 it floats (a crown on its trunk) */
  from?: number;
  /** The tile's height at an angle, in modules */
  h: number;
  /** Inside the subject itself (not the ground round it) */
  inside?: boolean;
  /** How much of `h` a light module here rises to, where the subject's own `lift` does not suit */
  lift?: number;
  /** How far the top's two low corners sit under its ridge (a roof, not a brick's flat top) */
  peak?: number;
  /** A column under a floating tile, from the floor up to it: `w` wide, never seen from above */
  stem?: { slot: string; w: number };
  /** Where in the colour family (0 to 1) */
  t: number;
  /** Depth of tone (1, or less for deeper) */
  v?: number;
  /** The tile's sides in a named colour of their own (stone under a tiled roof), not the family's */
  wall?: string;
  /** A name for this part of the picture, for things that belong only there (see `PixelThing.zone`) */
  zone?: string;
}

/**
 * A thing on top of one module, or of a square block of modules that are
 * all dark or all light (so it costs no read however large it is).
 */
export interface PixelThing {
  /**
   * How many, for this code's size. With a count the thing is part of the
   * picture: its colours are `bright` or `base` on dark modules and `pale`
   * on light ones, and it is not counted as an accent. Without one it is an
   * accent: one module, spread out, within the accents' budget.
   */
  count?: (size: number) => number;
  /** Built round the origin, standing on y = 0, inside a circle of radius 0.48 times `span` */
  make: (
    materials: PixelMaterials,
    rand: () => number,
    size: number,
  ) => THREE.Object3D;
  on: "dark" | "light";
  /** It stands this far above its tile, on a thin stem */
  rise?: { by: (size: number) => number; slot: string };
  /** How readily a module takes one (0 to 1; accents only) */
  share: number;
  /** The block's side in modules (1 unless counted) */
  span?: number;
  where: "any" | "inside" | "outside";
  /** Only on modules whose spot has this `zone` */
  zone?: string;
}

/**
 * A flat shape drawn over several modules, cut along their edges and
 * toned by each: `dark` where it lies on a dark module, `light` on a light
 * one, nothing where a tone is left out. Whatever its size it changes no
 * module's reading.
 */
export interface PixelInlay {
  /** Its middle, from the subject's middle (x right, z towards you) */
  at: readonly [number, number];
  dark?: string;
  /**
   * Its height by distance from its middle, where it does not lie on the
   * tiles: a level above them, or a cup that rises outwards. From above it
   * is the same shape either way.
   */
  height?: (r: number) => number;
  /** A part left open inside the outline (a ring) */
  hole?: readonly (readonly [number, number])[];
  light?: string;
  /** The outline in modules round its middle (y away from you) */
  outline: readonly (readonly [number, number])[];
  /** With `height`: a post under its middle, from the floor, in this colour (never seen from above) */
  post?: string;
}

export interface PixelSubject {
  /** The view at an angle, where the shared one does not suit */
  angled?: SceneDefinition["angled"];
  /** What stands in each finder eye's middle: inside 2.9 by 2.9, on y = 0 */
  eyePiece: (materials: PixelMaterials, index: number) => THREE.Object3D;
  id: string;
  /** Large flat shapes drawn over the modules, the later over the earlier */
  inlays?: (size: number, rand: () => number) => PixelInlay[];
  /** How much of the height a light module inside the subject rises to (0: it stays the floor) */
  lift: number;
  /** The border's repeated motif: a small polygon inside a unit square */
  motif: readonly (readonly [number, number])[];
  palettes: Record<string, PixelPalette>;
  /** The picture: each module's height and tone */
  plan: (size: number, rand: () => number) => (cell: PixelCell) => PixelSpot;
  /** The tiles' sides against the family as given (0.5 unless said): higher for a brighter crown */
  side?: number;
  slots: Record<string, PixelSlot>;
  things: readonly PixelThing[];
  /**
   * One thing at the subject's middle, which is then put on a light
   * module: it stands upright and `size` times larger at an angle, and
   * lies flat inside its own module as the scene faces you. Drawn flat in
   * the XY plane, inside a circle of radius 0.46.
   */
  topper?: {
    make: (materials: PixelMaterials) => THREE.Object3D;
    size: (codeSize: number) => number;
    slot: string;
  };
}

/** The floor: warm cream in every palette. */
const CREAM = 0xf7_f1_e3;
const DARK_MAX = 0.3;
const EYE_MAX = 0.2;
const BASE_MAX = 0.27;
const BRIGHT_MAX = 0.31;
const ACCENT_MAX = 0.385;
const LIGHT_MIN = 0.62;
const PALE_MIN = 0.78;
/** A finder ring's height at an angle. */
const EYE_HEIGHT = 0.45;
/** A tile's top, a hair inside its square. */
const TOP = 0.985;
/** A tile's sides against the family as given: nearer its top's depth than a toy brick's. */
const SIDE = 0.5;
/** How far a tile's two low corners sit under its ridge. */
const DROP = 0.2;

const WHITE = new THREE.Color(0xff_ff_ff);
const frac = (v: number) => v - Math.floor(v);
const toSrgb = (v: number) =>
  v <= 0.003_130_8 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;

/** A colour's lightness as a camera sees it (sRGB, 0 to 1). */
const lightnessOf = (c: THREE.Color) =>
  0.299 * toSrgb(c.r) + 0.587 * toSrgb(c.g) + 0.114 * toSrgb(c.b);

/**
 * A colour's grey as the decoders weigh it (Rec. 709): green counts for
 * more than in `lightnessOf`, so a teal or a leaf green that looks deep
 * enough is lighter to a scanner than a red or a blue of the same depth.
 */
const greyOf = (c: THREE.Color) =>
  0.2126 * toSrgb(c.r) + 0.7152 * toSrgb(c.g) + 0.0722 * toSrgb(c.b);

/** The hue kept, deepened until it reads as dark by both measures. */
function deepen(colour: THREE.Color, max: number): THREE.Color {
  for (
    let i = 0;
    i < 90 && (lightnessOf(colour) > max || greyOf(colour) > max + 0.01);
    i++
  ) {
    colour.multiplyScalar(0.97);
  }
  return colour;
}

/** The hue kept, paled until it reads as light. */
function paleTo(colour: THREE.Color, min: number): THREE.Color {
  for (let i = 0; i < 60 && lightnessOf(colour) < min; i++) {
    colour.lerp(WHITE, 0.08);
  }
  return colour;
}

/** A steady number from 0 to 1 for a module (no two neighbours alike). */
const speck = (x: number, y: number, seed: number) =>
  frac(Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43_758.545_3);

const ease = (f: number) => f * f * (3 - 2 * f);
const smooth = (from: number, to: number, t: number) =>
  ease(Math.min(1, Math.max(0, (t - from) / (to - from))));

/** A slow drift from 0 to 1 across the code: neighbours stay close. */
function drift(x: number, y: number, period: number, seed: number): number {
  const fx = x / period;
  const fy = y / period;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const u = ease(fx - x0);
  const v = ease(fy - y0);
  const a = speck(x0, y0, seed);
  const b = speck(x0 + 1, y0, seed);
  const c = speck(x0, y0 + 1, seed);
  const d = speck(x0 + 1, y0 + 1, seed);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

const stop = new THREE.Color();
/** The family's colour at `t` (0 to 1). */
function familyAt(p: PixelPalette, t: number, out: THREE.Color): THREE.Color {
  const s = Math.min(1, Math.max(0, t)) * 2;
  const i = s < 1 ? 0 : 1;
  return out
    .setHex(p.family[i] as number)
    .lerp(stop.setHex(p.family[i + 1] as number), s - i);
}

/** One module's tile: where it is, how tall, and where in the family. */
interface Pixel {
  cx: number;
  cz: number;
  dark: boolean;
  /** In a finder eye */
  eye: boolean;
  fixed: boolean;
  from: number;
  h: number;
  inside: boolean;
  peak: number;
  stem?: { slot: string; w: number };
  t: number;
  v: number;
  wall?: string;
  x: number;
  y: number;
  zone?: string;
}

/** The picture: every module's tile for this code, and the subject's middle module. */
function planPixels(
  subject: PixelSubject,
  dark: readonly (readonly boolean[])[],
  rand: () => number,
) {
  const size = dark.length;
  const half = size / 2;
  const fixed = functionMask(dark);
  const eyes = finderOrigins(size);
  // The middle: the code's own, or (for a topper) the nearest light data module
  let mx = (size - 1) / 2;
  let my = (size - 1) / 2;
  if (subject.topper) {
    let best = Number.POSITIVE_INFINITY;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (dark[y]?.[x] || fixed[y]?.[x]) continue;
        const d = Math.hypot(x - (size - 1) / 2, y - (size - 1) / 2);
        if (d < best - 1e-6) {
          best = d;
          mx = x;
          my = y;
        }
      }
    }
  }
  const ox = mx + 0.5 - half;
  const oz = my + 0.5 - half;
  const spot = subject.plan(size, rand);
  const pixels: Pixel[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const isDark = dark[y]?.[x] === true;
      const cx = x + 0.5 - half;
      const cz = y + 0.5 - half;
      const pixel: Pixel = {
        cx,
        cz,
        dark: isDark,
        eye: false,
        fixed: fixed[y]?.[x] === true,
        from: 0,
        h: 0,
        inside: false,
        peak: DROP,
        t: 0,
        v: 1,
        x,
        y,
      };
      const inEye = eyes.some(
        (o) => x >= o.x - 1 && x < o.x + 8 && y >= o.y - 1 && y < o.y + 8,
      );
      if (inEye) {
        // A finder eye and its separator: a low ring, the floor, a plinth
        pixel.eye = true;
        pixel.h = isDark ? EYE_HEIGHT : 0;
      } else {
        const dx = cx - ox;
        const dz = cz - oz;
        const s = spot({
          dark: isDark,
          dx,
          dz,
          r: Math.hypot(dx, dz),
          theta: Math.atan2(dz, dx),
          x,
          y,
        });
        pixel.inside = s.inside === true;
        pixel.t = s.t;
        pixel.v = s.v ?? 1;
        pixel.wall = s.wall;
        pixel.zone = s.zone;
        if (isDark) {
          pixel.h = Math.max(0.1, s.h);
        } else if (
          pixel.inside &&
          (s.lift ?? subject.lift) > 0 &&
          !fixed[y]?.[x]
        ) {
          const h = s.h * (s.lift ?? subject.lift);
          pixel.h = h < 0.08 ? 0 : h;
        }
        if (pixel.h > 0) {
          pixel.peak = s.peak ?? DROP;
          pixel.from = Math.max(0, Math.min(s.from ?? 0, pixel.h - 0.6));
          if (pixel.from > 0) pixel.stem = s.stem;
        }
      }
      pixels.push(pixel);
    }
  }
  return { middle: { x: mx, y: my }, pixels };
}

/** A dark tile's top tone: its place in the family, with the drift. */
function topTone(p: Pixel, palette: PixelPalette, out: THREE.Color) {
  if (p.eye) {
    return deepen(out.setHex(palette.eye), EYE_MAX).multiplyScalar(
      0.86 + 0.14 * speck(p.x, p.y, 5),
    );
  }
  const n = drift(p.x, p.y, 4.5, 1);
  const t = p.t + (n - 0.5) * 0.36 + (speck(p.x, p.y, 3) - 0.5) * 0.12;
  const depth = 0.6 * drift(p.x, p.y, 3, 2) + 0.4 * speck(p.x, p.y, 5);
  return deepen(familyAt(palette, t, out), DARK_MAX).multiplyScalar(
    p.v * (0.72 + 0.28 * depth),
  );
}

/** A tile's side tone (seen only at an angle): the family as given. */
function sideTone(
  p: Pixel,
  palette: PixelPalette,
  side: number,
  out: THREE.Color,
) {
  if (p.eye) return out.setHex(palette.eye);
  const n = drift(p.x, p.y, 4.5, 1);
  return familyAt(palette, p.t + (n - 0.5) * 0.36, out).multiplyScalar(
    (p.inside ? side : SIDE) * (0.85 + 0.3 * n),
  );
}

const paletteOf = (subject: PixelSubject, colour: string | undefined) =>
  subject.palettes[colour ?? ""] ??
  (Object.values(subject.palettes)[0] as PixelPalette);

/**
 * The picture on its own, as flat colours: each module's tone as an sRGB
 * hex number, row by row (a dark tile's lighter facet; the floor's cream
 * on a light module). The scenes draw exactly this from above; tests read it.
 */
export function pixelPicture(
  subject: PixelSubject,
  dark: readonly (readonly boolean[])[],
  rand: () => number,
  colour: string,
): number[][] {
  const palette = paletteOf(subject, colour);
  const rows: number[][] = Array.from({ length: dark.length }, () => []);
  const tone = new THREE.Color();
  for (const p of planPixels(subject, dark, rand).pixels) {
    if (p.dark) topTone(p, palette, tone);
    else tone.setHex(CREAM);
    (rows[p.y] as number[])[p.x] = tone.getHex(THREE.SRGBColorSpace);
  }
  return rows;
}

/**
 * A dark tile's top: a square folded on one diagonal, the ridge at z = 0
 * and the two other corners a unit lower (scaled per tile), with a narrow
 * skirt closing its sides. The two facets are a shade apart. Drawn in the
 * XY plane from (−0.5, 0) to (0.5, 1), as the cards the tests know.
 */
function facetGeometry(): THREE.BufferGeometry {
  const a = [-0.5, 0, 0];
  const b = [0.5, 0, -1];
  const c = [0.5, 1, 0];
  const d = [-0.5, 1, -1];
  const a1 = [-0.5, 0, -1];
  const c1 = [0.5, 1, -1];
  const triangles: [number[], number[], number[], number][] = [
    [a, b, c, 1],
    [a, c, d, 0.7],
    [a, a1, b, 0.62],
    [c, b, c1, 0.62],
    [c, c1, d, 0.62],
    [a, d, a1, 0.62],
  ];
  const positions: number[] = [];
  const colours: number[] = [];
  for (const [p, q, r, shade] of triangles) {
    positions.push(...p, ...q, ...r);
    for (let i = 0; i < 3; i++) colours.push(shade, shade, shade);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** A tile's four sides, straight up, deeper towards the foot. */
function wallGeometry(): THREE.BufferGeometry {
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const index = box.index as THREE.BufferAttribute;
  const kept: number[] = [];
  // Without the top and bottom faces (groups 2 and 3 of a box)
  for (const g of box.groups) {
    if (g.materialIndex === 2 || g.materialIndex === 3) continue;
    for (let i = g.start; i < g.start + g.count; i++) kept.push(index.getX(i));
  }
  box.setIndex(kept);
  box.clearGroups();
  const position = box.getAttribute("position");
  const colours: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const shade = 0.45 + 0.55 * position.getY(i);
    colours.push(shade, shade, shade);
  }
  box.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  return box;
}

/** The floor: cream, with a very faint large lattice. */
function floorTexture(): THREE.CanvasTexture {
  return paintTexture(256, 256, (context) => {
    context.fillStyle = "#fff";
    context.fillRect(0, 0, 256, 256);
    context.strokeStyle = "rgba(120,96,60,0.045)";
    context.lineWidth = 2;
    for (const [x0, y0, x1, y1] of [
      [0, 128, 128, 0],
      [128, 256, 256, 128],
      [0, 128, 128, 256],
      [128, 0, 256, 128],
    ] as const) {
      context.beginPath();
      context.moveTo(x0, y0);
      context.lineTo(x1, y1);
      context.stroke();
    }
  });
}

/** A mesh that casts a shadow (the small things on top). */
export function pixelPart(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  position: readonly [number, number, number] = [0, 0, 0],
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.castShadow = true;
  return mesh;
}

/** A flat shape from a polygon, lying on the ground (y up), `depth` thick. */
export function flatShape(
  points: readonly (readonly [number, number])[],
  depth: number,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (const [i, [x, y]] of points.entries()) {
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
  }).rotateX(-Math.PI / 2);
}

/** A star's outline: `points` tips at `outer`, the notches at `inner`. */
export function starPoints(
  points: number,
  outer: number,
  inner: number,
): [number, number][] {
  const outline: [number, number][] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = Math.PI / 2 + (i * Math.PI) / points;
    outline.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return outline;
}

/** A convex polygon cut to the unit square whose low corner is (x0, z0). */
function clipToSquare(
  polygon: readonly [number, number][],
  x0: number,
  z0: number,
): [number, number][] {
  let points = polygon.map(([x, z]) => [x, z] as [number, number]);
  for (const [axis, edge, keepBelow] of [
    [0, x0, false],
    [0, x0 + 1, true],
    [1, z0, false],
    [1, z0 + 1, true],
  ] as const) {
    const next: [number, number][] = [];
    const inside = (q: [number, number]) =>
      keepBelow ? q[axis] <= edge : q[axis] >= edge;
    for (const [i, q] of points.entries()) {
      const r = points[(i + 1) % points.length] as [number, number];
      if (inside(q)) next.push(q);
      if (inside(q) !== inside(r)) {
        const f = (edge - q[axis]) / (r[axis] - q[axis]);
        next.push([q[0] + (r[0] - q[0]) * f, q[1] + (r[1] - q[1]) * f]);
      }
    }
    points = next;
    if (points.length < 3) return [];
  }
  return points;
}

/** A regular polygon's outline (a disc, near enough). */
export function discPoints(radius: number, sides = 16): [number, number][] {
  return Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * Math.PI * 2;
    return [Math.cos(a) * radius, Math.sin(a) * radius];
  });
}

/** A rectangle's outline round its middle: `width` across, `depth` away from you. */
export function rectPoints(width: number, depth: number): [number, number][] {
  const w = width / 2;
  const d = depth / 2;
  return [
    [-w, -d],
    [w, -d],
    [w, d],
    [-w, d],
  ];
}

/** The angled view shared by the picture-first scenes. */
export const PIXEL_ANGLED = {
  yaw: 45,
  pitch: 33,
  fov: 24,
  zoom: 1,
  targetY: 0,
};

/** Builds a picture-first scene for one subject. */
export function buildPixelScene(
  { choice, dark, rand, size }: BuildContext,
  subject: PixelSubject,
): THREE.Group {
  const half = size / 2;
  const tile = tileHalf(size);
  const group = new THREE.Group();
  const { middle, pixels } = planPixels(subject, dark, rand);
  const byCell = new Map(pixels.map((p) => [`${p.x},${p.y}`, p]));
  const darks = pixels.filter((p) => p.dark);
  const raised = pixels.filter((p) => !p.dark && p.h > 0);
  const dropOf = (p: Pixel) => Math.min(p.peak, (p.h - p.from) * 0.5);

  // ---- Materials (tones are set per tile; these carry the surface only)
  const matte = (extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ roughness: 0.84, ...extra });
  const facetTone = matte({
    flatShading: true,
    side: THREE.DoubleSide,
    vertexColors: true,
  });
  const creamTone = matte({ color: CREAM, roughness: 0.94 });
  const wallTone = matte({ roughness: 0.9, vertexColors: true });
  const bed = matte({ roughness: 1 });
  const floorMap = floorTexture();
  floorMap.repeat.set(tile / 2, tile / 2);
  const floor = matte({ color: CREAM, map: floorMap, roughness: 0.94 });
  const tileSide = matte({ color: 0xe4_da_c6 });
  const borderTone = matte({ roughness: 0.9 });
  const materials: PixelMaterials = {};
  for (const name of Object.keys(subject.slots)) {
    materials[name] = matte({ flatShading: true, roughness: 0.62 });
  }

  group.add(
    createTile({ floor, half: tile, side: tileSide, trim: borderTone }),
  );

  // ---- The dark bed: a flat mask exactly on the dark modules, under the tiles
  {
    const positions: number[] = [];
    for (const p of darks) {
      const x0 = p.cx - 0.5;
      const z0 = p.cz - 0.5;
      positions.push(x0, 0, z0, x0, 0, z0 + 1, x0 + 1, 0, z0 + 1);
      positions.push(x0, 0, z0, x0 + 1, 0, z0 + 1, x0 + 1, 0, z0);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3),
    );
    geometry.computeVertexNormals();
    const mask = new THREE.Mesh(geometry, bed);
    mask.position.y = 0.004;
    group.add(mask);
  }

  const flat = new THREE.Matrix4();
  const move = new THREE.Matrix4();
  const turn = new THREE.Matrix4();
  const edge = new THREE.Matrix4().makeTranslation(0, 0, TOP / 2);
  const lay = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
  const scale = new THREE.Matrix4();
  const instanced = (
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    count: number,
  ) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.userData.keep = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  };

  // ---- The dark tiles' tops: one folded square each, exactly over its module
  const darkTops = instanced(facetGeometry(), facetTone, darks.length);
  darkTops.userData.decor = true;
  darkTops.userData.cardRole = "dark";
  for (const [i, p] of darks.entries()) {
    // The fold runs one of four ways, tile by tile
    const quarter = Math.floor(speck(p.x, p.y, 7) * 4);
    move.makeTranslation(p.cx, p.h, p.cz);
    turn.makeRotationY((quarter * Math.PI) / 2);
    scale.makeScale(TOP, TOP, dropOf(p));
    flat.copy(move).multiply(turn).multiply(edge).multiply(lay).multiply(scale);
    darkTops.setMatrixAt(i, flat);
  }

  // ---- Light modules that rise with the subject: flat cream tops
  const meshes = [darkTops];
  if (raised.length > 0) {
    const lightTops = instanced(
      new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0),
      creamTone,
      raised.length,
    );
    lightTops.userData.decor = true;
    lightTops.userData.cardRole = "light";
    scale.makeScale(TOP, TOP, 1);
    for (const [i, p] of raised.entries()) {
      move.makeTranslation(p.cx, p.h, p.cz);
      flat.copy(move).multiply(edge).multiply(lay).multiply(scale);
      lightTops.setMatrixAt(i, flat);
      lightTops.setColorAt(i, WHITE);
    }
    meshes.push(lightTops);
  }

  // ---- Their sides: four walls each, straight up (edge-on from above)
  const standing = [...darks, ...raised];
  const walls = instanced(wallGeometry(), wallTone, standing.length);
  walls.userData.upright = true;
  for (const [i, p] of standing.entries()) {
    const h = Math.max(0.001, (p.dark ? p.h - dropOf(p) : p.h) - p.from);
    flat.makeScale(1, h, 1).setPosition(p.cx, p.from, p.cz);
    walls.setMatrixAt(i, flat);
  }
  meshes.push(walls);

  // ---- Columns under floating tiles (a trunk under its crown): sides only
  const stemmed = standing.filter((p) => p.stem);
  for (const slot of new Set(stemmed.map((p) => p.stem?.slot as string))) {
    const under = stemmed.filter((p) => p.stem?.slot === slot);
    const stems = instanced(
      wallGeometry(),
      materials[slot] as THREE.Material,
      under.length,
    );
    stems.userData.upright = true;
    for (const [i, p] of under.entries()) {
      const w = p.stem?.w ?? 1;
      flat.makeScale(w, p.from, w).setPosition(p.cx, 0, p.cz);
      stems.setMatrixAt(i, flat);
    }
    meshes.push(stems);
  }

  // ---- What stands in each finder eye
  for (const [i, o] of finderOrigins(size).entries()) {
    const piece = subject.eyePiece(materials, i);
    piece.position.set(o.x + 3.5 - half, EYE_HEIGHT, o.y + 3.5 - half);
    group.add(piece);
  }

  const home0 = byCell.get(`${middle.x},${middle.y}`) as Pixel;

  // ---- The things on top: accents first, each on its own module
  const used = new Set<string>();
  const stand = (object: THREE.Object3D, thing: PixelThing, y: number) => {
    if (!thing.rise) {
      object.position.y = y;
      return object;
    }
    const by = thing.rise.by(size);
    const post = pixelPart(
      new THREE.CylinderGeometry(0.06, 0.08, by, 5),
      materials[thing.rise.slot] as THREE.Material,
      [0, y + by / 2, 0],
    );
    object.position.y = y + by;
    return new THREE.Group().add(post, object);
  };
  const suits = (p: Pixel, thing: PixelThing) =>
    !p.eye &&
    (thing.on === "dark") === p.dark &&
    (thing.zone === undefined || thing.zone === p.zone) &&
    (thing.where === "any" || (thing.where === "inside") === p.inside);
  // ---- The counted things, each on a block of modules of one tone: the
  // large ones before the accents, the single-module ones after
  const placeCounted = (large: boolean) => {
    for (const thing of subject.things) {
      const span = thing.span ?? 1;
      if (!thing.count || span > 1 !== large) continue;
      const blocks: Pixel[][] = [];
      for (let y = 0; y + span <= size; y++) {
        for (let x = 0; x + span <= size; x++) {
          const cells: Pixel[] = [];
          for (let j = 0; j < span; j++) {
            for (let i = 0; i < span; i++) {
              cells.push(byCell.get(`${x + i},${y + j}`) as Pixel);
            }
          }
          if (cells.every((p) => !p.fixed && suits(p, thing)))
            blocks.push(cells);
        }
      }
      for (let i = blocks.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [blocks[i], blocks[j]] = [blocks[j] as Pixel[], blocks[i] as Pixel[]];
      }
      let left = Math.round(thing.count(size));
      for (const cells of blocks) {
        if (left <= 0) break;
        if (cells.some((p) => used.has(`${p.x},${p.y}`))) continue;
        const first = cells[0] as Pixel;
        const object = stand(
          thing.make(materials, rand, size),
          thing,
          Math.max(0.012, ...cells.map((p) => p.h)),
        );
        object.position.x = first.cx - 0.5 + span / 2;
        object.position.z = first.cz - 0.5 + span / 2;
        object.userData.block = [first.cx - 0.5, first.cz - 0.5, span];
        group.add(object);
        for (const p of cells) used.add(`${p.x},${p.y}`);
        left -= 1;
      }
    }
  };
  placeCounted(true);

  const accents = subject.things.filter((thing) => !thing.count);
  const taken = accentCells(dark, rand, (x, y) => {
    if (subject.topper && x === middle.x && y === middle.y) return false;
    const p = byCell.get(`${x},${y}`);
    if (!p || used.has(`${x},${y}`)) return false;
    const share = Math.max(
      0,
      ...accents.filter((thing) => suits(p, thing)).map((t) => t.share),
    );
    return rand() < share;
  });
  if (subject.topper) {
    taken.pop();
    used.add(`${middle.x},${middle.y}`);
  }
  for (const cell of taken) {
    const p = byCell.get(`${cell.x},${cell.y}`) as Pixel;
    const choices = accents.filter((thing) => suits(p, thing));
    let at = rand() * choices.reduce((sum, thing) => sum + thing.share, 0);
    const thing =
      choices.find((candidate) => {
        at -= candidate.share;
        return at <= 0;
      }) ?? (choices[0] as PixelThing);
    const object = stand(
      thing.make(materials, rand, size),
      thing,
      Math.max(0.012, p.h),
    );
    object.position.x = p.cx;
    object.position.z = p.cz;
    object.userData.accent = true;
    object.userData.cell = [p.cx - 0.5, p.cz - 0.5];
    group.add(object);
    used.add(`${p.x},${p.y}`);
  }
  group.userData.accentCount = taken.length + (subject.topper ? 1 : 0);

  placeCounted(false);

  // ---- Large flat shapes, cut along the modules' edges and toned by each
  for (const [layer, inlay] of (subject.inlays?.(size, rand) ?? []).entries()) {
    const outline = inlay.outline.map(([x, y]) => new THREE.Vector2(x, y));
    const positions: Record<"dark" | "light", number[]> = {
      dark: [],
      light: [],
    };
    const cx = home0.cx + inlay.at[0];
    const cz = home0.cz + inlay.at[1];
    const hole = (inlay.hole ?? []).map(([x, y]) => new THREE.Vector2(x, y));
    const all = [...outline, ...hole];
    for (const face of THREE.ShapeUtils.triangulateShape(
      outline,
      hole.length > 0 ? [hole] : [],
    )) {
      const corners = face.map((index) => {
        const point = all[index] as THREE.Vector2;
        return [cx + point.x, cz - point.y] as [number, number];
      });
      const xs = corners.map((c) => c[0]);
      const zs = corners.map((c) => c[1]);
      for (
        let mz = Math.floor(Math.min(...zs) + half);
        mz <= Math.floor(Math.max(...zs) + half);
        mz++
      ) {
        for (
          let mx = Math.floor(Math.min(...xs) + half);
          mx <= Math.floor(Math.max(...xs) + half);
          mx++
        ) {
          const p = byCell.get(`${mx},${mz}`);
          const role = p?.dark ? "dark" : "light";
          if (!p || p.eye || !inlay[role]) continue;
          const piece = clipToSquare(corners, p.cx - 0.5, p.cz - 0.5);
          const lying = p.h + 0.014 + layer * 0.004;
          const yAt = (q: [number, number]) =>
            inlay.height
              ? inlay.height(Math.hypot(q[0] - cx, q[1] - cz)) + layer * 0.004
              : lying;
          for (let i = 1; i + 1 < piece.length; i++) {
            const a = piece[0] as [number, number];
            let b = piece[i] as [number, number];
            let c = piece[i + 1] as [number, number];
            // Facing up, whichever way the outline ran
            const up =
              (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]);
            if (Math.abs(up) < 1e-9) continue;
            if (up < 0) [b, c] = [c, b];
            positions[role].push(
              a[0],
              yAt(a),
              a[1],
              b[0],
              yAt(b),
              b[1],
              c[0],
              yAt(c),
              c[1],
            );
          }
        }
      }
    }
    for (const role of ["dark", "light"] as const) {
      const slot = inlay[role];
      if (!slot || positions[role].length === 0) continue;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(positions[role], 3),
      );
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(geometry, materials[slot]);
      mesh.receiveShadow = true;
      mesh.castShadow = inlay.height !== undefined;
      group.add(mesh);
    }
    if (inlay.height && inlay.post) {
      const top = inlay.height(0);
      const post = pixelPart(
        new THREE.CylinderGeometry(0.22, 0.3, top, 6),
        materials[inlay.post] as THREE.Material,
        [cx, top / 2, cz],
      );
      post.userData.upright = true;
      group.add(post);
    }
  }

  // ---- The topper: upright and large at an angle, flat in its module facing you
  const home = home0;
  const topper = subject.topper?.make(materials);
  const topperSize = subject.topper?.size(size) ?? 1;
  if (topper) {
    topper.rotation.order = "YXZ";
    topper.rotation.y = (PIXEL_ANGLED.yaw * Math.PI) / 180;
    topper.position.set(home.cx, home.h, home.cz);
    // It moves with the turn: never merged into the scene's static parts
    topper.userData.keep = true;
    topper.userData.accent = true;
    topper.userData.cell = [home.cx - 0.5, home.cz - 0.5];
    group.add(topper);
  }

  // ---- The border: one hairline and one row of small motifs, pale
  const inner = quietHalf(size);
  {
    const line = inner + 0.8;
    for (const [w, d, x, z] of [
      [line * 2 + 0.07, 0.07, 0, -line],
      [line * 2 + 0.07, 0.07, 0, line],
      [0.07, line * 2 + 0.07, -line, 0],
      [0.07, line * 2 + 0.07, line, 0],
    ] as const) {
      const rule = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.03, d),
        borderTone,
      );
      rule.position.set(x, 0.015, z);
      rule.userData.offCode = true;
      group.add(rule);
    }
    const row = inner + 1.75;
    const count = Math.round((row * 2) / 1.5);
    const spots: [number, number, number][] = [];
    for (let i = 0; i < count; i++) {
      const along = -row + ((i + 0.5) * row * 2) / count;
      spots.push([along, -row, 0], [row, along, -Math.PI / 2]);
      spots.push([-along, row, Math.PI], [-row, -along, Math.PI / 2]);
    }
    const motifs = instanced(
      flatShape(subject.motif, 0.03),
      borderTone,
      spots.length,
    );
    motifs.userData.offCode = true;
    motifs.castShadow = false;
    for (const [i, [x, z, angle]] of spots.entries()) {
      flat.makeRotationY(angle).setPosition(x, 0.004, z);
      motifs.setMatrixAt(i, flat);
    }
  }

  const tallest = pixels.reduce((top, p) => Math.max(top, p.h), 1.5);
  group.userData.framePoints = [
    new THREE.Vector3(
      home.cx,
      topper ? home.h + topperSize * 1.05 : tallest + 0.4,
      home.cz,
    ),
    ...[
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ].flatMap(([sx, sz]) => [
      new THREE.Vector3((sx as number) * tile, 1.2, (sz as number) * tile),
      new THREE.Vector3((sx as number) * tile, -SLAB, (sz as number) * tile),
    ]),
  ];
  group.userData.radius = tile * Math.SQRT2;
  group.userData.faceRadius = tile;

  // ---- Colour (in place) and the turn (the camera's; only the topper lies down)
  const tone = new THREE.Color();
  group.userData.applyOptions = (options: { colour: string }) => {
    const palette = paletteOf(subject, options.colour);
    for (const [i, p] of darks.entries()) {
      darkTops.setColorAt(i, topTone(p, palette, tone));
    }
    for (const [name, slot] of Object.entries(subject.slots)) {
      const colour = (materials[name] as THREE.MeshStandardMaterial).color;
      colour.setHex(palette.things[name] ?? 0x80_80_80);
      if (slot === "base") deepen(colour, BASE_MAX);
      else if (slot === "bright") deepen(colour, BRIGHT_MAX);
      else if (slot === "dark") deepen(colour, ACCENT_MAX);
      else if (slot === "light") paleTo(colour, LIGHT_MIN);
      else if (slot === "pale") paleTo(colour, PALE_MIN);
    }
    for (const [i, p] of standing.entries()) {
      walls.setColorAt(
        i,
        p.wall && materials[p.wall]
          ? tone.copy((materials[p.wall] as THREE.MeshStandardMaterial).color)
          : sideTone(p, palette, subject.side ?? SIDE, tone),
      );
    }
    for (const mesh of [darkTops, walls]) {
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    deepen(familyAt(palette, 0.5, bed.color), DARK_MAX - 0.04);
    borderTone.color.setHex(palette.border);
  };
  group.userData.onTurn = (t: number) => {
    // Facing you the light is straight overhead: no tile shades its neighbour
    const faced = t > 0.995;
    for (const mesh of meshes) mesh.castShadow = !faced;
    if (topper) {
      const down = smooth(0.45, 1, t);
      const s = topperSize + (1 - topperSize) * down;
      topper.scale.setScalar(s);
      topper.rotation.x = (-Math.PI / 2) * down;
      topper.position.y = home.h + 0.05 + 0.5 * s * (1 - down);
    }
  };
  group.userData.applyOptions({ colour: choice?.colour ?? "" });
  group.userData.onTurn(0);
  return group;
}

/** The scene for a subject: calm light, one soft shadow, nothing in the air. */
export function pixelScene(subject: PixelSubject): SceneDefinition {
  return {
    id: subject.id,
    limits: { maxW: 1, maxH: 1 },
    angled: subject.angled ?? PIXEL_ANGLED,
    sun: { azimuth: -50, elevation: 40, color: 0xff_f0_e0, intensity: 2.2 },
    hemisphere: { sky: 0xdc_e6_f6, bounce: 0xff_f4_e8, intensity: 0.6 },
    ground: 0xf7_f4_ee,
    snow: 0,
    hero: {
      calm: true,
      environment: 0.5,
      exposure: 1,
      light: { sunAngled: 2.2, sunFaced: 1.02, skyAngled: 0.6, skyFaced: 0.36 },
      bloom: { strength: 0, radius: 0.2, threshold: 9 },
      snowfall: 0,
    },
    build: (context) => buildPixelScene(context, subject),
  };
}
