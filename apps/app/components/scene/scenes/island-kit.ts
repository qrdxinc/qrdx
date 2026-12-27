import * as THREE from "three";
import type { BackdropId, LightId } from "../catalog";
import { ISLAND_SETTINGS, ISLAND_VIEW } from "../island-sky";
import { type CentreArea, type CentreSlot, centreArea } from "./centre-piece";
import type { BuildContext, IslandSetting, SceneDefinition } from "./types";

/**
 * The sky-island kit. A scene is an island floating over a sea of clouds,
 * and its top is the code: the code and a quiet zone of 4 modules, with a
 * free rim round it. Dark modules carry dark-topped things (trees, rocks,
 * hedges, ponds, dark-roofed houses); light modules carry pale-topped
 * things (pale cottages, blossom, sheep, stalls) or a pale meadow. The
 * data modules are joined into same-colour rectangles on one ground level
 * (1×1 up to 3×2), so things can be bigger than a module. The ground rises
 * in a terraced hill to the back; the three finder eyes are the scene's
 * landmarks on flat plateaus inside their pale separators; the timing rows
 * link them and the alignment patterns are small set pieces. A scene may
 * instead stand one landmark in the middle, in a square cleared the way a
 * logo's is (`centre`, centre-piece.ts), and keep its eyes low. Under the
 * island hangs a cliff in strata that tapers to a point; streams pour off
 * the rim; balloons, birds and small rocks float round it, outside the
 * code. The stage draws the sky, the clouds and the camera (stage.ts,
 * island mode).
 *
 * The rule (tests/scene/island.test.ts):
 * - The turn is the camera only: nothing here changes with it.
 * - From straight above the island's top is the code: every dark module's
 *   topmost surface is at most `TOP_DARK` light, every light module's at
 *   least `TOP_PALE`; everything stands inside its own module or
 *   rectangle, `MARGIN` in from its edges.
 * - Nothing that moves is ever over the code and its quiet zone; inside
 *   it only leaves sway (less than `MARGIN`), sails turn in their own
 *   plan and water shimmers.
 *
 * Units are modules; x right, z towards the code's last row, y up; the
 * code's middle at the origin. Everything is built into a few merged
 * meshes (still parts, swaying leaves, lit glass), coloured by paint ids,
 * so a colour or a light changes in place without a rebuild.
 */

/** Modules of quiet zone round the code on the island's top. */
export const ISLAND_QUIET = 4;
/** The lightest a dark module's top may be (sRGB lightness of its colour, 0–1). */
export const TOP_DARK = 0.3;
/** The darkest a light module's top may be. */
export const TOP_PALE = 0.8;
/** How far in from its module's or rectangle's edge everything stands. */
export const MARGIN = 0.04;
/** How far a leaf's top sways, at most, across and along (under `MARGIN`). */
export const SWAY = { x: 0.03, z: 0.022 } as const;

const LIGHT_INDEX: Record<LightId, number> = { day: 0, golden: 1, night: 2 };

// ------------------------------------------------------------------ paint

/** A palette: colours (sRGB hex) by name, or lists to pick from. */
export type IslandPalette = Record<string, number | readonly number[]>;

interface BasePaint {
  key: string;
  /** A multiplier (a little jitter, or a glow's strength) */
  k: number;
  /** Day, golden and night multipliers (lit glass) */
  lit: readonly [number, number, number] | null;
  pick: number;
}

interface MixPaint {
  a: number;
  b: number;
  w: number;
}

/** Paint ids: a colour's name, pick, jitter and glow, resolved per palette and light. */
class Paints {
  private readonly entries: (BasePaint | MixPaint)[] = [];
  private readonly index = new Map<string, number>();

  id(
    key: string,
    pick = 0,
    k = 1,
    lit: readonly [number, number, number] | null = null,
  ): number {
    const name = `${key}|${pick}|${k.toFixed(3)}|${lit?.join(",") ?? ""}`;
    let id = this.index.get(name);
    if (id === undefined) {
      id = this.entries.length;
      this.entries.push({ key, k, lit, pick });
      this.index.set(name, id);
    }
    return id;
  }

  /** `w` of the way from paint `a` to paint `b` (quantised to sixteenths). */
  mix(a: number, b: number, w: number): number {
    const q = Math.round(Math.min(1, Math.max(0, w)) * 16) / 16;
    if (q <= 0) return a;
    if (q >= 1 || a === b) return b;
    const name = `mix|${a}|${b}|${q}`;
    let id = this.index.get(name);
    if (id === undefined) {
      id = this.entries.length;
      this.entries.push({ a, b, w: q });
      this.index.set(name, id);
    }
    return id;
  }

  /** Linear RGB for every paint id under a palette and a light. */
  resolve(palette: IslandPalette, light: LightId): Float32Array {
    const out = new Float32Array(this.entries.length * 3);
    const colour = new THREE.Color();
    const li = LIGHT_INDEX[light];
    for (const [i, entry] of this.entries.entries()) {
      if ("a" in entry) {
        for (let j = 0; j < 3; j++) {
          const from = out[entry.a * 3 + j] ?? 0;
          const to = out[entry.b * 3 + j] ?? 0;
          out[i * 3 + j] = from + (to - from) * entry.w;
        }
        continue;
      }
      const value = palette[entry.key];
      const hex = Array.isArray(value)
        ? (value[entry.pick % value.length] as number)
        : ((value as number | undefined) ?? 0xff_00_ff);
      colour.setHex(hex).multiplyScalar(entry.k * (entry.lit?.[li] ?? 1));
      out[i * 3] = colour.r;
      out[i * 3 + 1] = colour.g;
      out[i * 3 + 2] = colour.b;
    }
    return out;
  }

  /** The base colour (linear, unlit) of a paint under a palette, for checks. */
  colourOf(id: number, palette: IslandPalette, light: LightId): THREE.Color {
    const rgb = this.resolve(palette, light);
    return new THREE.Color(rgb[id * 3], rgb[id * 3 + 1], rgb[id * 3 + 2]);
  }
}

// ------------------------------------------------------------------ geometry

/** A box's paints: its top, its sides (and their foot), the ±x sides, its bottom. */
export interface BoxPaint {
  bottom?: number;
  low?: number;
  lowx?: number;
  side?: number;
  /** Skip the bottom face (the default; a hanging part shows it) */
  skipBottom?: boolean;
  skipTop?: boolean;
  /** Sways from `[0]` up over `[1]` (leaves only) */
  sway?: readonly [number, number];
  sx?: number;
  top: number;
}

type V3 = readonly [number, number, number];

/** A merged mesh being built: corners, flat normals, paint ids and sway weights. */
export class Geo {
  /** Where its mesh goes (the island's group when null) */
  holder: THREE.Object3D | null = null;
  readonly ids: number[] = [];
  /** Its own material (the island's solid one when null) */
  material: THREE.Material | null = null;
  mesh: THREE.Mesh | null = null;
  readonly n: number[] = [];
  readonly p: number[] = [];
  readonly s: number[] = [];
  private readonly track: (x: number, z: number) => void;

  constructor(track: (x: number, z: number) => void) {
    this.track = track;
  }

  /** One corner. */
  private vertex(v: V3, normal: V3, id: number, sway: number) {
    this.p.push(v[0], v[1], v[2]);
    this.n.push(normal[0], normal[1], normal[2]);
    this.ids.push(id);
    this.s.push(sway);
    this.track(v[0], v[2]);
  }

  /** A quad (corners in order), as two triangles. */
  quad(
    v: readonly [V3, V3, V3, V3],
    normal: V3,
    ids: readonly [number, number, number, number],
    sway?: (y: number) => number,
  ) {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const corner = v[i] as V3;
      this.vertex(corner, normal, ids[i] as number, sway ? sway(corner[1]) : 0);
    }
  }

  /** A triangle with its own flat normal. */
  tri(a: V3, b: V3, c: V3, ids: readonly [number, number, number]) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const nx =
      (u[1] as number) * (w[2] as number) - (u[2] as number) * (w[1] as number);
    const ny =
      (u[2] as number) * (w[0] as number) - (u[0] as number) * (w[2] as number);
    const nz =
      (u[0] as number) * (w[1] as number) - (u[1] as number) * (w[0] as number);
    const len = Math.hypot(nx, ny, nz) || 1;
    const normal: V3 = [nx / len, ny / len, nz / len];
    this.vertex(a, normal, ids[0], 0);
    this.vertex(b, normal, ids[1], 0);
    this.vertex(c, normal, ids[2], 0);
  }

  /** An axis-aligned box. */
  box(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    o: BoxPaint,
  ) {
    const top = o.top;
    const side = o.side ?? top;
    const low = o.low ?? side;
    const sx = o.sx ?? side;
    const lowx = o.lowx ?? (o.sx === undefined ? low : o.sx);
    const bottom = o.bottom ?? low;
    const sw = o.sway
      ? (y: number) =>
          Math.max(
            0,
            Math.min(1, (y - (o.sway?.[0] ?? 0)) / (o.sway?.[1] ?? 1)),
          )
      : undefined;
    if (!o.skipTop) {
      this.quad(
        [
          [x0, y1, z0],
          [x0, y1, z1],
          [x1, y1, z1],
          [x1, y1, z0],
        ],
        [0, 1, 0],
        [top, top, top, top],
        sw,
      );
    }
    if (o.skipBottom === false) {
      this.quad(
        [
          [x0, y0, z0],
          [x1, y0, z0],
          [x1, y0, z1],
          [x0, y0, z1],
        ],
        [0, -1, 0],
        [bottom, bottom, bottom, bottom],
        sw,
      );
    }
    this.quad(
      [
        [x1, y0, z0],
        [x1, y1, z0],
        [x1, y1, z1],
        [x1, y0, z1],
      ],
      [1, 0, 0],
      [lowx, sx, sx, lowx],
      sw,
    );
    this.quad(
      [
        [x0, y0, z0],
        [x0, y0, z1],
        [x0, y1, z1],
        [x0, y1, z0],
      ],
      [-1, 0, 0],
      [lowx, lowx, sx, sx],
      sw,
    );
    this.quad(
      [
        [x0, y0, z1],
        [x1, y0, z1],
        [x1, y1, z1],
        [x0, y1, z1],
      ],
      [0, 0, 1],
      [low, low, side, side],
      sw,
    );
    this.quad(
      [
        [x0, y0, z0],
        [x0, y1, z0],
        [x1, y1, z0],
        [x1, y0, z0],
      ],
      [0, 0, -1],
      [low, side, side, low],
      sw,
    );
  }

  /** A box centred on (cx, cz). */
  cbox(
    cx: number,
    cz: number,
    w: number,
    d: number,
    y0: number,
    y1: number,
    o: BoxPaint,
  ) {
    this.box(cx - w / 2, y0, cz - d / 2, cx + w / 2, y1, cz + d / 2, o);
  }

  /**
   * A cone of `segments` flat sides (turned so its sides face the axes),
   * standing on (x, z) from `y`, `r` round at its foot (to the corners).
   */
  cone(
    x: number,
    z: number,
    y: number,
    r: number,
    h: number,
    segments: number,
    side: number,
    base?: number,
  ) {
    const turn = Math.PI / segments;
    const apex: V3 = [x, y + h, z];
    for (let i = 0; i < segments; i++) {
      const a0 = turn + (i / segments) * Math.PI * 2;
      const a1 = turn + ((i + 1) / segments) * Math.PI * 2;
      const p0: V3 = [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r];
      const p1: V3 = [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r];
      this.tri(p1, p0, apex, [side, side, side]);
      if (base !== undefined) this.tri(p0, p1, [x, y, z], [base, base, base]);
    }
  }

  /** An upright prism of `segments` sides from y0 to y1, `r` to its corners. */
  prism(
    x: number,
    z: number,
    y0: number,
    y1: number,
    r: number,
    segments: number,
    top: number,
    side: number,
    low = side,
  ) {
    const turn = Math.PI / segments;
    for (let i = 0; i < segments; i++) {
      const a0 = turn + (i / segments) * Math.PI * 2;
      const a1 = turn + ((i + 1) / segments) * Math.PI * 2;
      const c0 = [Math.cos(a0) * r, Math.sin(a0) * r] as const;
      const c1 = [Math.cos(a1) * r, Math.sin(a1) * r] as const;
      const mid = (a0 + a1) / 2;
      this.quad(
        [
          [x + c0[0], y0, z + c0[1]],
          [x + c0[0], y1, z + c0[1]],
          [x + c1[0], y1, z + c1[1]],
          [x + c1[0], y0, z + c1[1]],
        ],
        [Math.cos(mid), 0, Math.sin(mid)],
        [low, side, side, low],
      );
      this.tri(
        [x + c1[0], y1, z + c1[1]],
        [x + c0[0], y1, z + c0[1]],
        [x, y1, z],
        [top, top, top],
      );
    }
  }

  get triangles() {
    return this.p.length / 9;
  }

  /** The mesh, coloured from a resolved paint table. */
  build(material: THREE.Material, rgb: Float32Array, shadows = true) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(this.p, 3),
    );
    geometry.setAttribute(
      "normal",
      new THREE.Float32BufferAttribute(this.n, 3),
    );
    geometry.setAttribute(
      "color",
      new THREE.Float32BufferAttribute(
        new Float32Array(this.ids.length * 3),
        3,
      ),
    );
    geometry.setAttribute("sway", new THREE.Float32BufferAttribute(this.s, 1));
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = shadows;
    mesh.receiveShadow = shadows;
    this.mesh = mesh;
    this.recolour(rgb);
    return mesh;
  }

  /** Repaints the built mesh from a resolved paint table. */
  recolour(rgb: Float32Array) {
    const attribute = this.mesh?.geometry.getAttribute("color") as
      | THREE.BufferAttribute
      | undefined;
    if (!attribute) return;
    const out = attribute.array as Float32Array;
    for (let i = 0; i < this.ids.length; i++) {
      const id = (this.ids[i] as number) * 3;
      out[i * 3] = rgb[id] ?? 0;
      out[i * 3 + 1] = rgb[id + 1] ?? 0;
      out[i * 3 + 2] = rgb[id + 2] ?? 0;
    }
    attribute.needsUpdate = true;
  }
}

