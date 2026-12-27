import * as THREE from "three";
import { createRandom } from "../random";
import {
  accentMarks,
  type CardPose,
  crownSprays,
  crownWood,
  Foliage,
  fallenLeaves,
  foliageMaterial,
  grassHedge,
  type LeafPaint,
  leafCardAtlas,
  type Module,
  paleMarks,
  smoothStep,
  sprayCrown,
  underCrown,
} from "./organic-kit";
import {
  fold,
  joinedWood,
  type PlantLook,
  plantScene,
  turnGrass,
  turnSets,
} from "./organic-plants-kit";
import { placeCards, shiftedGrid } from "./organic-solids";

/**
 * Kashmir: two old chinar trees in autumn. From straight above it is a
 * plain code: the dark modules under the crowns in the leaves' colour, the
 * rest in the ground's; the light modules cream. At an angle the tiles
 * pale to stone and the trees stand on them: two great domed crowns of
 * broad, five-lobed leaves turning crimson, orange and gold, on stout pale
 * trunks, the ground under them carpeted in fallen leaves, grass along the
 * edges, and now and then a leaf drifting down. Calm: no rain, no wind.
 */

interface ChinarLook extends PlantLook {
  bark: number;
  /** The crowns' leaves, lightest first */
  crown: readonly number[];
  /** The crowns' shade */
  deep: number;
  /** The leaves lying on the ground */
  fallen: readonly number[];
  leaf: LeafPaint;
  mix: number;
}

const LOOKS: Record<string, ChinarLook> = {
  saffron: {
    air: ["leaves"],
    airColours: { leaves: [0xf0_8a_1c, 0xe8_5a_1a, 0xf6_b8_2c] },
    bark: 0xc8_bc_a8,
    canopy: [0xa8_42_10, 0xb4_4c_12, 0x9a_3a_0e, 0xae_48_14],
    crown: [0xff_d0_5a, 0xff_aa_3a, 0xf6_80_2a, 0xe0_5a_22],
    deep: 0x8a_36_1e,
    eye: 0x5e_3e_14,
    fallen: [0xf0_8a_1c, 0xe2_5a_1a, 0xf6_b8_2c, 0xc8_3a_1c],
    flecks: [0xd8_30_18, 0xe8_a0_10],
    grass: [0xc8_a8_48, 0xb4_92_3a, 0xd8_bc_5e, 0xa0_86_36],
    ground: [0x7a_5a_1a, 0x84_62_1c, 0x70_52_18, 0x7e_5e_1a],
    leaf: { heart: "#e0905a", shape: "maple", tip: "#fff2c8", vein: "#ffe6b0" },
    mix: 0.5,
    pale: 0xe8_cc_a8,
    stone: [0xd2_c6_ae, 0xc2_b6_9c],
    tip: 0xe0_8a_2a,
    tipMix: 0.55,
  },
  dawn: {
    air: ["leaves"],
    airColours: { leaves: [0xd8_2a_2a, 0xe8_4a_3a, 0xc8_1e_2a] },
    bark: 0xcc_bc_b0,
    canopy: [0x96_1e_1e, 0xa2_24_22, 0x8a_1a_1c, 0x9c_22_20],
    crown: [0xff_8a_6a, 0xf4_5a_4a, 0xdc_36_34, 0xb8_22_2a],
    deep: 0x6e_1e_26,
    eye: 0x52_22_1a,
    fallen: [0xd8_2a_2a, 0xe8_5a_3a, 0xc0_1e_24, 0xf0_8a_3a],
    flecks: [0xf0_a0_20, 0xe8_c8_3a],
    grass: [0xb8_a0_48, 0xa8_8e_3e, 0xc8_b0_58, 0x98_80_36],
    ground: [0x6e_44_1a, 0x76_4a_1c, 0x64_3e_18, 0x72_48_1a],
    leaf: { heart: "#d8604e", shape: "maple", tip: "#ffe4d0", vein: "#ffd8c4" },
    mix: 0.5,
    pale: 0xe8_c4_b4,
    stone: [0xd6_c8_b8, 0xc6_b8_a6],
    tip: 0xd8_5a_3a,
    tipMix: 0.5,
  },
  summer: {
    air: [],
    bark: 0xc4_bc_aa,
    canopy: [0x1e_5a_28, 0x22_62_2c, 0x1a_52_24, 0x24_66_2e],
    crown: [0xb4_dc_6e, 0x92_c8_58, 0x72_b0_48, 0x58_98_3e],
    deep: 0x2a_54_3a,
    eye: 0x2e_42_1a,
    fallen: [],
    flecks: [0xe0_d0_3a, 0xf0_e8_8a],
    grass: [0x6c_b0_34, 0x5a_a0_2e, 0x82_c0_42, 0x4e_92_2a],
    ground: [0x4a_4a_1c, 0x52_50_1e, 0x44_44_1a, 0x4e_4e_1c],
    leaf: { heart: "#7ea064", shape: "maple", tip: "#f2fadc", vein: "#ecf6d4" },
    mix: 0.42,
    pale: 0xd8_d4_b0,
    stone: [0xd4_cc_b6, 0xc4_bc_a4],
    tip: 0xd8_e0_7a,
    tipMix: 0.4,
  },
};

