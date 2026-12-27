import * as THREE from "three";
import { createRandom } from "../random";
import {
  type AirKind,
  type Ambience,
  accentMarks,
  airBox,
  airPreset,
  barkTexture,
  bladeAtlas,
  blossomAtlas,
  coneCrown,
  coneShape,
  createButterflies,
  crownSprays,
  crownWood,
  eyeWreaths,
  Foliage,
  fallenLeaves,
  foliageMaterial,
  foliageState,
  frameHero,
  GIFT_PAPERS,
  garlandPath,
  giftBox,
  grassFlowers,
  grassHedge,
  knitBand,
  type LeafPaint,
  leafCardAtlas,
  lightsTwinkle,
  type Module,
  moduleGrid,
  needleAtlas,
  ORGANIC_BACK_HERO,
  ORGANIC_HERO,
  ORGANIC_LIGHT,
  ORGANIC_VIEW,
  organicBase,
  organicSide,
  ornamentGeometries,
  paleMarks,
  setFoliageTurn,
  shadeDisc,
  smoothStep,
  snowAtlas,
  sprayCrown,
  starGeometry,
  starGlow,
  type TileFamilies,
  tileTone,
  trunkGeometry,
  turnCurves,
  underCrown,
} from "./organic-kit";
import { QUIET } from "./tile";
import type { BuildContext, SceneDefinition } from "./types";

/**
 * One tree through the year. Seen from straight above it is a plain code:
 * the dark modules under the crown in the crown's colour, the rest in the
 * ground's, each a natural tone of its family; the light modules cream. At
 * an angle the tiles pale to paving and a tree stands on them: a crown of
 * large single leaves in broad tiers of sprays (blossom in spring), each
 * card risen from its own module, on a ringed trunk, with grass along the
 * edges and in the finder eyes. Summer is green on a pale trunk, autumn
 * turns and it rains, and winter is a fir with ornaments, lights and snow.
 * The colour choice is the season.
 *
 * Everything but the looks and the fir's decorations comes from
 * organic-kit.ts; the organic scene guide shows how to make another scene
 * the same way.
 */

export const SEASON_IDS = ["spring", "summer", "autumn", "winter"] as const;
export type SeasonId = (typeof SEASON_IDS)[number];

/** A season's look: the code's tile families (from above) and the tree's colours (at an angle). */
interface Look extends TileFamilies {
  /** What drifts in the air at an angle */
  air: readonly AirKind[];
  /** The round tree's bark, and its ring bands per bark repeat (`crownWood`) */
  bark?: "bark" | "birch" | "cherry";
  rings?: number;
  /** The crown's lit cards' tones, lightest first */
  crown: readonly number[];
  /** What the crown's shaded cards tend to: its colour in shadow, not grey */
  deep: number;
  /** How far the crown's tones mix across its lit and shaded sides */
  mix: number;
  /** What lies on the paving near the trunk at an angle */
  fallen: readonly number[];
  /** The crown's single leaves (the round tree's; winter's fir has needles) */
  leaf?: LeafPaint;
  /** Their size in modules on a 29-module code (larger reads bolder, smaller airier) */
  leafSize?: number;
  /** How tall the grass stands against the other seasons' (1 by default) */
  grassHeight?: number;
  /** The accent marks' colours on a few of the crown's tiles, seen from above */
  flecks: readonly number[];
  /** Small flowers standing in the grass (none in the cold seasons) */
  flowers?: readonly number[];
  grass: readonly number[];
  /** The tint the grass's tips take, and how much of it */
  tip: number;
  tipMix: number;
  /** The paving at an angle: two close stone tones */
  stone: readonly [number, number];
  trunk: number;
}

