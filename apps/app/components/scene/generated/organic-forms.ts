import * as THREE from "three";
import { createRandom } from "../random";
import { pumpkinGeometry } from "../scenes/organic-festive-kit";
import {
  beadRingGeometry,
  circlePoints,
  clothTexture,
  metalTexture,
  ringHomes,
  rosetteGeometry,
  standGeometry,
  tierProfile,
  tierTexture,
  trayBody,
} from "../scenes/organic-food-kit";
import {
  barkTexture,
  blossomAtlas,
  type CardPose,
  coneCrown,
  coneShape,
  crownSprays,
  crownWood,
  Foliage,
  type FoliageState,
  facing,
  foliageMaterial,
  type LeafPaint,
  leafCardAtlas,
  type Module,
  type ModuleGrid,
  needleAtlas,
  type OrganicSide,
  type Spray,
  smoothStep,
  snowAtlas,
  sprayAt,
  sprayCrown,
  type TurnCurves,
  trunkGeometry,
  underCrown,
} from "../scenes/organic-kit";
import { flowerAtlas, shiftSprays } from "../scenes/organic-plants-kit";
import {
  bodyMaterial,
  clayTexture,
  crustTexture,
  dishTopTexture,
  dollopGeometry,
  foldBody,
  hillBody,
  latheBody,
  lyingCards,
  type PiecePose,
  Pieces,
  pieceMaterial,
  pieceOn,
  placeCards,
  shadowed,
  shiftedGrid,
  spacedDarks,
  woodTexture,
} from "../scenes/organic-solids";
import {
  type GeneratedLook,
  lifted,
  patternCards,
  patternTone,
  type TonePlan,
} from "./organic-look";
import type { SceneSpec } from "./spec";

/**
 * A crust's body: a thin base and a puffed crust round it, turned from one
 * profile. The organic pizza's own profile, kept here when the pizza moved
 * to its pizzeria (scenes/pizza.ts) so a generated pie or tart draws as before.
 */
function pizzaProfile(radius: number, crust: number, height: number) {
  const r = radius;
  const w = crust;
  const h = height;
  const floor = 0.42 * h;
  return {
    floor,
    profile: [
      [0, 0],
      [r - 0.6, 0],
      [r - 0.2, 0.06],
      [r - 0.02, 0.3 * h],
      [r, 0.55 * h],
      [r - 0.12, 0.82 * h],
      [r - 0.4, 0.98 * h],
      [r - w * 0.5, h],
      [r - w * 0.78, 0.9 * h],
      [r - w, 0.62 * h],
      [r - w - 0.2, floor + 0.04],
      [r - w - 0.6, floor],
      [0, floor],
    ] as [number, number][],
  };
}

// The seven forms of a generated scene in the organic look, each drawn the
// way a built-in organic scene draws its subject (./organic-adapter.ts puts
// them on the kit's slab):
// - crown: seasons' round tree, a crown of large single leaves in tiers of
//   sprays on a ringed trunk (no trunk: a low round bush);
// - cone: seasons' winter fir, tiers of needle boughs on a short trunk;
// - tiers: the cake, round iced tiers on a stand on a cloth, rosettes of
//   cream round each top edge;
// - dome: the village's round hill, smooth and soft, coloured per vertex;
// - dish: the pizza's board with a round dish on it; a crust is the pizza's
//   own body, sauce and melted cheese painted on its top and soft dollops on
//   it; any other wall a plate with a raised rim and a smooth fill;
// - field: onam's carpet and the flower beds, a low mound of flower heads
//   over every module, a leaf edge round it;
// - cluster: the village's and the tea garden's groups, several small round
//   crowns together, or a patch of Halloween's ribbed pumpkins (wall clay).
// Sizes follow the built-in scene each comes from: `reach` 0.72 and
// `height` 0.6 draw it as large as that scene.

/** What a form is handed for a build: the code, the shared random streams and the spec after the ladder. */
export interface FormSetting {
  big: number;
  grid: ModuleGrid;
  grow: number;
  half: number;
  /** 0 to 1: the spec's height across its range */
  heightShare: number;
  /** 0.6 to 1: how tall against the built-in scene */
  heightScale: number;
  /** 0.55 to 1: how wide against the built-in scene (times 0.85 from the ladder's first step) */
  reachScale: number;
  seed: number;
  side: OrganicSide;
  size: number;
  spec: SceneSpec;
}

/** What one look's subject puts on the tile. */
export interface SubjectParts {
  foliage: Foliage[];
  group: THREE.Group;
  pieces: Pieces[];
  turn: (curves: TurnCurves, t: number) => void;
}

/** What a look's subject builder gets: the look's own stream and tones, and the plan the tones read. */
export interface SubjectKit {
  random: () => number;
  state: FoliageState;
  tileOf: (cell: Module) => THREE.Color;
  tones: TonePlan;
  /** The tone seed (`seed % 97`, as the tiles read it) */
  toneSeed: number;
}

/** A form, laid out for one build: its footprint, sizes and its builder per look. */
export interface FormPlan {
  /** Modules under the subject (they take the family's tones from above) */
  canopy: (cell: Module) => boolean;
  /** The floor's top where eye pieces and outside things stand (a cloth, a board, the paving) */
  floor: number;
  /** Grass round the subject (not on a cloth or a board) */
  grass: boolean;
  /** How far the slab reaches past the code at an angle */
  margin: number;
  /** The subject's radius on the floor, in modules (zones, shapes and tones are in its shares) */
  R: number;
  /** Dark modules the form's own pieces stand on; the spec's things keep off them */
  reserved?: readonly Module[];
  /** A soft shade on the paving under it, this far out (none: null) */
  shade: number | null;
  /** Where a thing stands over a floor point on the subject */
  surface: (x: number, z: number) => number;
  tallest: number;
  /** Where a topper stands (none: the form takes no topper) */
  topper: THREE.Vector3 | null;
  make: (look: GeneratedLook, kit: SubjectKit) => SubjectParts;
}

