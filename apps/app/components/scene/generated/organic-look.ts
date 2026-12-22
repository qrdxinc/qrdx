import * as THREE from "three";
import {
  type AirKind,
  type CardPose,
  deepen,
  lightnessOf,
  type Module,
  speck,
  TILE_MAX,
} from "../scenes/organic-kit";
import type { PlantLook } from "../scenes/organic-plants-kit";
import type { SceneSpec, SpecPalette, SpecShape, SpecZone } from "./spec";

// A generated scene's colours in the organic look (./organic-adapter.ts):
// each spec palette becomes a look the plant scaffold understands (the
// code's tile families from above, the stone, the grass and the air at an
// angle), plus the tones the subject is drawn in at an angle. And the
// spec's patterns, zones and shapes as tones over the code: every dark
// module's tile stays in one narrow dark band (`TILE_FLOOR` to `TILE_TOP`,
// under the kit's `TILE_MAX`), whatever hue the spec gives it, so the code
// reads from above for every palette.

/** A `#rrggbb` as a number. */
export const hexOf = (css: string) => Number.parseInt(css.slice(1), 16);

const hsl = { h: 0, l: 0, s: 0 };

/** `hex` at HSL lightness `l` (sRGB), its saturation held between `low` and `high`. */
export function lifted(hex: number, l: number, low = 0.3, high = 0.85) {
  const colour = new THREE.Color(hex);
  colour.getHSL(hsl, THREE.SRGBColorSpace);
  colour.setHSL(
    hsl.h,
    Math.min(high, Math.max(low, hsl.s)),
    l,
    THREE.SRGBColorSpace,
  );
  return colour.getHex();
}

/** `a` towards `b` by `f` (sRGB numbers). */
export function mixed(a: number, b: number, f: number) {
  return new THREE.Color(a).lerp(new THREE.Color(b), f).getHex();
}

/**
 * The band every dark module's tile sits in (sRGB lightness): a darker spec
 * colour is lifted to the floor, a lighter one deepened to the top, so the
 * tiles differ by hue and a little jitter, hardly by lightness. Measured on
 * 210 random sanitised specs (tests/scene/generated-fuzz.test.ts, the
 * short link's small decode at 96 px): tiles spread from 0.19 to 0.30, as
 * the kit allows (`TILE_MAX`), left 40 of 406 plainest pictures fragile;
 * with every tile at 0.22 or under, 6; at 0.18 or under, 1. Tiles far apart
 * in lightness cost the same decode (organic scene guide section 9: at 0.17
 * to 0.30 a deep family under a light one failed it).
 */
export const TILE_FLOOR = 0.2;
export const TILE_TOP = 0.22;
/**
 * Safety level 3's one tile lightness: no tile of those 406 plainest
 * pictures failed with every dark module one tone at 0.12, 0.18 or 0.22,
 * where one tone at 0.25 to 0.30 failed 237 (the decoder's binariser reads
 * a wide even mid-dark area poorly); 0.18 keeps a margin both ways.
 */
export const PLAIN_TILE = 0.18;

/** A dark module's tone from any colour: its hue kept, its lightness in the band. */
export function darkTile(hex: number, out: THREE.Color): THREE.Color {
  out.setHex(hex);
  for (let i = 0; i < 90 && lightnessOf(out) < TILE_FLOOR; i++) {
    out.setRGB(
      Math.min(1, out.r * 1.06 + 0.002),
      Math.min(1, out.g * 1.06 + 0.002),
      Math.min(1, out.b * 1.06 + 0.002),
      THREE.LinearSRGBColorSpace,
    );
  }
  return deepen(out, Math.min(TILE_TOP, TILE_MAX));
}

const srgb = new THREE.Color();

/** Level 3's tile from any colour: its hue kept, at exactly `PLAIN_TILE` lightness. */
export function plainTile(hex: number, out: THREE.Color): THREE.Color {
  darkTile(hex, out);
  srgb.copy(out).convertLinearToSRGB();
  const l = 0.299 * srgb.r + 0.587 * srgb.g + 0.114 * srgb.b;
  if (l > 0) srgb.multiplyScalar(PLAIN_TILE / l);
  return out.copy(srgb).convertSRGBToLinear();
}

