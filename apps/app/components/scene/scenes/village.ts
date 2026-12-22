import * as THREE from "three";
import { createRandom } from "../random";
import {
  type Ambience,
  accentMarks,
  barkTexture,
  bladeAtlas,
  blossomAtlas,
  type CardPose,
  coneCrown,
  coneShape,
  crownSprays,
  crownWood,
  Foliage,
  foliageMaterial,
  foliageState,
  frameHero,
  grassFlowers,
  grassHedge,
  type LeafPaint,
  leafCardAtlas,
  type Module,
  moduleGrid,
  needleAtlas,
  ORGANIC_HERO,
  ORGANIC_LIGHT,
  ORGANIC_VIEW,
  organicBase,
  organicSide,
  paleMarks,
  setFoliageTurn,
  smoothStep,
  sprayCrown,
  type TileFamilies,
  tileTone,
  trunkGeometry,
  turnCurves,
} from "./organic-kit";
import {
  chimneyOf,
  foldBody,
  type HouseLook,
  hillBody,
  type PlacedSet,
  placeCards,
  risingAir,
  shiftedGrid,
  softHouse,
} from "./organic-solids";
import { QUIET } from "./tile";
import type { BuildContext, SceneDefinition } from "./types";

/**
 * A hill village in the organic look. Seen from straight above it is a
 * plain code: the dark modules round the hilltop in its roofs' family, the
 * rest in the meadow's greens, the finder eyes deep green. At an angle the
 * tiles pale to stone and a green hill stands on them, a path winding up
 * it to a few soft plastered houses with tiled roofs, round trees and
 * small firs from the organic kit among them (each leaf and bough risen
 * from its own module), grass and flowers round its foot and in the eyes,
 * smoke from the chimneys. As it turns the hill and its houses fold down
 * into the slab and every leaf comes down onto its module. The colour
 * choice is the roofs.
 */

export const VILLAGE_IDS = ["mixed", "terracotta", "slate"] as const;
type VillageId = (typeof VILLAGE_IDS)[number];

interface VillageLook extends TileFamilies {
  /** Each house's roof tiles in turn: base, deep, light (CSS) */
  roofs: readonly (readonly [string, string, string])[];
  /** The accent marks' colours on a few tiles round the hilltop, seen from above */
  flecks: readonly number[];
}

const MEADOW = [0x2c_7a_34, 0x24_6c_2e, 0x35_86_3a, 0x1f_62_30];
const TERRACOTTA = ["#c0583a", "#7a2e1c", "#e08a5a"] as const;
const SLATE = ["#5e6e86", "#2e3a4c", "#90a0b6"] as const;
const OCHRE = ["#b0703a", "#5e3418", "#d8a262"] as const;

const LOOKS: Record<VillageId, VillageLook> = {
  mixed: {
    canopy: [0x8a_34_22, 0x4a_5a_7a, 0x7a_4a_22, 0x7c_30_20],
    ground: MEADOW,
    eye: 0x1d_5c_2c,
    flecks: [0xc0_58_3a],
    roofs: [TERRACOTTA, SLATE, OCHRE],
  },
  terracotta: {
    canopy: [0x7a_2e_1c, 0x6c_28_18, 0x84_36_20, 0x62_24_16],
    ground: MEADOW,
    eye: 0x1d_5c_2c,
    flecks: [0xd0_6a_3a],
    roofs: [TERRACOTTA],
  },
  slate: {
    canopy: [0x4a_5a_7a, 0x42_52_6e, 0x52_64_8a, 0x3c_4a_66],
    ground: MEADOW,
    eye: 0x1d_5c_2c,
    flecks: [0x6a_84_b0],
    roofs: [SLATE],
  },
};