const UP = new THREE.Vector3(0, 1, 0);

/** A colour number as CSS, for painted textures. */
const cssOf = (hex: number) => `#${hex.toString(16).padStart(6, "0")}`;

// ---- Materials for sides, stems and walls (never seen from above)

/** A wall's material in a look: named materials with fixed colours, the family's own lifted. */
export function wallMaterial(
  wall: SceneSpec["subject"]["wall"],
  look: GeneratedLook,
): THREE.MeshStandardMaterial {
  switch (wall) {
    case "bark":
      return bodyMaterial(0xff_ff_ff, woodTexture("#9a7450", "#6e4c30"), 0.8);
    case "stone":
      return bodyMaterial(0xc8_c0_b4, undefined, 0.9);
    case "clay":
      return bodyMaterial(0xff_ff_ff, clayTexture("#b4552c"), 0.85);
    case "cream":
      return bodyMaterial(0xf6_ef_e4, undefined, 0.4);
    case "brass": {
      const material = bodyMaterial(
        0xff_ff_ff,
        metalTexture("#c89a3c", "#f0d488", "#8a6420"),
        0.35,
      );
      material.metalness = 0.55;
      return material;
    }
    case "crust":
      return bodyMaterial(0xff_ff_ff, crustTexture(), 0.8);
    default:
      return bodyMaterial(lifted(look.family[1], 0.6), undefined, 0.6);
  }
}

/** A trunk's bark and colour for a wall material. */
const barkOf = (
  wall: SceneSpec["subject"]["wall"],
  look: GeneratedLook,
): { bark: "bark" | "birch" | "cherry"; colour: number } => {
  if (wall === "cream") return { bark: "birch", colour: 0xff_ff_ff };
  if (wall === "family") {
    return { bark: "cherry", colour: lifted(look.family[1], 0.82, 0.3, 0.95) };
  }
  if (wall === "stone") return { bark: "bark", colour: 0xc8_c0_b4 };
  if (wall === "clay") return { bark: "bark", colour: 0xd8_a0_80 };
  return { bark: "bark", colour: 0xd8_c8_b8 };
};

/** Neutral leaf paint: the card's tone colours it. */
const LEAF_PAINT: LeafPaint = {
  heart: "#c8c8c8",
  shape: "oval",
  tip: "#ffffff",
  vein: "#f4f4f4",
};

/** Recolours a body's vertex colours in the spec's pattern (shapes, zones, tones), as the cards are. */
function patternBody(
  geometry: THREE.BufferGeometry,
  look: GeneratedLook,
  kit: SubjectKit,
  grid: ModuleGrid,
  at: { x: number; z: number } = { x: 0, z: 0 },
) {
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const colour = geometry.attributes.color as THREE.BufferAttribute;
  const tone = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    tone.setRGB(colour.getX(i), colour.getY(i), colour.getZ(i));
    patternTone(
      kit.tones,
      look,
      [position.getX(i) + at.x, position.getZ(i) + at.z],
      tone,
      look.lit[1] as number,
      kit.toneSeed,
      grid,
    );
    colour.setXYZ(i, tone.r, tone.g, tone.b);
  }
  colour.needsUpdate = true;
}

/** The crown's lit and shaded tones in a look. */
const crownTones = (look: GeneratedLook) => ({
  lit: look.lit,
  mix: 0.4,
  shade: look.shade,
});

/** The top of a set of sprays over a floor point (null: none overhead). */
function sprayTop(sprays: readonly Spray[], x: number, z: number) {
  let top: number | null = null;
  for (const spray of sprays) {
    const { q } = sprayAt(spray, x, z);
    if (q >= 1) continue;
    const y = spray.y + spray.up * Math.sqrt(Math.max(0, 1 - q * q)) * 0.85;
    top = top === null ? y : Math.max(top, y);
  }
  return top;
}

// ---- crown: seasons' round tree

function crownForm(setting: FormSetting): FormPlan {
  const { grid, grow, half, heightScale, reachScale, seed, side, size } =
    setting;
  const { spec } = setting;
  const trunk = spec.subject.trunk > 0;
  const along = half * 1.02 * reachScale;
  const across = half * 0.84 * reachScale;
  const sprays = crownSprays(
    trunk
      ? {
          axis: -Math.PI / 4,
          base: half * heightScale,
          reach: [along, across],
          tiers: size > 40 ? 5 : 4,
          top: half * 2.25 * heightScale,
        }
      : {
          // No trunk: a low round bush, its crown down on the paving
          axis: -Math.PI / 4,
          base: half * 0.12,
          open: 0.2,
          reach: [along, across],
          tiers: size > 40 ? 4 : 3,
          top: half * 1.25 * heightScale,
        },
    createRandom(seed + 1),
  );
  const top = Math.max(...sprays.map((s) => s.y + s.up));
  const R = (along + across) / 2;
  const leaf = (trunk ? 2.4 : 2.1) * (size / 29) ** 0.85;
  return {
    canopy: (cell) => underCrown(sprays, cell.cx, cell.cz),
    floor: 0.02,
    grass: true,
    margin: 0.14,
    R,
    shade: half * 0.86 * reachScale,
    surface: (x, z) => sprayTop(sprays, x, z) ?? 0.02,
    tallest: top,
    topper: trunk ? new THREE.Vector3(0, top + grow * 1.2, 0) : null,
    make(look, kit) {
      const group = new THREE.Group();
      const paint: LeafPaint = {
        ...LEAF_PAINT,
        shape: spec.ambience === "leaves" ? "oak" : "oval",
      };
      const cards = foliageMaterial(leafCardAtlas(paint), kit.state, "card");
      const poses = sprayCrown({
        grid,
        leaf,
        rand: kit.random,
        sprays,
        sun: side.sun,
        tileOf: kit.tileOf,
        tones: crownTones(look),
        view: side.toward,
      });
      patternCards(
        poses,
        kit.tones,
        look,
        look.lit[1] as number,
        kit.toneSeed,
        grid,
      );
      const crown = new Foliage(poses, cards.material, cards.depth, kit.random);
      group.add(crown.mesh);
      const wood = trunk
        ? crownWood({
            ...barkOf(spec.subject.wall, look),
            limbGap: half * 0.3,
            radius: Math.max(
              0.6,
              Math.min(size * 0.045, spec.subject.trunk * size * 0.45),
            ),
            rand: kit.random,
            sprays,
          }).group
        : null;
      if (wood) group.add(wood);
      return {
        foliage: [crown],
        group,
        pieces: [],
        turn(curves) {
          if (!wood) return;
          wood.visible = curves.k < 0.7;
          wood.scale.y = Math.max(0.001, 1 - smoothStep(0, 0.7, curves.k));
        },
      };
    },
  };
}