// ------------------------------------------------------------------ noise

function hash2(x: number, y: number) {
  let h =
    (Math.imul(x | 0, 374_761_393) + Math.imul(y | 0, 668_265_263)) ^
    0x5b_d1_e9_95;
  h = Math.imul(h ^ (h >>> 13), 1_274_126_177);
  return ((h ^ (h >>> 16)) >>> 0) / 4_294_967_295;
}

function vnoise(x: number, y: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const s = (t: number) => t * t * (3 - 2 * t);
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  const u = s(xf);
  const v = s(yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// ------------------------------------------------------------------ the kit

/** Where a module sits in the code. */
export type Role =
  | "quiet"
  | "sep"
  | "ring"
  | "court"
  | "core"
  | "align"
  | "timing"
  | "data"
  /** The cleared square under a scene's one centre piece (centre-piece.ts) */
  | "centre";

/** Back (far from the camera), middle or front of the island. */
export type Zone = "back" | "middle" | "front";

/** A rectangle of modules of one colour on one ground level. */
export interface Slot {
  area: number;
  c: number;
  dark: boolean;
  /** The ground's height under it */
  g: number;
  h: number;
  r: number;
  w: number;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  zone: Zone;
}

/** A finder eye: its top-left module, the ground it stands on, which one (0 back, 1 left, 2 right). */
export interface EyeSlot {
  c: number;
  g: number;
  index: number;
  r: number;
  x0: number;
  z0: number;
}

/** A placed thing's plan, to check it stays in its own rectangle. */
export interface Footprint {
  plan: [number, number, number, number];
  rect: [number, number, number, number];
  what: string;
}

/** A part for a rectangle (a tree, a house, a sheep). */
export type Part = (k: Kit, slot: Slot) => void;
/** Parts and their weights, by zone. */
export type ZoneTable = Record<Zone, readonly (readonly [Part, number])[]>;
/** Parts by the rectangle's size: 1, 2, 3 and 4 or more modules. */
export interface SlotTable {
  1: ZoneTable;
  2: ZoneTable;
  3: ZoneTable;
  4: ZoneTable;
}

/** A thing that moves, outside the code (a bird, a balloon). */
export interface Mover {
  object: THREE.Object3D;
  update: (time: number) => void;
}

export interface Kit {
  /** Joined, swaying, lit: the island's three merged meshes */
  glow: Geo;
  /** The code's half width with its quiet zone */
  HALF: number;
  /** Grows with the island: √(span / 37) */
  K: number;
  leaf: Geo;
  motion: boolean;
  /** Modules across the code */
  N: number;
  Q: number;
  /** The code and its quiet zone, across */
  S: number;
  solid: Geo;
  /** Adds an object to the island (not merged: give it its own paints with `geoOf`) */
  add: (object: THREE.Object3D) => void;
  /** The aligned patterns' middles, [row, column] */
  aligns: readonly (readonly [number, number])[];
  /** The cleared square in the middle, when the scene has a centre piece */
  centre: CentreSlot | null;
  eyes: readonly EyeSlot[];
  /** Off the sky, how far the island's ground goes down under its top (the theme's `foot`) */
  foot: number;
  /** The ground's height at a module (0 off the island) */
  G: (r: number, c: number) => number;
  /**
   * The hill's height anywhere, on or off the island (the same terraces a
   * module's ground has): a town's streets and houses round its square
   * stand on it
   */
  groundAt: (x: number, z: number) => number;
  /**
   * A merged mesh of its own (a balloon, a windmill's sails), painted with
   * the island, in `holder` (the island when left out). Untracked parts
   * don't count towards the footprint being placed (they move).
   */
  geoOf: (options?: {
    holder?: THREE.Object3D;
    material?: THREE.Material;
    untracked?: boolean;
  }) => Geo;
  hash: (x: number, y: number) => number;
  inIsland: (r: number, c: number) => boolean;
  isDark: (r: number, c: number) => boolean;
  /** Something that moves, kept outside the code and its quiet zone (checked) */
  mover: (mover: Mover) => void;
  /** Called with the light whenever it changes */
  onLight: (fn: (light: LightId) => void) => void;
  /** A paint id: a palette colour, its pick from a list, a jitter amount, a glow by light */
  p: (
    key: string,
    options?: {
      jit?: number;
      k?: number;
      lit?: readonly [number, number, number];
      pick?: number;
    },
  ) => number;
  /** A paint `w` of the way from one to another */
  pmix: (a: number, b: number, w: number) => number;
  pick: <T>(list: readonly T[]) => T;
  /** Builds a thing for a rectangle and records its plan (the rule's footprint check) */
  place: (
    rect: readonly [number, number, number, number],
    what: string,
    build: () => void,
  ) => void;
  R: (a: number, b: number) => number;
  rand: () => number;
  role: (r: number, c: number) => Role;
  /** Where the island stands: in the sky, on a counter, in a town */
  setting: IslandSetting;
  /** Sails or a wheel that turn inside their own rectangle (checked) */
  sails: (
    object: THREE.Object3D,
    rect: readonly [number, number, number, number],
    update: (time: number) => void,
  ) => void;
  /** The swaying leaves' clock (seconds) */
  time: { value: number };
  weighted: <T>(list: readonly (readonly [T, number])[]) => T;
  /** A module's left and back edges */
  X0: (c: number) => number;
  Z0: (r: number) => number;
}

/** What a scene gives the kit: its look as data, and its own parts. */
export interface IslandSpec {
  /** Free cells outside the quiet zone (the rim): decorate one */
  apron?: (k: Kit, r: number, c: number, g: number) => void;
  /** An alignment pattern's set piece, at its middle module */
  align?: (k: Kit, r: number, c: number, g: number) => void;
  /**
   * The scene's one landmark, in a square cleared in the middle of the
   * code the way a logo's is (centre-piece.ts): left out, no square
   */
  centre?: (k: Kit, slot: CentreSlot) => void;
  /** The parts for dark rectangles */
  dark: SlotTable;
  /** An eye's landmark */
  eye?: (k: Kit, eye: EyeSlot) => void;
  /** The parts for light rectangles */
  light: SlotTable;
  /**
   * The pale ground's light (light modules, quiet zone, moats and courts):
   * day, golden and night multipliers; left out, as painted
   */
  groundLit?: readonly [number, number, number];
  /** The pale ground of a light rectangle (`dense` for a meadow or a flock): a few flowers, by default */
  lightGround?: (k: Kit, slot: Slot, dense: boolean) => void;
  /** Extra props, round the island (outside the code) */
  props?: (k: Kit) => void;
  /** A quiet-zone module's dressing (pale things only) */
  quiet?: (k: Kit, r: number, c: number, g: number) => void;
  theme: IslandTheme;
  /** A timing module's piece (dark or light by the code) */
  timing?: (k: Kit, r: number, c: number, g: number, dark: boolean) => void;
}

/** What pours off the rim. */
export type IslandFlow =
  | {
      /** Water (or chai, or chocolate) falling in a thrown arc, its stream across the rim */
      kind: "fall";
      /** The falling sheet's deep colour by day and at night (linear RGB 0–1) */
      deep: readonly [number, number, number];
      night: readonly [number, number, number];
      /** The foam's colour (linear RGB 0–1) */
      foam: readonly [number, number, number];
    }
  | {
      /** Strings that hang from the rim and sway (melted cheese, icing, syrup) */
      kind: "drip";
      count: number;
    };

/** A scene's island, as data. */
export interface IslandTheme {
  /** The default palette's name (the scene's first colour) */
  base: string;
  /**
   * Palettes by backdrop, laid over the colour's (a counter's wall and
   * worktop): only for what stands round the code, never its tops
   */
  backdrops?: Partial<
    Record<BackdropId, Partial<Record<string, number | readonly number[]>>>
  >;
  /** Crystals glowing under the hanging tips */
  crystals: boolean;
  /** How deep the hanging cliff is (1 = the prototype's) */
  depth: number;
  /**
   * How far each eye's core tops what's near it on the code and its quiet
   * zone, for a scene whose eyes are piled only a little higher than the
   * rest (food on a dish); left out, the eyes are landmarks well above
   * everything near them, the rim included
   */
  eyeRise?: number;
  flow: IslandFlow | null;
  /**
   * Off the sky, how far the island's ground goes down under its top (a
   * pizza's thickness on its board, a square's footing in its town)
   */
  foot?: number;
  /** The hill: its height towards the back, the eyes' bumps, the ground's roughness */
  hill: { bumps: number; height: number; noise: number };
  /** Each colour id's palette over the kit's (keys left out keep the kit's) */
  palettes: Record<string, Partial<Record<string, number | readonly number[]>>>;
  /** The rim's width past the quiet zone, in modules */
  rim: number;
  /**
   * Where it stands (the stage draws the setting's sky; `"sky"` when left
   * out): off the sky there is no hanging cliff, no flow and no floating
   * props, and a square island's edges are straight
   */
  setting?: IslandSetting;
  /** A square island with ragged edges, or a round one */
  shape: "square" | "round";
  /** Vines hanging over the rim */
  vines: boolean;
}

/**
 * The kit's palette: the prototype's colours. A scene's palettes override
 * keys. Dark tops stay at most `TOP_DARK` light and pale ones at least
 * `TOP_PALE` (the test holds every palette to it).
 */
export const ISLAND_PALETTE: IslandPalette = {
  // The code's ground: dark modules, light modules, the quiet zone, the eyes' moats and courts
  lawn: [0x2b_4a_30, 0x2f_50_32, 0x28_45_2e],
  lawnSide: 0x3c_6a_40,
  path: [0xef_e6_d3, 0xf2_ea_d9, 0xeb_e1_cc],
  pathSide: 0xd9_c9_a9,
  quiet: [0xf1_ea_d8, 0xf3_ed_dd],
  moat: 0xc4_e7_ee,
  moatSide: 0x9c_c8_d2,
  court: 0xee_e5_d3,
  // The rim and the terraces' banks
  rim: 0x8f_b8_60,
  rimSide: 0x79_a2_4c,
  bank: 0x86_ab_52,
  bankLow: 0x6b_8d_40,
  // The hanging cliff, top to bottom
  soil: 0x5a_46_34,
  earth: 0x9a_6c_47,
  sand: 0xc3_92_62,
  sandLow: 0xad_7f_57,
  rock: 0x8b_77_6d,
  deep: 0x5e_54_69,
  tip: 0x40_3b_4f,
  crystal: [0x8f_f3_ff, 0xcb_a8_ff],
  vine: 0x4c_8a_3a,
  vineLow: 0x3d_72_31,
  vineFlower: 0xf2_b8_c9,
  stream: 0xcf_ef_f7,
  streamSide: 0xa9_dc_ea,
  // Trees
  pineTop: [0x1d_3a_27, 0x20_3f_2a, 0x1b_35_25],
  pineSide: 0x38_6a_3f,
  pineLow: 0x2a_52_33,
  oakTop: 0x1f_3e_28,
  oakSide: 0x3f_73_3f,
  oakLow: 0x2f_5a_33,
  trunk: 0x6e_4b_33,
  bloomTop: [0xfb_e8_ef, 0xfc_ed_f2, 0xfa_e4_ec],
  bloomSide: 0xf1_b4_c8,
  bloomLow: 0xe3_96_b0,
  rimLeaf: 0x7f_b2_4f,
  rimLeafSide: 0x5f_94_40,
  rimLeafLow: 0x4c_7c_35,
  rimFlower: [0xff_f1_a8, 0xff_ff_ff, 0xff_c6_d6],
  // Stones and water
  stoneTop: 0x33_37_3f,
  stoneSide: 0x64_6b_78,
  stoneLow: 0x4b_50_5c,
  water: 0x16_38_44,
  lily: 0x22_44_2b,
  // Sheep
  wool: 0xf6_f3_ec,
  woolSide: 0xeb_e5_d9,
  face: 0xdd_d3_c6,
  legs: 0x3a_33_30,
  // Houses: bright walls under dark roofs, pale walls under pale roofs
  walls: [
    0xe9_b4_4c, 0xd9_71_4e, 0x7f_b3_d5, 0xf2_ed_e2, 0x9c_c5_8c, 0xc7_92_b8,
    0xef_c9_a0,
  ],
  paleWalls: [0xfb_f8_f1, 0xf6_ef_e2, 0xee_f3_f6, 0xf8_ee_ee],
  darkRoof: [0x3a_2a_2e, 0x2a_33_47, 0x3e_26_20, 0x24_3a_35],
  darkRoofSide: [0x5a_3d_40, 0x45_50_6a, 0x66_3b_30, 0x3b_5a_52],
  paleRoof: [0xf3_ea_d8, 0xf7_f1_e6, 0xf2_e4_e2],
  paleRoofSide: [0xdc_cb_b0, 0xe2_d6_c2, 0xdc_c4_c0],
  window: 0xff_cf_7a,
  /** A window's top: never seen from the side, dark from above */
  windowTop: 0x1f_24_30,
  door: 0x4a_33_26,
  // Meadow
  flower: [0xf7_e4_8a, 0xfb_f8_f0, 0xf6_c9_d6, 0xe4_d6_f3, 0xfb_ef_c4],
  tuft: 0xdb_e7_bd,
  darkTuft: 0x24_43_2b,
  darkTuftSide: 0x3a_6a_3e,
  // A windmill, a stall and a lamp
  millWall: 0xf6_f2_ea,
  millWallLow: 0xe4_dc_cd,
  millCap: 0xef_e4_cf,
  millCapSide: 0xd8_c7_a8,
  sail: 0xf4_ee_e2,
  sailFrame: 0xe6_dc_c6,
  counter: 0xd9_b2_7c,
  counterSide: 0xb9_88_4f,
  awning: [0xf6_c3_cf, 0xfb_f6_ec],
  lampPole: 0x3b_3a_3f,
  lampHead: 0xff_f3_d6,
  // The castles
  castleTop: 0x23_2a_3b,
  castleSide: 0x4a_56_74,
  castleLow: 0x38_42_5c,
  spireTop: 0x16_1d_38,
  spireSide: 0x22_2d_58,
  wallTop: 0xef_e5_d1,
  wallSide: 0xd6_c4_a2,
  keepLight: 0xff_e2_a0,
  // Round the island
  bird: 0x3b_36_40,
  birdNight: 0x22_24_3a,
  balloon: [
    0xe2_48_3d, 0xf6_c3_44, 0x2f_6f_d6, 0xf4_f1_ea, 0xef_7b_a0, 0xff_a2_4a,
    0x3a_a5_7a, 0xf6_e6_a8,
  ],
  basket: 0x8a_5a_36,
  basketSide: 0x7a_4c_2c,
  rope: 0x3b_33_30,
  lantern: 0xff_b1_5a,
  // The counter under a dish (island-settings.ts, `counterSetting`)
  woodBoard: 0xc8_9a_62,
  woodBoardSide: 0x9a_6e_40,
  woodBoardGrain: 0xb0_82_4e,
  worktop: [0xe8_e4_d8, 0xe0_dc_d0, 0xec_e8_de],
  worktopSide: 0xa8_a2_94,
  worktopGrain: 0xcc_c6_b8,
  flour: [0xfb_f8_f2, 0xf6_f2_ea],
  tile: [0xf6_f4_f0, 0xee_ec_e6, 0xfa_f8_f4, 0xe6_e2_da],
  grout: 0xc4_c0_b8,
  shelf: 0x8a_5a_36,
  shelfSide: 0x6a_42_26,
  shelfJar: 0xe8_ee_e4,
  shelfJarIn: [0xc8_3a_22, 0xe8_c0_5a, 0x6a_8a_3a, 0xd8_a0_3a],
  plate: 0xf4_f0_e6,
  windowFrame: 0xf2_ee_e6,
  windowPane: 0xff_f2_da,
  // The town round a square on the ground (island-settings.ts, `townSetting`)
  street: [0xd9_c7_a8, 0xdd_cc_ae, 0xd3_c0_a0],
  lane: [0xcd_b9_9a, 0xd2_be_a0, 0xc8_b3_94],
  streetSide: 0xb8_9c_78,
  townWalls: [
    0xf3_ea_d8, 0xef_d9_b4, 0xe9_c7_a0, 0xf2_e2_c8, 0xdc_d3_c0, 0xe8_cf_c0,
  ],
  terrace: 0xe6_d8_bf,
  coping: 0xf6_ef_e2,
  plinth: 0xc9_b4_93,
  windowDark: 0x3a_34_40,
  tank: [0x2d_31_38, 0xe9_e4_da, 0xdc_d6_ca],
  townDome: 0xf4_ec_dc,
  townDomeSide: 0xe2_d4_bc,
  neemTop: [0x1f_4a_24, 0x23_4f_27, 0x1c_44_21],
  neemSide: 0x2f_6a_30,
  neemLow: 0x24_55_2a,
  // The town dressed for a festival
  marigold: [0xff_a4_1b, 0xff_7a_1a],
  mangoLeaf: 0x2f_6b_2a,
  kandil: [0xff_6a_3d, 0xff_b4_3a, 0xe8_45_7a, 0xff_d0_5a],
  bulbs: [0xff_d2_7a, 0xff_9a_5a, 0xff_f0_c0, 0xff_7a_a8],
  streetRangoli: [
    0xe8_45_5a, 0xff_b0_2e, 0x2a_9d_8f, 0x7b_4b_b7, 0xf6_ef_e0, 0xff_6f_91,
  ],
  clay: 0xb5_65_3a,
  claySide: 0x8e_4a_2a,
  flame: 0xff_c3_5a,
};

/** Glass lit by day, at golden hour and at night (bloom catches the brightest). */
export const LIT = {
  window: [1.6, 3.2, 5],
  lamp: [1, 1.2, 3],
  keep: [1.4, 2, 4],
} as const satisfies Record<string, readonly [number, number, number]>;

/** The finder eyes' alignment centres, by version (the QR standard's table). */
const ALIGN_TABLE: Record<number, readonly number[]> = {
  2: [6, 18],
  3: [6, 22],
  4: [6, 26],
  5: [6, 30],
  6: [6, 34],
  7: [6, 22, 38],
  8: [6, 24, 42],
  9: [6, 26, 46],
  10: [6, 28, 50],
  11: [6, 30, 54],
  12: [6, 32, 58],
  13: [6, 34, 62],
  14: [6, 26, 46, 66],
};

/** Rectangle shapes for the data modules: rows, columns, how likely. */
const SHAPES: readonly (readonly [number, number, number])[] = [
  [2, 3, 0.18],
  [3, 2, 0.18],
  [2, 2, 0.42],
  [1, 3, 0.22],
  [3, 1, 0.22],
  [1, 2, 0.5],
  [2, 1, 0.5],
];

/** What the island's group carries for the stage and the tests. */
export interface IslandData {
  /** The square cleared for the centre piece, when there is one */
  centre?: CentreArea;
  /** The finder eyes' landmarks */
  eyes: readonly EyeSlot[];
  /** The theme's `eyeRise`, when it gives one */
  eyeRise?: number;
  footprints: Footprint[];
  /** The ground's height at a module (0 off the island) */
  ground: (r: number, c: number) => number;
  half: number;
  movers: Mover[];
  paints: {
    colourOf: (id: number, colour: string, light: LightId) => THREE.Color;
  };
  sails: {
    object: THREE.Object3D;
    rect: readonly [number, number, number, number];
  }[];
  setting: IslandSetting;
  span: number;
  triangles: number;
}

/**
 * Builds a sky island for a code. `spec` gives the look (palettes, the
 * hill, the underside, what pours off) and the scene's own parts.
 */
export function buildIsland(
  context: BuildContext,
  spec: IslandSpec,
): THREE.Group {
  const { dark: matrix, size: N, rand } = context;
  const motion = context.motion !== false;
  const { theme } = spec;
  const Q = ISLAND_QUIET;
  const S = N + Q * 2;
  const HALF = S / 2;
  const K = Math.sqrt(S / 37);
  const R = (a: number, b: number) => a + (b - a) * rand();
  const pick = <T>(list: readonly T[]) =>
    list[Math.floor(rand() * list.length)] as T;
  const weighted = <T>(list: readonly (readonly [T, number])[]): T => {
    let sum = 0;
    for (const [, w] of list) sum += w;
    let x = rand() * sum;
    for (const [v, w] of list) {
      x -= w;
      if (x <= 0) return v;
    }
    return (list[list.length - 1] as readonly [T, number])[0];
  };

  // The paints, and the palettes they resolve against
  const paints = new Paints();
  const paletteOf = (colour: string, backdrop?: BackdropId): IslandPalette => ({
    ...ISLAND_PALETTE,
    ...(theme.palettes[theme.base] as IslandPalette),
    ...((theme.palettes[colour] ?? {}) as IslandPalette),
    ...((backdrop && theme.backdrops?.[backdrop]) as IslandPalette | undefined),
  });
  let palette = paletteOf(context.choice?.colour ?? theme.base);
  const p: Kit["p"] = (key, options = {}) => {
    const jit = options.jit ? 1 + (rand() * 2 - 1) * options.jit : 1;
    const value = palette[key];
    const pickIndex =
      options.pick ??
      (Array.isArray(value) ? Math.floor(rand() * value.length) : 0);
    return paints.id(
      key,
      pickIndex,
      (options.k ?? 1) * jit,
      options.lit ?? null,
    );
  };

  // Footprints: every vertex while a thing is being placed widens its plan
  let plan: [number, number, number, number] | null = null;
  const track = (x: number, z: number) => {
    if (!plan) return;
    plan[0] = Math.min(plan[0], x);
    plan[1] = Math.min(plan[1], z);
    plan[2] = Math.max(plan[2], x);
    plan[3] = Math.max(plan[3], z);
  };
  const footprints: Footprint[] = [];
  const place: Kit["place"] = (rect, what, build) => {
    plan = [
      Number.POSITIVE_INFINITY,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
    ];
    build();
    if (Number.isFinite(plan[0])) {
      footprints.push({ plan, rect: [...rect] as Footprint["rect"], what });
    }
    plan = null;
  };

  const geos: Geo[] = [];
  const geoOf: Kit["geoOf"] = (options = {}) => {
    const geo = new Geo(options.untracked ? () => undefined : track);
    geo.holder = options.holder ?? null;
    geo.material = options.material ?? null;
    geos.push(geo);
    return geo;
  };
  const solid = geoOf();
  const leaf = geoOf();
  const glow = geoOf();

  // ---------------------------------------------------------------- the code's layout
  const xOf = (c: number) => c - N / 2;
  const zOf = (r: number) => r - N / 2;
  const EYES = [
    [0, 0],
    [0, N - 7],
    [N - 7, 0],
  ] as const;
  const version = (N - 17) / 4;
  // The centre piece's square, cleared like a logo's (none without the piece)
  const area = spec.centre ? centreArea(N, Q) : null;
  const centres = ALIGN_TABLE[version] ?? [];
  const aligns: [number, number][] = [];
  for (const ar of centres) {
    for (const ac of centres) {
      const nearEye =
        (ar < 9 && ac < 9) ||
        (ar < 9 && ac > N - 10) ||
        (ar > N - 10 && ac < 9);
      const inSquare =
        !!area &&
        ar + 2 >= area.r &&
        ar - 2 < area.r + area.size &&
        ac + 2 >= area.c &&
        ac - 2 < area.c + area.size;
      if (!(nearEye || inSquare)) aligns.push([ar, ac]);
    }
  }
  const role = (r: number, c: number): Role => {
    if (r < 0 || c < 0 || r >= N || c >= N) return "quiet";
    for (const [er, ec] of EYES) {
      const y = r - er;
      const x = c - ec;
      if (y >= -1 && y <= 7 && x >= -1 && x <= 7) {
        if (y < 0 || y > 6 || x < 0 || x > 6) return "sep";
        if (y === 0 || y === 6 || x === 0 || x === 6) return "ring";
        if (y >= 2 && y <= 4 && x >= 2 && x <= 4) return "core";
        return "court";
      }
    }
    if (
      area &&
      r >= area.r &&
      c >= area.c &&
      r < area.r + area.size &&
      c < area.c + area.size
    ) {
      return "centre";
    }
    for (const [ar, ac] of aligns) {
      if (Math.abs(r - ar) <= 2 && Math.abs(c - ac) <= 2) return "align";
    }
    if (
      (r === 6 && c >= 8 && c <= N - 9) ||
      (c === 6 && r >= 8 && r <= N - 9)
    ) {
      return "timing";
    }
    return "data";
  };
  const isDark = (r: number, c: number) =>
    r >= 0 && c >= 0 && r < N && c < N && matrix[r]?.[c] === true;
  const inCode = (r: number, c: number) =>
    r >= -Q && c >= -Q && r < N + Q && c < N + Q;

  // ---------------------------------------------------------------- the island's shape and ground
  const RIM = theme.rim;
  const setting: IslandSetting = theme.setting ?? "sky";
  const round = theme.shape === "round";
  const reachOut = round ? Math.ceil(HALF * 0.5) + RIM : RIM;
  const LO = -Q - reachOut;
  const HI = N + Q + reachOut - 1;
  const cx = (c: number) => xOf(c) + 0.5;
  const cz = (r: number) => zOf(r) + 0.5;
  const inIsland = (r: number, c: number) => {
    const x = cx(c);
    const z = cz(r);
    if (round) {
      if (inCode(r, c)) return true;
      const edge =
        HALF * Math.SQRT2 + RIM * 0.55 + 0.9 * vnoise(x * 0.3 + 4, z * 0.3);
      return Math.hypot(x, z) <= edge;
    }
    const d = Math.max(Math.abs(x), Math.abs(z)) - (HALF - 0.5);
    if (d <= 0) return true;
    // Standing somewhere, a square's edges are straight
    if (setting !== "sky") return d <= RIM;
    const corner = Math.abs(x) > HALF - 0.5 && Math.abs(z) > HALF - 0.5;
    if (corner) return d <= 1 && vnoise(x * 0.3 + 11, z * 0.3) > 0.35;
    return (
      d - 0.5 <= (RIM / 3) * (0.6 + 2.2 * vnoise(x * 0.22 + 5, z * 0.22 + 9))
    );
  };
  const eyeCentre = EYES.map(
    ([er, ec]) => [xOf(ec) + 3.5, zOf(er) + 3.5] as const,
  );
  const { hill } = theme;
  const rawGround = (x: number, z: number) => {
    const u = (x + z) / (2 * HALF);
    let h = hill.height * Math.max(0, (0.45 - u) / 1.45) ** 1.25;
    for (const [i, [ex, ez]] of eyeCentre.entries()) {
      h +=
        hill.bumps *
        (i === 0 ? 1 : 1.3) *
        Math.exp(-((x - ex) ** 2 + (z - ez) ** 2) / (26 * K));
    }
    h += (vnoise(x * 0.16 + 3, z * 0.16 + 7) - 0.5) * hill.noise;
    return Math.max(0, Math.round(h * K * 2) / 2);
  };
  const gkey = (r: number, c: number) => (r + 200) * 1000 + (c + 200);
  const ground = new Map<number, number>();
  for (let r = LO; r <= HI; r++) {
    for (let c = LO; c <= HI; c++) {
      if (inIsland(r, c)) ground.set(gkey(r, c), rawGround(cx(c), cz(r)));
    }
  }
  // Flat plateaus for the eyes (and their separators) and the alignment patterns
  for (const [i, [er, ec]] of EYES.entries()) {
    const [ex, ez] = eyeCentre[i] as readonly [number, number];
    const g = rawGround(ex, ez);
    for (let r = er - 1; r <= er + 7; r++) {
      for (let c = ec - 1; c <= ec + 7; c++) {
        if (ground.has(gkey(r, c))) ground.set(gkey(r, c), g);
      }
    }
  }
  for (const [ar, ac] of aligns) {
    const g = ground.get(gkey(ar, ac)) ?? 0;
    for (let r = ar - 2; r <= ar + 2; r++) {
      for (let c = ac - 2; c <= ac + 2; c++) ground.set(gkey(r, c), g);
    }
  }
  if (area) {
    const mid = (area.size - 1) / 2;
    const g = rawGround(cx(area.c + mid), cz(area.r + mid));
    for (let r = area.r; r < area.r + area.size; r++) {
      for (let c = area.c; c < area.c + area.size; c++) {
        ground.set(gkey(r, c), g);
      }
    }
  }
  const G = (r: number, c: number) => ground.get(gkey(r, c)) ?? 0;

  const group = new THREE.Group();
  const add = (object: THREE.Object3D) => group.add(object);
  const time = { value: 0 };
  const movers: Mover[] = [];
  const sailList: IslandData["sails"] = [];
  const lightHooks: ((light: LightId) => void)[] = [];

  const k: Kit = {
    N,
    Q,
    S,
    HALF,
    K,
    motion,
    rand,
    R,
    pick,
    weighted,
    hash: hash2,
    solid,
    leaf,
    glow,
    p,
    pmix: (a, b, w) => paints.mix(a, b, w),
    X0: xOf,
    Z0: zOf,
    G,
    foot: theme.foot ?? 1,
    groundAt: rawGround,
    isDark,
    role,
    setting,
    inIsland: (r, c) => ground.has(gkey(r, c)),
    eyes: EYES.map(([r, c], index) => ({
      r,
      c,
      index,
      g: G(r + 3, c + 3),
      x0: xOf(c),
      z0: zOf(r),
    })),
    aligns,
    centre: area
      ? { ...area, g: G(area.r, area.c), x0: xOf(area.c), z0: zOf(area.r) }
      : null,
    add,
    geoOf,
    mover: (m) => {
      m.object.userData.moving = true;
      movers.push(m);
      add(m.object);
    },
    sails: (object, rect, update) => {
      object.userData.sails = true;
      sailList.push({ object, rect });
      movers.push({ object, update });
      add(object);
    },
    onLight: (fn) => lightHooks.push(fn),
    place,
    time,
  };

  // ---------------------------------------------------------------- the ground and the hanging cliff
  buildColumns(k, ground, gkey, theme, spec);

  // ---------------------------------------------------------------- the eyes, timing and alignment
  for (const eye of k.eyes) {
    place([eye.x0, eye.z0, eye.x0 + 7, eye.z0 + 7], "eye", () =>
      (spec.eye ?? castleEye)(k, eye),
    );
  }
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (role(r, c) !== "timing") continue;
      place([xOf(c), zOf(r), xOf(c) + 1, zOf(r) + 1], "timing", () =>
        (spec.timing ?? timingPiece)(k, r, c, G(r, c), isDark(r, c)),
      );
    }
  }
  for (const [ar, ac] of aligns) {
    place([xOf(ac - 2), zOf(ar - 2), xOf(ac + 3), zOf(ar + 3)], "align", () =>
      (spec.align ?? hedgeGarden)(k, ar, ac, G(ar, ac)),
    );
  }
  const square = k.centre;
  const piece = spec.centre;
  if (square && piece) {
    const { x0, z0, size } = square;
    place([x0, z0, x0 + size, z0 + size], "centre", () => piece(k, square));
  }

  // ---------------------------------------------------------------- the data modules, joined
  const used = new Set<number>();
  const fits = (r: number, c: number, h: number, w: number, dk: boolean) => {
    const g = G(r, c);
    for (let y = r; y < r + h; y++) {
      for (let x = c; x < c + w; x++) {
        if (
          y >= N ||
          x >= N ||
          role(y, x) !== "data" ||
          isDark(y, x) !== dk ||
          used.has(gkey(y, x)) ||
          G(y, x) !== g
        ) {
          return false;
        }
      }
    }
    return true;
  };
  const slots: Slot[] = [];
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (role(r, c) !== "data" || used.has(gkey(r, c))) continue;
      const dk = isDark(r, c);
      let h = 1;
      let w = 1;
      const order = [...SHAPES].sort(() => rand() - 0.5);
      for (const [sh, sw, chance] of order) {
        if (rand() < chance && fits(r, c, sh, sw, dk)) {
          h = sh;
          w = sw;
          break;
        }
      }
      for (let y = r; y < r + h; y++) {
        for (let x = c; x < c + w; x++) used.add(gkey(y, x));
      }
      const x0 = xOf(c);
      const z0 = zOf(r);
      const u = (x0 + x0 + w + z0 + z0 + h) / 2 / (2 * HALF);
      slots.push({
        r,
        c,
        h,
        w,
        dark: dk,
        area: w * h,
        g: G(r, c),
        x0,
        z0,
        x1: x0 + w,
        z1: z0 + h,
        zone: u < -0.2 ? "back" : u > 0.15 ? "front" : "middle",
      });
    }
  }
  for (const slot of slots) {
    const table = slot.dark ? spec.dark : spec.light;
    const row = table[Math.min(4, slot.area) as 1 | 2 | 3 | 4];
    const part = weighted(row[slot.zone]);
    place([slot.x0, slot.z0, slot.x1, slot.z1], part.name || "part", () => {
      if (!slot.dark) {
        (spec.lightGround ?? meadowGround)(
          k,
          slot,
          part === meadow || part === flock,
        );
      }
      part(k, slot);
    });
  }

  // ---------------------------------------------------------------- the quiet zone and the rim
  // The eyes' separators run on into the quiet zone: kept bare there too
  const byEye = (r: number, c: number) =>
    EYES.some(
      ([er, ec]) => r >= er - 1 && r <= er + 7 && c >= ec - 1 && c <= ec + 7,
    );
  for (let r = -Q; r < N + Q; r++) {
    for (let c = -Q; c < N + Q; c++) {
      if (role(r, c) !== "quiet" || !ground.has(gkey(r, c)) || byEye(r, c))
        continue;
      place([xOf(c), zOf(r), xOf(c) + 1, zOf(r) + 1], "quiet", () =>
        (spec.quiet ?? quietMeadow)(k, r, c, G(r, c)),
      );
    }
  }
  for (const key of ground.keys()) {
    const r = Math.floor(key / 1000) - 200;
    const c = (key % 1000) - 200;
    if (inCode(r, c)) continue;
    (spec.apron ?? greenRim)(k, r, c, G(r, c));
  }

  // ---------------------------------------------------------------- what pours off, and the props
  const flowMeshes = buildFlow(k, ground, gkey, theme);
  (spec.props ?? ((kit: Kit) => islandProps(kit, {})))(k);

  // ---------------------------------------------------------------- materials and meshes
  const solidMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.86,
    metalness: 0,
  });
  const leafMaterial = swayingMaterial(time, motion);
  const glowMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });
  const light0 = context.choice?.light ?? "golden";
  let rgb = paints.resolve(palette, light0);
  group.add(
    solid.build(solidMaterial, rgb),
    leaf.build(leafMaterial, rgb),
    glow.build(glowMaterial, rgb, false),
  );
  // Parts with their own meshes (balloons, sails, rocks) got a material when made
  for (const geo of geos) {
    if (geo.mesh || geo.ids.length === 0) continue;
    const mesh = geo.build(geo.material ?? solidMaterial, rgb);
    (geo.holder ?? group).add(mesh);
  }
  for (const mesh of flowMeshes) group.add(mesh);

  // No lamps in the eyes: the prototype's warm point lights tinted the eyes'
  // pale rings from above and cost the long link its read at 160 px at night
  // (measured: 65 with them, 75 without, every colour). Lit windows carry it.

  let triangles = 0;
  for (const geo of geos) triangles += geo.triangles;
  const data: IslandData = {
    ...(area ? { centre: area } : {}),
    eyes: k.eyes,
    ...(theme.eyeRise === undefined ? {} : { eyeRise: theme.eyeRise }),
    footprints,
    ground: G,
    half: HALF,
    movers,
    sails: sailList,
    setting,
    span: S,
    triangles,
    paints: {
      colourOf: (id, colour, light) =>
        paints.colourOf(id, paletteOf(colour), light),
    },
  };
  group.userData.island = data;
  group.userData.radius = HALF * 2;

  let shown: { backdrop?: BackdropId; colour: string; light: LightId } = {
    colour: context.choice?.colour ?? theme.base,
    light: light0,
  };
  const applyOptions = (options: {
    backdrop?: BackdropId;
    colour: string;
    light?: LightId;
  }) => {
    shown = {
      backdrop: options.backdrop ?? shown.backdrop,
      colour: options.colour,
      light: options.light ?? shown.light,
    };
    palette = paletteOf(shown.colour, shown.backdrop);
    rgb = paints.resolve(palette, shown.light);
    for (const geo of geos) geo.recolour(rgb);
    for (const hook of lightHooks) hook(shown.light);
  };
  applyOptions(shown);
  group.userData.applyOptions = applyOptions;
  // Still parts placed once; with motion, the clock moves them
  for (const m of movers) m.update(4);
  if (motion) {
    group.userData.onFrame = (t: number) => {
      time.value = t;
      for (const m of movers) m.update(t);
    };
  }
  return group;
}

