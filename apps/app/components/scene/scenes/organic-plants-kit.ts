import * as THREE from "three";
import {
  mergeGeometries,
  mergeVertices,
} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createRandom } from "../random";
import {
  type AirBox,
  type AirKind,
  type Ambience,
  airBox,
  airPreset,
  bladeAtlas,
  type CardPose,
  type Foliage,
  type FoliageState,
  facing,
  foliageMaterial,
  foliageState,
  frameHero,
  type Module,
  type ModuleGrid,
  moduleGrid,
  ORGANIC_HERO,
  ORGANIC_LIGHT,
  ORGANIC_VIEW,
  type OrganicBase,
  type OrganicSide,
  organicBase,
  organicSide,
  PICTURES,
  type Spray,
  setFoliageTurn,
  shadeDisc,
  smoothStep,
  type TileFamilies,
  type TurnCurves,
  tileTone,
  turnCurves,
} from "./organic-kit";
import { paintTexture } from "./parts";
import { QUIET } from "./tile";
import type { BuildContext, SceneDefinition } from "./types";

/**
 * The plant scenes' shared part (bonsai, banyan, flowers, cactus, tea,
 * firs, chinar, the flower carpet, monsoon), on top of the frozen organic
 * kit: a scene scaffold that does everything seasons.ts does round its
 * subject (the base, the code's tones, the turn, the air, the framing, the
 * colour choices), and the pieces those subjects need that the kit lacks:
 * pots and bowls, bent and gnarled wood, aerial roots, moss, flower heads,
 * cactus bodies and pads, several crowns or firs side by side, terraces,
 * mist and puddles. Every picture is painted at build time.
 *
 * The look rules are the kit's (organic-scene-guide.md, section 1): from
 * above a plain code, every card over its own dark module when faced and
 * never more than 1.4 modules sideways of it on the way; everything that is
 * not a card folds away before the code faces you.
 */

// ---- The scaffold

/** What every plant scene's colour choice has: the code's tones from above, the paving, grass and air at an angle. */
export interface PlantLook extends TileFamilies {
  /** What drifts in the air at an angle */
  air: readonly AirKind[];
  /** The air's colours by kind (the kit's own when left out) */
  airColours?: Partial<Record<AirKind, readonly number[]>>;
  /** The accent marks' colours on a few of the subject's tiles */
  flecks: readonly number[];
  /** Grass blades' colours (none: no grass) */
  grass: readonly number[];
  /** How tall the grass stands (1: as seasons' summer) */
  grassHeight?: number;
  /** What the accent marks pale towards at an angle */
  pale: number;
  /** The paving at an angle: two close stone tones */
  stone: readonly [number, number];
  /** The tint the grass's tips take, and how much of it */
  tip: number;
  tipMix: number;
}

/** What a plant scene's setup gets: the code, the base and the shared foliage state. */
export interface PlantShared {
  base: OrganicBase;
  /** The grass blades' material (every look shares it) */
  blades: ReturnType<typeof foliageMaterial>;
  dark: readonly (readonly boolean[])[];
  grid: ModuleGrid;
  /** `(size / 29) ** 0.42`: how much larger props and grass are on a longer link */
  grow: number;
  half: number;
  motion: boolean;
  /** The build's seed: give each part its own stream (`createRandom(seed + n)`) */
  seed: number;
  side: OrganicSide;
  size: number;
  state: FoliageState;
  /** The faced tile's half width */
  tile: number;
}

/** What one colour choice puts on the tile, as `PlantPlan.make` returns it. */
export interface PlantParts {
  /** How many accent marks it laid */
  accents: number;
  /** Its card sets (the no-scatter test reads them) */
  foliage: Foliage[];
  /** Called each frame with motion on (butterflies) */
  frame?: (time: number) => void;
  group: THREE.Group;
  /** Called with the turn's curves and `t` (0 angled, 1 faced) */
  turn: (curves: TurnCurves, t: number) => void;
}

/** What a colour choice's builder gets besides the shared part. */
export interface LookKit extends PlantShared {
  /** The colour choice's id */
  id: string;
  /** This look's own random stream, in call order */
  random: () => number;
  /** A dark module's tone as the code faces you, in this look */
  tileOf: (cell: Module) => THREE.Color;
  /** Under the subject (the canopy family) */
  under: (cell: Module) => boolean;
}

/** A plant scene's plan, from its `setup`. */
export interface PlantPlan<L extends PlantLook> {
  /** Extra air for a look (mist, butterflies' partners), built once with motion on */
  air?: (look: L, box: AirBox) => Ambience[];
  /** The modules under the subject: their tiles take the canopy family */
  canopy: (cell: Module) => boolean;
  /** One colour choice's parts (called the first time it is shown) */
  make: (look: L, kit: LookKit) => PlantParts;
  /** How far the slab reaches past the code at an angle, in modules (0.14) */
  margin?: number;
  /** A soft shade on the paving under the subject, `reach` modules out (none if left out) */
  shade?: { opacity?: number; reach: number };
  /** The top of the tallest part, in modules */
  tallest: number;
  /** A dark module's faced tone, where the canopy and ground families are not enough (rings of colour) */
  tone?: (
    look: L,
    cell: Module,
    canopy: boolean,
    seed: number,
    out: THREE.Color,
  ) => THREE.Color;
}

/**
 * A leafy scene round one subject, the way seasons.ts is made: the stone
 * slab and paving, every colour choice's tones, the turn (cards down,
 * paving to the code's tones, sway and air gone), the air for each look
 * (with motion on), the hero framing and the calm, soft turn. `setup` is
 * called once per build with the code; its `make` builds one colour
 * choice's parts the first time it is shown, from its own random stream.
 * The build's group exposes `lookFoliage(id)` (each look's card sets) and
 * `accentCount` for the checks.
 * Example: `export const bonsai = plantScene({ id: "bonsai", looks: LOOKS, setup })`.
 */
export function plantScene<L extends PlantLook>({
  id,
  looks,
  setup,
}: {
  id: string;
  /** The colour choices, the first the default */
  looks: Record<string, L>;
  setup: (shared: PlantShared) => PlantPlan<L>;
}): SceneDefinition {
  const ids = Object.keys(looks);
  const first = ids[0] as string;
  const build = ({
    choice,
    dark,
    motion,
    rand,
    size,
  }: BuildContext): THREE.Group => {
    const half = size / 2;
    const tile = half + QUIET + 2;
    const group = new THREE.Group();
    const grid = moduleGrid(dark);
    const grow = (size / 29) ** 0.42;
    const seed = Math.floor(rand() * 1_000_000);
    const base = organicBase({ grid, tile });
    group.add(...base.objects);
    const state = foliageState();
    const blades = foliageMaterial(bladeAtlas(), state, "blade", 0.7);
    const shared: PlantShared = {
      base,
      blades,
      dark,
      grid,
      grow,
      half,
      motion: motion === true,
      seed,
      side: organicSide(false),
      size,
      state,
      tile,
    };
    const plan = setup(shared);
    const margin = plan.margin ?? 0.14;
    const canopy = grid.cells.map((cell) => !cell.eye && plan.canopy(cell));
    const under = (cell: Module) => canopy[cell.index] === true;
    const tones: Record<string, THREE.Color[]> = {};
    const tonesOf = (lookId: string) => {
      let list = tones[lookId];
      if (!list) {
        const look = looks[lookId] as L;
        list = grid.cells.map((cell) =>
          plan.tone
            ? plan.tone(look, cell, under(cell), seed % 97, new THREE.Color())
            : tileTone(look, cell, under(cell), seed % 97, new THREE.Color()),
        );
        tones[lookId] = list;
      }
      return list;
    };
    const shade = plan.shade
      ? shadeDisc({ opacity: plan.shade.opacity, reach: plan.shade.reach })
      : null;
    if (shade) group.add(shade.mesh);

    // The air, every look's made now (the stage takes its list once)
    const air: Record<string, Ambience[]> = {};
    if (motion) {
      const box = airBox(half, plan.tallest);
      for (const lookId of ids) {
        const look = looks[lookId] as L;
        air[lookId] = [
          ...look.air.flatMap((kind) =>
            airPreset(kind, {
              box,
              colours: look.airColours?.[kind],
              grow,
              size,
            }),
          ),
          ...(plan.air?.(look, box) ?? []),
        ];
        for (const effect of air[lookId] ?? []) group.add(effect.object);
      }
    }

    // A look is built when it is first shown, and kept (the stage merges
    // only what the first build returns unmarked)
    const living = new THREE.Group();
    living.userData.keep = true;
    group.add(living);
    const built: Record<string, PlantParts> = {};
    const partsOf = (lookId: string): PlantParts => {
      let parts = built[lookId];
      if (!parts) {
        const list = tonesOf(lookId);
        parts = plan.make(looks[lookId] as L, {
          ...shared,
          id: lookId,
          random: createRandom(seed + 10 + ids.indexOf(lookId)),
          tileOf: (cell) => list[cell.index] as THREE.Color,
          under,
        });
        living.add(parts.group);
        built[lookId] = parts;
      }
      return parts;
    };

    let current = first;
    let turned = 0;
    const onTurn = (t: number) => {
      turned = t;
      const curves = turnCurves(t, motion === true);
      base.turn(t, curves, margin);
      setFoliageTurn(state, curves);
      partsOf(current).turn(curves, t);
      shade?.set(curves.shade);
    };
    group.userData.onTurn = onTurn;
    group.userData.applyOptions = (options: { colour: string }) => {
      current = ids.includes(options.colour) ? options.colour : first;
      const look = looks[current] as L;
      state.uTip.value.setHex(look.tip);
      state.uTipMix.value = look.tipMix;
      for (const lookId of ids) {
        const parts = lookId === current ? partsOf(lookId) : built[lookId];
        if (parts) parts.group.visible = lookId === current;
        for (const effect of air[lookId] ?? []) {
          effect.setActive(lookId === current);
        }
      }
      const list = tonesOf(current);
      base.paint(
        {
          bed: look.ground[1] ?? look.ground[0] ?? look.eye,
          stone: look.stone,
        },
        (cell) => list[cell.index] as THREE.Color,
      );
      group.userData.accentCount = partsOf(current).accents;
      onTurn(turned);
    };
    if (motion) {
      group.userData.onFrame = (time: number) => {
        state.uTime.value = time;
        built[current]?.frame?.(time);
      };
      group.userData.effects = Object.values(air).flat();
    }
    frameHero(group, {
      footprint: (t) => tile * base.widthAt(t, margin),
      half,
      tallest: plan.tallest,
      tile,
    });
    /** For checks: each look's cards, built on demand */
    group.userData.lookFoliage = (lookId: string) => partsOf(lookId).foliage;
    group.userData.applyOptions({ colour: choice?.colour ?? first });
    return group;
  };
  return {
    id,
    limits: { maxW: 1, maxH: 1 },
    angled: ORGANIC_VIEW,
    ...ORGANIC_LIGHT,
    hero: ORGANIC_HERO,
    build,
  };
}