// ---- cone: seasons' winter fir

function coneForm(setting: FormSetting): FormPlan {
  const { grid, grow, half, heightScale, reachScale, size, spec } = setting;
  const reach = half * 0.96 * reachScale;
  const shape = coneShape({
    apex: reach * 2.2 * heightScale,
    base: reach * 0.3,
    reach,
    tiers: Math.min(
      8,
      Math.max(4, spec.subject.tiers + 3 + (size > 40 ? 1 : 0)),
    ),
  });
  const snow = spec.ambience === "snow";
  return {
    canopy: (cell) => cell.r < reach,
    floor: 0.02,
    grass: !snow,
    margin: 0.14,
    R: reach,
    shade: reach * 0.9,
    surface: (x, z) => shape.skin(Math.hypot(x, z)).y + 0.5,
    tallest: shape.apex + grow * 3,
    topper: new THREE.Vector3(0, shape.apex + grow * 1.7, 0),
    make(look, kit) {
      const group = new THREE.Group();
      const needles = [
        lifted(look.family[2], 0.42, 0.25, 0.6),
        lifted(look.family[1], 0.36, 0.22, 0.55),
        lifted(look.family[0], 0.32, 0.2, 0.5),
        lifted(look.family[0], 0.27, 0.18, 0.45),
      ];
      const fir = coneCrown({
        canopy: (cell) => cell.r < reach,
        grid,
        leaf: grow * 3.2,
        rand: kit.random,
        shape,
        snowShare: snow ? 0.2 : 0,
        tileOf: kit.tileOf,
        tones: needles,
      });
      patternCards(
        fir.boughs,
        kit.tones,
        look,
        needles[1] as number,
        kit.toneSeed,
        grid,
      );
      const boughMaterial = foliageMaterial(needleAtlas(), kit.state, "card");
      const boughs = new Foliage(
        fir.boughs,
        boughMaterial.material,
        boughMaterial.depth,
        kit.random,
      );
      const sets = [boughs];
      group.add(boughs.mesh);
      if (fir.snow.length > 0) {
        const snowMaterial = foliageMaterial(
          snowAtlas(),
          kit.state,
          "card",
          0.5,
        );
        const lying = new Foliage(
          fir.snow,
          snowMaterial.material,
          snowMaterial.depth,
          kit.random,
        );
        group.add(lying.mesh);
        sets.push(lying);
      }
      const wood = new THREE.Group();
      const bark = barkTexture("bark");
      bark.repeat.set(2, 1);
      const trunkMesh = new THREE.Mesh(
        trunkGeometry({
          height: shape.base + reach * 0.6,
          radius: Math.max(0.7, size * 0.03),
        }),
        new THREE.MeshStandardMaterial({
          color: barkOf(spec.subject.wall, look).colour,
          map: bark,
          roughness: 0.9,
        }),
      );
      trunkMesh.castShadow = true;
      wood.add(trunkMesh);
      group.add(wood);
      return {
        foliage: sets,
        group,
        pieces: [],
        turn(curves) {
          wood.visible = curves.k < 0.985;
          wood.scale.y = Math.max(0.001, 1 - curves.k);
        },
      };
    },
  };
}

// ---- tiers: the cake on its stand on a cloth

