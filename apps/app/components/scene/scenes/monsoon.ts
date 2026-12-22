import * as THREE from "three";
import { createRandom } from "../random";
import {
  accentMarks,
  type CardPose,
  createDrift,
  crownSprays,
  crownWood,
  Foliage,
  foliageMaterial,
  grassHedge,
  type LeafPaint,
  leafCardAtlas,
  type Module,
  paleMarks,
  sprayCrown,
  underCrown,
} from "./organic-kit";
import {
  type BananaStem,
  bananaClump,
  fold,
  joinedWood,
  type PlantLook,
  type PuddleSpot,
  paperBoat,
  plantScene,
  puddles,
  shrinkAway,
  turnGrass,
  turnSets,
} from "./organic-plants-kit";
import { fadeBody, placeCards, shiftedGrid } from "./organic-solids";

/**
 * Monsoon: a rain tree and banana plants in the rain. From straight above
 * it is a plain code: the dark modules under the crown in its deep wet
 * green, the rest in the wet ground's tone; the light modules cream. At an
 * angle the tiles pale to wet stone and the tree stands on them: a broad,
 * low, umbrella-like crown of small dark leaves on a dark trunk, a clump of
 * banana plants under its open side, lush grass, puddles on the paving
 * with a paper boat on one. With motion on, rain falls, rings spread on
 * the puddles and a low mist drifts by.
 */

interface RainLook extends PlantLook {
  bark: number;
  /** The crown's leaves, lightest first */
  crown: readonly number[];
  deep: number;
  leaf: LeafPaint;
  mist: number;
  mix: number;
  puddle: number;
}

const LOOKS: Record<string, RainLook> = {
  rain: {
    air: ["rain"],
    bark: 0x6a_5a_4c,
    canopy: [0x1a_52_36, 0x1e_5a_3a, 0x17_4a_30, 0x1c_56_38],
    crown: [0x74_c4_4c, 0x52_a6_3c, 0x3c_8a_34, 0x2a_6e_2c],
    deep: 0x14_38_26,
    eye: 0x16_30_28,
    flecks: [0xe8_e8_a0, 0x9a_d0_70],
    grass: [0x4e_9a_2e, 0x3e_8a_26, 0x5a_ac_36, 0x34_7a_22],
    ground: [0x1e_40_48, 0x22_46_4e, 0x1a_3a_42, 0x20_44_50],
    grassHeight: 1.15,
    leaf: { heart: "#557f48", shape: "oval", tip: "#e2f4cc", vein: "#d8ecc4" },
    mist: 0xdc_e6_ea,
    mix: 0.5,
    pale: 0xd0_dc_d0,
    puddle: 0x8e_a8_ba,
    stone: [0xbc_c0_ba, 0xac_b2_ac],
    tip: 0xa8_d0_70,
    tipMix: 0.3,
  },
  emerald: {
    air: ["rain"],
    bark: 0x5e_4e_42,
    canopy: [0x0e_5a_3e, 0x12_62_44, 0x0c_52_38, 0x10_5e_40],
    crown: [0xa6_ea_74, 0x78_d4_5a, 0x4e_b8_4c, 0x30_9a_44],
    deep: 0x14_5c_3a,
    eye: 0x0e_34_26,
    flecks: [0xf0_e8_8a, 0xa8_e0_8a],
    grass: [0x6a_c4_40, 0x56_b2_36, 0x7c_d2_4a, 0x46_9e_30],
    ground: [0x14_46_3a, 0x18_4e_40, 0x12_40_36, 0x16_4a_3c],
    grassHeight: 1.15,
    leaf: { heart: "#4e8656", shape: "oval", tip: "#def6d4", vein: "#d4eec8" },
    mist: 0xd8_ea_e2,
    mix: 0.45,
    pale: 0xcc_e0_cc,
    puddle: 0x86_ac_b0,
    stone: [0xba_c2_b8, 0xaa_b4_aa],
    tip: 0xb0_e0_78,
    tipMix: 0.3,
  },
  slate: {
    air: ["rain"],
    bark: 0x4e_48_44,
    canopy: [0x22_4a_34, 0x26_52_38, 0x1e_44_30, 0x24_4e_36],
    crown: [0x88_b4_5c, 0x66_98_48, 0x4c_7e_3e, 0x38_66_36],
    deep: 0x1c_34_2e,
    eye: 0x1e_2a_36,
    flecks: [0xe0_e4_b0, 0x9a_b8_d0],
    grass: [0x5a_90_3a, 0x4a_80_32, 0x66_a0_42, 0x3e_70_2c],
    ground: [0x2a_3a_4a, 0x2e_40_52, 0x26_36_44, 0x2c_3e_4e],
    grassHeight: 1.1,
    leaf: { heart: "#5e7a52", shape: "oval", tip: "#e4eed4", vein: "#dae6c8" },
    mist: 0xd6_de_e6,
    mix: 0.45,
    pale: 0xd0_d6_dc,
    puddle: 0x90_a2_b8,
    stone: [0xb6_ba_be, 0xa6_ac_b2],
    tip: 0xb4_c8_80,
    tipMix: 0.3,
  },
};

/** The view's left to right on the floor */
const AXIS = -Math.PI / 4;

/** The tree's trunk, in half widths of the code (a little back of the middle) */
const TREE = { x: 0.06, z: -0.3 };

/** The puddles, in half widths of the code, mostly towards the front */
const PUDDLES: readonly PuddleSpot[] = [
  { radius: 0.17, x: 0.42, z: 0.36 },
  { radius: 0.12, stretch: 1.5, x: 0.04, z: 0.52 },
  { radius: 0.11, x: 0.6, z: -0.04 },
  { radius: 0.09, x: -0.26, z: 0.18 },
];