/** A generated scene's look: the plant scaffold's, and its palette's tones at an angle. */
export interface GeneratedLook extends PlantLook {
  /** The palette's accents and pale colours */
  accentList: readonly number[];
  paleList: readonly number[];
  /** The family as given, deepest first */
  family: readonly [number, number, number];
  /** Each family colour lifted to a lit tone (deepest first) */
  litByFamily: readonly [number, number, number];
  /** Lit tones lightest first (crowns, mounds, flowers) */
  lit: readonly number[];
  /** The subject's shade: its own colour in shadow */
  shade: number;
}

const GRASS = [0x6c_c0_30, 0x58_ae_2a, 0x86_d0_3e, 0x4a_9c_28] as const;
const WARM_STONE = [0xd2_ca_ba, 0xc3_ba_a8] as const;
const COOL_STONE = [0xd6_dc_e4, 0xc4_cd_d8] as const;

/** A palette as a look (`p0`, `p1`, `p2` are made from the spec's palettes in order). */
export function lookOf(palette: SpecPalette, spec: SceneSpec): GeneratedLook {
  const family = palette.family.map(hexOf) as [number, number, number];
  const eye = hexOf(palette.eye);
  const accentList = palette.accents.map(hexOf);
  const paleList = palette.pale.map(hexOf);
  const litByFamily = [
    lifted(family[0], 0.44),
    lifted(family[1], 0.54),
    lifted(family[2], 0.64),
  ] as const;
  const lit = [
    lifted(family[2], 0.72),
    litByFamily[2],
    litByFamily[1],
    litByFamily[0],
  ];
  const snow = spec.ambience === "snow";
  const air: AirKind[] = spec.ambience === "none" ? [] : [spec.ambience];
  const airColours: Partial<Record<AirKind, readonly number[]>> = {};
  if (spec.ambience === "petals") {
    airColours.petals = [
      ...paleList.map((hex) => lifted(hex, 0.86, 0.2, 0.8)),
      lifted(family[2], 0.84, 0.2, 0.8),
    ];
  }
  if (spec.ambience === "leaves") airColours.leaves = lit;
  return {
    accentList,
    air,
    airColours,
    // The subject's modules in its family; the ground's a shade apart,
    // towards the eyes' colour
    canopy: family,
    eye,
    family,
    flecks: accentList,
    grass: snow ? [] : [...GRASS],
    ground: family.map((hex) => mixed(hex, eye, 0.45)),
    lit,
    litByFamily,
    pale: mixed(paleList[0] as number, 0xff_ff_ff, 0.4),
    paleList,
    shade: lifted(family[0], 0.24, 0.3, 0.7),
    stone: snow ? COOL_STONE : WARM_STONE,
    tip: snow ? 0xff_ff_ff : 0xe8_e8_6a,
    tipMix: snow ? 0 : 0.5,
  };
}

// ---- Where things are on the subject: zones and tone patterns

/** Whether a point `r` from the middle (`R` the subject's radius) is in a zone. */
export function inZone(
  zone: SpecZone,
  r: number,
  R: number,
  onSubject: boolean,
): boolean {
  if (zone === "ground") return !onSubject;
  if (!onSubject) return false;
  const f = r / R;
  if (zone === "centre") return f < 0.34;
  if (zone === "body") return f >= 0.34 && f < 0.78;
  if (zone === "edge") return f >= 0.72;
  return f >= 0.84; // rim
}