function tiersForm(setting: FormSetting): FormPlan {
  const { big, grid, grow, half, heightScale, reachScale, spec } = setting;
  const count = spec.subject.tiers;
  const clothTop = 0.3 * grow;
  const standHeight = 3.4 * big * heightScale;
  const plate = 0.6 * half * reachScale;
  const tierHeight = 4.2 * big * heightScale * (3 / Math.max(1, count)) ** 0.35;
  let y = clothTop + standHeight;
  const tiers = Array.from({ length: count }, (_, i) => {
    const share = count === 1 ? 0 : i / (count - 1);
    const radius = half * reachScale * (0.5 - (0.5 - 0.215) * share);
    const foot = y;
    const height = tierHeight * (1 - 0.08 * i);
    y += height;
    return { foot, height, radius, top: y };
  });
  const crown = tiers.at(-1) as (typeof tiers)[number];
  const R = 0.62 * half * reachScale;
  return {
    canopy: (cell) => cell.r < R,
    floor: clothTop,
    grass: false,
    margin: 0.75,
    R,
    shade: null,
    surface(x, z) {
      const r = Math.hypot(x, z);
      for (let i = tiers.length - 1; i >= 0; i--) {
        const tier = tiers[i] as (typeof tiers)[number];
        if (r < tier.radius - 0.4 * big) return tier.top;
      }
      return r < plate ? clothTop + standHeight : clothTop;
    },
    tallest: crown.top + 1.6 * big,
    topper: new THREE.Vector3(0, crown.top + grow * 1.4, 0),
    make(look, kit) {
      const group = new THREE.Group();
      const bodies = new THREE.Group();
      // The cloth: two of the palette's pale colours, checked
      const clothMaterial = bodyMaterial(0xff_ff_ff, undefined, 0.9);
      const pale = look.paleList[0] as number;
      const map = clothTexture(
        "#f8f4ec",
        `#${lifted(pale, 0.86, 0.15, 0.6).toString(16).padStart(6, "0")}`,
        6,
      );
      map.repeat.set(1 / 14, 1 / 14);
      clothMaterial.map = map;
      const cloth = trayBody({
        corner: 1.4 * big,
        half: half + 0.25,
        height: clothTop,
        material: clothMaterial,
      });
      bodies.add(cloth.group);
      const stand = new THREE.Mesh(
        standGeometry(plate, standHeight, 0.26 * half * reachScale),
        spec.subject.wall === "brass" || spec.subject.wall === "stone"
          ? wallMaterial(spec.subject.wall, look)
          : bodyMaterial(0xf8_f4_ee, undefined, 0.32),
      );
      stand.position.y = clothTop;
      bodies.add(stand);
      const css = (hex: number) => `#${hex.toString(16).padStart(6, "0")}`;
      const icing = bodyMaterial(0xff_ff_ff, undefined, 0.55);
      icing.map = tierTexture({
        base: css(lifted(look.family[1], 0.6, 0.3, 0.9)),
        drip:
          spec.subject.wall === "cream"
            ? "#fff6e4"
            : spec.subject.wall === "family"
              ? css(lifted(look.family[0], 0.32, 0.15, 0.6))
              : undefined,
        light: css(lifted(look.family[2], 0.78, 0.4, 0.95)),
      });
      const cream = bodyMaterial(lifted(pale, 0.92, 0.2, 0.7), undefined, 0.6);
      for (const [i, tier] of tiers.entries()) {
        const body = new THREE.Mesh(
          latheBody(tierProfile(tier.radius, tier.height, 0.75 * big), 96),
          icing,
        );
        body.position.y = tier.foot;
        bodies.add(body);
        const beads = new THREE.Mesh(
          beadRingGeometry({
            bead: 0.34 * big,
            count: Math.round((Math.PI * 2 * tier.radius) / (0.72 * big)),
            radius: tier.radius + 0.08,
          }),
          cream,
        );
        beads.position.y = tier.foot;
        beads.rotation.y = i * 0.3;
        bodies.add(beads);
      }
      shadowed(bodies);
      group.add(bodies);

      // Rosettes of cream round each tier's top edge, each on its module
      const rosettes: PiecePose[] = [];
      const taken = new Set<number>();
      const tone = new THREE.Color(lifted(pale, 0.94, 0.2, 0.7));
      for (const [i, tier] of tiers.entries()) {
        const ring = tier.radius - 0.8 * big;
        if (ring < 1) continue;
        const homes = ringHomes(
          grid,
          circlePoints(
            ring,
            Math.max(6, Math.round((Math.PI * 2 * ring) / (1.45 * big))),
            tier.top,
            i * 0.4,
          ),
          (cell) => !cell.eye && !taken.has(cell.index),
        );
        for (const { at, cell } of homes) {
          taken.add(cell.index);
          const pose = pieceOn(
            cell,
            at.y - 0.05,
            new THREE.Vector3(1.35 * big, 1.25 * big, 1.35 * big),
            tone,
            kit.tileOf(cell),
            kit.random,
            { jitter: 0, tip: 0.04 },
          );
          pose.position.x = at.x;
          pose.position.z = at.z;
          rosettes.push(pose);
        }
      }
      const pieces: Pieces[] = [];
      if (rosettes.length > 0) {
        const set = new Pieces(
          rosettes,
          rosetteGeometry(8),
          pieceMaterial(kit.state, { roughness: 0.6 }),
        );
        group.add(set.mesh);
        pieces.push(set);
      }
      return {
        foliage: [],
        group,
        pieces,
        turn(curves) {
          foldBody(bodies, curves.k);
        },
      };
    },
  };
}

// ---- dome: the village's round hill