/** The leaves' material: the merged mesh's `sway` weight moves its top a little with the clock. */
function swayingMaterial(time: { value: number }, motion: boolean) {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    metalness: 0,
  });
  const amount = { value: motion ? 1 : 0 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time;
    shader.uniforms.uSway = amount;
    shader.vertexShader = `attribute float sway;\nuniform float uTime;\nuniform float uSway;\n${shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      float ph = position.x * 0.7 + position.z * 0.9;
      transformed.x += sway * uSway * ${SWAY.x.toFixed(3)} * sin(uTime * 1.7 + ph);
      transformed.z += sway * uSway * ${SWAY.z.toFixed(3)} * sin(uTime * 1.3 + ph * 1.3);`,
    )}`;
  };
  material.customProgramCacheKey = () => "island-leaf";
  return material;
}

// ------------------------------------------------------------------ the ground's columns

/**
 * Every island module is a column: its top in the code's colour (or the
 * rim's), a thin lip, the bank down to the island's base, then the cliff
 * in bands to its hanging tip. Faces hidden by a neighbour's column are
 * left out, so the island costs its outline, not its volume.
 */
function buildColumns(
  k: Kit,
  ground: Map<number, number>,
  gkey: (r: number, c: number) => number,
  theme: IslandTheme,
  spec: IslandSpec,
) {
  const { N, Q, S, HALF, K, rand, p, X0, Z0, role, isDark, solid, glow, leaf } =
    k;
  const inCode = (r: number, c: number) =>
    r >= -Q && c >= -Q && r < N + Q && c < N + Q;
  const settled = k.setting !== "sky";
  // The pale ground's light, when the scene lifts it (left out: as painted)
  const lit = spec.groundLit ? { lit: spec.groundLit } : {};
  const strata = (x: number, z: number) => {
    const j = (vnoise(x * 0.5, z * 0.5) - 0.5) * 1.2;
    return [
      -1.1 + j,
      -3.6 + j,
      -8.5 * K * theme.depth + j,
      -14 * K * theme.depth + j,
    ];
  };
  const depthAt = (x: number, z: number) => {
    const rho = Math.min(1, Math.hypot(x, z) / (HALF * 1.38));
    const n = vnoise(x * 0.22 + 40, z * 0.22) - 0.5;
    const n2 = vnoise(x * 0.6 + 9, z * 0.6 + 2) - 0.5;
    let d =
      2.4 +
      S * 0.62 * theme.depth * (1 - rho) ** 1.55 +
      n * 4 * (1 - rho * 0.6) +
      n2 * 1.2;
    if (rho < 0.55 && hash2(Math.floor(x), Math.floor(z) * 7) > 0.94) {
      d += (2 + 3 * hash2(Math.floor(z), Math.floor(x))) * K * theme.depth;
    }
    return Math.max(1.8, Math.round(d * 2) / 2);
  };
  interface Column {
    bottom: number;
    c: number;
    lip: number;
    r: number;
    top: number;
    topY: number;
  }
  const columns = new Map<number, Column>();
  for (const [key, g] of ground) {
    const r = Math.floor(key / 1000) - 200;
    const c = (key % 1000) - 200;
    const ro = role(r, c);
    let top: number;
    let lip: number;
    let topY = g;
    if (!inCode(r, c)) {
      top = p("rim", { jit: 0.05 });
      lip = p("rimSide");
    } else if (ro === "quiet") {
      top = p("quiet", { jit: 0.015, ...lit });
      lip = p("pathSide");
    } else if (ro === "sep") {
      top = p("moat", lit);
      lip = p("moatSide");
      topY = g - 0.2;
    } else if (ro === "court") {
      top = p("court", lit);
      lip = p("pathSide");
    } else if (isDark(r, c)) {
      top = p("lawn", { jit: 0.03 });
      lip = p("lawnSide");
    } else {
      top = p("path", { jit: 0.012, ...lit });
      lip = p("pathSide");
    }
    const x = X0(c) + 0.5;
    const z = Z0(r) + 0.5;
    // Standing somewhere, the ground stops at its foot (no hanging cliff)
    const bottom = settled ? -k.foot : -depthAt(x, z);
    columns.set(key, { r, c, top, lip, topY, bottom });
  }
  void spec;
  const bands = {
    soil: p("soil"),
    earth: p("earth"),
    sand: p("sand"),
    sandLow: p("sandLow"),
    rock: p("rock"),
    deep: p("deep"),
    tip: p("tip"),
    bank: p("bank"),
    bankLow: p("bankLow"),
  };
  const SIDES = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const;
  for (const col of columns.values()) {
    const { r, c, top, lip, topY, bottom } = col;
    const x0 = X0(c);
    const z0 = Z0(r);
    const x1 = x0 + 1;
    const z1 = z0 + 1;
    const x = x0 + 0.5;
    const z = z0 + 0.5;
    const [s1, s2, s3, s4] = strata(x, z) as [number, number, number, number];
    // Segments down the column: [from, to, colour at the top, at the foot]
    const segments: [number, number, number, number][] = [
      [topY - 0.12, topY, lip, lip],
    ];
    if (topY - 0.12 > 0)
      segments.push([0, topY - 0.12, bands.bank, bands.bankLow]);
    // Standing somewhere: one band from the soil to the earth (a pizza's
    // dough, a square's footing); in the sky the cliff's strata
    const under: [number, number, number, number][] = settled
      ? [[Math.min(0, topY - 0.12), bottom, bands.soil, bands.earth]]
      : [
          [Math.min(0, topY - 0.12), s1, bands.soil, bands.soil],
          [s1, s2, bands.earth, bands.earth],
          [s2, s3, bands.sand, bands.sandLow],
          [s3, s4, bands.rock, bands.rock],
          [s4, bottom, bands.deep, bands.tip],
        ];
    for (const [ya, yb, ca, cb] of under) {
      const hi = Math.min(ya, topY - 0.12);
      const lo = Math.max(yb, bottom);
      if (hi > lo) segments.push([lo, hi, ca, cb]);
    }
    // The top
    solid.quad(
      [
        [x0, topY, z0],
        [x0, topY, z1],
        [x1, topY, z1],
        [x1, topY, z0],
      ],
      [0, 1, 0],
      [top, top, top, top],
    );
    // The bottom of the hanging tip (standing somewhere, nothing sees it)
    if (!settled)
      solid.quad(
        [
          [x0, bottom, z0],
          [x1, bottom, z0],
          [x1, bottom, z1],
          [x0, bottom, z1],
        ],
        [0, -1, 0],
        [bands.tip, bands.tip, bands.tip, bands.tip],
      );
    for (const [dx, dz] of SIDES) {
      const n = columns.get(gkey(r + dz, c + dx));
      for (const [lo, hi, ca, cb] of segments) {
        // The parts of this side no neighbour's column covers
        const pieces: [number, number][] = [];
        if (!n) pieces.push([lo, hi]);
        else {
          if (n.bottom > lo) pieces.push([lo, Math.min(hi, n.bottom)]);
          if (n.topY < hi) pieces.push([Math.max(lo, n.topY), hi]);
        }
        for (const [a, b] of pieces) {
          if (b - a < 1e-6) continue;
          const at = (y: number) => k.pmix(cb, ca, (y - lo) / (hi - lo));
          const lowP = at(a);
          const highP = at(b);
          if (dx === 1) {
            solid.quad(
              [
                [x1, a, z0],
                [x1, b, z0],
                [x1, b, z1],
                [x1, a, z1],
              ],
              [1, 0, 0],
              [lowP, highP, highP, lowP],
            );
          } else if (dx === -1) {
            solid.quad(
              [
                [x0, a, z0],
                [x0, a, z1],
                [x0, b, z1],
                [x0, b, z0],
              ],
              [-1, 0, 0],
              [lowP, lowP, highP, highP],
            );
          } else if (dz === 1) {
            solid.quad(
              [
                [x0, a, z1],
                [x1, a, z1],
                [x1, b, z1],
                [x0, b, z1],
              ],
              [0, 0, 1],
              [lowP, lowP, highP, highP],
            );
          } else {
            solid.quad(
              [
                [x0, a, z0],
                [x0, b, z0],
                [x1, b, z0],
                [x1, a, z0],
              ],
              [0, 0, -1],
              [lowP, highP, highP, lowP],
            );
          }
        }
      }
    }
    // Glowing crystals under the deepest tips
    if (
      theme.crystals &&
      bottom < -S * 0.35 * theme.depth &&
      hash2(r * 7 + 1, c * 13 + 5) > 0.82
    ) {
      const which = hash2(r, c) > 0.5 ? 0 : 1;
      const n = 2 + Math.floor(hash2(c, r * 3) * 3);
      for (let i = 0; i < n; i++) {
        const w = 0.12 + rand() * 0.14;
        const h = 0.4 + rand() * 0.8;
        const px = x + (rand() - 0.5) * 0.6;
        const pz = z + (rand() - 0.5) * 0.6;
        glow.cbox(px, pz, w, w, bottom - h, bottom + 0.05, {
          top: p("crystal", { pick: which, k: 1.6 }),
          side: p("crystal", { pick: which, k: 1.3 }),
          low: p("crystal", { pick: which, k: 2.2 }),
          skipBottom: false,
          bottom: p("crystal", { pick: which, k: 2.2 }),
        });
      }
    }
    // Vines over the rim's outer edge
    if (theme.vines && !inCode(r, c) && hash2(r * 3 + 9, c * 5 + 1) > 0.7) {
      const len = 1.2 + rand() * 3.3;
      const has = (rr: number, cc: number) => columns.has(gkey(rr, cc));
      const ox = has(r, c + 1) ? (has(r, c - 1) ? 0 : -0.52) : 0.52;
      const oz = has(r + 1, c) ? (has(r - 1, c) ? 0 : -0.52) : 0.52;
      if (ox !== 0 || oz !== 0) {
        const vx = x + ox + (ox ? 0 : (rand() - 0.5) * 0.4);
        const vz = z + oz + (oz ? 0 : (rand() - 0.5) * 0.4);
        leaf.cbox(vx, vz, 0.09, 0.09, topY - len, topY, {
          top: p("vine"),
          side: p("vine"),
          low: p("vineLow"),
        });
        if (rand() > 0.5) {
          leaf.cbox(vx, vz, 0.18, 0.18, topY - len - 0.1, topY - len + 0.12, {
            top: p("vineFlower"),
            side: p("vineFlower"),
          });
        }
      }
    }
  }
}

// ------------------------------------------------------------------ what pours off the rim

const FALL_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const FALL_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  uniform float uTime;
  uniform float uNight;
  uniform vec3 uDeep;
  uniform vec3 uDeepNight;
  uniform vec3 uFoam;
  float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
  }
  void main() {
    float x = vUv.x, y = vUv.y;
    float edge = smoothstep(0.0, 0.22, x) * smoothstep(1.0, 0.78, x);
    float s = n(vec2(x * 7.0, (1.0 - y) * 26.0 - uTime * 7.0)) * 0.6
      + n(vec2(x * 15.0, (1.0 - y) * 60.0 - uTime * 11.0)) * 0.4;
    vec3 deep = mix(uDeep, uDeepNight, uNight);
    vec3 c = mix(deep, uFoam, smoothstep(0.35, 0.8, s));
    float a = edge * (0.55 + 0.45 * s) * smoothstep(0.0, 0.35, y) * smoothstep(1.0, 0.985, y);
    gl_FragColor = vec4(c * (1.0 + uNight * 0.6), a);
  }
`;