const STONE = [0xd4_cc_b8, 0xc6_bd_a6] as const;
/** The plaster of each house in turn, and the colour of its door */
const WALLS = ["#f4e8d0", "#f2dcb6", "#f4e0d8", "#ece8dc"] as const;
const DOORS = [0x6a_4a_2e, 0x3a_5a_7a, 0x7a_3a_2a, 0x4a_6a_3a] as const;
/** The round trees' and the firs' tones */
const LEAVES = [0x9a_d0_5a, 0x7c_bc_48, 0x62_a8_3e, 0x4c_92_36] as const;
const LEAF_SHADE = 0x2e_62_48;
const NEEDLES = [0x4c_96_58, 0x3e_86_50, 0x34_78_52, 0x2e_6e_48] as const;
const LEAF: LeafPaint = {
  heart: "#a8c49a",
  shape: "oval",
  tip: "#f6ffe4",
  vein: "#f2ffd8",
};
/** The hill's grass from its foot to its top, and its path's stone */
const HILL = [0x4e_8e_38, 0x5c_9c_3e, 0x6e_ac_46, 0x7e_b6_4e] as const;
const PATH = 0xe6_d8_b8;

const SIDE = organicSide(false);
/** How far the slab reaches past the code at an angle, in modules */
const MARGIN = 0.3;

/** Where a house stands: its angle round the hill from the view's corner, how far out (a share of the hill's radius), its size and its turn. */
interface HouseSpot {
  a: number;
  r: number;
  wide: number;
  deep: number;
  tall: number;
  turn: number;
  chimney: boolean;
}

const HOUSES: readonly HouseSpot[] = [
  { a: 0, r: 0, wide: 4.2, deep: 3.2, tall: 2.6, turn: 0.1, chimney: true },
  {
    a: -0.95,
    r: 0.5,
    wide: 3.4,
    deep: 2.7,
    tall: 2.1,
    turn: Math.PI / 2 - 0.12,
    chimney: false,
  },
  {
    a: 0.85,
    r: 0.52,
    wide: 3.6,
    deep: 2.8,
    tall: 2.2,
    turn: -0.08,
    chimney: true,
  },
  {
    a: 0.05,
    r: 0.66,
    wide: 3,
    deep: 2.5,
    tall: 1.9,
    turn: 0.15,
    chimney: false,
  },
  {
    a: 2.4,
    r: 0.5,
    wide: 3.4,
    deep: 2.6,
    tall: 2,
    turn: Math.PI / 2 + 0.1,
    chimney: true,
  },
  { a: -2.5, r: 0.5, wide: 3.2, deep: 2.6, tall: 2, turn: 0.2, chimney: false },
];

/** Where a tree stands, the same way; `fir` for a small fir, else a round tree. */
const TREES: readonly { a: number; r: number; fir: boolean; tall: number }[] = [
  { a: -0.42, r: 0.76, fir: false, tall: 1 },
  { a: 0.5, r: 0.86, fir: false, tall: 0.85 },
  { a: 1.45, r: 0.66, fir: false, tall: 1.1 },
  { a: -1.6, r: 0.72, fir: false, tall: 1 },
  { a: 3.1, r: 0.42, fir: true, tall: 1.25 },
  { a: -2.05, r: 0.3, fir: false, tall: 1.15 },
  { a: 1.95, r: 0.3, fir: true, tall: 1.1 },
];

interface LookParts {
  accents: number;
  sets: Foliage[];
  group: THREE.Group;
  /** The houses (they fold with the hill) */
  houses: THREE.Group;
  turn: (k: number, t: number) => void;
}