function domeForm(setting: FormSetting): FormPlan {
  const { grid, grow, half, heightScale, reachScale, seed, side, size } =
    setting;
  const radius = half * 0.97 * reachScale;
  const height = half * 0.5 * heightScale;
  const bell = (f: number) => (1 - Math.min(1, f) ** 2) ** 1.6;
  const heightAt = (x: number, z: number) =>
    height * bell(Math.hypot(x, z) / radius);
  return {
    canopy: (cell) => cell.r < radius * 0.8,
    floor: 0.02,
    grass: true,
    margin: 0.14,
    R: radius,
    shade: null,
    surface: (x, z) => heightAt(x, z) + 0.1,
    tallest: height + grow * 2,
    topper: new THREE.Vector3(0, height + grow * 1.3, 0),
    make(look, kit) {
      const group = new THREE.Group();
      // Soft as the village's hill: the family's hue, never neon
      const hill = hillBody({
        colours: [
          lifted(look.family[0], 0.34, 0.3, 0.5),
          lifted(look.family[1], 0.4, 0.3, 0.5),
          lifted(look.family[2], 0.46, 0.3, 0.5),
          lifted(look.family[2], 0.52, 0.3, 0.5),
        ],
        height,
        radius,
        seed: seed % 13,
      });
      patternBody(hill.mesh.geometry, look, kit, grid);
      group.add(hill.mesh);
      // Clover lying on its modules over the hill, a few small flowers
      const { random, tileOf } = kit;
      const clover: CardPose[] = [];
      const flowers: CardPose[] = [];
      const card = (cell: Module, lift: number, tone: number, size: number) => {
        const x = cell.cx + (random() - 0.5) * 0.8;
        const z = cell.cz + (random() - 0.5) * 0.8;
        const face = UP.clone()
          .addScaledVector(side.toward, 0.25)
          .add(
            new THREE.Vector3(random() - 0.5, 0, random() - 0.5).multiplyScalar(
              0.5,
            ),
          )
          .normalize();
        return {
          home: [cell.cx, cell.cz] as const,
          normal: UP.clone(),
          position: new THREE.Vector3(x, heightAt(x, z) + lift, z),
          quaternion: facing(
            face,
            new THREE.Vector3(random() - 0.5, 0, random() - 0.5),
          ),
          size: size * (0.8 + 0.4 * random()),
          tile: tileOf(cell).clone(),
          tone: new THREE.Color(tone).multiplyScalar(0.85 + 0.25 * random()),
          variant: Math.floor(random() * 4),
        };
      };
      const leaf = 1.3 * (size / 29) ** 0.5;
      for (const cell of grid.darks) {
        if (cell.eye || cell.r > radius * 0.92) continue;
        if (random() < 0.32) {
          clover.push(
            card(cell, 0.06, lifted(look.family[2], 0.5, 0.3, 0.55), leaf),
          );
        }
        if (random() < 0.1) {
          flowers.push(
            card(
              cell,
              0.25 * grow,
              [0xff_ff_ff, 0xff_e0_6a, look.paleList[0] as number][
                Math.floor(random() * 3)
              ] as number,
              leaf * 0.8,
            ),
          );
        }
      }
      const cloverMaterial = foliageMaterial(
        leafCardAtlas(LEAF_PAINT),
        kit.state,
        "card",
      );
      const flowerMaterial = foliageMaterial(
        blossomAtlas(),
        kit.state,
        "card",
        0.5,
      );
      const sets = [
        new Foliage(
          clover,
          cloverMaterial.material,
          cloverMaterial.depth,
          random,
        ),
        new Foliage(
          flowers,
          flowerMaterial.material,
          flowerMaterial.depth,
          random,
        ),
      ];
      for (const set of sets) group.add(set.mesh);
      return {
        foliage: sets,
        group,
        pieces: [],
        turn(curves) {
          foldBody(hill.mesh, curves.k);
        },
      };
    },
  };
}

// ---- dish: the pizza's board and a round dish on it