/**
 * Three falls off the rim (their streams across the rim, outside the code)
 * or, for a "drip" flow, strings that hang from the rim and sway.
 */
function buildFlow(
  k: Kit,
  ground: Map<number, number>,
  gkey: (r: number, c: number) => number,
  theme: IslandTheme,
): THREE.Mesh[] {
  const { flow } = theme;
  if (!flow) return [];
  const { N, Q, S, X0, Z0, G, p, solid, leaf, rand } = k;
  const edgeOf = (axis: "x" | "z", at: number) => {
    let best = Number.NEGATIVE_INFINITY;
    for (const key of ground.keys()) {
      const r = Math.floor(key / 1000) - 200;
      const c = (key % 1000) - 200;
      if (axis === "z" && c === at) best = Math.max(best, Z0(r) + 1);
      if (axis === "x" && r === at) best = Math.max(best, X0(c) + 1);
    }
    return best;
  };
  if (flow.kind === "drip") {
    // Strings hanging from the outer edge, all the way round
    const edges: [number, number, number, number][] = [];
    for (const key of ground.keys()) {
      const r = Math.floor(key / 1000) - 200;
      const c = (key % 1000) - 200;
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        if (!ground.has(gkey(r + dz, c + dx))) edges.push([r, c, dx, dz]);
      }
    }
    const want = Math.round(flow.count * Math.sqrt(S / 37));
    const string = p("drip");
    const deep = p("dripLow");
    for (let i = 0; i < want && edges.length > 0; i++) {
      const [r, c, dx, dz] = edges[Math.floor(rand() * edges.length)] as [
        number,
        number,
        number,
        number,
      ];
      const g = G(r, c) + 0.02;
      const x = X0(c) + 0.5 + dx * 0.52 + (dx ? 0 : (rand() - 0.5) * 0.5);
      const z = Z0(r) + 0.5 + dz * 0.52 + (dz ? 0 : (rand() - 0.5) * 0.5);
      // Mostly short drips, a few long strings; wide at the lip, tapering
      const len = (0.5 + rand() ** 3 * 3.2) * Math.sqrt(S / 37);
      const w = 0.3 + rand() * 0.5;
      const steps = [
        [1, 0, 0.3],
        [0.7, 0.3, 0.65],
        [0.42, 0.65, 1],
      ] as const;
      for (const [f, a, b] of steps) {
        const ww = w * f;
        leaf.cbox(
          x,
          z,
          dx ? 0.12 : ww,
          dz ? 0.12 : ww,
          g - len * b,
          g + (a === 0 ? 0.06 : -len * a),
          {
            top: string,
            side: string,
            low: b === 1 ? deep : string,
            skipBottom: b !== 1,
            bottom: deep,
            sway: [g, -len],
          },
        );
      }
      // A drop forming at its end
      leaf.cbox(
        x,
        z,
        Math.max(0.12, w * 0.42),
        Math.max(0.12, w * 0.42),
        g - len - 0.18,
        g - len + 0.02,
        {
          top: deep,
          side: deep,
          skipBottom: false,
          bottom: deep,
          sway: [g, -len],
        },
      );
    }
    return [];
  }
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: k.time,
      uNight: { value: 0 },
      uDeep: { value: new THREE.Vector3(...flow.deep) },
      uDeepNight: { value: new THREE.Vector3(...flow.night) },
      uFoam: { value: new THREE.Vector3(...flow.foam) },
    },
    vertexShader: FALL_VERTEX,
    fragmentShader: FALL_FRAGMENT,
  });
  k.onLight((light) => {
    (material.uniforms.uNight as { value: number }).value =
      light === "night" ? 1 : 0;
  });
  const meshes: THREE.Mesh[] = [];
  const stream = { top: p("stream"), side: p("streamSide") };
  const fall = (axis: "x" | "z", at: number, width: number) => {
    const edge = edgeOf(axis, at);
    if (!Number.isFinite(edge)) return;
    const last = Math.round(edge - 1 + N / 2);
    const lip = axis === "z" ? G(last, at) : G(at, last);
    // The stream that feeds it, across the rim outside the quiet zone
    for (let step = 0; step < 40; step++) {
      const r = axis === "z" ? Math.round(edge - 1 - step + N / 2) : at;
      const c = axis === "z" ? at : Math.round(edge - 1 - step + N / 2);
      if (r < N + Q && c < N + Q) break;
      const x0 = X0(c);
      const z0 = Z0(r);
      const g = G(r, c);
      if (axis === "z") {
        solid.box(
          x0 + 0.5 - width / 2,
          g,
          z0 - 0.01,
          x0 + 0.5 + width / 2,
          g + 0.03,
          z0 + 1.01,
          stream,
        );
      } else {
        solid.box(
          x0 - 0.01,
          g,
          z0 + 0.5 - width / 2,
          x0 + 1.01,
          g + 0.03,
          z0 + 0.5 + width / 2,
          stream,
        );
      }
    }
    const H = S * 1.15;
    const geometry = new THREE.PlaneGeometry(width, H, 1, 60);
    const pos = geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const drop = H / 2 - pos.getY(i);
      const out = 1.6 * Math.sqrt(drop / 9.8) * 1.8;
      pos.setXYZ(i, pos.getX(i), 0.02 - drop, out);
    }
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = 2;
    mesh.userData.offCode = true;
    if (axis === "z") mesh.position.set(X0(at) + 0.5, lip, edge + 0.04);
    else {
      mesh.rotation.y = Math.PI / 2;
      mesh.position.set(edge + 0.04, lip, Z0(at) + 0.5);
    }
    meshes.push(mesh);
  };
  fall("z", Math.round(N * 0.3), 1.8);
  fall("x", Math.round(N * 0.55), 1.4);
  fall("z", Math.round(N * 0.82), 1);
  return meshes;
}