/** Which of the family's three colours a module of the subject takes, by the spec's tone pattern. */
export function patternIndex(
  tone: SceneSpec["subject"]["tone"],
  x: number,
  z: number,
  R: number,
  seed: number,
  cellX: number,
  cellY: number,
): 0 | 1 | 2 {
  if (tone === "rings") {
    const width = Math.max(1.6, R / 3.4);
    return ([2, 1, 0] as const)[Math.floor(Math.hypot(x, z) / width) % 3] as
      | 0
      | 1
      | 2;
  }
  if (tone === "radial") {
    const a = (Math.atan2(z, x) + Math.PI * 2 + 0.3) % (Math.PI * 2);
    return (Math.floor((a / (Math.PI * 2)) * 6) % 3) as 0 | 1 | 2;
  }
  if (tone === "clumps") {
    const s = (seed % 13) * 0.7;
    const n =
      Math.sin(x * 0.42 + s) * Math.sin(z * 0.36 - s) +
      0.55 * Math.sin(x * 0.17 + z * 0.23 + s * 2);
    return n < -0.35 ? 0 : n < 0.35 ? 1 : 2;
  }
  return Math.min(2, Math.floor(speck(cellX, cellY, seed + 3) * 3)) as
    | 0
    | 1
    | 2;
}

/** A colour along the family: `t` 0 its deepest, 1 its lightest. */
export function alongFamily(
  family: readonly [number, number, number],
  t: number,
): number {
  const f = Math.min(1, Math.max(0, t)) * 2;
  const i = Math.min(1, Math.floor(f));
  return mixed(family[i] as number, family[i + 1] as number, f - i);
}

// ---- Shapes: parametric outlines, never free points

/** An outline round (0, 0), about 1 in radius, `up` along +v; `hole` for a ring. */
export interface Outline {
  hole?: THREE.Vector2[];
  outer: THREE.Vector2[];
}

const circle = (r: number, n = 48) =>
  Array.from({ length: n }, (_, k) => {
    const a = (k / n) * Math.PI * 2;
    return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
  });

/** Round a centre, the furthest a ray at angle `a` leaves a union of circles `[x, y, r]`. */
function unionReach(circles: readonly (readonly number[])[], a: number) {
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  let far = 0;
  for (const [cx, cy, r] of circles as [number, number, number][]) {
    const b = dx * cx + dy * cy;
    const c = cx * cx + cy * cy - r * r;
    const d = b * b - c;
    if (d >= 0) far = Math.max(far, b + Math.sqrt(d));
  }
  return far;
}

const CLOUD = [
  [-0.5, -0.12, 0.42],
  [0.02, 0.16, 0.56],
  [0.5, -0.1, 0.44],
  [0, -0.26, 0.42],
] as const;

/** A shape's outline: `points` is a star's or petals' count. */
export function outlineOf(shape: SpecShape, points = 5): Outline {
  const n = Math.max(4, Math.min(12, Math.round(points)));
  switch (shape) {
    case "disc":
      return { outer: circle(1) };
    case "ring":
      return { hole: circle(0.56), outer: circle(1) };
    case "star":
      return {
        outer: Array.from({ length: n * 2 }, (_, k) => {
          const r = k % 2 === 0 ? 1 : 0.46;
          const a = Math.PI / 2 + (k * Math.PI) / n;
          return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
        }),
      };
    case "petals":
      return {
        outer: Array.from({ length: 120 }, (_, k) => {
          const a = (k / 120) * Math.PI * 2;
          const r = 0.5 + 0.5 * Math.abs(Math.cos((n * a) / 2)) ** 0.8;
          return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
        }),
      };
    case "leaf": {
      const side = Array.from({ length: 24 }, (_, k) => {
        const s = k / 23;
        return [0.5 * Math.sin(Math.PI * s) ** 0.9, 1 - 2 * s] as const;
      });
      return {
        outer: [
          ...side.map(([w, v]) => new THREE.Vector2(w, v)),
          ...side
            .slice(1, -1)
            .reverse()
            .map(([w, v]) => new THREE.Vector2(-w, v)),
        ],
      };
    }
    case "heart":
      return {
        outer: Array.from({ length: 96 }, (_, k) => {
          const t = (k / 96) * Math.PI * 2;
          const x = 16 * Math.sin(t) ** 3;
          const y =
            13 * Math.cos(t) -
            5 * Math.cos(2 * t) -
            2 * Math.cos(3 * t) -
            Math.cos(4 * t);
          return new THREE.Vector2(x / 17, (y + 2.5) / 17);
        }),
      };
    case "drop":
      return {
        outer: Array.from({ length: 72 }, (_, k) => {
          const t = (k / 72) * Math.PI * 2;
          return new THREE.Vector2(
            0.95 * Math.sin(t) * Math.sin(t / 2),
            Math.cos(t),
          );
        }),
      };
    case "diamond":
      return {
        outer: [
          new THREE.Vector2(0, 1),
          new THREE.Vector2(-0.72, 0),
          new THREE.Vector2(0, -1),
          new THREE.Vector2(0.72, 0),
        ],
      };
    case "cloud":
      return {
        outer: Array.from({ length: 96 }, (_, k) => {
          const a = (k / 96) * Math.PI * 2;
          const r = unionReach(CLOUD, a);
          return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
        }),
      };
    default: {
      // wave: a band rising and falling across
      const top = Array.from({ length: 33 }, (_, k) => {
        const u = -1 + (2 * k) / 32;
        return new THREE.Vector2(u, 0.3 * Math.sin(Math.PI * u * 1.5) + 0.24);
      });
      const bottom = top
        .map((p) => new THREE.Vector2(p.x, p.y - 0.48))
        .reverse();
      return { outer: [...top, ...bottom] };
    }
  }
}