// ---- Folding: what is not a card goes before the code faces you

/**
 * Folds a solid part (wood, a pot, a cactus) down into the floor as the
 * cards come down: full at `k` 0, flat and hidden by `until`.
 */
export function fold(object: THREE.Object3D, k: number, until = 0.7) {
  object.visible = k < until;
  object.scale.y = Math.max(0.001, 1 - smoothStep(0, until, k));
}

/** Card sets at a turn: they come down by `k` and are hidden once the code faces you. */
export function turnSets(sets: readonly Foliage[], k: number, t: number) {
  for (const set of sets) {
    set.mesh.visible = t < 0.995;
    set.turn(k);
  }
}

/** A grass hedge at a turn: it shrinks into the floor and is gone before the code faces you. */
export function turnGrass(tufts: THREE.Object3D | null, k: number) {
  if (!tufts) return;
  tufts.visible = k < 0.985;
  tufts.scale.y = Math.max(0.001, 1 - smoothStep(0.1, 0.9, k));
}

// ---- Painting

const grey = (tone: number) => {
  const v = Math.round(Math.min(255, Math.max(0, tone)));
  return `rgb(${v},${v},${v})`;
};

/**
 * An atlas of `PICTURES` pictures side by side, `width` by `height` pixels
 * each, as the kit's foliage cards read it (`aVar.x` picks the picture).
 * `draw` paints one picture in its own clipped part, with a seeded random.
 */
export function paintAtlas(
  draw: (
    context: CanvasRenderingContext2D,
    picture: number,
    random: () => number,
  ) => void,
  width = 256,
  height = 256,
): THREE.CanvasTexture {
  const texture = paintTexture(width * PICTURES, height, (context) => {
    context.clearRect(0, 0, width * PICTURES, height);
    for (let picture = 0; picture < PICTURES; picture++) {
      context.save();
      context.translate(picture * width, 0);
      context.beginPath();
      context.rect(3, 3, width - 6, height - 6);
      context.clip();
      draw(context, picture, createRandom(picture * 7919 + 101));
      context.restore();
    }
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 8;
  return texture;
}

/**
 * Moss: four cushions of soft round tufts, lit on top and darker in the
 * folds, with fine pale specks (paint the card's tone green). For moss on
 * a pot's soil or on stones.
 */
export function mossAtlas(): THREE.CanvasTexture {
  return paintAtlas((context, picture, random) => {
    const tufts = 9 + picture * 2;
    for (let k = 0; k < tufts; k++) {
      const a = random() * Math.PI * 2;
      const d = 70 * Math.sqrt(random());
      const x = 128 + Math.cos(a) * d;
      const y = 132 + Math.sin(a) * d * 0.8;
      const r = 30 + random() * 22;
      const soft = context.createRadialGradient(
        x - r * 0.2,
        y - r * 0.35,
        2,
        x,
        y,
        r,
      );
      soft.addColorStop(0, grey(250));
      soft.addColorStop(0.6, grey(206));
      soft.addColorStop(1, grey(150));
      context.fillStyle = soft;
      context.beginPath();
      context.ellipse(x, y, r, r * 0.86, random(), 0, Math.PI * 2);
      context.fill();
    }
    for (let k = 0; k < 140; k++) {
      const a = random() * Math.PI * 2;
      const d = 88 * Math.sqrt(random());
      context.fillStyle = grey(random() < 0.5 ? 255 : 140);
      context.beginPath();
      context.arc(
        128 + Math.cos(a) * d,
        132 + Math.sin(a) * d * 0.8,
        1.4 + random() * 1.6,
        0,
        Math.PI * 2,
      );
      context.fill();
    }
  });
}

// ---- Wood: bent tubes, gnarled trunks, aerial roots

/**
 * A tube along a curve, its radius `radius(u)` from foot (0) to tip (1),
 * its tip capped round. The kit's limbs are made the same way; this one
 * takes any curve and any profile.
 */
export function bentTube(
  curve: THREE.Curve<THREE.Vector3>,
  radius: (u: number, angle: number) => number,
  segments = 16,
  sides = 8,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(segments, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  const p = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    curve.getPointAt(u, p);
    const n = frames.normals[i] as THREE.Vector3;
    const b = frames.binormals[i] as THREE.Vector3;
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const r = radius(u, a);
      positions.push(
        p.x + r * (Math.cos(a) * n.x + Math.sin(a) * b.x),
        p.y + r * (Math.cos(a) * n.y + Math.sin(a) * b.y),
        p.z + r * (Math.cos(a) * n.z + Math.sin(a) * b.z),
      );
      uvs.push(j / sides, u * 2);
    }
  }
  // Wound so the faces look out (the ring turns from the curve's normal
  // towards its binormal, anticlockwise round the tangent)
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j;
      const b = a + sides + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const tip = positions.length / 3;
  curve.getPointAt(1, p);
  const t = curve.getTangentAt(1);
  const end = radius(1, 0);
  positions.push(p.x + t.x * end, p.y + t.y * end, p.z + t.z * end);
  uvs.push(0.5, 2);
  for (let j = 0; j < sides; j++) {
    const a = segments * (sides + 1) + j;
    index.push(a, a + 1, tip);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** Several geometries with the same attributes (position, normal, uv) as one, for one draw call. */
export function joinGeometries(
  parts: readonly THREE.BufferGeometry[],
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  for (const part of parts) {
    const geometry = part;
    const start = positions.length / 3;
    const position = geometry.attributes.position as THREE.BufferAttribute;
    const normal = geometry.attributes.normal as
      | THREE.BufferAttribute
      | undefined;
    const uv = geometry.attributes.uv as THREE.BufferAttribute | undefined;
    for (let i = 0; i < position.count; i++) {
      positions.push(position.getX(i), position.getY(i), position.getZ(i));
      normals.push(
        normal?.getX(i) ?? 0,
        normal?.getY(i) ?? 1,
        normal?.getZ(i) ?? 0,
      );
      uvs.push(uv?.getX(i) ?? 0, uv?.getY(i) ?? 0);
    }
    if (geometry.index) {
      for (let i = 0; i < geometry.index.count; i++) {
        index.push(start + geometry.index.getX(i));
      }
    } else {
      for (let i = 0; i < position.count; i++) index.push(start + i);
    }
    part.dispose();
  }
  const joined = new THREE.BufferGeometry();
  joined.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  joined.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  joined.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  joined.setIndex(index);
  return joined;
}

/**
 * A gnarled trunk through `points` (from its foot on the floor or soil),
 * `r0` thick at the foot to `r1` at the top, swelling where it bends
 * (`knots`), flared into its roots at the foot, its bark ridged.
 * Example: `gnarledTrunk({ points, r0: 1.4, r1: 0.45, knots: 3, rand })`.
 */
export function gnarledTrunk({
  flare = 1.1,
  knots = 3,
  points,
  r0,
  r1,
  rand,
}: {
  /** How far the foot flares out, as a share of `r0` */
  flare?: number;
  knots?: number;
  points: readonly THREE.Vector3[];
  r0: number;
  r1: number;
  rand: () => number;
}): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => p.clone()),
    false,
    "centripetal",
  );
  const bumps = Array.from({ length: knots }, () => ({
    at: 0.15 + rand() * 0.7,
    by: 0.12 + rand() * 0.16,
  }));
  const ridges = 5 + Math.floor(rand() * 3);
  return bentTube(
    curve,
    (u, a) => {
      let r = r1 + (r0 - r1) * (1 - u) ** 1.3;
      r *= 1 + flare * Math.exp(-u * 16);
      for (const { at, by } of bumps) {
        r *= 1 + by * Math.exp(-(((u - at) / 0.06) ** 2));
      }
      // Ridged bark, deeper low down; the flare splits into root buttresses
      r *=
        1 +
        0.06 * Math.sin(a * ridges + u * 7) +
        0.25 * Math.exp(-u * 14) * Math.max(0, Math.cos(a * 4));
      return r;
    },
    Math.max(24, points.length * 8),
    12,
  );
}