export const monsoon = plantScene<RainLook>({
  id: "monsoon",
  looks: LOOKS,
  setup: ({ grid, grow, half, motion, seed, size }) => {
    const tree = { x: TREE.x * half, z: TREE.z * half };
    const sprays = crownSprays(
      {
        axis: AXIS,
        base: half * 0.6,
        open: 0.45,
        reach: [half * 0.95, half * 0.8],
        tiers: 4,
        top: half * 1.12,
      },
      createRandom(seed + 1),
    );
    const under = (cell: Module) =>
      underCrown(sprays, cell.cx - tree.x, cell.cz - tree.z);
    const tallest = Math.max(...sprays.map((s) => s.y + s.up));

    // Banana plants in the eye on the view's left, under the crown's open side
    const middles = grid.eyes.map(
      (eye) => new THREE.Vector3(eye.x + 3.5 - half, 0, eye.y + 3.5 - half),
    );
    const left = middles.reduce((a, b) => (b.z - b.x > a.z - a.x ? b : a));
    const plants: BananaStem[] = [
      { tall: half * 0.62, turn: 0.6, x: left.x + 0.8, z: left.z - 0.8 },
      { tall: half * 0.4, turn: 2.2, x: left.x + 2.8, z: left.z + 0.9 },
    ];
    const clump = bananaClump({
      dry: 0x9a_8a_52,
      leaf: 0x4e_9a_36,
      plants,
      rand: createRandom(seed + 3),
      stem: 0x7a_9a_44,
    });

    const spots = PUDDLES.map((spot) => ({
      radius: spot.radius * half,
      stretch: spot.stretch,
      x: spot.x * half,
      z: spot.z * half,
    }));
    const wet = (cell: Module) =>
      spots.some(
        (spot) =>
          Math.hypot(cell.cx - spot.x, cell.cz - spot.z) < spot.radius * 1.2,
      );
    const boatAt = spots[0] as PuddleSpot;

    return {
      air: (look, box) => [
        createDrift({
          ...box,
          bottom: 0,
          colours: [look.mist],
          count: 12,
          fall: [0.01, 0.05],
          height: tallest * 0.5,
          opacity: 0.2,
          seed: 81,
          shape: "soft",
          size: 9 * grow,
          spin: 0,
          sway: 3,
          width: half * 2.6,
        }),
      ],
      canopy: under,
      shade: { opacity: 0.28, reach: half * 0.9 },
      tallest,
      make: (look, kit) => {
        const { blades, base, random, tileOf } = kit;
        const parts = new THREE.Group();
        const leafSize = 1.65 * (size / 29) ** 0.85;
        const cards = foliageMaterial(
          leafCardAtlas(look.leaf),
          kit.state,
          "card",
        );
        const poses: CardPose[] = placeCards(
          sprayCrown({
            density: 7.5,
            grid: shiftedGrid(grid, tree.x, tree.z),
            leaf: leafSize,
            rand: random,
            sprays,
            sun: kit.side.sun,
            tileOf,
            tones: { lit: look.crown, mix: look.mix, shade: look.deep },
            view: kit.side.toward,
          }),
          tree.x,
          0,
          tree.z,
        );
        const crown = new Foliage(poses, cards.material, cards.depth, random);
        parts.add(crown.mesh);
        const woodParts = crownWood({
          colour: look.bark,
          limbGap: half * 0.2,
          radius: Math.max(1.2, size * 0.055),
          rand: random,
          sprays,
        });
        woodParts.group.position.set(tree.x, 0, tree.z);
        const wood = joinedWood([woodParts.group], woodParts.material);
        parts.add(wood);

        const bananas = clump.group.clone();
        parts.add(bananas);

        const water = puddles({
          colour: look.puddle,
          motion,
          rand: random,
          spots,
        });
        parts.add(water.mesh);
        if (water.ripples) parts.add(water.ripples);
        const boat = paperBoat(2.6 * grow);
        boat.position.set(boatAt.x + 0.3, 0.04, boatAt.z - 0.2);
        boat.rotation.y = 0.6;
        parts.add(boat);

        const tufts = grassHedge({
          blades,
          cells: grid.darks,
          colours: look.grass,
          grow: grow * 0.8 * (look.grassHeight ?? 1),
          inner: 0.22,
          rand: random,
          skip: (cell) =>
            wet(cell) ||
            Math.hypot(cell.cx - tree.x, cell.cz - tree.z) < half * 0.12,
        });
        if (tufts) parts.add(tufts);

        const marks = accentMarks({
          colours: look.flecks,
          dark: kit.dark,
          grid,
          into: parts,
          kind: (i) => (i % 3 === 0 ? "dot" : "leaf"),
          rand: random,
          share: 0.5,
          where: kit.under,
        });
        const pale = new THREE.Color(look.pale);
        return {
          accents: marks.placed.length,
          foliage: [crown],
          frame: water.frame,
          group: parts,
          turn(curves, t) {
            const k = curves.k;
            turnSets([crown], k, t);
            fold(wood, k, 0.7);
            shrinkAway(bananas, k, 0.55);
            shrinkAway(boat, k, 0.4);
            fadeBody(water.mesh, water.materials, t, 0.15, 0.5);
            if (water.ripples) water.ripples.visible = water.mesh.visible;
            turnGrass(tufts, k);
            paleMarks(marks.materials, pale, base.stone.uStone.value);
          },
        };
      },
    };
  },
});