function inPolygon(points: readonly THREE.Vector2[], u: number, v: number) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i] as THREE.Vector2;
    const b = points[j] as THREE.Vector2;
    if (
      a.y > v !== b.y > v &&
      u < ((b.x - a.x) * (v - a.y)) / (b.y - a.y) + a.x
    ) {
      inside = !inside;
    }
  }
  return inside;
}

/** Whether (`u`, `v`) is inside an outline. */
export const insideOutline = (outline: Outline, u: number, v: number) =>
  inPolygon(outline.outer, u, v) &&
  !(outline.hole && inPolygon(outline.hole, u, v));

/** A spec shape placed on the floor: its outline, middle and radius in modules. */
export interface PlacedShape {
  onDark: number;
  onLight: number;
  outline: Outline;
  radius: number;
  x: number;
  z: number;
}

/** The spec's shapes on the floor, for a subject `R` modules across its radius. */
export function placeShapes(
  shapes: SceneSpec["shapes"],
  R: number,
): PlacedShape[] {
  return shapes.map((shape) => ({
    onDark: shape.onDark,
    onLight: shape.onLight,
    outline: outlineOf(shape.shape, shape.points),
    radius: Math.max(1, shape.size * R),
    x: shape.offset[0] * R,
    // The faced code reads with its top row away from you: up is -z
    z: -shape.offset[1] * R,
  }));
}

/** The last shape over a floor point (later shapes lie over earlier ones), or null. */
export function shapeAt(
  shapes: readonly PlacedShape[],
  x: number,
  z: number,
): PlacedShape | null {
  for (let i = shapes.length - 1; i >= 0; i--) {
    const shape = shapes[i] as PlacedShape;
    const u = (x - shape.x) / shape.radius;
    const v = -(z - shape.z) / shape.radius;
    if (u * u + v * v <= 1.05 && insideOutline(shape.outline, u, v)) {
      return shape;
    }
  }
  return null;
}

// ---- The faced tones, and the same patterns on the subject at an angle

/** What the tones read from the spec (after the ladder). */
export interface TonePlan {
  /** The subject's radius on the floor, in modules */
  R: number;
  shapes: readonly PlacedShape[];
  tone: SceneSpec["subject"]["tone"];
  zones: SceneSpec["zones"];
}