/**
 * Aerial roots hanging from a crown: thin, soft, curved strands from
 * `from` points (under the crown's sprays) down to `to` heights, each
 * swaying out and back as it falls, thickening where it reaches the
 * floor. One geometry.
 */
export function aerialRoots({
  rand,
  roots,
  thick,
}: {
  rand: () => number;
  /** Where each root starts and how far down it reaches (0: the floor) */
  roots: readonly { end: number; from: THREE.Vector3 }[];
  /** A root's radius at its top, in modules */
  thick: number;
}): THREE.BufferGeometry {
  const parts = roots.map(({ end, from }) => {
    const drop = from.y - end;
    const swing = (0.35 + rand() * 0.6) * Math.min(1.6, 0.4 + drop * 0.12);
    const a = rand() * Math.PI * 2;
    const bend = 1.1 + rand() * 1.1;
    const steps = 7;
    const points: THREE.Vector3[] = [];
    for (let s = 0; s <= steps; s++) {
      const f = s / steps;
      // A soft S as it falls: out, back, out a little
      const off =
        Math.sin(f * Math.PI * bend + a) * swing * Math.sin(f * Math.PI);
      points.push(
        new THREE.Vector3(
          from.x +
            Math.cos(a) * off +
            Math.cos(a * 3 + f * 4) * swing * 0.35 * f,
          from.y - drop * f,
          from.z +
            Math.sin(a) * off +
            Math.sin(a * 2 + f * 5) * swing * 0.35 * f,
        ),
      );
    }
    const grounded = end <= 0.01;
    const r0 = thick * (0.7 + rand() * 0.6);
    return bentTube(
      new THREE.CatmullRomCurve3(points),
      (u) => (grounded ? r0 * (1 + 1.6 * u ** 3) : r0 * (1 - 0.65 * u)),
      8,
      4,
    );
  });
  return joinGeometries(parts);
}

// ---- Pots and bowls

/**
 * A pot, bowl or tray as a lathe: `profile` points (radius, height) from
 * the foot's middle round the outside up to the lip and back down inside
 * to the soil, stretched to an oval by `oval` (across over along) and
 * turned along `axis`. Example: `vessel({ profile, oval: 0.66, axis: -Math.PI / 4 })`.
 */
export function vessel({
  axis = 0,
  oval = 1,
  profile,
  segments = 48,
}: {
  axis?: number;
  oval?: number;
  profile: readonly [number, number][];
  segments?: number;
}): THREE.BufferGeometry {
  const geometry = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    segments,
  );
  geometry.scale(1, 1, oval);
  geometry.rotateY(-axis);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A glaze for a pot: a deep colour, a little gloss, a soft paler band
 * (`rim`) where the glaze runs thin at the lip, from 0.72 of `height` (the
 * pot's height) up.
 */
export function glazeMaterial(
  colour: number,
  rim: number,
  height: number,
): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    color: 0xff_ff_ff,
    roughness: 0.32,
  });
  const deep = new THREE.Color(colour);
  const pale = new THREE.Color(rim);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uDeep = { value: deep };
    shader.uniforms.uPale = { value: pale };
    shader.uniforms.uHeight = { value: height };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vRise;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n\tvRise = position.y;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform vec3 uDeep;\nuniform vec3 uPale;\nuniform float uHeight;\nvarying float vRise;",
      )
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\n\tdiffuseColor.rgb *= mix(uDeep, uPale, smoothstep(uHeight * 0.72, uHeight, vRise) * 0.7);",
      );
  };
  material.customProgramCacheKey = () => "organic-plants-glaze";
  return material;
}

// ---- Sprays and crowns placed off the middle

/** A crown's sprays moved by (`x`, `z`) on the floor. */
export const shiftSprays = (
  sprays: readonly Spray[],
  x: number,
  z: number,
): Spray[] => sprays.map((s) => ({ ...s, x: s.x + x, z: s.z + z }));

/** Picks the stem of a card from the kit's foliage atlases: picture `n` of `PICTURES`. */
export const picture = (rand: () => number) => Math.floor(rand() * PICTURES);

// ---- Flowers, hedges and topiary