const LOOKS: Record<SeasonId, Look> = {
  spring: {
    air: ["petals"],
    bark: "cherry",
    canopy: [0xb3_2a_62, 0xa8_24_58, 0xc0_36_6e, 0x9c_20_50],
    ground: [0x2c_7a_34, 0x24_6c_2e, 0x35_86_3a, 0x1f_62_30],
    eye: 0x1d_5c_2c,
    flecks: [0xe0_5a_8c],
    stone: [0xcf_c7_b5, 0xc0_b7_a3],
    // An even, soft pink: leaves pink to pale, never deep pink to white
    crown: [0xff_ff_ff, 0xff_f8_fa, 0xfd_f0_f4, 0xf8_e6_ee],
    deep: 0xb2_a0_a8,
    leaf: { dots: "#fff4c8", heart: "#f4c4d8", shape: "maple", tip: "#fce4ee" },
    leafSize: 2.7,
    mix: 0.28,
    flowers: [0xff_ff_ff, 0xff_ee_9c, 0xff_d6_e4],
    grass: [0x7c_d0_34, 0x9c_dc_4e, 0x6a_c4_2a, 0xb0_e2_5c],
    grassHeight: 0.8,
    tip: 0xf0_a4_bc,
    tipMix: 0.6,
    fallen: [0xff_f4_f8, 0xff_e8_f0, 0xfb_d8_e6],
    trunk: 0xff_ff_ff,
  },
  summer: {
    air: ["seeds"],
    bark: "birch",
    canopy: [0x1e_6e_3c, 0x25_7a_40, 0x18_62_38, 0x2c_84_48],
    ground: [0x4a_7a_1e, 0x56_86_22, 0x40_70_1c, 0x60_8c_2a],
    eye: 0x3a_66_1a,
    flecks: [0x7a_b0_30],
    stone: [0xcf_c7_b5, 0xc0_b7_a3],
    crown: [0xa6_d8_5a, 0x86_c4_4a, 0x64_ac_40, 0x4a_94_38],
    deep: 0x2e_62_58,
    leaf: { heart: "#a8c49a", shape: "oval", tip: "#f6ffe4", vein: "#f2ffd8" },
    leafSize: 2.3,
    mix: 0.4,
    flowers: [0xff_ff_ff, 0xff_e0_6a, 0xf6_f0_ff],
    grass: [0x6c_c0_30, 0x58_ae_2a, 0x86_d0_3e, 0x4a_9c_28],
    tip: 0xe8_e8_6a,
    tipMix: 0.55,
    fallen: [0xc4_dc_96, 0xb0_d0_80],
    trunk: 0xff_ff_ff,
  },
  autumn: {
    air: ["rain", "leaves"],
    bark: "bark",
    rings: 2,
    canopy: [0xc2_5a_12, 0xb0_48_10, 0xcc_70_14, 0xa2_3a_14],
    ground: [0x8a_6a_1c, 0x7c_5e_18, 0x96_74_22, 0x70_54_18],
    eye: 0x6a_50_16,
    flecks: [0xd8_78_10, 0xc8_30_18],
    stone: [0xcc_c2_ac, 0xbd_b1_98],
    crown: [0xff_d8_5a, 0xff_b8_3a, 0xfa_90_2c, 0xe8_62_24],
    deep: 0x9a_40_22,
    leaf: { heart: "#e89870", shape: "oak", tip: "#fff4cc", vein: "#ffe8b8" },
    leafSize: 2.5,
    mix: 0.5,
    grass: [0xd8_b0_48, 0xc0_94_38, 0xe6_c8_6a, 0xa8_8a_3a],
    tip: 0xe0_6a_24,
    tipMix: 0.6,
    fallen: [0xf0_8a_1c, 0xe2_5a_1a, 0xf6_b8_2c, 0xc8_3a_1c],
    trunk: 0xd8_c8_b8,
  },
  winter: {
    air: ["snow"],
    canopy: [0x16_5a_3a, 0x1c_66_40, 0x12_50_36, 0x20_6e_48],
    ground: [0x1a_52_4c, 0x16_4a_46, 0x20_5c_54, 0x14_44_40],
    eye: 0x12_42_3c,
    flecks: [0xc8_20_28, 0xc8_7a_10, 0x28_58_c0],
    stone: [0xd6_dc_e4, 0xc4_cd_d8],
    crown: [0x3c_86_4e, 0x2a_6e_42, 0x24_62_52, 0x1f_5a_38],
    deep: 0x10_38_28,
    mix: 0.7,
    grass: [],
    tip: 0xff_ff_ff,
    tipMix: 0,
    fallen: [],
    trunk: 0xc8_b8_a8,
  },
};

const pick = <T>(list: readonly T[], rand: () => number) =>
  list[Math.floor(rand() * list.length)] as T;

const tmpColour = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