// ------------------------------------------------------------------ the props round the island

/** Pushes a point out of the code's square (plus `pad`) along its direction from the middle. */
function outside(k: Kit, x: number, z: number, pad: number): [number, number] {
  const limit = k.HALF + pad;
  const m = Math.max(Math.abs(x), Math.abs(z));
  if (m >= limit) return [x, z];
  const s = limit / Math.max(m, 1e-6);
  return [x * s, z * s];
}

/**
 * Balloons, birds and little floating rocks round the island, and sky
 * lanterns rising at night: all outside the code and its quiet zone.
 */
export function islandProps(
  k: Kit,
  {
    balloons = 4,
    birds = 9,
    rocks = 5,
    lanterns = 40,
  }: { balloons?: number; birds?: number; lanterns?: number; rocks?: number },
) {
  const { HALF, K, S, R, rand, p } = k;
  // Little floating rocks, each with a tree
  const ROCK_ANGLES = [-2.4, -1.3, -0.15, 2.05, 3];
  for (let i = 0; i < rocks; i++) {
    const holder = new THREE.Group();
    const geo = k.geoOf({ holder, untracked: true });
    const a = (ROCK_ANGLES[i % ROCK_ANGLES.length] as number) + R(-0.1, 0.1);
    const rad = HALF * R(1.55, 1.85);
    const n = 2 + Math.floor(rand() * 2);
    for (let x = 0; x < n; x++) {
      for (let z = 0; z < n; z++) {
        const dd =
          R(1.5, 3.2) * (1 - Math.hypot(x - (n - 1) / 2, z - (n - 1) / 2) / n);
        geo.box(x, -0.2, z, x + 1, 0, z + 1, {
          top: p("rim"),
          side: p("rimSide"),
        });
        geo.box(x, -dd - 0.6, z, x + 1, -0.2, z + 1, {
          top: p("earth"),
          side: p("earth"),
          low: p("deep"),
          skipTop: true,
          skipBottom: false,
          bottom: p("tip"),
        });
      }
    }
    const t = n / 2;
    if (i % 2) {
      geo.cbox(t, t, 0.16, 0.16, 0, 0.5, { top: p("trunk") });
      const bloom = {
        top: p("bloomTop", { pick: 0 }),
        side: p("bloomSide"),
        low: p("bloomLow"),
      };
      geo.cbox(t, t, 0.9, 0.9, 0.4, 0.95, bloom);
      geo.cbox(t, t, 0.5, 0.5, 0.95, 1.2, bloom);
    } else {
      geo.cbox(t, t, 0.14, 0.14, 0, 0.35, { top: p("trunk") });
      let y = 0.25;
      for (const w of [0.9, 0.7, 0.5, 0.3]) {
        geo.cbox(t, t, w, w, y, y + 0.32, {
          top: p("pineTop", { pick: 0 }),
          side: p("pineSide"),
          low: p("pineLow"),
        });
        y += 0.25;
      }
    }
    const [px, pz] = outside(k, Math.cos(a) * rad, Math.sin(a) * rad, n + 1);
    const y0 = R(-6, 2) * K;
    const phase = rand() * 6;
    holder.position.set(px - n / 2, y0, pz - n / 2);
    k.mover({
      object: holder,
      update: (time) => {
        holder.position.y =
          y0 + (k.motion ? Math.sin(time * 0.5 + phase) * 0.35 : 0);
      },
    });
  }

  // Hot-air balloons in stripes, drifting round
  const balloonColours = 8;
  const BALLOON_ANGLES = [-0.35, 2.15, 3.5, 4.75];
  for (let i = 0; i < balloons; i++) {
    const holder = new THREE.Group();
    const geo = k.geoOf({ holder, untracked: true });
    const ca = p("balloon", { pick: (i * 2) % balloonColours });
    const cb = p("balloon", { pick: (i * 2 + 1) % balloonColours });
    const caLow = p("balloon", { pick: (i * 2) % balloonColours, k: 0.85 });
    const cbLow = p("balloon", { pick: (i * 2 + 1) % balloonColours, k: 0.85 });
    const profile = [0.35, 0.62, 0.82, 0.95, 1, 1, 0.96, 0.86, 0.68, 0.4];
    let y = 0;
    for (const [j, w] of profile.entries()) {
      const odd = j % 2 === 1;
      geo.cbox(0, 0, w * 1.5, w * 1.5, y, y + 0.24, {
        top: odd ? ca : cb,
        side: odd ? ca : cb,
        low: odd ? caLow : cbLow,
      });
      y += 0.24;
    }
    geo.cbox(0, 0, 0.36, 0.36, -0.75, -0.45, {
      top: p("basket"),
      side: p("basketSide"),
    });
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const) {
      geo.cbox(a * 0.15, b * 0.15, 0.025, 0.025, -0.45, 0.05, {
        top: p("rope"),
      });
    }
    holder.scale.setScalar(1.25 * K);
    const a0 =
      (BALLOON_ANGLES[i % BALLOON_ANGLES.length] as number) + R(-0.1, 0.1);
    const rad = HALF * R(1.65, 1.9);
    const y0 = R(2, 8) * K;
    const phase = rand() * 6;
    const speed = R(0.012, 0.022);
    k.mover({
      object: holder,
      update: (time) => {
        const a = a0 + time * speed;
        const [x, z] = outside(
          k,
          Math.cos(a) * rad,
          Math.sin(a) * rad,
          1.6 * K,
        );
        holder.position.set(x, y0 + Math.sin(time * 0.4 + phase) * 0.5, z);
      },
    });
  }

  // Birds, flapping round in wide circles
  if (birds > 0) {
    const flock = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ color: 0x3b_36_40, roughness: 1 }),
      birds * 3,
    );
    flock.castShadow = true;
    const material = flock.material as THREE.MeshStandardMaterial;
    k.onLight((light) =>
      material.color.setHex(light === "night" ? 0x22_24_3a : 0x3b_36_40),
    );
    const list = Array.from({ length: birds }, () => ({
      rad: HALF * R(1.6, 1.85),
      y: R(4, 9) * K,
      sp: R(0.12, 0.2),
      ph: rand() * Math.PI * 2,
      flap: R(7, 10),
    }));
    const m = new THREE.Matrix4();
    const part = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const at = new THREE.Vector3();
    const sc = new THREE.Vector3();
    const scale = 2.4 * K;
    k.mover({
      object: flock,
      update: (time) => {
        for (const [i, b] of list.entries()) {
          const a = b.ph + time * b.sp;
          const [x, z] = outside(
            k,
            Math.cos(a) * b.rad,
            Math.sin(a) * b.rad,
            scale,
          );
          const f = Math.sin(time * b.flap + b.ph) * 0.6;
          const body = m.compose(
            at.set(x, b.y + Math.sin(time * 0.7 + b.ph) * 0.6, z),
            q.setFromEuler(e.set(0, -a, 0)),
            sc.set(scale, scale, scale),
          );
          flock.setMatrixAt(
            i * 3,
            part
              .copy(body)
              .multiply(new THREE.Matrix4().makeScale(0.1, 0.08, 0.24)),
          );
          for (const side of [-1, 1] as const) {
            const wing = new THREE.Matrix4()
              .makeRotationZ(side * f)
              .multiply(new THREE.Matrix4().makeTranslation(side * 0.17, 0, 0))
              .multiply(new THREE.Matrix4().makeScale(0.34, 0.03, 0.12));
            flock.setMatrixAt(
              i * 3 + (side === -1 ? 1 : 2),
              part.copy(body).multiply(wing),
            );
          }
        }
        flock.instanceMatrix.needsUpdate = true;
        flock.computeBoundingSphere();
      },
    });
  }

  // Sky lanterns rising round the island at night
  if (lanterns > 0) {
    const swarm = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.3, 0.42, 0.3),
      new THREE.MeshBasicMaterial({ color: 0xff_ff_ff }),
      lanterns,
    );
    swarm.visible = false;
    k.onLight((light) => {
      swarm.visible = light === "night";
    });
    const colour = new THREE.Color();
    const list = Array.from({ length: lanterns }, (_, i) => {
      colour.setHex(0xff_b1_5a).multiplyScalar(R(2.2, 3.4));
      swarm.setColorAt(i, colour);
      const a = rand() * Math.PI * 2;
      // Never over the code: at least a module past its square's corner
      const rad = Math.max(
        HALF * R(1.15, 2.6),
        (HALF + 1.2) * Math.SQRT2 * 1.02,
      );
      return {
        a,
        rad,
        y0: R(-S * 0.6, S * 0.2),
        sp: R(0.25, 0.6),
        ph: rand() * 10,
      };
    });
    const m = new THREE.Matrix4();
    k.mover({
      object: swarm,
      update: (time) => {
        for (const [i, l] of list.entries()) {
          const y = l.y0 + ((time * l.sp + l.ph * 3) % (S * 0.9));
          const a = l.a + time * 0.02;
          const [x, z] = outside(
            k,
            Math.cos(a) * l.rad,
            Math.sin(a) * l.rad,
            1.2,
          );
          swarm.setMatrixAt(i, m.makeTranslation(x, y, z));
        }
        swarm.instanceMatrix.needsUpdate = true;
        swarm.computeBoundingSphere();
      },
    });
  }
}