function dishForm(setting: FormSetting): FormPlan {
  const { big, grid, grow, half, heightScale, reachScale, seed, spec } =
    setting;
  const boardHeight = 0.8 * grow;
  const R = 0.84 * half * reachScale;
  const rim = Math.max(1.2 * big, spec.subject.rim * R);
  const wall = 1.2 * grow * heightScale * 1.4;
  // A crust (a pizza, a tart, a pie) is the pizza's own body: a thin base
  // and a puffed, blistered rim; its top is painted sauce and melted cheese
  // and soft dollops stand on it, as on the pizza
  const crusted = spec.subject.wall === "crust";
  // Savoury (tomatoes, mushrooms): melted cheese and dollops, as the pizza.
  // Anything else on a crust is sweet (a tart, a pie): a glazed top and
  // piped cream rosettes instead
  const savoury = spec.things.some(
    (thing) => thing.thing === "tomato" || thing.thing === "mushroom",
  );
  const pizza = crusted
    ? pizzaProfile(R, rim, 1.2 * grow * (0.8 + 0.4 * heightScale))
    : null;
  const fillY = pizza
    ? boardHeight + pizza.floor + 0.03
    : boardHeight + wall * 0.62;
  // Every third of the pizza's spaced toppings is cheese; here the rest are the spec's things
  const dollops = crusted
    ? spacedDarks(
        grid.darks.filter((cell) => !cell.eye && cell.r < R - rim - 0.9),
        2.25 * big,
        createRandom(seed + 5),
      ).filter((_, i) => i % 3 === 1)
    : [];
  return {
    canopy: (cell) => cell.r < R,
    floor: boardHeight,
    grass: false,
    margin: 0.75,
    R,
    reserved: dollops,
    shade: null,
    surface: (x, z) =>
      Math.hypot(x, z) < R - rim ? fillY + 0.05 : boardHeight + wall,
    tallest: boardHeight + wall + 3 * big,
    topper: null,
    make(look, kit) {
      const group = new THREE.Group();
      const bodies = new THREE.Group();
      // The pizza's board: its wood and grain
      const grain = woodTexture("#c08a56", "#7a4a26");
      grain.repeat.set(1 / 9, 1 / 9);
      const board = trayBody({
        corner: 2.4 * big,
        half: half + 0.25,
        height: boardHeight,
        material: bodyMaterial(0xff_ff_ff, grain, 0.78),
      });
      bodies.add(board.group);
      if (pizza) {
        const crustPicture = crustTexture();
        crustPicture.repeat.set(9, 1);
        const crust = new THREE.Mesh(
          latheBody(pizza.profile, 72),
          bodyMaterial(0xff_ff_ff, crustPicture, 0.8),
        );
        crust.position.y = boardHeight;
        bodies.add(crust);
        const top = new THREE.Mesh(
          new THREE.CircleGeometry(R - rim + 0.2, 72).rotateX(-Math.PI / 2),
          bodyMaterial(
            0xff_ff_ff,
            dishTopTexture({
              ...(savoury
                ? {
                    cheese: cssOf(
                      lifted(look.paleList[0] as number, 0.9, 0.3, 0.8),
                    ),
                  }
                : {}),
              char: savoury ? "#7a3a14" : "#9a5a24",
              deep: cssOf(lifted(look.family[1], 0.34, 0.5, 0.9)),
              sauce: cssOf(lifted(look.family[2], 0.47, 0.5, 0.9)),
            }),
            0.62,
          ),
        );
        top.position.y = fillY - 0.02;
        top.receiveShadow = true;
        bodies.add(top);
        shadowed(bodies);
        group.add(bodies);
        // Soft dollops (savoury) or piped rosettes (sweet) in the palette's
        // pale colour, each on its own dark module
        const cream = new THREE.Color();
        const poses = dollops.map((cell) =>
          pieceOn(
            cell,
            fillY,
            savoury
              ? new THREE.Vector3(2.1 * big, 2, 2.1 * big)
              : new THREE.Vector3(1.9 * big, 1.8, 1.9 * big),
            cream.setHex(lifted(look.paleList[0] as number, 0.93, 0.3, 0.7)),
            kit.tileOf(cell),
            kit.random,
            { jitter: 0.28, tip: 0.08 },
          ),
        );
        const pieces =
          poses.length > 0
            ? [
                new Pieces(
                  poses,
                  savoury ? dollopGeometry() : rosetteGeometry(),
                  pieceMaterial(kit.state, { roughness: 0.55 }),
                ),
              ]
            : [];
        for (const set of pieces) group.add(set.mesh);
        return {
          foliage: [],
          group,
          pieces,
          turn(curves) {
            foldBody(bodies, curves.k);
          },
        };
      }
      // The dish: a soft foot, a raised rim `rim` wide, its well a little lower
      const dish = new THREE.Mesh(
        latheBody(
          [
            [0, 0],
            [R * 0.9, 0],
            [R + 0.15, wall * 0.25],
            [R + 0.1, wall * 0.8],
            [R - rim * 0.3, wall],
            [R - rim * 0.75, wall * 0.9],
            [R - rim, wall * 0.62],
            [0, wall * 0.62],
          ],
          96,
        ),
        wallMaterial(spec.subject.wall, look),
      );
      dish.position.y = boardHeight;
      bodies.add(dish);
      // The fill: smooth, in the family's tones and the spec's pattern
      const inner = Math.max(0.5, R - rim);
      const fill = new THREE.RingGeometry(0.001, inner, 96, 24).rotateX(
        -Math.PI / 2,
      );
      const position = fill.attributes.position as THREE.BufferAttribute;
      const colour = new Float32Array(position.count * 3);
      const c = new THREE.Color();
      const s = (seed % 13) + 1;
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i);
        const z = position.getZ(i);
        const mottle =
          0.92 + 0.08 * Math.sin(x * 0.9 + s) * Math.sin(z * 0.8 - s);
        c.setHex(look.lit[1] as number).multiplyScalar(mottle);
        colour.set([c.r, c.g, c.b], i * 3);
      }
      fill.setAttribute("color", new THREE.BufferAttribute(colour, 3));
      patternBody(fill, look, kit, grid);
      // Painted like the pizza's top in greys, so the vertex tones colour it
      const top = new THREE.Mesh(
        fill,
        new THREE.MeshStandardMaterial({
          map: dishTopTexture({
            char: "#9a9a9a",
            deep: "#c4c4c4",
            sauce: "#ececec",
          }),
          roughness: 0.6,
          vertexColors: true,
        }),
      );
      top.position.y = fillY + 0.01;
      top.receiveShadow = true;
      bodies.add(top);
      shadowed(bodies);
      group.add(bodies);
      return {
        foliage: [],
        group,
        pieces: [],
        turn(curves) {
          foldBody(bodies, curves.k);
        },
      };
    },
  };
}

// ---- field: onam's carpet, the flower beds' planting