/** A dark module's faced tone: its shape's accent, its zone's or its pattern's family colour, held in the dark band. */
export function faceTone(
  plan: TonePlan,
  look: GeneratedLook,
  cell: Module,
  onSubject: boolean,
  seed: number,
  out: THREE.Color,
): THREE.Color {
  const jitter = 0.88 + 0.12 * speck(cell.x, cell.y, seed + 7);
  if (cell.eye) return darkTile(look.eye, out).multiplyScalar(jitter);
  const shape = shapeAt(plan.shapes, cell.cx, cell.cz);
  if (shape && shape.onDark >= 0) {
    const accent = look.accentList[shape.onDark % look.accentList.length];
    return darkTile(accent as number, out).multiplyScalar(jitter);
  }
  for (let i = plan.zones.length - 1; i >= 0; i--) {
    const zone = plan.zones[i] as SceneSpec["zones"][number];
    if (inZone(zone.zone, cell.r, plan.R, onSubject)) {
      return darkTile(alongFamily(look.family, zone.t), out).multiplyScalar(
        jitter * (0.84 + 0.16 * zone.v),
      );
    }
  }
  const family = onSubject ? look.family : look.ground;
  const index = onSubject
    ? patternIndex(plan.tone, cell.cx, cell.cz, plan.R, seed, cell.x, cell.y)
    : Math.min(2, Math.floor(speck(cell.x, cell.y, seed + 3) * 3));
  return darkTile(family[index] as number, out).multiplyScalar(jitter);
}

const lum = (c: THREE.Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const scratch = new THREE.Color();

/**
 * A card or piece of the subject at an angle in the spec's pattern: the
 * family colour its module's pattern, zone or shape gives, at the
 * brightness its place in the light gave it (`pose.tone` as the kit lit
 * it, against `reference`, the look's middle lit tone).
 */
export function patternTone(
  plan: TonePlan,
  look: GeneratedLook,
  home: readonly [number, number],
  tone: THREE.Color,
  reference: number,
  seed: number,
  grid: { at: (x: number, y: number) => Module | undefined; half: number },
): void {
  const [hx, hz] = home;
  const cell = grid.at(
    Math.floor(hx + grid.half),
    Math.floor(hz + grid.half),
  ) as Module | undefined;
  const shape = shapeAt(plan.shapes, hx, hz);
  let hex: number | null = null;
  let value = 1;
  if (shape && shape.onDark >= 0) {
    hex = lifted(
      look.accentList[shape.onDark % look.accentList.length] as number,
      0.56,
      0.45,
      0.95,
    );
  } else if (shape && shape.onLight >= 0) {
    hex = look.paleList[shape.onLight % look.paleList.length] as number;
  } else {
    const r = Math.hypot(hx, hz);
    for (let i = plan.zones.length - 1; i >= 0 && hex === null; i--) {
      const zone = plan.zones[i] as SceneSpec["zones"][number];
      if (inZone(zone.zone, r, plan.R, true)) {
        hex = lifted(alongFamily(look.family, zone.t), 0.54);
        value = 0.8 + 0.2 * zone.v;
      }
    }
    if (hex === null && plan.tone !== "even" && cell) {
      const index = patternIndex(
        plan.tone,
        hx,
        hz,
        plan.R,
        seed,
        cell.x,
        cell.y,
      );
      hex = look.litByFamily[index] as number;
    }
  }
  if (hex === null) return;
  const bright = lum(tone) / Math.max(0.02, lum(scratch.setHex(reference)));
  tone.setHex(hex).multiplyScalar(Math.min(1.5, bright * value));
}

/** Recolours a set of cards in the spec's pattern (none for an even tone with no zones or shapes). */
export function patternCards(
  poses: CardPose[],
  plan: TonePlan,
  look: GeneratedLook,
  reference: number,
  seed: number,
  grid: { at: (x: number, y: number) => Module | undefined; half: number },
) {
  if (
    plan.tone === "even" &&
    plan.zones.length === 0 &&
    plan.shapes.length === 0
  ) {
    return;
  }
  for (const pose of poses) {
    patternTone(plan, look, pose.home, pose.tone, reference, seed, grid);
  }
}