export function buildVillage({
  choice,
  dark,
  motion,
  rand,
  size,
}: BuildContext): THREE.Group {
  const half = size / 2;
  const tile = half + QUIET + 2;
  const group = new THREE.Group();
  const grid = moduleGrid(dark);
  const { cells, darks } = grid;
  const grow = (size / 29) ** 0.42;
  const big = (size / 29) ** 0.8;
  const seed = Math.floor(rand() * 1_000_000);

  // ---- The hill: a round dome over most of the code, a path winding up it
  const hillRadius = half * 0.97;
  const hillHeight = half * 0.46;
  const pathFrom = SIDE.front - 1.1;
  const pathAt = (x: number, z: number) => {
    const r = Math.hypot(x, z) / hillRadius;
    if (r > 0.98 || r < 0.12) return false;
    // A band winding up from the view's left foot to the hilltop
    const along = pathFrom + (1 - r) * 2.6;
    const d = Math.atan2(z, x) - along;
    const off = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) * r * hillRadius;
    return off < 0.75 * grow;
  };
  const hill = hillBody({
    colours: HILL,
    height: hillHeight,
    radius: hillRadius,
    seed: seed % 13,
  });
  // The path's stone, laid over the grass's colours
  {
    const geometry = hill.mesh.geometry;
    const position = geometry.attributes.position as THREE.BufferAttribute;
    const colour = geometry.attributes.color as THREE.BufferAttribute;
    const stone = new THREE.Color(PATH);
    for (let i = 0; i < position.count; i++) {
      if (pathAt(position.getX(i), position.getZ(i))) {
        colour.setXYZ(i, stone.r, stone.g, stone.b);
      }
    }
  }
  const heightAt = hill.heightAt;
  const body = new THREE.Group();
  body.add(hill.mesh);
  body.userData.keep = true;
  group.add(body);

  // ---- Tiles: round the hilltop in the roofs' family, the meadow outside
  const core = hillRadius * 0.62;
  const canopyOf = (cell: Module) => !cell.eye && cell.r < core;
  const canopy = cells.map(canopyOf);
  const base = organicBase({ grid, tile });
  group.add(...base.objects);
  const tones = {} as Record<VillageId, THREE.Color[]>;
  for (const id of VILLAGE_IDS) {
    tones[id] = cells.map((cell) =>
      tileTone(
        LOOKS[id],
        cell,
        canopy[cell.index] === true,
        seed % 97,
        new THREE.Color(),
      ),
    );
  }

  // ---- Where the houses and trees stand on the hill
  const placeOn = (a: number, r: number) => {
    const angle = SIDE.front + a;
    const x = Math.cos(angle) * r * hillRadius;
    const z = Math.sin(angle) * r * hillRadius;
    return new THREE.Vector3(x, heightAt(x, z), z);
  };
  /** The lowest ground under a footprint, so nothing floats on the slope */
  const footOf = (at: THREE.Vector3, reach: number) => {
    let low = Number.POSITIVE_INFINITY;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      low = Math.min(
        low,
        heightAt(at.x + Math.cos(a) * reach, at.z + Math.sin(a) * reach),
      );
    }
    return low;
  };
  const housePlaces = HOUSES.map((spot) => {
    const at = placeOn(spot.a, spot.r);
    at.y = footOf(at, Math.max(spot.wide, spot.deep) * big * 0.5) - 0.15;
    return at;
  });
  /** The houses' sizes, and their chimneys' tops (for the smoke) */
  const houseSizes = HOUSES.map((spot) => ({
    depth: spot.deep * big,
    height: spot.tall * grow,
    rise: spot.deep * big * 0.55,
    width: spot.wide * big,
  }));
  const chimneys = HOUSES.flatMap((spot, i) =>
    spot.chimney
      ? [
          chimneyOf(houseSizes[i] as (typeof houseSizes)[number])
            .applyAxisAngle(new THREE.Vector3(0, 1, 0), spot.turn)
            .add(housePlaces[i] as THREE.Vector3),
        ]
      : [],
  );

  // ---- What every look shares: how the cards are drawn
  const state = foliageState();
  const blades = foliageMaterial(bladeAtlas(), state, "blade", 0.7);
  const leafCards = foliageMaterial(leafCardAtlas(LEAF), state, "card");
  const needleCards = foliageMaterial(needleAtlas(), state, "card");
  const flowerCards = foliageMaterial(blossomAtlas(), state, "card", 0.5);
  const bark = barkTexture("bark");
  bark.repeat.set(1, 1);
  const firWood = new THREE.MeshStandardMaterial({
    color: 0xc8_b8_a8,
    map: bark,
    roughness: 0.9,
  });

  // The trees' wood stands on the hill and folds with it (shared by every look)
  const treePlaces = TREES.map((spot) => placeOn(spot.a, spot.r));
  const houseTop = Math.max(
    ...HOUSES.map(
      (spot, i) =>
        (housePlaces[i] as THREE.Vector3).y +
        (spot.tall + spot.deep * 0.6) * grow,
    ),
  );

  const lookParts = (id: VillageId): LookParts => {
    const look = LOOKS[id];
    const random = createRandom(seed + 10);
    const parts = new THREE.Group();
    const tileOf = (cell: Module) => tones[id][cell.index] as THREE.Color;

    // The houses: soft plaster, tiled roofs in this look's colours
    const houses = new THREE.Group();
    for (const [i, spot] of HOUSES.entries()) {
      const roof = look.roofs[i % look.roofs.length] as HouseLook["roof"];
      const house = softHouse({
        ...(houseSizes[i] as (typeof houseSizes)[number]),
        chimney: spot.chimney,
        look: {
          door: DOORS[i % DOORS.length] as number,
          roof,
          trim: 0xfa_f6_ee,
          wall: WALLS[i % WALLS.length] as string,
        },
      });
      const at = housePlaces[i] as THREE.Vector3;
      house.group.position.copy(at);
      house.group.rotation.y = spot.turn;
      houses.add(house.group);
    }

    // The trees: round ones and small firs from the kit, each on its own spot
    const cards: CardPose[] = [];
    const boughs: CardPose[] = [];
    const wood = new THREE.Group();
    for (const [i, spot] of TREES.entries()) {
      const at = treePlaces[i] as THREE.Vector3;
      const local = shiftedGrid(grid, at.x, at.z);
      const tall = spot.tall * grow;
      if (spot.fir) {
        const reach = 2.6 * big;
        const shape = coneShape({
          apex: 7 * tall,
          base: 1 * tall,
          reach,
          tiers: 4,
        });
        const crown = coneCrown({
          canopy: (cell) => cell.r < reach,
          grid: local,
          leaf: 2.5 * grow,
          rand: random,
          shape,
          sprays: 12,
          tileOf,
          tones: NEEDLES,
        });
        boughs.push(...placeCards(crown.boughs, at.x, at.y - 0.2, at.z));
        const trunk = new THREE.Mesh(
          trunkGeometry({ height: 1.6 * tall, radius: 0.32 * grow }),
          firWood,
        );
        trunk.position.set(at.x, at.y - 0.3, at.z);
        trunk.castShadow = true;
        wood.add(trunk);
      } else {
        const sprays = crownSprays(
          {
            axis: -Math.PI / 4,
            base: 1.7 * tall,
            open: 0.35,
            reach: [2.7 * big, 2.4 * big],
            tiers: 3,
            top: 6 * tall,
          },
          random,
        );
        cards.push(
          ...placeCards(
            sprayCrown({
              grid: local,
              leaf: 1.7 * grow,
              rand: random,
              sprays,
              sun: SIDE.sun,
              tileOf,
              tones: { lit: LEAVES, mix: 0.35, shade: LEAF_SHADE },
              view: SIDE.toward,
            }),
            at.x,
            at.y - 0.2,
            at.z,
          ),
        );
        const tree = crownWood({
          colour: 0xd8_c8_b8,
          limbGap: 1.6 * tall,
          radius: 0.42 * grow,
          rand: random,
          rings: 1,
          sprays,
        }).group;
        tree.position.set(at.x, at.y - 0.2, at.z);
        wood.add(tree);
      }
    }
    const crowns = new Foliage(
      cards,
      leafCards.material,
      leafCards.depth,
      random,
    );
    const firs = new Foliage(
      boughs,
      needleCards.material,
      needleCards.depth,
      random,
    );
    parts.add(crowns.mesh, firs.mesh);
    const sets = [crowns, firs];

    // Grass and flowers round the hill's foot and in the eyes
    const offHill = (cell: Module) => cell.r < hillRadius - 0.4 && !cell.eye;
    const meadow = darks.filter((cell) => !offHill(cell));
    const blooms = grassFlowers({
      cells: meadow,
      colours: [0xff_ff_ff, 0xff_e0_6a, 0xf6_c8_e0],
      grow,
      rand: random,
      tileOf,
    });
    const flowers = new Foliage(
      blooms,
      flowerCards.material,
      flowerCards.depth,
      random,
    );
    parts.add(flowers.mesh);
    sets.push(flowers);
    const tufts = grassHedge({
      blades,
      cells: meadow,
      colours: [0x7c_c8_3a, 0x6a_b8_30, 0x8e_d0_46, 0x5c_aa_2c],
      grow: grow * 0.55,
      inner: 0.5,
      rand: random,
    });
    if (tufts) parts.add(tufts);

    const marks = accentMarks({
      colours: look.flecks,
      dark,
      grid,
      into: parts,
      kind: (i) => (i % 3 === 0 ? "round" : "dot"),
      rand: random,
      share: 0.5,
      where: (cell) => canopy[cell.index] === true,
    });
    const pale = new THREE.Color(STONE[0]);
    // The houses and the trees' wood stand on the hill and fold with it
    houses.add(wood);
    body.add(houses);
    return {
      accents: marks.placed.length,
      group: parts,
      houses,
      sets,
      turn(k, t) {
        for (const set of sets) {
          set.mesh.visible = t < 0.995;
          set.turn(k);
        }
        if (tufts) {
          tufts.visible = k < 0.985;
          tufts.scale.y = Math.max(0.001, 1 - smoothStep(0.1, 0.9, k));
        }
        paleMarks(marks.materials, pale, base.stone.uStone.value);
      },
    };
  };

  // ---- A look is built when it is first shown, and kept
  const living = new THREE.Group();
  living.userData.keep = true;
  group.add(living);
  const built: Partial<Record<VillageId, LookParts>> = {};
  const lookOf = (id: VillageId): LookParts => {
    let parts = built[id];
    if (!parts) {
      parts = lookParts(id);
      living.add(parts.group);
      built[id] = parts;
    }
    return parts;
  };
  // ---- The air: smoke from the chimneys (built only with motion on)
  const effects: Ambience[] = [];
  if (motion) {
    for (const [i, top] of chimneys.entries()) {
      const smoke = risingAir({
        at: top,
        colour: 0xf4_f2_ee,
        count: 7,
        height: 7 * grow,
        opacity: 0.32 - i * 0.03,
        size: 2.6 * grow,
        speed: 0.7,
        width: 1.6 * grow,
      });
      effects.push(smoke);
      group.add(smoke.object);
    }
  }

  let current: VillageId = VILLAGE_IDS[0];
  let turned = 0;
  const onTurn = (t: number) => {
    turned = t;
    const curves = turnCurves(t, motion === true);
    base.turn(t, curves, MARGIN);
    setFoliageTurn(state, curves);
    lookOf(current).turn(curves.k, t);
    foldBody(body, curves.k);
  };
  group.userData.onTurn = onTurn;
  group.userData.applyOptions = (options: { colour: string }) => {
    current = (VILLAGE_IDS as readonly string[]).includes(options.colour)
      ? (options.colour as VillageId)
      : VILLAGE_IDS[0];
    const look = LOOKS[current];
    for (const id of VILLAGE_IDS) {
      const parts = id === current ? lookOf(id) : built[id];
      if (parts) {
        parts.group.visible = id === current;
        parts.houses.visible = id === current;
      }
    }
    state.uTip.value.setHex(0xe8_e8_6a);
    state.uTipMix.value = 0.5;
    base.paint(
      { bed: look.ground[1] as number, stone: STONE },
      (cell) => tones[current][cell.index] as THREE.Color,
    );
    group.userData.accentCount = lookOf(current).accents;
    onTurn(turned);
  };
  if (motion) {
    group.userData.onFrame = (time: number) => {
      state.uTime.value = time;
    };
    group.userData.effects = effects;
  }

  frameHero(group, {
    footprint: (t) => tile * base.widthAt(t, MARGIN),
    half,
    tallest: houseTop,
    tile,
  });
  /** For checks: each look's cards, built on demand */
  group.userData.pieceSets = (id: VillageId): PlacedSet[] => lookOf(id).sets;
  group.userData.applyOptions({ colour: choice?.colour ?? VILLAGE_IDS[0] });
  return group;
}

/** The scene: calm light and one soft shadow, chimney smoke, a quick soft turn. */
export const village: SceneDefinition = {
  id: "village",
  limits: { maxW: 1, maxH: 1 },
  angled: ORGANIC_VIEW,
  ...ORGANIC_LIGHT,
  hero: ORGANIC_HERO,
  build: buildVillage,
};
