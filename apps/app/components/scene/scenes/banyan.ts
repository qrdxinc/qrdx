import * as THREE from "three";
import { createRandom } from "../random";
import {
  accentMarks,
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
  sprayAt,
  sprayCrown,
  trunkGeometry,
  underCrown,
} from "./organic-kit";
import {
  aerialRoots,
  fold,
  joinGeometries,
  type PlantLook,
  plantScene,
  turnGrass,
  turnSets,
} from "./organic-plants-kit";

/**
 * Banyan: one great, low tree. From straight above it is a plain code: the
 * dark modules under its crown in the leaves' colour, the rest in the
 * ground's; the light modules cream. At an angle the tiles pale to stone
 * and the tree stands on them: a very wide, low crown of broad glossy
 * leaves on a thick, buttressed trunk, and from the crown's underside
 * dozens of thin aerial roots hang down in soft curves, a few reaching the
 * floor and thickening into new trunks. Grass along the edges and in the
 * finder eyes, a few leaves lying on the paving.
 */

interface BanyanLook extends PlantLook {
  bark: number;
  crown: readonly number[];
  deep: number;
  fallen: readonly number[];
  leaf: LeafPaint;
  mix: number;
  roots: number;
}

const LOOKS: Record<string, BanyanLook> = {
  forest: {
    air: ["leaves"],
    airColours: { leaves: [0xb8_c8_4a, 0xd8_c0_4a, 0x9a_b8_42] },
    bark: 0xe0_d6_c8,
    canopy: [0x1c_56_2c, 0x22_62_30, 0x18_4c_28, 0x28_6c_36],
    ground: [0x5a_4a_1e, 0x4e_40_1a, 0x66_54_24, 0x48_3a_18],
    eye: 0x3e_4a_1a,
    crown: [0x9c_cc_64, 0x78_b4_50, 0x5a_9a_44, 0x42_82_38],
    deep: 0x24_52_44,
    fallen: [0xc4_c8_5a, 0xd8_b8_4a, 0xa8_b0_48],
    flecks: [0xc8_3a_2a, 0xd8_5a_2a],
    grass: [0x6c_b0_34, 0x5a_a0_2e, 0x82_c0_42, 0x4e_92_2a],
    leaf: { heart: "#86a874", shape: "oval", tip: "#f0fadc", vein: "#ecf8d4" },
    mix: 0.4,
    pale: 0xd8_c8_a8,
    roots: 0x8e_78_66,
    stone: [0xd2_c8_b4, 0xc2_b8_a2],
    tip: 0xd8_e0_7a,
    tipMix: 0.45,
  },
  olive: {
    air: ["leaves"],
    airColours: { leaves: [0xc8_b8_4a, 0xd8_a8_3a, 0xb0_a8_42] },
    bark: 0xe0_d6_c4,
    canopy: [0x46_50_16, 0x50_5a_1a, 0x3e_48_14, 0x5a_64_1e],
    ground: [0x5a_4a_1e, 0x4e_40_1a, 0x66_54_24, 0x48_3a_18],
    eye: 0x3e_4a_1a,
    crown: [0xd8_dc_8a, 0xc0_c8_6a, 0xa2_b0_54, 0x86_98_46],
    deep: 0x4a_50_34,
    fallen: [0xd8_c0_5a, 0xc8_a8_4a, 0xb8_b0_52],
    flecks: [0xc8_3a_2a, 0xd8_7a_2a],
    grass: [0x8a_b0_3c, 0x9c_b8_46, 0x7a_a0_34, 0xaa_c0_52],
    leaf: { heart: "#a8a874", shape: "oval", tip: "#fafadc", vein: "#f6f6d4" },
    mix: 0.42,
    pale: 0xd8_cc_a8,
    roots: 0x92_7c_66,
    stone: [0xd4_cc_b6, 0xc4_ba_a2],
    tip: 0xe0_d0_7a,
    tipMix: 0.45,
  },
  rust: {
    air: ["leaves"],
    airColours: { leaves: [0xd8_6a_3a, 0xe0_9a_4a, 0xc8_4a_2a] },
    bark: 0xe4_d4_c4,
    canopy: [0x7e_32_12, 0x8a_3a_16, 0x72_2c_10, 0x96_42_1a],
    ground: [0x5a_4a_1e, 0x4e_40_1a, 0x66_54_24, 0x48_3a_18],
    eye: 0x3e_4a_1a,
    crown: [0xff_c8_8a, 0xf6_a2_68, 0xdc_7e_50, 0xb8_62_42],
    deep: 0x6a_3a_30,
    fallen: [0xe0_8a_4a, 0xd0_6a_3a, 0xe8_b0_5a],
    flecks: [0xd8_5a_20, 0xe0_9a_2a],
    grass: [0x7a_aa_38, 0x8c_b4_42, 0x6a_9c_32, 0x9c_be_4e],
    leaf: { heart: "#c08a6a", shape: "oval", tip: "#fff0d8", vein: "#ffecd0" },
    mix: 0.45,
    pale: 0xe0_c4_a8,
    roots: 0x92_7a_68,
    stone: [0xd4_ca_b4, 0xc4_b8_a2],
    tip: 0xe0_b0_6a,
    tipMix: 0.4,
  },
};

/** The view's left to right on the floor */
const AXIS = -Math.PI / 4;