/** A head of petals round a middle, `petals` of them, in greys (the card's tone colours it). */
function petalHead(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  petals: number,
  {
    heart = 0.24,
    narrow = 0.36,
    random,
    tone = 236,
  }: { heart?: number; narrow?: number; random: () => number; tone?: number },
) {
  context.save();
  context.translate(x, y);
  context.rotate(random() * Math.PI);
  // The shade it throws on what lies under it
  context.fillStyle = "rgba(120,110,110,0.28)";
  context.beginPath();
  context.arc(3, 4, radius * 0.98, 0, Math.PI * 2);
  context.fill();
  for (let k = 0; k < petals; k++) {
    context.save();
    context.rotate((k / petals) * Math.PI * 2 + (random() - 0.5) * 0.12);
    const long = radius * (0.9 + random() * 0.12);
    const shade = context.createLinearGradient(0, 0, 0, -long);
    shade.addColorStop(0, grey(tone - 46));
    shade.addColorStop(0.5, grey(tone - 6));
    shade.addColorStop(1, grey(tone + 10));
    context.fillStyle = shade;
    context.beginPath();
    context.ellipse(
      0,
      -long * 0.55,
      long * narrow,
      long * 0.5,
      0,
      0,
      Math.PI * 2,
    );
    context.fill();
    context.restore();
  }
  const middle = context.createRadialGradient(-2, -3, 1, 0, 0, radius * heart);
  middle.addColorStop(0, grey(170));
  middle.addColorStop(1, grey(96));
  context.fillStyle = middle;
  context.beginPath();
  context.arc(0, 0, radius * heart, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

/**
 * Flower heads, one picture each, painted in greys (the card's tone is the
 * flower's colour; the middles come out a deeper shade of it): a daisy
 * with many narrow petals, three small five-petalled flowers, a ruffled
 * round head (a marigold), and a loose spray of tiny florets.
 */
export function flowerAtlas(): THREE.CanvasTexture {
  return paintAtlas((context, picture, random) => {
    if (picture === 0) {
      petalHead(context, 128, 128, 112, 14, { narrow: 0.2, random });
    } else if (picture === 1) {
      for (const [x, y, r] of [
        [86, 96, 62],
        [170, 110, 58],
        [124, 178, 56],
      ] as const) {
        petalHead(context, x, y, r, 5, { heart: 0.2, narrow: 0.52, random });
      }
    } else if (picture === 2) {
      // Rings of short ruffled petals, the outer ones deeper
      for (let ring = 0; ring < 5; ring++) {
        const r = 110 - ring * 21;
        const petals = 18 - ring * 2;
        for (let k = 0; k < petals; k++) {
          const a = (k / petals) * Math.PI * 2 + ring * 0.4 + random() * 0.2;
          context.fillStyle = grey(176 + ring * 16 + random() * 12);
          context.beginPath();
          context.ellipse(
            128 + Math.cos(a) * r * 0.62,
            128 + Math.sin(a) * r * 0.62,
            r * 0.3,
            r * 0.42,
            a + Math.PI / 2,
            0,
            Math.PI * 2,
          );
          context.fill();
        }
      }
    } else {
      for (let k = 0; k < 16; k++) {
        const a = random() * Math.PI * 2;
        const d = 84 * Math.sqrt(random());
        petalHead(
          context,
          128 + Math.cos(a) * d,
          128 + Math.sin(a) * d,
          26,
          5,
          {
            heart: 0.26,
            narrow: 0.55,
            random,
            tone: 226 + random() * 24,
          },
        );
      }
    }
  });
}

/**
 * The flowers of tall spires, one picture each, painted in greys (the
 * card's tone colours them): an open cup of five broad crinkled petals
 * round a deep throat and a pale column (a hollyhock), a cluster of small
 * five-petalled florets with pale eyes (a delphinium), two long bells
 * hanging from the card's top with spotted throats (a foxglove), and a
 * few closed buds on short stalks for a spire's tip. Stand the cards with
 * their tops up (`facing(face, up)`) so the bells hang.
 * Example: `foliageMaterial(spireAtlas(), state, "card")`.
 */
export function spireAtlas(): THREE.CanvasTexture {
  return paintAtlas((context, picture, random) => {
    if (picture === 0) {
      // The cup's five petals, each a broad fan crinkled at its rim
      context.save();
      context.translate(128, 128);
      const turn = random() * Math.PI;
      for (let k = 0; k < 5; k++) {
        context.save();
        context.rotate(turn + (k / 5) * Math.PI * 2);
        const fan = context.createRadialGradient(0, 0, 8, 0, 0, 118);
        fan.addColorStop(0, grey(92));
        fan.addColorStop(0.32, grey(178));
        fan.addColorStop(0.8, grey(236));
        fan.addColorStop(1, grey(246));
        context.fillStyle = fan;
        context.beginPath();
        context.moveTo(0, 0);
        const steps = 14;
        for (let j = 0; j <= steps; j++) {
          const a = -0.72 + (1.44 * j) / steps;
          const r = 112 + 6 * Math.sin(j * 2.3 + k) - 10 * Math.abs(a) ** 2;
          context.lineTo(Math.sin(a) * r, -Math.cos(a) * r);
        }
        context.closePath();
        context.fill();
        // Fine veins out from the throat
        context.strokeStyle = "rgba(90,80,80,0.18)";
        context.lineWidth = 1.4;
        for (let v = -3; v <= 3; v++) {
          context.beginPath();
          context.moveTo(0, -18);
          context.lineTo(v * 11, -96);
          context.stroke();
        }
        context.restore();
      }
      const throat = context.createRadialGradient(0, 0, 2, 0, 0, 34);
      throat.addColorStop(0, grey(70));
      throat.addColorStop(1, "rgba(110,100,100,0)");
      context.fillStyle = throat;
      context.beginPath();
      context.arc(0, 0, 34, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = grey(252);
      context.beginPath();
      context.arc(0, 0, 9, 0, Math.PI * 2);
      context.fill();
      context.restore();
    } else if (picture === 1) {
      // Florets with pale eyes, and a bud or two
      for (const [x, y, r] of [
        [84, 92, 50],
        [168, 86, 46],
        [126, 160, 52],
        [64, 178, 34],
        [196, 170, 36],
      ] as const) {
        petalHead(context, x, y, r, 5, {
          heart: 0.3,
          narrow: 0.58,
          random,
          tone: 214 + random() * 22,
        });
        context.fillStyle = grey(252);
        context.beginPath();
        context.arc(x, y, r * 0.16, 0, Math.PI * 2);
        context.fill();
      }
    } else if (picture === 2) {
      // Two bells hanging from the top, opening downwards and out
      for (const [x, y, s] of [
        [86, 30, 1],
        [170, 74, 0.86],
      ] as const) {
        context.save();
        context.translate(x, y);
        context.scale(s, s);
        context.rotate(-0.25 + random() * 0.2);
        const bell = context.createLinearGradient(-40, 0, 40, 0);
        bell.addColorStop(0, grey(160));
        bell.addColorStop(0.45, grey(240));
        bell.addColorStop(1, grey(190));
        context.fillStyle = bell;
        context.beginPath();
        context.moveTo(-12, 0);
        context.bezierCurveTo(-24, 60, -36, 110, -50, 150);
        context.quadraticCurveTo(0, 170, 50, 146);
        context.bezierCurveTo(34, 106, 22, 58, 12, 0);
        context.closePath();
        context.fill();
        // The open mouth and its spotted throat
        context.fillStyle = grey(206);
        context.beginPath();
        context.ellipse(0, 150, 46, 16, 0, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = grey(110);
        for (let k = 0; k < 9; k++) {
          context.beginPath();
          context.arc(
            (random() - 0.5) * 50,
            118 + random() * 34,
            2.4 + random() * 1.6,
            0,
            Math.PI * 2,
          );
          context.fill();
        }
        context.restore();
      }
    } else {
      // Closed buds on short stalks
      for (const [x, y, r] of [
        [100, 110, 26],
        [150, 92, 22],
        [128, 158, 30],
        [176, 150, 18],
      ] as const) {
        context.strokeStyle = grey(120);
        context.lineWidth = 4;
        context.beginPath();
        context.moveTo(128, 236);
        context.quadraticCurveTo(x, y + 60, x, y + r);
        context.stroke();
        const shade = context.createRadialGradient(
          x - r * 0.3,
          y - r * 0.4,
          2,
          x,
          y,
          r * 1.3,
        );
        shade.addColorStop(0, grey(244));
        shade.addColorStop(1, grey(150));
        context.fillStyle = shade;
        context.beginPath();
        context.ellipse(x, y, r * 0.78, r * 1.15, 0, 0, Math.PI * 2);
        context.fill();
      }
    }
  });
}

/**
 * Cards for a clipped hedge along `path` (points on the floor, in order),
 * `high` modules tall and `wide` across: leaves on its rounded top and on
 * both sides, the sides deeper. Each card belongs to the dark module
 * nearest it (no further than 1.3 modules; a place with none near is left
 * open). Draw them with a leafy atlas (`leafAtlas(true)`).
 */
export function hedgeCards({
  grid,
  high,
  leaf,
  path,
  rand,
  step = 0.55,
  tileOf,
  tones,
  wide,
}: {
  grid: ModuleGrid;
  high: number;
  leaf: number;
  path: readonly THREE.Vector3[];
  rand: () => number;
  /** How far apart the cards' rows are along the hedge, in modules */
  step?: number;
  tileOf: (cell: Module) => THREE.Color;
  /** Lit tones lightest first; the last is the sides' shade */
  tones: readonly number[];
  wide: number;
}): CardPose[] {
  const poses: CardPose[] = [];
  const along = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i] as THREE.Vector3;
    const b = path[i + 1] as THREE.Vector3;
    const length = a.distanceTo(b);
    along.subVectors(b, a).normalize();
    side.set(-along.z, 0, along.x);
    for (let d = 0; d < length; d += step) {
      for (let j = 0; j < 5; j++) {
        // 0, 1: the top; 2, 3: the two sides; 4: a low side
        const across =
          j < 2
            ? (rand() - 0.5) * wide * 0.8
            : (j % 2 === 0 ? 1 : -1) * wide * 0.5;
        const y =
          j < 2
            ? high * (0.92 + 0.1 * rand()) - (across / wide) ** 2 * high * 0.3
            : high * (j === 4 ? 0.3 : 0.62) + (rand() - 0.5) * 0.3;
        const p = a
          .clone()
          .addScaledVector(along, d + (rand() - 0.5) * step)
          .addScaledVector(side, across);
        p.y = y;
        const home = grid.nearestDark(p.x, p.z, 1.3);
        if (!home) continue;
        const normal =
          j < 2
            ? up
                .clone()
                .addScaledVector(side, (across / wide) * 1.2)
                .normalize()
            : side
                .clone()
                .multiplyScalar(Math.sign(across))
                .addScaledVector(up, 0.25)
                .normalize();
        const face = normal
          .clone()
          .add(
            new THREE.Vector3(
              rand() - 0.5,
              rand() - 0.5,
              rand() - 0.5,
            ).multiplyScalar(0.7),
          )
          .normalize();
        const tone = new THREE.Color(
          tones[
            Math.min(
              tones.length - 1,
              j < 2
                ? Math.floor(rand() * (tones.length - 1))
                : tones.length - 1 - Math.floor(rand() * 1.6),
            )
          ] as number,
        ).multiplyScalar(0.88 + 0.2 * rand());
        poses.push({
          home: [home.cx, home.cz],
          normal,
          position: p,
          quaternion: facing(
            face,
            new THREE.Vector3(rand() - 0.5, rand() - 0.2, rand() - 0.5),
          ),
          size: leaf * (0.8 + 0.4 * rand()),
          tile: tileOf(home).clone(),
          tone,
          variant: Math.floor(rand() * PICTURES),
        });
      }
    }
  }
  return poses;
}

/**
 * Cards over a clipped round (a topiary ball, a tea bush, a cushion):
 * `count` leaves over the upper part of a squashed sphere at `centre`,
 * `radius` across and `high` tall, lit from the top and deeper underneath.
 * Each belongs to the dark module nearest it within 1.3 (`accept` narrows
 * which), so the round must stand over dark modules; with `pull`, a card
 * with none near moves in towards the round's middle until it finds one
 * (a ball on a stem keeps no holes where the floor under it is light).
 */
export function roundCards({
  accept,
  centre,
  count,
  grid,
  high,
  leaf,
  pull = false,
  radius,
  rand,
  tileOf,
  tones,
}: {
  accept?: (cell: Module) => boolean;
  centre: THREE.Vector3;
  count: number;
  grid: ModuleGrid;
  high: number;
  leaf: number;
  /** Move a card with no dark module near in towards the middle until it finds one */
  pull?: boolean;
  radius: number;
  rand: () => number;
  tileOf: (cell: Module) => THREE.Color;
  /** Lightest first; the last is the underside's shade */
  tones: readonly number[];
}): CardPose[] {
  const poses: CardPose[] = [];
  for (let i = 0; i < count; i++) {
    // Over the upper two thirds of the round, more on top
    const v = 1 - 1.55 * rand() ** 1.2;
    const a = rand() * Math.PI * 2;
    const ring = Math.sqrt(Math.max(0, 1 - v * v));
    const normal = new THREE.Vector3(Math.cos(a) * ring, v, Math.sin(a) * ring);
    const p = new THREE.Vector3(
      centre.x + normal.x * radius,
      centre.y + normal.y * high,
      centre.z + normal.z * radius,
    );
    let home = grid.nearestDark(p.x, p.z, 1.3, accept);
    for (let step = 1; pull && !home && step <= 4; step++) {
      p.x = centre.x + normal.x * radius * (1 - step / 4);
      p.z = centre.z + normal.z * radius * (1 - step / 4);
      home = grid.nearestDark(p.x, p.z, 1.3, accept);
    }
    if (!home) continue;
    const light = 0.5 + 0.5 * v;
    const index = Math.min(
      tones.length - 1,
      Math.max(
        0,
        Math.floor((1 - light) * (tones.length - 0.2) + (rand() - 0.5) * 1.4),
      ),
    );
    const tone = new THREE.Color(tones[index] as number).multiplyScalar(
      0.9 + 0.16 * rand(),
    );
    const face = normal
      .clone()
      .add(
        new THREE.Vector3(
          rand() - 0.5,
          rand() - 0.5,
          rand() - 0.5,
        ).multiplyScalar(0.6),
      )
      .normalize();
    poses.push({
      home: [home.cx, home.cz],
      normal: normal.clone(),
      position: p,
      quaternion: facing(
        face,
        new THREE.Vector3(rand() - 0.5, rand() - 0.3, rand() - 0.5),
      ),
      size: leaf * (0.8 + 0.4 * rand()),
      tile: tileOf(home).clone(),
      tone,
      variant: Math.floor(rand() * PICTURES),
    });
  }
  return poses;
}

// ---- Cacti: ribbed bodies, pads, pebbles

/**
 * A cactus body along `curve`: `ribs` ridges round it (sharp grooves
 * between), `radius(u)` from foot (0) to tip (1). Its uv runs once round
 * each rib and once along every `spacing` of its length, so `ribTexture`
 * puts a row of areoles down each ridge at the same spacing on every body.
 * Bodies with the same texture can be joined (`joinGeometries`).
 * Example: `ribbedBody({ curve, length: 9, radius: (u) => 0.8, ribs: 10 })`.
 */
export function ribbedBody({
  curve,
  length,
  radius,
  ribs,
  segments = 16,
  spacing = 0.55,
}: {
  curve: THREE.Curve<THREE.Vector3>;
  length: number;
  radius: (u: number) => number;
  ribs: number;
  segments?: number;
  spacing?: number;
}): THREE.BufferGeometry {
  const geometry = bentTube(
    curve,
    (u, a) =>
      radius(u) * (0.86 + 0.14 * Math.abs(Math.cos((ribs * a) / 2)) ** 0.7),
    segments,
    ribs * 4,
  );
  const uv = geometry.getAttribute("uv") as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * ribs, (uv.getY(i) / 2) * (length / spacing));
  }
  return geometry;
}