function fieldForm(setting: FormSetting): FormPlan {
  const { grid, grow, half, heightScale, reachScale, seed, side, size } =
    setting;
  const R = 0.92 * half * reachScale;
  const height = grow * 1.4 * heightScale;
  const bell = (f: number) => (1 - Math.min(1, f) ** 2) ** 0.8;
  const heightAt = (x: number, z: number) =>
    height * bell(Math.hypot(x, z) / R);
  const inBed = (cell: Module) => !cell.eye && cell.r < R;
  return {
    canopy: inBed,
    floor: 0.02,
    grass: true,
    margin: 0.14,
    R,
    shade: null,
    surface: (x, z) => heightAt(x, z) + 0.6 * grow,
    tallest: height + grow * 2.5,
    topper: null,
    make(look, kit) {
      const group = new THREE.Group();
      const mound = hillBody({
        colours: [look.shade, look.lit[3] as number],
        height,
        radius: R,
        seed: seed % 13,
      });
      group.add(mound.mesh);
      const { random, tileOf } = kit;
      const flower = 1.15 * (size / 29) ** 0.3;
      const flowers: CardPose[] = [];
      const leaves: CardPose[] = [];
      const jitter = () => new THREE.Vector3(random() - 0.5, 0, random() - 0.5);
      // Each family colour its own flower picture, as onam's rings are
      const pictures = [2, 1, 0] as const;
      const lay = (home: Module, x: number, z: number) => {
        const r = Math.hypot(x, z);
        if (r > R * 0.99) return;
        if (r > R * 0.9) {
          // The leaf edge: leaves lying with their tips out
          const out = new THREE.Vector3(x, 0, z).normalize();
          leaves.push({
            home: [home.cx, home.cz],
            normal: UP.clone(),
            position: new THREE.Vector3(
              x,
              heightAt(x, z) + 0.04 + random() * 0.06,
              z,
            ),
            quaternion: facing(
              UP.clone().addScaledVector(side.toward, 0.2).normalize(),
              out.addScaledVector(UP, 0.15).normalize(),
            ),
            size: 1.5 * (0.85 + 0.3 * random()),
            tile: tileOf(home).clone(),
            tone: new THREE.Color(0x5a_9a_3c).multiplyScalar(
              0.8 + 0.4 * random(),
            ),
            variant: Math.floor(random() * 4),
          });
          return;
        }
        const index = Math.floor(random() * 3) as 0 | 1 | 2;
        const tone = new THREE.Color(look.lit[index] as number).multiplyScalar(
          0.88 + 0.2 * random(),
        );
        const pose: CardPose = {
          home: [home.cx, home.cz],
          normal: UP.clone(),
          position: new THREE.Vector3(
            x,
            heightAt(x, z) + 0.05 + random() * 0.14,
            z,
          ),
          quaternion: facing(
            UP.clone()
              .addScaledVector(side.toward, 0.25)
              .add(jitter().multiplyScalar(0.3))
              .normalize(),
            jitter().normalize(),
          ),
          size: flower * (0.8 + 0.4 * random()),
          tile: tileOf(home).clone(),
          tone,
          variant: pictures[index],
        };
        flowers.push(pose);
      };
      for (const cell of grid.cells) {
        if (!inBed(cell)) continue;
        if (cell.dark) {
          for (let j = 0; j < 6; j++) {
            lay(
              cell,
              cell.cx + (random() - 0.5) * 1.1,
              cell.cz + (random() - 0.5) * 1.1,
            );
          }
          continue;
        }
        // A light module in the bed: its neighbours' flowers lean over it
        const home = grid.nearestDark(cell.cx, cell.cz, 1.3, inBed);
        if (!home) continue;
        for (let j = 0; j < 3; j++) {
          lay(
            home,
            cell.cx + (random() - 0.5) * 0.9,
            cell.cz + (random() - 0.5) * 0.9,
          );
        }
      }
      patternCards(
        flowers,
        kit.tones,
        look,
        look.lit[1] as number,
        kit.toneSeed,
        grid,
      );
      const bloomMaterial = foliageMaterial(flowerAtlas(), kit.state, "card");
      const blooms = new Foliage(
        flowers,
        bloomMaterial.material,
        bloomMaterial.depth,
        random,
      );
      const leafMaterial = foliageMaterial(
        leafCardAtlas({
          heart: "#7ea064",
          shape: "oval",
          tip: "#f2fadc",
          vein: "#ecf6d4",
        }),
        kit.state,
        "card",
      );
      const edge = new Foliage(
        leaves,
        leafMaterial.material,
        leafMaterial.depth,
        random,
      );
      group.add(blooms.mesh, edge.mesh);
      return {
        foliage: [blooms, edge],
        group,
        pieces: [],
        turn(curves) {
          foldBody(mound.mesh, curves.k);
        },
      };
    },
  };
}

// ---- cluster: the village's and the tea garden's groups