export const banyan = plantScene<BanyanLook>({
  id: "banyan",
  looks: LOOKS,
  setup: ({ grid, grow, half, seed, size }) => {
    // Very wide and low: wider than the code along the view's left to right
    const sprays = crownSprays(
      {
        axis: AXIS,
        base: half * 0.66,
        open: 0.55,
        reach: [half * 1.04, half * 0.9],
        tiers: 3,
        top: half * 1.38,
      },
      createRandom(seed + 1),
    );
    const top = Math.max(...sprays.map((s) => s.y + s.up));
    return {
      canopy: (cell: Module) => underCrown(sprays, cell.cx, cell.cz),
      shade: { opacity: 0.26, reach: half * 0.95 },
      tallest: top,
      make: (look, kit) => {
        const { blades, base, random, tileOf, under } = kit;
        const parts = new THREE.Group();
        const leafSize = 2.5 * (size / 29) ** 0.85;
        const atlas = leafCardAtlas(look.leaf);
        const cards = foliageMaterial(atlas, kit.state, "card");
        const crownCards = sprayCrown({
          density: 6,
          grid,
          leaf: leafSize,
          rand: random,
          sprays,
          sun: kit.side.sun,
          tileOf,
          tones: { lit: look.crown, mix: look.mix, shade: look.deep },
          view: kit.side.toward,
        });
        const crown = new Foliage(
          crownCards,
          cards.material,
          cards.depth,
          random,
        );
        parts.add(crown.mesh);

        // A thick trunk, its limbs into the sprays
        const wood = crownWood({
          bark: "bark",
          colour: look.bark,
          limbGap: half * 0.2,
          radius: Math.max(1.7, size * 0.07),
          rand: random,
          rings: 1,
          sprays,
        });
        // The roots: from under the sprays, most hanging free, a few down
        // to the floor where they have grown into trunks of their own
        const hang: { end: number; from: THREE.Vector3 }[] = [];
        const pillars: THREE.Vector3[] = [];
        const s = half / 14.5;
        for (const spray of sprays) {
          if (spray.y > top - spray.up * 1.6) continue;
          // As many against the crown on a long link as on a short one
          const count = Math.round((spray.rx * spray.rz * 0.4) / (s * s));
          for (let j = 0; j < count; j++) {
            const a = random() * Math.PI * 2;
            const q = Math.sqrt(random()) * 0.86;
            const c = Math.cos(spray.turn);
            const sn = Math.sin(spray.turn);
            const lx = Math.cos(a) * spray.rx * q;
            const lz = Math.sin(a) * spray.rz * q;
            const x = spray.x + lx * c - lz * sn;
            const z = spray.z + lx * sn + lz * c;
            if (sprayAt(spray, x, z).q > 0.92) continue;
            const y = spray.y - spray.down * 0.6;
            const long = random();
            hang.push({
              end: long < 0.14 ? 0 : y * (0.3 + 0.5 * random()),
              from: new THREE.Vector3(x, y, z),
            });
          }
          // One pillar root under each low outer spray
          if (
            Math.hypot(spray.x, spray.z) > half * 0.42 &&
            pillars.length < 5
          ) {
            pillars.push(
              new THREE.Vector3(
                spray.x * 0.8,
                spray.y - spray.down,
                spray.z * 0.8,
              ),
            );
          }
        }
        const rootMaterial = new THREE.MeshStandardMaterial({
          color: look.roots,
          roughness: 0.9,
        });
        const roots = new THREE.Mesh(
          aerialRoots({ rand: random, roots: hang, thick: 0.085 * s }),
          rootMaterial,
        );
        roots.castShadow = true;
        wood.group.add(roots);
        // The pillars and the thin roots wrapped round them, as one mesh
        const pillarParts: THREE.BufferGeometry[] = [];
        for (const at of pillars) {
          pillarParts.push(
            trunkGeometry({
              bend: 0.3 * s,
              flare: 0.7,
              height: at.y + 0.4,
              radius: 0.42 * s,
              rings: 0,
            }).translate(at.x, 0, at.z),
            aerialRoots({
              rand: random,
              roots: Array.from({ length: 3 }, () => ({
                end: 0,
                from: new THREE.Vector3(
                  at.x + (random() - 0.5) * 0.9 * s,
                  at.y,
                  at.z + (random() - 0.5) * 0.9 * s,
                ),
              })),
              thick: 0.12 * s,
            }),
          );
        }
        if (pillarParts.length > 0) {
          const pillar = new THREE.Mesh(
            joinGeometries(pillarParts),
            wood.material,
          );
          pillar.castShadow = true;
          wood.group.add(pillar);
        }
        parts.add(wood.group);

        const tufts = grassHedge({
          blades,
          cells: grid.darks,
          colours: look.grass,
          grow: grow * 0.7,
          inner: 0.1,
          rand: random,
        });
        if (tufts) parts.add(tufts);
        const lying = fallenLeaves({
          atlas,
          colours: look.fallen,
          count: Math.round(size * 1.2),
          rand: random,
          reach: half * 0.9,
          size: leafSize * 0.55,
        });
        parts.add(lying.mesh);
        const marks = accentMarks({
          colours: look.flecks,
          dark: kit.dark,
          grid,
          into: parts,
          kind: (i) => (i % 3 === 0 ? "round" : "leaf"),
          rand: random,
          share: 0.5,
          where: under,
        });
        const pale = new THREE.Color(look.pale);
        return {
          accents: marks.placed.length,
          foliage: [crown],
          group: parts,
          turn(curves, t) {
            turnSets([crown], curves.k, t);
            fold(wood.group, curves.k, 0.7);
            turnGrass(tufts, curves.k);
            lying.gone(smoothStep(0.25, 0.8, t));
            paleMarks(marks.materials, pale, base.stone.uStone.value);
          },
        };
      },
    };
  },
});