/** What one season puts on the tile. */
interface SeasonParts {
  /** How many marks it lays on dark modules (the accents) */
  accents: number;
  /** What `turn` moves: crowns' cards */
  foliage: Foliage[];
  group: THREE.Group;
  /** Called with the turn: `k` is how far the tree has come down (0 to 1) */
  turn: (k: number, t: number) => void;
}

/**
 * The broadleaf crown, in half widths of the code: its underside and top,
 * its half width along the view's left to right and across it.
 */
const CROWN = { across: 0.84, along: 1.02, base: 1, top: 2.25 };
/** The fir, in half widths of the code (its skirt) and in its skirt's radius (its lowest rim and its tip). */
const FIR = { apex: 2.2, base: 0.3, reach: 0.96 };
/** Seen from the code's far side, all three finder eyes in front (the stage's `hero.back`). */
const BACK = false;
/** Which way the angled view looks: towards its camera, the sun, the near corner. */
const SIDE = organicSide(BACK);
/** The knitted band on winter's slab, in modules across. */
const KNIT = 1.5;

export function buildSeasons({
  choice,
  dark,
  motion,
  rand,
  size,
}: BuildContext): THREE.Group {
  const half = size / 2;
  // The floor round the code: its quiet zone and a narrow margin (no frame band)
  const tile = half + QUIET + 2;
  const group = new THREE.Group();
  const grid = moduleGrid(dark);
  const { cells, darks } = grid;
  const reach = half * 0.86;
  const grow = (size / 29) ** 0.42;
  const seed = Math.floor(rand() * 1_000_000);
  // The broadleaf crown: wide along the view's left to right (where the
  // code's diagonal gives it room), high on its trunk, in tiers of sprays
  const sprays = crownSprays(
    {
      axis: -Math.PI / 4,
      base: half * CROWN.base,
      reach: [half * CROWN.along, half * CROWN.across],
      tiers: size > 40 ? 5 : 4,
      top: half * CROWN.top,
    },
    createRandom(seed + 1),
  );
  /** A season's leaves: large, and as large against the crown on a long link */
  const leafSizeOf = (look: Look) =>
    (look.leafSize ?? 2.4) * (size / 29) ** 0.85;
  const top = Math.max(...sprays.map((s) => s.y + s.up));
  // The fir: a skirt nearly as wide as the code, about as wide as it is
  // tall to its star
  const firReach = half * FIR.reach;
  const canopyOf = (id: SeasonId, cell: Module) =>
    !cell.eye &&
    (id === "winter"
      ? cell.r < firReach
      : underCrown(sprays, cell.cx, cell.cz));

  // ---- The base, and each season's tiles as the code faces you
  const base = organicBase({ grid, tile });
  group.add(...base.objects);
  /** How far the slab reaches past the code at an angle, by season (winter keeps a knitted band) */
  const marginOf = (id: SeasonId) => (id === "winter" ? KNIT + 0.35 : 0.14);
  const canopy = {} as Record<SeasonId, boolean[]>;
  const tones = {} as Record<SeasonId, THREE.Color[]>;
  for (const id of SEASON_IDS) {
    canopy[id] = cells.map((cell) => canopyOf(id, cell));
    tones[id] = cells.map((cell) =>
      tileTone(
        LOOKS[id],
        cell,
        canopy[id][cell.index] === true,
        seed % 97,
        new THREE.Color(),
      ),
    );
  }
  const shade = shadeDisc({ reach });
  group.add(shade.mesh);

  // ---- What every season shares: how foliage is drawn
  const state = foliageState();
  const blades = foliageMaterial(bladeAtlas(), state, "blade", 0.7);
  let flowerCards: ReturnType<typeof foliageMaterial> | null = null;

  /** Spring, summer and autumn: the round tree. */
  const roundSeason = (id: SeasonId, order: number): SeasonParts => {
    const look = LOOKS[id];
    const leafSize = leafSizeOf(look);
    const random = createRandom(seed + 10 + order);
    const parts = new THREE.Group();
    const tileOf = (cell: Module) => tones[id][cell.index] as THREE.Color;
    const underTree = (cell: Module) => canopy[id][cell.index] === true;
    const leaves = leafCardAtlas(look.leaf as LeafPaint);
    const cards = foliageMaterial(leaves, state, "card");
    // Each part takes its turn of `random` in this order (the crown's
    // cards, the flowers, then their sway), so a code always grows alike
    const crownCards = sprayCrown({
      grid,
      leaf: leafSize,
      rand: random,
      sprays,
      tileOf,
      sun: SIDE.sun,
      tones: { lit: look.crown, mix: look.mix, shade: look.deep },
      view: SIDE.toward,
    });
    const blooms = look.flowers
      ? grassFlowers({
          cells: darks,
          colours: look.flowers,
          grow,
          rand: random,
          skip: underTree,
          tileOf,
        })
      : [];
    const crown = new Foliage(crownCards, cards.material, cards.depth, random);
    parts.add(crown.mesh);
    const sets = [crown];
    if (blooms.length > 0) {
      flowerCards ??= foliageMaterial(blossomAtlas(), state, "card", 0.5);
      const flowers = new Foliage(
        blooms,
        flowerCards.material,
        flowerCards.depth,
        random,
      );
      parts.add(flowers.mesh);
      sets.push(flowers);
    }
    const wood = crownWood({
      bark: look.bark,
      colour: look.trunk,
      limbGap: half * 0.3,
      radius: Math.max(0.85, size * 0.036),
      rand: random,
      rings: look.rings,
      sprays,
    }).group;
    parts.add(wood);
    const tufts = grassHedge({
      blades,
      cells: darks,
      colours: look.grass,
      grow: grow * (look.grassHeight ?? 1),
      rand: random,
      skip: underTree,
    });
    if (tufts) parts.add(tufts);
    const lying =
      look.fallen.length > 0
        ? fallenLeaves({
            atlas: leaves,
            colours: look.fallen,
            count: Math.round(size * 1.8),
            rand: random,
            reach: reach * 0.8,
            size: leafSize * 0.62,
          })
        : null;
    if (lying) parts.add(lying.mesh);
    const marks = accentMarks({
      colours: look.flecks,
      dark,
      grid,
      into: parts,
      kind: () => (id === "spring" ? "blossom" : "leaf"),
      rand: random,
      share: 0.5,
      where: underTree,
    });
    // At an angle the marks lie pale on the paving, like fallen petals or leaves
    const pale = new THREE.Color(look.fallen[0] ?? look.stone[0]).lerp(
      new THREE.Color(look.stone[0]),
      0.35,
    );

    return {
      accents: marks.placed.length,
      foliage: sets,
      group: parts,
      turn(k, t) {
        const standing = k < 0.985;
        for (const set of sets) {
          set.mesh.visible = t < 0.995;
          set.turn(k);
        }
        wood.visible = k < 0.7;
        wood.scale.y = Math.max(0.001, 1 - smoothStep(0, 0.7, k));
        if (tufts) {
          tufts.visible = standing;
          tufts.scale.y = Math.max(0.001, 1 - smoothStep(0.1, 0.9, k));
        }
        lying?.gone(smoothStep(0.25, 0.8, t));
        paleMarks(marks.materials, pale, base.stone.uStone.value);
      },
    };
  };

  // ---- Winter: the fir, its ornaments and lights, wreaths and wrapped boxes
  // Its marks and lights are placed now: the air needs the lights' places
  const winterRandom = createRandom(seed + 20);
  const winterParts = new THREE.Group();
  const firShape = coneShape({
    apex: firReach * FIR.apex,
    base: firReach * FIR.base,
    reach: firReach,
    tiers: size > 40 ? 7 : 6,
  });
  const winterMarks = accentMarks({
    colours: LOOKS.winter.flecks,
    dark,
    grid,
    into: winterParts,
    kind: (i) => (i % 5 < 2 ? "round" : "dot"),
    rand: winterRandom,
    share: 0.8,
    where: (cell) => canopy.winter[cell.index] === true,
  });
  /** Over a module, on the fir's skin */
  const onFir = (cell: Module) =>
    new THREE.Vector3(cell.cx, firShape.skin(cell.r).y + 0.5, cell.cz);
  const garland = garlandPath(firShape, size > 40 ? 8 : 6.5);
  const lightsFrom = [
    ...garland.filter((_, i) => i % 2 === 0),
    ...winterMarks.placed
      .filter((m) => m.kind === "dot")
      .map((m) => onFir(m.cell)),
  ];
  const starAt = firShape.apex + grow * 1.7;
  const knit = knitBand({
    colours: ["#c8202e", "#13703f"],
    from: (half + marginOf("winter")) / tile,
    tile,
    width: KNIT,
  });
  knit.group.visible = false;
  base.slab.add(knit.group);

  const winterSeason = (
    lights: ReturnType<typeof lightsTwinkle> | null,
    glow: ReturnType<typeof starGlow> | null,
  ): SeasonParts => {
    const look = LOOKS.winter;
    const random = winterRandom;
    const parts = winterParts;
    const marks = winterMarks;
    const tileOf = (cell: Module) => tones.winter[cell.index] as THREE.Color;
    const boughCards = foliageMaterial(needleAtlas(), state, "card");
    const snowCards = foliageMaterial(snowAtlas(), state, "card", 0.5);
    const fir = coneCrown({
      canopy: (cell) => canopy.winter[cell.index] === true,
      grid,
      leaf: grow * 3.2,
      rand: random,
      shape: firShape,
      snowShare: 0.2,
      tileOf,
      tones: look.crown,
    });
    fir.boughs.push(
      ...eyeWreaths({ grid, grow, rand: random, tileOf, tones: look.crown }),
    );
    const boughs = new Foliage(
      fir.boughs,
      boughCards.material,
      boughCards.depth,
      random,
    );
    const snow = new Foliage(
      fir.snow,
      snowCards.material,
      snowCards.depth,
      random,
    );
    parts.add(boughs.mesh, snow.mesh);

    // The trunk under the lowest tier
    const wood = new THREE.Group();
    const bark = barkTexture("bark");
    bark.repeat.set(2, 1);
    const trunk = new THREE.Mesh(
      trunkGeometry({
        height: firShape.base + firReach * 0.6,
        radius: Math.max(0.7, size * 0.03),
      }),
      new THREE.MeshStandardMaterial({
        color: look.trunk,
        map: bark,
        roughness: 0.9,
      }),
    );
    trunk.castShadow = true;
    wood.add(trunk);

    // Wrapped boxes: one in each eye, several sizes out in front of the
    // skirt where the view sees them (the front of the slab is the code's
    // free corner), as large against the code on a long link as on a short one
    const boxScale = (size / 29) ** 0.8;
    const boxes = new THREE.Group();
    for (const [i, eye] of grid.eyes.entries()) {
      const [paper, ribbon] = GIFT_PAPERS[i % GIFT_PAPERS.length] as readonly [
        number,
        number,
      ];
      const box = giftBox(3.3 * boxScale, 2.7 * boxScale, paper, ribbon);
      box.position.set(eye.x + 3.5 - half, 0.02, eye.y + 3.5 - half);
      box.rotation.y = 0.2 + i * 0.5;
      boxes.add(box);
    }
    for (let i = 0; i < 7; i++) {
      const a = SIDE.front + (i / 6 - 0.5) * 2 + (random() - 0.5) * 0.12;
      const d = firReach * (0.84 + (i % 3) * 0.1 + random() * 0.04);
      const [paper, ribbon] = GIFT_PAPERS[
        (i + 1) % GIFT_PAPERS.length
      ] as readonly [number, number];
      const w = boxScale * (1.3 + ((i * 2) % 5) * 0.32 + random() * 0.3);
      const box = giftBox(w, w * (0.6 + random() * 0.4), paper, ribbon);
      box.position.set(Math.cos(a) * d, 0.02, Math.sin(a) * d);
      box.rotation.y = random() * Math.PI;
      boxes.add(box);
    }
    parts.add(wood, boxes);

    // A star on the tip (it folds away with the tree)
    const star = new THREE.Mesh(
      starGeometry(),
      new THREE.MeshStandardMaterial({
        color: 0xff_d2_4a,
        emissive: 0xc8_86_10,
        roughness: 0.35,
      }),
    );
    star.position.y = starAt;
    star.rotation.y = SIDE.yaw;
    star.scale.setScalar(grow * 2.3);
    star.castShadow = true;
    wood.add(star);

    // Ornaments on the boughs over their own modules (the round marks), by
    // colour, in three shapes taking turns
    const shapes = ornamentGeometries();
    const balls = look.flecks.flatMap((hex, colour) => {
      const mine = marks.placed.filter(
        (m) => m.kind === "round" && m.colour === colour,
      );
      const material = new THREE.MeshStandardMaterial({
        color: hex,
        metalness: 0.45,
        roughness: 0.16,
      });
      return shapes.map((geometry, shape) => {
        const own = mine.filter((_, i) => i % shapes.length === shape);
        const mesh = new THREE.InstancedMesh(
          geometry,
          material,
          Math.max(1, own.length),
        );
        mesh.count = own.length;
        mesh.castShadow = true;
        mesh.frustumCulled = false;
        parts.add(mesh);
        return { mesh, mine: own, turn: own.map(() => random() * Math.PI * 2) };
      });
    });

    // More ornaments, seen only at an angle: each hangs on the tier over its
    // own dark module and shrinks away as the tree comes down, so the code
    // seen from above has only the marks above
    const taken = new Set(marks.placed.map((m) => m.cell.index));
    const hung = darks.filter(
      (cell) =>
        canopy.winter[cell.index] &&
        !taken.has(cell.index) &&
        cell.r > firReach * 0.12 &&
        // As many to the tree's area on a long link as on a short one
        random() < 0.2 * (29 / size) ** 1.25,
    );
    const hangColours = [
      0xc8_20_28, 0xd8_a0_20, 0x28_58_c0, 0x8a_3c_b8, 0x1a_a0_90, 0xe0_4a_8a,
    ];
    const hanging = shapes.map((geometry, shape) => {
      const own = hung.filter((_, i) => i % shapes.length === shape);
      const mesh = new THREE.InstancedMesh(
        geometry,
        new THREE.MeshStandardMaterial({ metalness: 0.45, roughness: 0.18 }),
        Math.max(1, own.length),
      );
      mesh.count = own.length;
      for (const [i] of own.entries()) {
        mesh.setColorAt(i, tmpColour.setHex(pick(hangColours, random)));
      }
      mesh.frustumCulled = false;
      parts.add(mesh);
      return {
        mesh,
        own,
        size: own.map(() => (size / 29) ** 0.8 * (0.62 + 0.3 * random())),
        turn: own.map(() => random() * Math.PI * 2),
      };
    });

    // The garland's wire: a thin line winding down the tree under its lights
    wood.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(garland.map((g) => g.clone())),
          garland.length * 2,
          0.04 * grow,
          4,
        ),
        new THREE.MeshStandardMaterial({ color: 0xd9_b8_5c, roughness: 0.5 }),
      ),
    );

    const matrix = new THREE.Matrix4();
    const p = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const home = new THREE.Vector3();
    return {
      accents: marks.placed.length,
      foliage: [boughs, snow],
      group: parts,
      turn(k, t) {
        const standing = k < 0.985;
        for (const set of [boughs, snow]) {
          set.mesh.visible = t < 0.995;
          set.turn(k);
        }
        for (const part of [wood, boxes]) {
          part.visible = standing;
          part.scale.y = Math.max(0.001, 1 - k);
        }
        const big = grow * 0.9;
        for (const { mesh, mine, turn } of balls) {
          mesh.visible = t < 0.995;
          for (const [i, m] of mine.entries()) {
            p.copy(onFir(m.cell)).lerp(home.set(m.cell.cx, 0.05, m.cell.cz), k);
            const radius = big + (0.43 - big) * k;
            // Flat as a disc by the time it lies on its module
            s.set(radius, radius * Math.max(0.02, 1 - k), radius);
            q.setFromAxisAngle(UP, turn[i] as number);
            mesh.setMatrixAt(i, matrix.compose(p, q, s));
          }
          mesh.instanceMatrix.needsUpdate = true;
        }
        const shrink = 1 - smoothStep(0.15, 0.7, k);
        for (const { mesh, own, size: sizes, turn } of hanging) {
          mesh.visible = shrink > 0.01;
          for (const [i, cell] of own.entries()) {
            p.copy(onFir(cell)).lerp(home.set(cell.cx, 0.05, cell.cz), k);
            s.setScalar(Math.max(0.001, (sizes[i] as number) * shrink));
            q.setFromAxisAngle(UP, turn[i] as number);
            mesh.setMatrixAt(i, matrix.compose(p, q, s));
          }
          mesh.instanceMatrix.needsUpdate = true;
        }
        // The marks under the tree pale with the paving at an angle
        paleMarks(
          marks.materials,
          base.stone.uStoneA.value,
          base.stone.uStone.value,
        );
        knit.turn(t);
        // The lights come down with the tree (the stage fades them as it turns)
        lights?.move((i, out) => {
          out.copy(lightsFrom[i] as THREE.Vector3);
          out.y *= 1 - k;
          return out;
        });
        glow?.move((_, out) => out.set(0, starAt * (1 - k), 0));
      },
    };
  };

  // ---- The air, every season's made now (the stage takes its list once)
  const air: Partial<Record<SeasonId, Ambience[]>> = {};
  let lights: ReturnType<typeof lightsTwinkle> | null = null;
  let glow: ReturnType<typeof starGlow> | null = null;
  let butterflies: ReturnType<typeof createButterflies> | null = null;
  const tallest = Math.max(top, firShape.apex);
  if (motion) {
    const box = airBox(half, tallest);
    for (const id of SEASON_IDS) {
      air[id] = LOOKS[id].air.flatMap((kind) =>
        airPreset(kind, { box, grow, size }),
      );
    }
    glow = starGlow(new THREE.Vector3(0, starAt, 0), grow);
    lights = lightsTwinkle(lightsFrom, grow);
    air.winter?.push(glow, lights);
    for (const list of Object.values(air)) {
      for (const effect of list) group.add(effect.object);
    }
    butterflies = createButterflies(reach, top * 0.9, grow);
    group.add(butterflies.group);
  }

  // ---- A season is built when it is first shown, and kept
  // The stage merges what a build returns into new meshes and keeps only
  // marked parts as they are: a season built later goes into this kept group
  const living = new THREE.Group();
  living.userData.keep = true;
  group.add(living);
  const built: Partial<Record<SeasonId, SeasonParts>> = {};
  const seasonOf = (id: SeasonId): SeasonParts => {
    let parts = built[id];
    if (!parts) {
      parts =
        id === "winter"
          ? winterSeason(lights, glow)
          : roundSeason(id, SEASON_IDS.indexOf(id));
      living.add(parts.group);
      built[id] = parts;
    }
    return parts;
  };

  let season: SeasonId = "spring";
  let turned = 0;
  const onTurn = (t: number) => {
    turned = t;
    const parts = seasonOf(season);
    // The tree comes down onto the code; the paving takes its colour back
    const curves = turnCurves(t, motion === true);
    base.turn(t, curves, marginOf(season));
    setFoliageTurn(state, curves);
    parts.turn(curves.k, t);
    shade.set(curves.shade);
    if (butterflies) {
      butterflies.group.visible = season === "summer" && t < 0.5;
      butterflies.group.scale.setScalar(
        Math.max(0.001, 1 - smoothStep(0.05, 0.45, t)),
      );
    }
  };
  group.userData.onTurn = onTurn;
  group.userData.applyOptions = (options: { colour: string }) => {
    season = (SEASON_IDS as readonly string[]).includes(options.colour)
      ? (options.colour as SeasonId)
      : "spring";
    const look = LOOKS[season];
    state.uTip.value.setHex(look.tip);
    state.uTipMix.value = look.tipMix;
    for (const id of SEASON_IDS) {
      const parts = id === season ? seasonOf(id) : built[id];
      if (parts) parts.group.visible = id === season;
      for (const effect of air[id] ?? []) effect.setActive(id === season);
    }
    base.paint(
      { bed: look.ground[1] as number, stone: look.stone },
      (cell) => tones[season][cell.index] as THREE.Color,
    );
    knit.group.visible = season === "winter";
    group.userData.accentCount = seasonOf(season).accents;
    onTurn(turned);
  };
  if (motion) {
    group.userData.onFrame = (time: number) => {
      state.uTime.value = time;
      if (season === "summer") butterflies?.frame(time);
    };
    group.userData.effects = Object.values(air).flat();
  }

  frameHero(group, {
    footprint: (t) => tile * base.widthAt(t, marginOf(season)),
    half,
    tallest,
    tile,
  });
  /** For checks: each season's cards, built on demand */
  group.userData.seasonFoliage = (id: SeasonId) => seasonOf(id).foliage;
  group.userData.applyOptions({ colour: choice?.colour ?? "spring" });
  return group;
}

/** The scene: calm light and one soft shadow, its own weather, a quick soft turn. */
export const seasons: SceneDefinition = {
  id: "seasons",
  limits: { maxW: 1, maxH: 1 },
  angled: ORGANIC_VIEW,
  ...ORGANIC_LIGHT,
  hero: BACK ? ORGANIC_BACK_HERO : ORGANIC_HERO,
  build: buildSeasons,
};