/** The view's left to right on the floor */
const AXIS = -Math.PI / 4;

/** The two trees, in half widths of the code (side by side across the view, a gap between): where, and how big against the larger */
const TREES = [
  { big: 1, x: -0.48, z: 0.16 },
  { big: 0.7, x: 0.36, z: -0.44 },
] as const;

export const kashmir = plantScene<ChinarLook>({
  id: "kashmir",
  looks: LOOKS,
  setup: ({ grid, grow, half, seed, size }) => {
    const trees = TREES.map((tree, i) => {
      const k = tree.big;
      return {
        big: k,
        sprays: crownSprays(
          {
            axis: AXIS,
            base: half * (0.5 + 0.16 * k),
            open: 0.3,
            reach: [half * 0.86 * k, half * 0.74 * k],
            tiers: k > 0.8 ? 4 : 3,
            top: half * (0.9 + 0.62 * k),
          },
          createRandom(seed + 1 + i * 5),
        ),
        x: tree.x * half,
        z: tree.z * half,
      };
    });
    const under = (cell: Module) =>
      trees.some((tree) =>
        underCrown(tree.sprays, cell.cx - tree.x, cell.cz - tree.z),
      );
    const tallest = Math.max(
      ...trees.map((tree) => Math.max(...tree.sprays.map((s) => s.y + s.up))),
    );
    return {
      canopy: under,
      shade: { opacity: 0.24, reach: half * 0.95 },
      tallest,
      make: (look, kit) => {
        const { blades, base, random, tileOf } = kit;
        const parts = new THREE.Group();
        const leafSize = 2.5 * (size / 29) ** 0.85;
        const atlas = leafCardAtlas(look.leaf);
        const cards = foliageMaterial(atlas, kit.state, "card");
        const poses: CardPose[] = [];
        const woods: ReturnType<typeof crownWood>[] = [];
        for (const tree of trees) {
          poses.push(
            ...placeCards(
              sprayCrown({
                density: 6,
                grid: shiftedGrid(grid, tree.x, tree.z),
                leaf: leafSize * (0.86 + 0.14 * tree.big),
                rand: random,
                sprays: tree.sprays,
                sun: kit.side.sun,
                tileOf,
                tones: { lit: look.crown, mix: look.mix, shade: look.deep },
                view: kit.side.toward,
              }),
              tree.x,
              0,
              tree.z,
            ),
          );
          const wood = crownWood({
            bark: "birch",
            colour: look.bark,
            limbGap: half * 0.18,
            radius: Math.max(1.1, size * 0.05) * (0.7 + 0.3 * tree.big),
            rand: random,
            rings: 1,
            sprays: tree.sprays,
          });
          wood.group.position.set(tree.x, 0, tree.z);
          woods.push(wood);
        }
        const crown = new Foliage(poses, cards.material, cards.depth, random);
        parts.add(crown.mesh);
        const first = woods[0] as (typeof woods)[number];
        const wood = joinedWood(
          woods.map((w) => w.group),
          first.material,
        );
        parts.add(wood);

        const tufts = grassHedge({
          blades,
          cells: grid.darks,
          colours: look.grass,
          grow: grow * 0.7,
          inner: 0.12,
          rand: random,
        });
        if (tufts) parts.add(tufts);
        // A carpet of fallen leaves under the trees
        const lying = look.fallen.length
          ? fallenLeaves({
              atlas,
              colours: look.fallen,
              count: Math.round(size * size * 0.42),
              rand: random,
              reach: half * 1.1,
              size: leafSize * 0.5,
            })
          : null;
        if (lying) parts.add(lying.mesh);
        const marks = accentMarks({
          colours: look.flecks,
          dark: kit.dark,
          grid,
          into: parts,
          kind: (i) => (i % 3 === 0 ? "round" : "leaf"),
          rand: random,
          share: 0.5,
          where: kit.under,
        });
        const pale = new THREE.Color(look.pale);
        return {
          accents: marks.placed.length,
          foliage: [crown],
          group: parts,
          turn(curves, t) {
            turnSets([crown], curves.k, t);
            fold(wood, curves.k, 0.7);
            turnGrass(tufts, curves.k);
            lying?.gone(smoothStep(0.25, 0.8, t));
            paleMarks(marks.materials, pale, base.stone.uStone.value);
          },
        };
      },
    };
  },
});