/**
 * A cactus's skin for `ribbedBody`, in greys (the material's colour greens
 * it): lit ridges, shaded grooves, and down each ridge a row of pale
 * areoles with fine spines. Repeats in both directions.
 */
export function ribTexture(): THREE.CanvasTexture {
  const texture = paintTexture(64, 64, (context) => {
    const across = context.createLinearGradient(0, 0, 64, 0);
    across.addColorStop(0, grey(236));
    across.addColorStop(0.3, grey(200));
    across.addColorStop(0.5, grey(150));
    across.addColorStop(0.7, grey(200));
    across.addColorStop(1, grey(236));
    context.fillStyle = across;
    context.fillRect(0, 0, 64, 64);
    // An areole on the ridge (both edges, so it wraps whole), with spines
    for (const x of [0, 64]) {
      for (const y of [16, 48]) {
        context.strokeStyle = "rgba(255,250,235,0.85)";
        context.lineWidth = 1.2;
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + 0.3;
          context.beginPath();
          context.moveTo(x, y);
          context.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9);
          context.stroke();
        }
        context.fillStyle = grey(250);
        context.beginPath();
        context.arc(x, y, 3.4, 0, Math.PI * 2);
        context.fill();
      }
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

/**
 * Prickly-pear pads, one to a card, in greys (the card's tone greens
 * them): a rounded paddle lit on one side, with a scatter of pale areoles
 * and spines; four slightly different shapes.
 */
export function padAtlas(): THREE.CanvasTexture {
  return paintAtlas((context, picture, random) => {
    const wide = [78, 70, 84, 66][picture] as number;
    const long = [104, 110, 98, 112][picture] as number;
    context.save();
    context.translate(128, 136);
    context.rotate((random() - 0.5) * 0.2);
    const body = context.createRadialGradient(-26, -30, 10, 0, 0, long);
    body.addColorStop(0, grey(238));
    body.addColorStop(0.6, grey(196));
    body.addColorStop(1, grey(140));
    context.fillStyle = body;
    context.beginPath();
    context.ellipse(0, 0, wide, long, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = grey(120);
    context.lineWidth = 3;
    context.stroke();
    for (let k = 0; k < 26; k++) {
      const a = random() * Math.PI * 2;
      const d = Math.sqrt(random()) * 0.82;
      const x = Math.cos(a) * wide * d;
      const y = Math.sin(a) * long * d;
      context.strokeStyle = "rgba(255,250,235,0.8)";
      context.lineWidth = 1.4;
      for (let j = 0; j < 3; j++) {
        const b = random() * Math.PI * 2;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x + Math.cos(b) * 8, y + Math.sin(b) * 8);
        context.stroke();
      }
      context.fillStyle = grey(250);
      context.beginPath();
      context.arc(x, y, 3, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  });
}

/**
 * Rounded stones, `count` of them, one geometry: each a squashed,
 * slightly lumpy ball `size` across (from 0.6 to 1.2 of it), on the floor
 * at the places `at` gives (x, z, and the floor's height there).
 */
export function pebbles({
  at,
  count,
  rand,
  size,
}: {
  at: () => readonly [number, number, number];
  count: number;
  rand: () => number;
  size: number;
}): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    const [x, z, y] = at();
    const r = size * (0.3 + 0.3 * rand());
    const ball = new THREE.IcosahedronGeometry(1, 1);
    ball.deleteAttribute("normal");
    ball.deleteAttribute("uv");
    // Shared corners, so the lumps do not crack it open
    const stone = mergeVertices(ball);
    ball.dispose();
    const p = stone.getAttribute("position") as THREE.BufferAttribute;
    for (let j = 0; j < p.count; j++) {
      const k = 0.85 + 0.25 * rand();
      p.setXYZ(j, p.getX(j) * k, p.getY(j) * k, p.getZ(j) * k);
    }
    stone.scale(r * (1 + 0.3 * rand()), r * (0.55 + 0.2 * rand()), r);
    stone.rotateY(rand() * Math.PI);
    stone.translate(x, y + r * 0.3, z);
    stone.computeVertexNormals();
    parts.push(stone);
  }
  return joinGeometries(parts);
}

// ---- Terraces

/** One terrace's flat: from `inner` to `outer` round the middle, at height `y`. */
export interface TerraceFlat {
  inner: number;
  outer: number;
  y: number;
}

/**
 * Terraces round a hill as one lathe body standing on y = 0: `levels`
 * flat rings, each a `step` higher than the one below and edged by a low,
 * rounded wall, up to a round top. The walls' feet stand from `radius` in
 * to `radius * inner`, evenly. The flats take `top` and the walls `wall`
 * (per vertex, by how level the surface is). `outline` pushes the hill
 * out or in each way round, so the terraces follow a hill's contours
 * rather than a cake's; the flats' `inner` and `outer` are before it
 * (multiply by `outline(angle)`). Returns the geometry, each flat,
 * lowest first (the last is the round top, `inner` 0), and the ground's
 * height at any distance from the middle, to stand things on.
 * Example: `terraceBody({ levels: 4, radius: 13, step: 1.7, top: 0x8a7448, wall: 0xb8a888 })`.
 */
export function terraceBody({
  bevel = 0.4,
  foot,
  inner = 0.2,
  levels,
  outline = () => 1,
  radius,
  seam = (Math.PI * 5) / 4,
  step,
  top,
  wall,
}: {
  /** How far each wall leans in over its height, in modules */
  bevel?: number;
  /** How far the lowest wall leans in: wider makes it a gentle bank up from the floor (default `bevel`) */
  foot?: number;
  inner?: number;
  levels: number;
  /** How far out the hill reaches each way round (an angle from +x towards +z), as a share of `radius` (1: round) */
  outline?: (angle: number) => number;
  radius: number;
  /** Where round the lathe's seam goes (where the view can't see it) */
  seam?: number;
  step: number;
  top: number;
  wall: number;
}): {
  flats: TerraceFlat[];
  geometry: THREE.BufferGeometry;
  /** The ground's height at a distance from the middle (before the outline) */
  heightAt: (distance: number) => number;
} {
  const feet = Array.from(
    { length: levels },
    (_, i) => radius * (1 - (i / Math.max(1, levels - 1)) * (1 - inner)),
  );
  const profile: [number, number][] = [[0, 0]];
  const flats: TerraceFlat[] = [];
  for (let i = 0; i < levels; i++) {
    const at = feet[i] as number;
    const y = i * step;
    const lean = i === 0 ? (foot ?? bevel) : bevel;
    profile.push(
      ...(i === 0 && lean > bevel
        ? ([
            [at, y],
            [at - lean * 0.45, y + step * 0.42],
            [at - lean * 0.8, y + step * 0.86],
            [at - lean, y + step],
          ] as [number, number][])
        : ([
            [at, y],
            [at - lean * 0.2, y + step * 0.72],
            [at - lean * 0.55, y + step * 0.96],
            [at - lean, y + step],
          ] as [number, number][])),
    );
    const next = i + 1 < levels ? (feet[i + 1] as number) : 0;
    flats.push({ inner: next, outer: at - lean, y: y + step });
    if (i + 1 < levels) profile.push([next + 0.02, y + step]);
  }
  profile.push([0, levels * step]);
  const geometry = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    72,
    seam,
  );
  const position = geometry.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const f = outline(Math.atan2(z, x));
    position.setXYZ(i, x * f, position.getY(i), z * f);
  }
  geometry.computeVertexNormals();
  const normal = geometry.getAttribute("normal") as THREE.BufferAttribute;
  const colours = new Float32Array(normal.count * 3);
  const flat = new THREE.Color(top);
  const side = new THREE.Color(wall);
  const c = new THREE.Color();
  for (let i = 0; i < normal.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    c.copy(side).lerp(flat, smoothStep(0.55, 0.9, normal.getY(i)));
    // A soft mottle, so the earth isn't one flat colour
    c.multiplyScalar(
      0.93 +
        0.05 * Math.sin(x * 0.9 + 1.3) * Math.sin(z * 0.8 - 0.4) +
        0.03 * Math.sin(x * 2.3 + z * 1.7),
    );
    colours.set([c.r, c.g, c.b], i * 3);
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  // The outside of the profile, from the foot in to the top
  const skin = profile.slice(1);
  const heightAt = (distance: number) => {
    let y = 0;
    for (let i = 0; i + 1 < skin.length; i++) {
      const [ra, ya] = skin[i] as [number, number];
      const [rb, yb] = skin[i + 1] as [number, number];
      if (distance <= ra && distance >= rb && ra > rb) {
        y = Math.max(y, ya + ((ra - distance) / (ra - rb)) * (yb - ya));
      }
    }
    return distance <= 0 ? levels * step : y;
  };
  return { flats, geometry, heightAt };
}

/**
 * The meshes in `groups` (wood: trunks and limbs, each group placed where
 * it stands) as one mesh in `material`, for one draw call. The groups'
 * own geometries are let go.
 * Example: `joinedWood([a.group, b.group], a.material)`.
 */
export function joinedWood(
  groups: readonly THREE.Object3D[],
  material: THREE.Material,
): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [];
  for (const group of groups) {
    group.updateMatrixWorld(true);
    group.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        const geometry = object.geometry as THREE.BufferGeometry;
        parts.push(geometry.clone().applyMatrix4(object.matrixWorld));
        geometry.dispose();
      }
    });
  }
  const mesh = new THREE.Mesh(joinGeometries(parts), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// ---- Flower carpets

/**
 * One ring of a flower carpet (a pookalam), from the middle out: it reaches
 * out to `to` (a share of the carpet's radius), its flowers are `colour`,
 * and it may have a star of `points` pointed rays in `star`, from its inner
 * edge out into the next ring, the ring's own flowers between the rays.
 */
export interface CarpetRing {
  colour: number;
  points?: number;
  star?: number;
  to: number;
}

/**
 * Where a point of a flower carpet lies: its ring (an index into `rings`;
 * `rings.length` past the last, on the leaf edge) and whether it is in that
 * ring's star. `share` is its distance out as a share of the carpet's
 * radius, `angle` its bearing on the floor (`Math.atan2(z, x)`). The
 * carpet's picture and the cards laid on it both use it, so they agree.
 */
export function carpetPlace(
  rings: readonly CarpetRing[],
  share: number,
  angle: number,
): { ring: number; star: boolean } {
  for (const [i, ring] of rings.entries()) {
    if (!(ring.points && ring.star !== undefined)) continue;
    const from = i > 0 ? (rings[i - 1] as CarpetRing).to : 0;
    const next = rings[i + 1]?.to ?? ring.to + 0.1;
    const f = ((((angle / (Math.PI * 2)) * ring.points) % 1) + 1) % 1;
    const tip = 1 - Math.abs(f - 0.5) * 2;
    const outer = ring.to + (next - ring.to) * 0.9;
    if (share > from && share < from + (outer - from) * tip) {
      return { ring: i, star: true };
    }
  }
  const ring = rings.findIndex((r) => share < r.to);
  return { ring: ring < 0 ? rings.length : ring, star: false };
}

/**
 * A flower carpet's picture, as it is laid on a floor: its rings (`rings`,
 * innermost first, as `carpetPlace` reads them), each a bed of thousands
 * of small petals over a deeper ground, stars of pointed rays where a ring
 * has one, and a scalloped edge of overlapping leaves in `edge` round the
 * outside. The carpet's radius is 0.48 of the picture's width from its
 * middle: lay it on a disc of radius R with `u = 0.5 + 0.48 * x / R` and
 * `v = 0.5 - 0.48 * z / R`, so its rings and stars sit where
 * `carpetPlace` says. Outside the leaves it is clear.
 * Example: `carpetTexture([{ colour: 0xffc21a, to: 0.2 }, { colour: 0xff8a10, to: 0.45, points: 8, star: 0xfff6e8 }], 0x3a8a2e)`.
 */
export function carpetTexture(
  rings: readonly CarpetRing[],
  edge: number,
  seed = 7,
): THREE.CanvasTexture {
  const side = 1024;
  const middle = side / 2;
  const full = side * 0.48;
  const last = (rings.at(-1)?.to ?? 0.9) * full;
  const colourAt = (x: number, y: number) => {
    const place = carpetPlace(rings, Math.hypot(x, y) / full, Math.atan2(y, x));
    const ring = rings[place.ring];
    if (!ring) return edge;
    return place.star ? (ring.star as number) : ring.colour;
  };
  const rgb = new THREE.Color();
  const css = (hex: number, k: number) => {
    rgb
      .setHex(hex)
      .convertSRGBToLinear()
      .multiplyScalar(k)
      .convertLinearToSRGB();
    return `rgb(${Math.round(Math.min(1, rgb.r) * 255)},${Math.round(Math.min(1, rgb.g) * 255)},${Math.round(Math.min(1, rgb.b) * 255)})`;
  };
  return paintTexture(side, side, (context) => {
    const random = createRandom(seed);
    // The ground: each ring's colour, deeper, so gaps between petals read as shade
    const image = context.createImageData(side, side);
    for (let py = 0; py < side; py++) {
      for (let px = 0; px < side; px++) {
        const x = px + 0.5 - middle;
        const y = py + 0.5 - middle;
        const d = Math.hypot(x, y);
        if (d > full) continue;
        rgb.setHex(colourAt(x, y)).multiplyScalar(0.62);
        const at = (py * side + px) * 4;
        image.data[at] = rgb.r * 255;
        image.data[at + 1] = rgb.g * 255;
        image.data[at + 2] = rgb.b * 255;
        image.data[at + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
    // The petals: small ovals any way round, each its place's colour
    const count = Math.round((Math.PI * last * last) / 26);
    for (let k = 0; k < count; k++) {
      const a = random() * Math.PI * 2;
      const d = last * Math.sqrt(random());
      const x = Math.cos(a) * d;
      const y = Math.sin(a) * d;
      context.fillStyle = css(colourAt(x, y), 0.72 + 0.5 * random());
      context.beginPath();
      context.ellipse(
        middle + x,
        middle + y,
        3 + 4 * random(),
        2 + 2.2 * random(),
        random() * Math.PI,
        0,
        Math.PI * 2,
      );
      context.fill();
    }
    // Small whole florets dotted over it, lighter
    for (let k = 0; k < count / 24; k++) {
      const a = random() * Math.PI * 2;
      const d = last * Math.sqrt(random());
      const x = Math.cos(a) * d;
      const y = Math.sin(a) * d;
      context.fillStyle = css(colourAt(x, y), 1.25);
      for (let p = 0; p < 5; p++) {
        const b = (p / 5) * Math.PI * 2 + a;
        context.beginPath();
        context.arc(
          middle + x + Math.cos(b) * 3,
          middle + y + Math.sin(b) * 3,
          2.4,
          0,
          Math.PI * 2,
        );
        context.fill();
      }
    }
    // The leaf edge: two rows of pointed leaves, overlapping, a pale midrib each
    for (const row of [0, 1]) {
      const leaves = 60;
      for (let k = 0; k < leaves; k++) {
        const a = ((k + row * 0.5) / leaves) * Math.PI * 2;
        const foot = last - full * (0.03 + 0.02 * row);
        const tip = full * (row === 0 ? 0.995 : 0.96);
        const wide = full * (0.05 + 0.012 * random());
        context.save();
        context.translate(middle, middle);
        context.rotate(a);
        context.fillStyle = css(
          edge,
          (row === 0 ? 0.8 : 1.05) + 0.25 * random(),
        );
        context.beginPath();
        context.moveTo(foot, 0);
        context.quadraticCurveTo((foot + tip) / 2, -wide, tip, 0);
        context.quadraticCurveTo((foot + tip) / 2, wide, foot, 0);
        context.fill();
        context.strokeStyle = css(edge, 1.6);
        context.lineWidth = 1.5;
        context.beginPath();
        context.moveTo(foot + 4, 0);
        context.lineTo(tip - 6, 0);
        context.stroke();
        context.restore();
      }
    }
  });
}

/** A flower carpet's height over the floor at `share` of its radius out: a low dome, `height` in the middle, easing to its edge. */
export const carpetHeight = (share: number, height: number) =>
  share >= 1 ? 0 : height * (1 - share ** 2.4) ** 0.75;

/**
 * A flower carpet's body: a low dome `radius` across and `height` high
 * (`carpetHeight`), its top laid with `map` (a `carpetTexture`) the way
 * `carpetTexture` says. Its material is see-through-able, so it can fade
 * as the code turns to face you.
 */
export function carpetMound({
  height,
  map,
  radius,
}: {
  height: number;
  map: THREE.Texture;
  radius: number;
}): THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> {
  const steps = 28;
  const profile: THREE.Vector2[] = [];
  for (let k = 0; k <= steps; k++) {
    const share = k / steps;
    profile.push(
      new THREE.Vector2(
        Math.max(0.001, share * radius),
        carpetHeight(share, height) + 0.004,
      ),
    );
  }
  // Up the outside, from the foot of its edge to the middle of its top
  profile.reverse();
  const geometry = new THREE.LatheGeometry(profile, 96);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const uv = geometry.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    uv.setXY(
      i,
      0.5 + (0.48 * position.getX(i)) / radius,
      0.5 - (0.48 * position.getZ(i)) / radius,
    );
  }
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({
      map,
      roughness: 0.94,
      transparent: true,
    }),
  );
  mesh.receiveShadow = true;
  return mesh;
}

// ---- Banana plants

/**
 * A banana leaf's picture in greys (the leaf's own colour tints it), its
 * stalk at the bottom (v 0) and its tip at the top (v 1): paler by the
 * midrib, fine veins slanting out towards the tip, and a few tears from
 * the edge along the veins, cut clear (draw it with `alphaTest`).
 */
export function bananaLeafTexture(seed = 5): THREE.CanvasTexture {
  return paintTexture(256, 1024, (context) => {
    const random = createRandom(seed);
    const across = context.createLinearGradient(0, 0, 256, 0);
    across.addColorStop(0, "rgb(150,150,150)");
    across.addColorStop(0.42, "rgb(214,214,214)");
    across.addColorStop(0.5, "rgb(232,232,232)");
    across.addColorStop(0.58, "rgb(214,214,214)");
    across.addColorStop(1, "rgb(150,150,150)");
    context.fillStyle = across;
    context.fillRect(0, 0, 256, 1024);
    // Veins from the midrib to the edge, slanting towards the tip
    for (let y = 1024 + 40; y > -40; y -= 5) {
      context.strokeStyle =
        random() < 0.5 ? "rgba(255,255,255,0.16)" : "rgba(40,40,40,0.08)";
      context.lineWidth = 1.2;
      context.beginPath();
      context.moveTo(126, y);
      context.lineTo(0, y - 34);
      context.moveTo(130, y);
      context.lineTo(256, y - 34);
      context.stroke();
    }
    // The midrib, pale, a fine shade either side
    context.fillStyle = "rgb(120,120,120)";
    context.fillRect(116, 0, 24, 1024);
    context.fillStyle = "rgb(246,246,246)";
    context.fillRect(119, 0, 18, 1024);
    // Tears along the veins, from the edge in
    context.globalCompositeOperation = "destination-out";
    for (const edge of [0, 256]) {
      const inward = edge === 0 ? 1 : -1;
      for (let k = 0; k < 7; k++) {
        const y = 120 + random() * 760;
        const deep = 40 + random() * 70;
        context.beginPath();
        context.moveTo(edge, y + 2.5);
        context.lineTo(edge + inward * deep, y - deep * 0.27);
        context.lineTo(edge, y - 2.5);
        context.fill();
      }
    }
    context.globalCompositeOperation = "source-over";
  });
}

/** One banana plant of a clump: its foot, its stem's height in modules (its leaves reach about half as far again), and which way its first leaf points (radians, from +x towards +z). */
export interface BananaStem {
  tall: number;
  turn: number;
  x: number;
  z: number;
}

/** One leaf along +x from its stalk's foot: rising at `rise` radians and bending down to `droop` by its tip, its halves hanging from the midrib (`hang`). */
function bananaLeaf(
  length: number,
  width: number,
  rise: number,
  droop: number,
  hang: number,
  twist: number,
): THREE.BufferGeometry {
  const along = 24;
  const cross = 6;
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const ds = length / along;
  for (let i = 0; i <= along; i++) {
    const v = i / along;
    const a = rise + (droop - rise) * v ** 1.4;
    n.set(-Math.sin(a), Math.cos(a), 0);
    const blade = Math.max(0, (v - 0.16) / 0.84);
    const w =
      v < 0.16
        ? width * 0.05
        : Math.max(
            width * 0.05,
            width * Math.sqrt(Math.max(0, 1 - (2 * blade - 1) ** 6)),
          );
    const tw = twist * v;
    for (let j = 0; j <= cross; j++) {
      const s = (j / cross) * 2 - 1;
      const sag = Math.abs(s) ** 1.5 * w * hang;
      positions.push(
        p.x + n.x * (s * w * Math.sin(tw) - sag),
        p.y + n.y * (s * w * Math.sin(tw) - sag),
        p.z + s * w * Math.cos(tw),
      );
      uvs.push((s + 1) / 2, v);
    }
    p.x += Math.cos(a) * ds;
    p.y += Math.sin(a) * ds;
  }
  for (let i = 0; i < along; i++) {
    for (let j = 0; j < cross; j++) {
      const a = i * (cross + 1) + j;
      const b = a + cross + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A clump of banana plants: each a smooth striped stem with a fan of
 * long, torn, arching leaves from its top (the youngest most upright, the
 * oldest hanging down, dry). Two meshes for the whole clump (stems and
 * leaves); its group stands at the middle of the plants' feet, so it can
 * shrink into them as the code turns (`shrinkAway`): it is a solid part.
 * Example: `bananaClump({ plants: [{ tall: 6, turn: 0.4, x: -6, z: -6 }], leaf: 0x5aa83a, stem: 0x8aa84a, dry: 0xb09a5a, rand })`.
 */
export function bananaClump({
  dry,
  leaf,
  plants,
  rand,
  stem,
}: {
  /** The oldest leaves' colour */
  dry: number;
  leaf: number;
  plants: readonly BananaStem[];
  rand: () => number;
  stem: number;
}): { group: THREE.Group; top: number } {
  const leaves: THREE.BufferGeometry[] = [];
  const stems: THREE.BufferGeometry[] = [];
  const tint = new THREE.Color();
  const own = new THREE.Color();
  const paint = (
    geometry: THREE.BufferGeometry,
    colour: THREE.Color,
    streak: (i: number) => number,
  ) => {
    const count = (geometry.attributes.position as THREE.BufferAttribute).count;
    const colours = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const k = streak(i);
      colours.set([colour.r * k, colour.g * k, colour.b * k], i * 3);
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  };
  for (const plant of plants) {
    const tall = plant.tall;
    // The stem: a little narrower up top, sheaths striping it lengthways
    const body = new THREE.CylinderGeometry(
      tall * 0.062,
      tall * 0.085,
      tall,
      14,
      4,
      true,
    ).translate(plant.x, tall / 2, plant.z);
    const position = body.attributes.position as THREE.BufferAttribute;
    own.setHex(stem);
    paint(body, own, (i) => {
      const a = Math.atan2(
        position.getZ(i) - plant.z,
        position.getX(i) - plant.x,
      );
      const y = position.getY(i) / tall;
      return (0.8 + 0.22 * Math.sin(a * 5 + y * 2) ** 2) * (0.7 + 0.3 * y);
    });
    stems.push(body);
    // The leaves, round the top by turns; the last one old and hanging
    const count = 8;
    for (let i = 0; i < count; i++) {
      const old = i === count - 1;
      const heading = plant.turn + i * 2.4 + (rand() - 0.5) * 0.4;
      const length = tall * (old ? 0.7 : 0.78 + 0.16 * rand());
      const rise = old ? -0.5 : 1.3 - 0.13 * i + (rand() - 0.5) * 0.15;
      const droop = old ? -1.45 : -0.35 - 0.14 * i + (rand() - 0.5) * 0.2;
      const geometry = bananaLeaf(
        length,
        tall * (old ? 0.15 : 0.19 + 0.04 * rand()),
        rise,
        droop,
        old ? 0.9 : 0.35 + 0.2 * rand(),
        (rand() - 0.5) * 0.6,
      )
        .rotateY(-heading)
        .translate(plant.x, tall * (0.96 + 0.04 * rand()), plant.z);
      // The youngest leaves paler and yellower, the rest a little apart
      tint
        .setHex(old ? dry : leaf)
        .lerp(own.setHex(0xb8_d8_5a), old ? 0 : i === 0 ? 0.5 : 0.25 * rand())
        .multiplyScalar(old ? 1 : 0.86 + 0.24 * rand());
      paint(geometry, tint, () => 1);
      leaves.push(geometry);
    }
  }
  const middle = new THREE.Vector3(
    plants.reduce((sum, plant) => sum + plant.x, 0) / plants.length,
    0,
    plants.reduce((sum, plant) => sum + plant.z, 0) / plants.length,
  );
  const join = (parts: THREE.BufferGeometry[]) => {
    const joined = mergeGeometries(parts).translate(-middle.x, 0, -middle.z);
    for (const part of parts) part.dispose();
    return joined;
  };
  const leafMaterial = new THREE.MeshStandardMaterial({
    alphaTest: 0.5,
    map: bananaLeafTexture(),
    roughness: 0.72,
    side: THREE.DoubleSide,
    vertexColors: true,
  });
  const leafMesh = new THREE.Mesh(join(leaves), leafMaterial);
  const stemMesh = new THREE.Mesh(
    join(stems),
    new THREE.MeshStandardMaterial({ roughness: 0.7, vertexColors: true }),
  );
  const group = new THREE.Group();
  group.position.copy(middle);
  for (const mesh of [leafMesh, stemMesh]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  leafMesh.geometry.computeBoundingBox();
  return { group, top: leafMesh.geometry.boundingBox?.max.y ?? 0 };
}

/**
 * Shrinks a solid part that stands on the floor (a clump of plants) into
 * its own foot as the code turns: full at `k` 0, gone by `until`, every
 * way at once, so nothing lies flattened over the code on the way.
 */
export function shrinkAway(object: THREE.Object3D, k: number, until = 0.55) {
  const left = 1 - smoothStep(0, until, k);
  object.visible = left > 0.002;
  object.scale.setScalar(Math.max(0.001, left));
}

// ---- Rain: puddles and paper boats

/** A puddle on the paving: its middle, its radius in modules, and how much longer it is one way than the other. */
export interface PuddleSpot {
  radius: number;
  stretch?: number;
  x: number;
  z: number;
}

/**
 * Puddles lying on the paving, as one mesh: each an uneven blob, glossy,
 * paler towards its far side the way water takes the sky, a darker wet
 * rim round it. It lies over light modules too, so fade it as the code
 * turns (`fadeBody` with its `materials`). With `motion`, rings spread
 * from raindrops on them (`frame(time)` moves them; add `ripples`).
 * Example: `puddles({ colour: 0x9ab4c4, motion, rand, spots: [{ radius: 2, x: 4, z: 5 }] })`.
 */
export function puddles({
  colour,
  motion,
  rand,
  spots,
}: {
  colour: number;
  motion: boolean;
  rand: () => number;
  spots: readonly PuddleSpot[];
}): {
  frame: (time: number) => void;
  materials: THREE.Material[];
  mesh: THREE.Mesh;
  ripples: THREE.InstancedMesh | null;
} {
  const positions: number[] = [];
  const colours: number[] = [];
  const index: number[] = [];
  const water = new THREE.Color(colour);
  const sky = new THREE.Color(colour).lerp(new THREE.Color(0xff_ff_ff), 0.45);
  const rim = new THREE.Color(colour).multiplyScalar(0.62);
  const c = new THREE.Color();
  const sides = 40;
  for (const spot of spots) {
    const turn = rand() * Math.PI;
    const stretch = spot.stretch ?? 1.3;
    const wobble = [rand() * 6, rand() * 6, rand() * 6];
    const edge = (a: number) =>
      spot.radius *
      (1 +
        0.16 * Math.sin(2 * a + (wobble[0] as number)) +
        0.09 * Math.sin(3 * a + (wobble[1] as number)) +
        0.05 * Math.sin(5 * a + (wobble[2] as number)));
    const at = (a: number, k: number) => {
      const r = edge(a) * k;
      const x = Math.cos(a) * r * stretch;
      const z = Math.sin(a) * r;
      return [
        spot.x + x * Math.cos(turn) - z * Math.sin(turn),
        spot.z + x * Math.sin(turn) + z * Math.cos(turn),
      ] as const;
    };
    // A fan from its middle to an inner ring (the water) and out to the rim
    const start = positions.length / 3;
    positions.push(spot.x, 0, spot.z);
    c.copy(water);
    colours.push(c.r, c.g, c.b);
    for (const k of [0.86, 1]) {
      for (let j = 0; j < sides; j++) {
        const a = (j / sides) * Math.PI * 2;
        const [x, z] = at(a, k);
        positions.push(x, 0, z);
        // Paler on the side away from the view (the camera looks from +x+z)
        const far = smoothStep(
          0,
          1,
          (-(x - spot.x) - (z - spot.z)) / (spot.radius * 2) + 0.5,
        );
        c.copy(water).lerp(sky, far * 0.8);
        if (k === 1) c.copy(rim);
        colours.push(c.r, c.g, c.b);
      }
    }
    for (let j = 0; j < sides; j++) {
      const a = start + 1 + j;
      const b = start + 1 + ((j + 1) % sides);
      index.push(start, b, a);
      index.push(a, b, b + sides, a, b + sides, a + sides);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  geometry.translate(0, 0.03, 0);
  const material = new THREE.MeshStandardMaterial({
    depthWrite: false,
    metalness: 0.1,
    opacity: 0.9,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    roughness: 0.08,
    transparent: true,
    vertexColors: true,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  if (!motion) {
    return {
      frame: () => undefined,
      materials: [material],
      mesh,
      ripples: null,
    };
  }
  // Rings from raindrops: each grows and fades, then starts again elsewhere
  const each = 3;
  const count = spots.length * each;
  const ringMaterial = new THREE.MeshBasicMaterial({
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    transparent: true,
  });
  const ripples = new THREE.InstancedMesh(
    new THREE.RingGeometry(0.86, 1, 28).rotateX(-Math.PI / 2),
    ringMaterial,
    count,
  );
  ripples.frustumCulled = false;
  const places = Array.from({ length: count }, (_, i) => {
    const spot = spots[Math.floor(i / each)] as PuddleSpot;
    const a = rand() * Math.PI * 2;
    const d = spot.radius * 0.5 * Math.sqrt(rand());
    return {
      phase: rand(),
      reach: Math.min(1.1, spot.radius * 0.45),
      speed: 0.55 + 0.3 * rand(),
      x: spot.x + Math.cos(a) * d,
      z: spot.z + Math.sin(a) * d,
    };
  });
  const matrix = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const frame = (time: number) => {
    for (const [i, place] of places.entries()) {
      const t = (time * place.speed + place.phase) % 1;
      const r = place.reach * (0.15 + 0.85 * t);
      s.set(r, 1, r);
      p.set(place.x, 0.05, place.z);
      ripples.setMatrixAt(i, matrix.compose(p, q, s));
      ripples.setColorAt(i, c.setScalar(0.5 * (1 - t) ** 1.5));
    }
    ripples.instanceMatrix.needsUpdate = true;
    if (ripples.instanceColor) ripples.instanceColor.needsUpdate = true;
  };
  frame(0);
  return { frame, materials: [material, ringMaterial], mesh, ripples };
}

/**
 * A folded paper boat, `length` long along +x, its hull's two sides
 * meeting at a keel and a sail standing up the middle. Flat-shaded white
 * paper; a solid part (shrink it away as the code turns).
 */
export function paperBoat(length: number): THREE.Mesh {
  const L = length / 2;
  const w = length * 0.2;
  const h = length * 0.26;
  const keel = length * 0.3;
  const v = [
    [-keel, 0, 0],
    [keel, 0, 0],
    [-L, h, -w],
    [L, h, -w],
    [-L, h, w],
    [L, h, w],
    [-length * 0.24, h, 0],
    [length * 0.24, h, 0],
    [0, h + length * 0.42, 0],
  ] as const;
  const faces = [
    [0, 1, 3],
    [0, 3, 2],
    [0, 4, 5],
    [0, 5, 1],
    [0, 2, 4],
    [1, 5, 3],
    [6, 7, 8],
  ];
  const positions: number[] = [];
  for (const face of faces) {
    for (const i of face) positions.push(...(v[i] as readonly number[]));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({
      color: 0xf6_f2_e8,
      flatShading: true,
      roughness: 0.8,
      side: THREE.DoubleSide,
    }),
  );
  mesh.castShadow = true;
  return mesh;
}