function clusterForm(setting: FormSetting): FormPlan {
  const { grid, grow, half, heightScale, reachScale, seed, side } = setting;
  const { spec } = setting;
  const count = spec.subject.lobes > 0 ? Math.max(3, spec.subject.lobes) : 5;
  const ring = half * 0.5 * reachScale;
  const each = half * 0.3 * reachScale * (5 / count) ** 0.3;
  // Clay: a patch of ribbed pumpkins (Halloween's pumpkin, large). Every
  // other wall: leafy bushes. Plain smooth mounds read as eggs, so none.
  const pumpkins = spec.subject.wall === "clay";
  const leafy = !pumpkins;
  const layout = createRandom(seed + 2);
  const turn0 = layout() * Math.PI * 2;
  const centres = Array.from({ length: count }, (_, i) => {
    if (count >= 6 && i === count - 1) return new THREE.Vector3(0, 0, 0);
    const around = count >= 6 ? count - 1 : count;
    const a = turn0 + (i / around) * Math.PI * 2 + (layout() - 0.5) * 0.3;
    const d = ring * (0.9 + 0.2 * layout());
    return new THREE.Vector3(Math.cos(a) * d, 0, Math.sin(a) * d);
  });
  const tall = each * 2.2 * heightScale;
  const spraysAt = leafy
    ? centres.map((_, i) =>
        crownSprays(
          {
            axis: -Math.PI / 4,
            base: each * 0.55 * heightScale,
            open: 0.15,
            reach: [each, each * 0.9],
            tiers: 3,
            top: tall * (0.85 + 0.15 * ((i * 7) % 3)),
          },
          createRandom(seed + 30 + i),
        ),
      )
    : [];
  const placed = spraysAt.map((sprays, i) => {
    const at = centres[i] as THREE.Vector3;
    return shiftSprays(sprays, at.x, at.z);
  });
  // A pumpkin a little taller than half its width, as Halloween's
  const mound = (i: number) => ({
    height:
      each * 1.05 * (0.95 + 0.05 * heightScale) * (0.85 + 0.15 * ((i * 5) % 3)),
    radius: each * 1.05,
  });
  // Round as a scoop or a bush, not a pointed heap
  const bell = (f: number) => Math.sqrt(Math.max(0, 1 - Math.min(1, f) ** 2));
  const moundTop = (x: number, z: number) => {
    let top: number | null = null;
    for (const [i, at] of centres.entries()) {
      const m = mound(i);
      const f = Math.hypot(x - at.x, z - at.z) / m.radius;
      if (f >= 1) continue;
      const y = m.height * bell(f);
      top = top === null ? y : Math.max(top, y);
    }
    return top;
  };
  const under = (x: number, z: number) =>
    leafy
      ? placed.some((sprays) => underCrown(sprays, x, z))
      : moundTop(x, z) !== null;
  const tallest = leafy
    ? Math.max(...placed.flat().map((s) => s.y + s.up))
    : Math.max(...centres.map((_, i) => mound(i).height));
  return {
    canopy: (cell) => under(cell.cx, cell.cz),
    floor: 0.02,
    grass: true,
    margin: 0.14,
    R: ring + each,
    shade: leafy ? half * 0.8 * reachScale : null,
    surface: (x, z) =>
      (leafy
        ? placed.reduce<number | null>((best, sprays) => {
            const y = sprayTop(sprays, x, z);
            return y === null ? best : Math.max(best ?? y, y);
          }, null)
        : moundTop(x, z)) ?? 0.02,
    tallest: tallest + grow,
    topper: null,
    make(look, kit) {
      const group = new THREE.Group();
      if (leafy) {
        const cards: CardPose[] = [];
        const wood = new THREE.Group();
        const paint = foliageMaterial(
          leafCardAtlas(LEAF_PAINT),
          kit.state,
          "card",
        );
        for (const [i, sprays] of spraysAt.entries()) {
          const at = centres[i] as THREE.Vector3;
          const local = shiftedGrid(grid, at.x, at.z);
          cards.push(
            ...placeCards(
              sprayCrown({
                density: 7,
                grid: local,
                leaf: 2.1 * grow,
                rand: kit.random,
                sprays,
                sun: side.sun,
                tileOf: kit.tileOf,
                tones: crownTones(look),
                view: side.toward,
              }),
              at.x,
              0,
              at.z,
            ),
          );
          const tree = crownWood({
            ...barkOf(spec.subject.wall, look),
            limbGap: each * 0.5,
            radius: 0.42 * grow,
            rand: kit.random,
            rings: 1,
            sprays,
          }).group;
          tree.position.set(at.x, 0, at.z);
          wood.add(tree);
        }
        patternCards(
          cards,
          kit.tones,
          look,
          look.lit[1] as number,
          kit.toneSeed,
          grid,
        );
        const crowns = new Foliage(
          cards,
          paint.material,
          paint.depth,
          kit.random,
        );
        group.add(crowns.mesh, wood);
        return {
          foliage: [crowns],
          group,
          pieces: [],
          turn(curves) {
            wood.visible = curves.k < 0.7;
            wood.scale.y = Math.max(0.001, 1 - smoothStep(0, 0.7, curves.k));
          },
        };
      }
      // Pumpkins: ribbed bodies with a stalk in the family's lit tone
      const mounds = new THREE.Group();
      const geometry = pumpkinGeometry(10);
      const skin = new THREE.MeshStandardMaterial({
        color: lifted(look.family[2], 0.52, 0.55, 0.92),
        roughness: 0.55,
        vertexColors: true,
      });
      const stalk = new THREE.MeshStandardMaterial({
        color: 0x6a_6a_2a,
        roughness: 0.8,
        vertexColors: true,
      });
      const spin = createRandom(seed + 7);
      for (const [i, at] of centres.entries()) {
        const m = mound(i);
        const mesh = shadowed(new THREE.Mesh(geometry, [skin, stalk]));
        // The body is 0.68 of its width high, its stalk to 0.9
        mesh.scale.set(m.radius * 2, m.height / 0.68, m.radius * 2);
        mesh.rotation.y = spin() * Math.PI * 2;
        mesh.position.set(at.x, 0, at.z);
        mounds.add(mesh);
      }
      group.add(mounds);
      // Vine leaves lying at their feet on the paving between them (grass
      // round the patch would hide them), each on its own dark module
      const feet = grid.darks.filter((cell) => {
        if (cell.eye) return false;
        return centres.some((at, i) => {
          const d = Math.hypot(cell.cx - at.x, cell.cz - at.z);
          const r = mound(i).radius;
          return d > r * 0.7 && d < r * 1.02;
        });
      });
      const vine = foliageMaterial(
        leafCardAtlas({ heart: "#d8eac0", shape: "maple", tip: "#f2f8e8" }),
        kit.state,
        "card",
      );
      const leaves = new Foliage(
        lyingCards({
          cells: spacedDarks(feet, 1.8, kit.random, count * 4),
          lift: 0.35,
          rand: kit.random,
          size: 2.4 * (setting.size / 29) ** 0.5,
          tileOf: kit.tileOf,
          tones: [0x5a_8a_2e, 0x4a_7a_26, 0x6a_9a_36],
          view: side.toward,
          y: 0.08,
        }),
        vine.material,
        vine.depth,
        kit.random,
      );
      group.add(leaves.mesh);
      return {
        foliage: [leaves],
        group,
        pieces: [],
        turn(curves) {
          foldBody(mounds, curves.k);
        },
      };
    },
  };
}

/** A form laid out for a build. */
export function formPlan(setting: FormSetting): FormPlan {
  switch (setting.spec.subject.form) {
    case "crown":
      return crownForm(setting);
    case "cone":
      return coneForm(setting);
    case "tiers":
      return tiersForm(setting);
    case "dish":
      return dishForm(setting);
    case "field":
      return fieldForm(setting);
    case "cluster":
      return clusterForm(setting);
    default:
      return domeForm(setting);
  }
}