// ------------------------------------------------------------------ the parts

const centre = (s: Slot) => [(s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2] as const;

/** A pine: four dark tiers, narrowing. */
export const pine = (k: Kit, s: Slot, scale = k.R(0.85, 1.5)) => {
  const [x, z] = centre(s);
  const w = Math.min(s.x1 - s.x0, s.z1 - s.z0);
  k.solid.cbox(x, z, 0.14, 0.14, s.g, s.g + 0.3, { top: k.p("trunk") });
  const top = k.p("pineTop");
  const side = k.p("pineSide");
  const low = k.p("pineLow");
  const H = 0.3 * scale;
  let y = s.g + 0.22;
  for (const width of [0.86, 0.68, 0.5, 0.3]) {
    k.leaf.cbox(x, z, width * w, width * w, y, y + H, {
      top,
      side,
      low,
      sway: [s.g, 2.2 * scale],
    });
    y += H * 0.78;
  }
};

/** A pine in every module of a rectangle. */
export const pines: Part = (k, s) => {
  for (let r = s.r; r < s.r + s.h; r++) {
    for (let c = s.c; c < s.c + s.w; c++) {
      pine(
        k,
        {
          ...s,
          r,
          c,
          h: 1,
          w: 1,
          x0: k.X0(c),
          z0: k.Z0(r),
          x1: k.X0(c) + 1,
          z1: k.Z0(r) + 1,
        },
        k.R(0.85, 1.6),
      );
    }
  }
};

/** A round bush. */
export const bush: Part = (k, s) => {
  const [x, z] = centre(s);
  const o = {
    top: k.p("oakTop"),
    side: k.p("oakSide"),
    low: k.p("oakLow"),
    sway: [s.g, 2] as const,
  };
  k.leaf.cbox(x, z, 0.7, 0.7, s.g, s.g + 0.34, o);
  k.leaf.cbox(
    x + k.R(-0.08, 0.08),
    z + k.R(-0.08, 0.08),
    0.42,
    0.42,
    s.g + 0.34,
    s.g + 0.52,
    o,
  );
};

/** A boulder. */
export const boulder: Part = (k, s) => {
  const [x, z] = centre(s);
  const o = {
    top: k.p("stoneTop"),
    side: k.p("stoneSide"),
    low: k.p("stoneLow"),
  };
  k.solid.cbox(x, z, 0.72, 0.6, s.g, s.g + 0.32, o);
  k.solid.cbox(x + 0.1, z - 0.06, 0.42, 0.36, s.g + 0.32, s.g + 0.5, o);
};

/** A few tufts: flowers on a light module, dark grass on a dark one. */
export const tufts = (
  k: Kit,
  x0: number,
  z0: number,
  g: number,
  light: boolean,
) => {
  const n = light ? 3 : 2;
  for (let i = 0; i < n; i++) {
    const x = x0 + k.R(0.15, 0.85);
    const z = z0 + k.R(0.15, 0.85);
    if (light) {
      const f = k.p("flower");
      k.leaf.cbox(x, z, 0.09, 0.09, g, g + k.R(0.12, 0.2), {
        top: f,
        side: f,
        low: k.p("tuft"),
        sway: [g, 0.6],
      });
    } else {
      k.leaf.cbox(x, z, 0.12, 0.12, g, g + 0.08, {
        top: k.p("darkTuft"),
        side: k.p("darkTuftSide"),
      });
    }
  }
};

/** Dark grass on a dark rectangle's lawn. */
export const lawn: Part = (k, s) => tufts(k, s.x0, s.z0, s.g, false);

/** A clipped hedge over the whole rectangle. */
export const hedge: Part = (k, s) => {
  k.leaf.box(s.x0 + 0.1, s.g, s.z0 + 0.1, s.x1 - 0.1, s.g + 0.55, s.z1 - 0.1, {
    top: k.p("oakTop"),
    side: k.p("oakSide"),
    low: k.p("oakLow"),
    sway: [s.g, 4],
  });
};

/** A broad oak, stepped. */
export const oak: Part = (k, s) => {
  const [x, z] = centre(s);
  const w = s.x1 - s.x0;
  const d = s.z1 - s.z0;
  k.solid.cbox(x, z, 0.28, 0.28, s.g, s.g + 0.8, { top: k.p("trunk") });
  const o = {
    top: k.p("oakTop"),
    side: k.p("oakSide"),
    low: k.p("oakLow"),
    sway: [s.g, 3] as const,
  };
  k.leaf.box(
    s.x0 + 0.12,
    s.g + 0.62,
    s.z0 + 0.12,
    s.x1 - 0.12,
    s.g + 1.45,
    s.z1 - 0.12,
    o,
  );
  k.leaf.box(
    s.x0 + 0.32,
    s.g + 1.45,
    s.z0 + 0.32,
    s.x1 - 0.32,
    s.g + 1.85,
    s.z1 - 0.32,
    o,
  );
  k.leaf.cbox(
    x + w * 0.18,
    z - d * 0.16,
    w * 0.4,
    d * 0.4,
    s.g + 1.85,
    s.g + 2.05,
    o,
  );
};

/** A dark pond in a stone kerb, lilies on it. */
export const pond: Part = (k, s) => {
  k.solid.box(
    s.x0 + 0.08,
    s.g,
    s.z0 + 0.08,
    s.x1 - 0.08,
    s.g + 0.07,
    s.z1 - 0.08,
    {
      top: k.p("stoneTop"),
      side: k.p("stoneSide"),
    },
  );
  k.solid.box(
    s.x0 + 0.2,
    s.g + 0.07,
    s.z0 + 0.2,
    s.x1 - 0.2,
    s.g + 0.075,
    s.z1 - 0.2,
    { top: k.p("water") },
  );
  for (let i = 0; i < 3; i++) {
    k.solid.cbox(
      k.R(s.x0 + 0.4, s.x1 - 0.4),
      k.R(s.z0 + 0.4, s.z1 - 0.4),
      0.2,
      0.2,
      s.g + 0.075,
      s.g + 0.09,
      {
        top: k.p("lily"),
      },
    );
  }
};

/** A blossom tree: pale crown, small or big. */
export const blossom = (k: Kit, s: Slot, big = false) => {
  const [x, z] = centre(s);
  k.solid.cbox(
    x,
    z,
    big ? 0.24 : 0.13,
    big ? 0.24 : 0.13,
    s.g,
    s.g + (big ? 0.9 : 0.5),
    { top: k.p("trunk") },
  );
  const o = {
    top: k.p("bloomTop"),
    side: k.p("bloomSide"),
    low: k.p("bloomLow"),
    sway: [s.g, big ? 3 : 1.6] as const,
  };
  if (big) {
    k.leaf.box(
      s.x0 + 0.14,
      s.g + 0.72,
      s.z0 + 0.14,
      s.x1 - 0.14,
      s.g + 1.5,
      s.z1 - 0.14,
      o,
    );
    k.leaf.box(
      s.x0 + 0.36,
      s.g + 1.5,
      s.z0 + 0.36,
      s.x1 - 0.36,
      s.g + 1.92,
      s.z1 - 0.36,
      o,
    );
  } else {
    k.leaf.cbox(x, z, 0.8, 0.8, s.g + 0.42, s.g + 0.86, o);
    k.leaf.cbox(
      x + k.R(-0.06, 0.06),
      z + k.R(-0.06, 0.06),
      0.5,
      0.5,
      s.g + 0.86,
      s.g + 1.08,
      o,
    );
  }
};
export const smallBlossom: Part = (k, s) => blossom(k, s, false);
export const bigBlossom: Part = (k, s) => blossom(k, s, true);
/** A small blossom tree in every module. */
export const blossoms: Part = (k, s) =>
  eachModule(k, s, (cell) => blossom(k, cell));

/** Calls `fn` for every module of a rectangle, as a 1×1 slot. */
export function eachModule(k: Kit, s: Slot, fn: (cell: Slot) => void) {
  for (let r = s.r; r < s.r + s.h; r++) {
    for (let c = s.c; c < s.c + s.w; c++) {
      const x0 = k.X0(c);
      const z0 = k.Z0(r);
      fn({ ...s, r, c, h: 1, w: 1, area: 1, x0, z0, x1: x0 + 1, z1: z0 + 1 });
    }
  }
}

/** A sheep: wool on top, a pale face. */
export const sheep = (k: Kit, x0: number, z0: number, g: number) => {
  const x = x0 + k.R(0.42, 0.58);
  const z = z0 + k.R(0.42, 0.58);
  const alongX = k.rand() > 0.5;
  const L = 0.46;
  const W = 0.3;
  const [w, d] = alongX ? [L, W] : [W, L];
  const legs = k.p("legs");
  for (const [lx, lz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    k.solid.cbox(
      x + lx * (w / 2 - 0.07),
      z + lz * (d / 2 - 0.07),
      0.06,
      0.06,
      g,
      g + 0.16,
      { top: legs },
    );
  }
  k.solid.cbox(x, z, w, d, g + 0.14, g + 0.42, {
    top: k.p("wool"),
    side: k.p("woolSide"),
  });
  const f = k.rand() > 0.5 ? 1 : -1;
  const hx = alongX ? x + f * (L / 2 + 0.03) : x;
  const hz = alongX ? z : z + f * (L / 2 + 0.03);
  k.solid.cbox(hx, hz, 0.16, 0.16, g + 0.24, g + 0.42, { top: k.p("face") });
};
export const oneSheep: Part = (k, s) => sheep(k, s.x0, s.z0, s.g);
/** A flock: a sheep in most modules. */
export const flock: Part = (k, s) =>
  eachModule(k, s, (cell) => {
    if (k.rand() > 0.35) sheep(k, cell.x0, cell.z0, cell.g);
  });

/** Small lit windows on a box's walls (the two the camera sees, or all four). */
export function windowsOn(
  k: Kit,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  y: number,
  h: number,
  both = true,
  top = k.p("windowTop"),
  glass: readonly [number, number, number] = LIT.window,
) {
  const lit = k.p("window", { lit: glass });
  const o = { top, side: lit };
  const nx = Math.max(1, Math.floor((x1 - x0) / 0.42));
  const nz = Math.max(1, Math.floor((z1 - z0) / 0.42));
  for (let i = 0; i < nx; i++) {
    const px = x0 + ((i + 0.5) * (x1 - x0)) / nx;
    k.glow.box(px - 0.08, y, z1, px + 0.08, y + h, z1 + 0.025, o);
    if (both) k.glow.box(px - 0.08, y, z0 - 0.025, px + 0.08, y + h, z0, o);
  }
  for (let i = 0; i < nz; i++) {
    const pz = z0 + ((i + 0.5) * (z1 - z0)) / nz;
    k.glow.box(x1, y, pz - 0.08, x1 + 0.025, y + h, pz + 0.08, o);
    if (both) k.glow.box(x0 - 0.025, y, pz - 0.08, x0, y + h, pz + 0.08, o);
  }
}

/** A house under a stepped roof: bright walls and a dark roof, or pale walls and a pale roof. */
export const house = (k: Kit, s: Slot, light: boolean) => {
  const { x0, z0, x1, z1, g } = s;
  const ins = 0.14;
  const e = 0.05;
  const wall = k.p(light ? "paleWalls" : "walls");
  const wallLow = k.pmix(wall, k.p("windowTop"), 0.08);
  const pickRoof = Math.floor(k.rand() * 4);
  const roof = k.p(light ? "paleRoof" : "darkRoof", { pick: pickRoof });
  const roofSide = k.p(light ? "paleRoofSide" : "darkRoofSide", {
    pick: pickRoof,
  });
  const H = k.R(0.6, 0.95) * (x1 - x0 > 1.5 || z1 - z0 > 1.5 ? 1.25 : 1);
  k.solid.box(x0 + ins, g, z0 + ins, x1 - ins, g + H, z1 - ins, {
    top: wall,
    side: wall,
    low: wallLow,
  });
  windowsOn(
    k,
    x0 + ins,
    z0 + ins,
    x1 - ins,
    z1 - ins,
    g + H * 0.42,
    Math.min(0.22, H * 0.32),
    true,
    light ? wall : k.p("windowTop"),
  );
  const door = k.p("door");
  if (k.rand() > 0.5)
    k.solid.cbox((x0 + x1) / 2, z1 - ins + 0.01, 0.18, 0.04, g, g + 0.34, {
      top: door,
    });
  else
    k.solid.cbox(x1 - ins + 0.01, (z0 + z1) / 2, 0.04, 0.18, g, g + 0.34, {
      top: door,
    });
  const alongX = x1 - x0 >= z1 - z0;
  const layers = 4;
  const lh = 0.15;
  let rx0 = x0 + e;
  let rx1 = x1 - e;
  let rz0 = z0 + e;
  let rz1 = z1 - e;
  let y = g + H;
  const span = alongX ? rz1 - rz0 : rx1 - rx0;
  const step = (span / 2 - 0.1) / layers;
  for (let i = 0; i < layers; i++) {
    k.solid.box(rx0, y, rz0, rx1, y + lh, rz1, { top: roof, side: roofSide });
    y += lh;
    if (alongX) {
      rz0 += step;
      rz1 -= step;
      rx0 += 0.03;
      rx1 -= 0.03;
    } else {
      rx0 += step;
      rx1 -= step;
      rz0 += 0.03;
      rz1 -= 0.03;
    }
  }
  if (k.rand() > 0.45) {
    const chx = alongX ? x0 + 0.3 : (x0 + x1) / 2 + 0.18;
    const chz = alongX ? (z0 + z1) / 2 + 0.16 : z0 + 0.3;
    k.solid.cbox(chx, chz, 0.16, 0.16, g + H, y + 0.12, {
      top: roof,
      side: roofSide,
    });
  }
};
export const darkHouse: Part = (k, s) => house(k, s, false);
export const paleHouse: Part = (k, s) => house(k, s, true);

/** A pale windmill whose sails turn in their own plan. */
export const windmill: Part = (k, s) => {
  const [x, z] = centre(s);
  const size = Math.min(s.x1 - s.x0, s.z1 - s.z0);
  const wall = {
    top: k.p("millWall"),
    side: k.p("millWall"),
    low: k.p("millWallLow"),
  };
  let y = s.g;
  let w = 0.62 * size;
  for (let i = 0; i < 4; i++) {
    k.solid.cbox(x, z, w, w, y, y + 0.42 * size, wall);
    y += 0.42 * size;
    w *= 0.86;
  }
  const cap = { top: k.p("millCap"), side: k.p("millCapSide") };
  k.solid.cbox(x, z, w + 0.08, w + 0.08, y, y + 0.14, cap);
  k.solid.cbox(x, z, w * 0.6, w * 0.6, y + 0.14, y + 0.26, cap);
  // The sails, a mesh of their own turning about the hub
  const holder = new THREE.Group();
  const sails = k.geoOf({ holder, untracked: true });
  const L = 0.42 * size;
  const frame = k.p("sailFrame");
  const cloth = k.p("sail");
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const rot = (px: number, py: number) =>
      [
        Math.cos(a) * px - Math.sin(a) * py,
        Math.sin(a) * px + Math.cos(a) * py,
      ] as const;
    // Each arm as a thin box in its own frame, its corners turned about the hub
    const arm = (
      ax0: number,
      ay0: number,
      ax1: number,
      ay1: number,
      z0: number,
      z1: number,
      paint: number,
    ) => {
      const corners = [
        rot(ax0, ay0),
        rot(ax1, ay0),
        rot(ax1, ay1),
        rot(ax0, ay1),
      ];
      const [c0, c1, c2, c3] = corners as [
        readonly [number, number],
        readonly [number, number],
        readonly [number, number],
        readonly [number, number],
      ];
      const f: [number, number, number][] = [
        [c0[0], c0[1], z1],
        [c1[0], c1[1], z1],
        [c2[0], c2[1], z1],
        [c3[0], c3[1], z1],
      ];
      const b: [number, number, number][] = [
        [c0[0], c0[1], z0],
        [c1[0], c1[1], z0],
        [c2[0], c2[1], z0],
        [c3[0], c3[1], z0],
      ];
      const ids = [paint, paint, paint, paint] as const;
      sails.quad(
        [f[0] as V3, f[1] as V3, f[2] as V3, f[3] as V3],
        [0, 0, 1],
        ids,
      );
      sails.quad(
        [b[3] as V3, b[2] as V3, b[1] as V3, b[0] as V3],
        [0, 0, -1],
        ids,
      );
      for (let j = 0; j < 4; j++) {
        const j1 = (j + 1) % 4;
        sails.quad(
          [b[j] as V3, b[j1] as V3, f[j1] as V3, f[j] as V3],
          [0, 1, 0],
          ids,
        );
      }
    };
    arm(-0.02, 0, 0.02, L, -0.015, 0.015, frame);
    arm(0.02, L * 0.21, 0.14 * size + 0.02, L * 0.95, -0.008, 0.008, cloth);
  }
  holder.position.set(x, y - 0.18, z + w / 2 + 0.06);
  k.sails(holder, [s.x0, s.z0, s.x1, s.z1], (time) => {
    holder.rotation.z = k.motion ? -time * 1.4 : 0.4;
  });
  // A lit window on the face under the sails (its top as pale as the wall)
  const half0 = 0.31 * size;
  k.glow.box(
    x - 0.07,
    s.g + 0.16 * size,
    z + half0,
    x + 0.07,
    s.g + 0.3 * size,
    z + half0 + 0.02,
    {
      top: k.p("millWall"),
      side: k.p("window", { lit: LIT.window }),
    },
  );
};

/** A market stall under a striped pale awning. */
export const stall: Part = (k, s) => {
  const { x0, z0, x1, z1, g } = s;
  const alongX = x1 - x0 >= z1 - z0;
  const trunk = k.p("trunk");
  for (const [px, pz] of [
    [x0 + 0.15, z0 + 0.15],
    [x1 - 0.15, z0 + 0.15],
    [x0 + 0.15, z1 - 0.15],
    [x1 - 0.15, z1 - 0.15],
  ] as const) {
    k.solid.cbox(px, pz, 0.05, 0.05, g, g + 0.62, { top: trunk });
  }
  k.solid.box(x0 + 0.2, g, z0 + 0.25, x1 - 0.2, g + 0.3, z1 - 0.25, {
    top: k.p("counter"),
    side: k.p("counterSide"),
  });
  const n = 6;
  for (let i = 0; i < n; i++) {
    const c = k.p("awning", { pick: i % 2 });
    if (alongX) {
      const a = x0 + 0.08 + (i * (x1 - x0 - 0.16)) / n;
      k.solid.box(
        a,
        g + 0.62,
        z0 + 0.08,
        a + (x1 - x0 - 0.16) / n,
        g + 0.7,
        z1 - 0.08,
        { top: c },
      );
    } else {
      const a = z0 + 0.08 + (i * (z1 - z0 - 0.16)) / n;
      k.solid.box(
        x0 + 0.08,
        g + 0.62,
        a,
        x1 - 0.08,
        g + 0.7,
        a + (z1 - z0 - 0.16) / n,
        { top: c },
      );
    }
  }
};

/** A street lamp with a pale lit head. */
export const lamp: Part = (k, s) => {
  const x = s.x0 + 0.5;
  const z = s.z0 + 0.5;
  k.solid.cbox(x, z, 0.05, 0.05, s.g, s.g + 0.7, { top: k.p("lampPole") });
  k.glow.cbox(x, z, 0.14, 0.14, s.g + 0.62, s.g + 0.8, {
    top: k.p("lampHead", { lit: LIT.lamp }),
    side: k.p("window", { lit: LIT.window }),
  });
};

/** Nothing but the pale ground and its flowers. */
export const meadow: Part = () => undefined;

/** The default pale ground of a light rectangle: flowers on some modules (on every one when `dense`). */
export const meadowGround = (k: Kit, s: Slot, dense: boolean) => {
  for (let r = s.r; r < s.r + s.h; r++) {
    for (let c = s.c; c < s.c + s.w; c++) {
      if (dense || k.rand() > 0.6) tufts(k, k.X0(c), k.Z0(r), s.g, true);
    }
  }
};

// ------------------------------------------------------------------ the eyes, timing, alignment

/**
 * A castle for a finder eye: dark ring walls with battlements, four corner
 * towers under cone roofs, the pale courtyard left clear, and the keep on
 * the 3×3 core under a tall eight-sided spire. The back castle is taller.
 */
export const castleEye = (k: Kit, eye: EyeSlot) => {
  const { g, x0, z0, index } = eye;
  const x1 = x0 + 7;
  const z1 = z0 + 7;
  const tall = index === 0 ? 1.25 : 1;
  const wo = {
    top: k.p("castleTop"),
    side: k.p("castleSide"),
    low: k.p("castleLow"),
  };
  const spireSide = k.p("spireSide");
  const spireTop = k.p("spireTop");
  const WH = 1.35 * tall;
  const i = 0.07;
  k.solid.box(x0 + i, g, z0 + i, x1 - i, g + WH, z0 + 1 - i, wo);
  k.solid.box(x0 + i, g, z1 - 1 + i, x1 - i, g + WH, z1 - i, wo);
  k.solid.box(x0 + i, g, z0 + 1 - i, x0 + 1 - i, g + WH, z1 - 1 + i, wo);
  k.solid.box(x1 - 1 + i, g, z0 + 1 - i, x1 - i, g + WH, z1 - 1 + i, wo);
  for (let a = x0 + 0.25; a < x1 - 0.2; a += 0.5) {
    k.solid.cbox(a, z0 + 0.18, 0.24, 0.22, g + WH, g + WH + 0.2, wo);
    k.solid.cbox(a, z1 - 0.18, 0.24, 0.22, g + WH, g + WH + 0.2, wo);
  }
  for (let a = z0 + 0.75; a < z1 - 0.7; a += 0.5) {
    k.solid.cbox(x0 + 0.18, a, 0.22, 0.24, g + WH, g + WH + 0.2, wo);
    k.solid.cbox(x1 - 0.18, a, 0.22, 0.24, g + WH, g + WH + 0.2, wo);
  }
  const spire = (x: number, z: number, y: number, r: number, h: number) => {
    k.solid.prism(x, z, y, y + 0.06, r, 8, spireTop, spireSide);
    k.solid.cone(x, z, y + 0.06, r, h, 8, spireSide);
    k.solid.prism(
      x,
      z,
      y + h * 0.95,
      y + h * 1.28,
      0.035,
      6,
      spireTop,
      spireTop,
    );
  };
  for (const [tx, tz] of [
    [x0, z0],
    [x1 - 1, z0],
    [x0, z1 - 1],
    [x1 - 1, z1 - 1],
  ] as const) {
    const TH = 2.3 * tall;
    k.solid.box(tx + i, g, tz + i, tx + 1 - i, g + TH, tz + 1 - i, wo);
    windowsOn(k, tx + i, tz + i, tx + 1 - i, tz + 1 - i, g + TH * 0.62, 0.2);
    k.solid.box(
      tx + i,
      g + TH,
      tz + i,
      tx + 1 - i,
      g + TH + 0.1,
      tz + 1 - i,
      wo,
    );
    spire(tx + 0.5, tz + 0.5, g + TH + 0.1, 0.47, 1.5 * tall);
  }
  // The gate, flush with the wall that faces the camera
  const door = k.p("door");
  if (index === 1)
    k.solid.box(
      x0 + 3.15,
      g,
      z1 - i - 0.01,
      x0 + 3.85,
      g + 0.8,
      z1 - i + 0.005,
      { top: door },
    );
  else
    k.solid.box(
      x1 - i - 0.01,
      g,
      z0 + 3.15,
      x1 - i + 0.005,
      g + 0.8,
      z0 + 3.85,
      { top: door },
    );
  // The keep on the core
  const KH = 3.7 * tall;
  const kx0 = x0 + 2 + i;
  const kz0 = z0 + 2 + i;
  const kx1 = x0 + 5 - i;
  const kz1 = z0 + 5 - i;
  k.solid.box(kx0, g, kz0, kx1, g + KH, kz1, wo);
  for (let f = 0; f < 2; f++)
    windowsOn(k, kx0, kz0, kx1, kz1, g + 1 + f * 1.35 * tall, 0.3);
  let y = g + KH;
  for (let a = kx0 + 0.2; a < kx1 - 0.1; a += 0.45) {
    k.solid.cbox(a, kz0 + 0.12, 0.22, 0.24, y, y + 0.26, wo);
    k.solid.cbox(a, kz1 - 0.12, 0.22, 0.24, y, y + 0.26, wo);
  }
  for (let a = kz0 + 0.6; a < kz1 - 0.5; a += 0.45) {
    k.solid.cbox(kx0 + 0.12, a, 0.24, 0.22, y, y + 0.26, wo);
    k.solid.cbox(kx1 - 0.12, a, 0.24, 0.22, y, y + 0.26, wo);
  }
  const w = 1.6;
  k.solid.cbox(x0 + 3.5, z0 + 3.5, w, w, y, y + 1.1 * tall, wo);
  windowsOn(
    k,
    x0 + 3.5 - w / 2,
    z0 + 3.5 - w / 2,
    x0 + 3.5 + w / 2,
    z0 + 3.5 + w / 2,
    y + 0.45 * tall,
    0.26,
  );
  y += 1.1 * tall;
  spire(x0 + 3.5, z0 + 3.5, y, 1.02, 3.2 * tall);
  y += 3.2 * tall;
  k.glow.cbox(x0 + 3.5, z0 + 3.5, 0.12, 0.12, y, y + 0.14, {
    top: k.p("windowTop"),
    side: k.p("keepLight", { lit: LIT.keep }),
  });
};

/** The timing rows: dark posts and pale low walls linking the eyes. */
export const timingPiece = (
  k: Kit,
  r: number,
  c: number,
  g: number,
  dark: boolean,
) => {
  const x0 = k.X0(c);
  const z0 = k.Z0(r);
  if (dark) {
    k.solid.box(x0 + 0.08, g, z0 + 0.08, x0 + 0.92, g + 0.95, z0 + 0.92, {
      top: k.p("castleTop"),
      side: k.p("castleSide"),
      low: k.p("castleLow"),
    });
    return;
  }
  const o = { top: k.p("wallTop"), side: k.p("wallSide") };
  if (r === 6)
    k.solid.box(
      x0 + MARGIN,
      g,
      z0 + 0.22,
      x0 + 1 - MARGIN,
      g + 0.5,
      z0 + 0.78,
      o,
    );
  else
    k.solid.box(
      x0 + 0.22,
      g,
      z0 + MARGIN,
      x0 + 0.78,
      g + 0.5,
      z0 + 1 - MARGIN,
      o,
    );
};

/** An alignment pattern as a hedge garden: a hedge ring, a flower ring, a round tree. */
export const hedgeGarden = (k: Kit, ar: number, ac: number, g: number) => {
  const o = {
    top: k.p("oakTop"),
    side: k.p("oakSide"),
    low: k.p("oakLow"),
    sway: [g, 4] as const,
  };
  const X0 = k.X0;
  const Z0 = k.Z0;
  const t = 0.1;
  // The ring's four sides, joined at the corners, a hedge's width in from every edge
  k.leaf.box(
    X0(ac - 2) + t,
    g,
    Z0(ar - 2) + t,
    X0(ac + 3) - t,
    g + 0.55,
    Z0(ar - 1) - t,
    o,
  );
  k.leaf.box(
    X0(ac - 2) + t,
    g,
    Z0(ar + 2) + t,
    X0(ac + 3) - t,
    g + 0.55,
    Z0(ar + 3) - t,
    o,
  );
  k.leaf.box(
    X0(ac - 2) + t,
    g,
    Z0(ar - 1) - t,
    X0(ac - 1) - t,
    g + 0.55,
    Z0(ar + 2) + t,
    o,
  );
  k.leaf.box(
    X0(ac + 2) + t,
    g,
    Z0(ar - 1) - t,
    X0(ac + 3) - t,
    g + 0.55,
    Z0(ar + 2) + t,
    o,
  );
  for (let r = ar - 1; r <= ar + 1; r++) {
    for (let c = ac - 1; c <= ac + 1; c++) {
      if (r === ar && c === ac) continue;
      tufts(k, X0(c), Z0(r), g, true);
    }
  }
  const x = X0(ac) + 0.5;
  const z = Z0(ar) + 0.5;
  k.solid.cbox(x, z, 0.12, 0.12, g, g + 0.4, { top: k.p("trunk") });
  const crown = {
    top: k.p("oakTop"),
    side: k.p("oakSide"),
    low: k.p("oakLow"),
    sway: [g, 2] as const,
  };
  k.leaf.cbox(x, z, 0.82, 0.82, g + 0.3, g + 0.95, crown);
  k.leaf.cbox(x, z, 0.5, 0.5, g + 0.95, g + 1.25, crown);
};

/** The quiet zone: a pale meadow with now and then a blossom, a sheep or a pale cottage. */
export const quietMeadow = (k: Kit, r: number, c: number, g: number) => {
  const x0 = k.X0(c);
  const z0 = k.Z0(r);
  const h = hash2(r * 31 + 7, c * 17 + 3);
  const cell: Slot = {
    r,
    c,
    h: 1,
    w: 1,
    area: 1,
    dark: false,
    g,
    x0,
    z0,
    x1: x0 + 1,
    z1: z0 + 1,
    zone: "middle",
  };
  if (h > 0.93) blossom(k, cell);
  else if (h > 0.88) sheep(k, x0, z0, g);
  else if (h > 0.86) house(k, cell, true);
  else if (h > 0.4) tufts(k, x0, z0, g, true);
};

/** The green rim past the quiet zone: bright trees and flowers. */
export const greenRim = (k: Kit, r: number, c: number, g: number) => {
  const h = hash2(r * 13 + 2, c * 29 + 1);
  const x0 = k.X0(c);
  const z0 = k.Z0(r);
  if (h > 0.8) {
    const x = x0 + 0.5;
    const z = z0 + 0.5;
    k.solid.cbox(x, z, 0.13, 0.13, g, g + 0.4, { top: k.p("trunk") });
    const o = {
      top: k.p("rimLeaf"),
      side: k.p("rimLeafSide"),
      low: k.p("rimLeafLow"),
      sway: [g, 1.6] as const,
    };
    k.leaf.cbox(x, z, 0.78, 0.78, g + 0.3, g + 0.85, o);
    k.leaf.cbox(x, z, 0.46, 0.46, g + 0.85, g + 1.08, o);
  } else if (h > 0.5) {
    for (let i = 0; i < 3; i++) {
      const f = k.p("rimFlower");
      k.leaf.cbox(
        x0 + k.R(0.15, 0.85),
        z0 + k.R(0.15, 0.85),
        0.09,
        0.09,
        g,
        g + 0.16,
        {
          top: f,
          side: f,
          low: k.p("rimLeafLow"),
          sway: [g, 0.6],
        },
      );
    }
  }
};

// ------------------------------------------------------------------ a scene's definition

/**
 * A sky island's scene definition: the stage's island mode does the view
 * and the light, so these fields only fill the shared shape.
 */
export function islandScene(
  id: string,
  build: (context: BuildContext) => THREE.Object3D,
  turnSeconds = 2.2,
  setting: IslandSetting = "sky",
): SceneDefinition {
  return {
    id,
    // Every rectangle is the kit's own (the stage's blocks go unused)
    limits: { maxW: 1, maxH: 1 },
    angled: {
      fov: ISLAND_VIEW.fov[0],
      pitch: ISLAND_SETTINGS[setting].view.pitch ?? ISLAND_VIEW.pitch[0],
      targetY: 0,
      yaw: ISLAND_VIEW.yaw[0],
      zoom: 1,
    },
    ground: 0xf1_ea_d8,
    hemisphere: { bounce: 0xe9_d6_cf, intensity: 1.15, sky: 0xac_cb_ff },
    snow: 0,
    sun: { azimuth: -18, color: 0xff_c9_8f, elevation: 24, intensity: 3.4 },
    island: { setting, turnSeconds },
    build,
  };
}
