import * as THREE from "three";
import {
  accentMarks,
  barkTexture,
  type CardPose,
  coneCrown,
  coneShape,
  Foliage,
  foliageMaterial,
  grassHedge,
  type Module,
  needleAtlas,
  paleMarks,
  snowAtlas,
  trunkGeometry,
} from "./organic-kit";
import {
  joinGeometries,
  type PlantLook,
  plantScene,
  turnSets,
} from "./organic-plants-kit";
import { foldBody, hillBody, placeCards, shiftedGrid } from "./organic-solids";

/**
 * Himachal: a stand of firs on a mountain slope. From straight above it is
 * a plain code: the dark modules under the firs in their needles' deep
 * green, the rest in the meadow's; the light modules cream. At an angle
 * the tiles pale to stone and the slope rises from them towards the back:
 * tall firs of several sizes standing on it, the tallest behind, a few
 * grey boulders and grass on the meadow, wild flowers in the grass. In
 * snow the slope is white, the firs carry snow on their tiers and snow
 * falls; in autumn the meadow has turned gold.
 */

interface FirLook extends PlantLook {
  bark: number;
  /** The slope, from its foot to its top */
  hill: readonly number[];
  /** The firs' needles (picked at random, then lit by their place) */
  needles: readonly number[];
  /** The boulders */
  rock: number;
  /** How many of the upper sprays carry snow */
  snow: number;
}

const LOOKS: Record<string, FirLook> = {
  pine: {
    air: ["seeds"],
    bark: 0xb8_a2_8c,
    canopy: [0x16_5a_3a, 0x1c_66_40, 0x12_50_36, 0x1a_60_3c],
    eye: 0x22_42_22,
    flecks: [0xe0_5a_8a, 0xf0_c8_3a, 0x9a_6a_e0],
    grass: [0x6c_b0_34, 0x5a_a0_2e, 0x82_c0_42, 0x4e_92_2a],
    ground: [0x36_4e_1c, 0x3e_56_20, 0x30_48_1a, 0x3a_52_1e],
    hill: [0x5a_86_34, 0x66_92_3a, 0x72_9c_42],
    needles: [0x4c_8e_5a, 0x38_7c_4e, 0x2e_6e_54, 0x28_62_42],
    pale: 0xd8_d4_b8,
    rock: 0xa8_a4_9c,
    snow: 0,
    stone: [0xd4_d0_bc, 0xc4_c0_aa],
    tip: 0xd8_e0_7a,
    tipMix: 0.4,
  },
  snow: {
    air: ["snow"],
    bark: 0xa8_9a_8e,
    canopy: [0x16_4e_40, 0x1a_56_46, 0x12_46_3a, 0x18_52_42],
    eye: 0x1a_34_44,
    flecks: [0xc8_20_2e, 0xd8_3a_3a],
    grass: [],
    ground: [0x24_3c_52, 0x28_42_58, 0x20_38_4c, 0x26_40_56],
    hill: [0xd8_e2_ec, 0xea_f0_f6, 0xf8_fa_fc],
    needles: [0x3a_72_5a, 0x2c_62_50, 0x26_58_52, 0x20_4e_44],
    pale: 0xe0_e4_ea,
    rock: 0x9a_a0_a8,
    snow: 0.72,
    stone: [0xe0_e6_ee, 0xd0_d8_e2],
    tip: 0xff_ff_ff,
    tipMix: 0,
  },
  autumn: {
    air: ["leaves"],
    airColours: { leaves: [0xe0_a8_3a, 0xd8_8a_2a, 0xc8_b0_4a] },
    bark: 0xb4_9c_86,
    canopy: [0x1a_4e_30, 0x1e_56_34, 0x16_46_2c, 0x1c_52_32],
    eye: 0x3a_2e_14,
    flecks: [0xd8_2a_1e, 0xc0_1e_1a, 0xe8_4a_2a],
    grass: [0xc4_aa_4a, 0xb2_98_40, 0xd2_b6_58, 0xa4_8c_3a],
    ground: [0x54_42_16, 0x5c_48_18, 0x4e_3c_14, 0x58_44_16],
    hill: [0x9a_80_3c, 0xa8_8c_44, 0xb4_98_4e],
    needles: [0x46_80_4c, 0x36_70_46, 0x2c_62_4a, 0x26_58_3c],
    pale: 0xe0_cc_a8,
    rock: 0xa8_a0_94,
    snow: 0,
    stone: [0xd8_cc_b2, 0xc8_bc_a0],
    tip: 0xe0_c0_6a,
    tipMix: 0.4,
  },
};

/** The firs, in half widths of the code: where, how wide their lowest tier, how tall against it */
const FIRS = [
  { reach: 0.42, tall: 2.9, x: -0.32, z: -0.34 },
  { reach: 0.3, tall: 2.7, x: 0.3, z: -0.6 },
  { reach: 0.3, tall: 2.65, x: -0.66, z: 0.2 },
  { reach: 0.22, tall: 2.7, x: 0.46, z: -0.08 },
  { reach: 0.18, tall: 2.6, x: -0.14, z: 0.42 },
  { reach: 0.2, tall: 2.7, x: -0.84, z: -0.76 },
] as const;

/** Boulders on the meadow, in half widths of the code, and their size in modules */
const ROCKS = [
  { size: 0.95, x: 0.56, z: 0.28 },
  { size: 0.6, x: 0.7, z: 0.4 },
  { size: 0.7, x: -0.52, z: 0.56 },
  { size: 0.5, x: 0.12, z: 0.1 },
] as const;

export const himachal = plantScene<FirLook>({
  id: "himachal",
  looks: LOOKS,
  setup: ({ grid, grow, half, seed }) => {
    // The slope: a broad, low rise towards the back
    const hillAt = { x: -half * 0.32, z: -half * 0.32 };
    const hill = { height: half * 0.26, radius: half * 0.98 };
    const { heightAt } = hillBody({ ...hill, colours: [0] });
    const ground = (x: number, z: number) =>
      heightAt(x - hillAt.x, z - hillAt.z);
    const firs = FIRS.map((fir) => {
      const reach = fir.reach * half;
      const x = fir.x * half;
      const z = fir.z * half;
      return {
        reach,
        shape: coneShape({
          apex: reach * fir.tall,
          base: reach * 0.28,
          reach,
          tiers: fir.reach > 0.3 ? 6 : 5,
        }),
        x,
        y: ground(x, z) * 0.94,
        z,
      };
    });
    const underFir = (cell: Module) =>
      firs.some(
        (fir) => Math.hypot(cell.cx - fir.x, cell.cz - fir.z) < fir.reach,
      );
    const tallest = Math.max(...firs.map((fir) => fir.y + fir.shape.apex));
    return {
      canopy: underFir,
      shade: { opacity: 0.18, reach: half * 0.8 },
      tallest,
      make: (look, kit) => {
        const { base, blades, random, tileOf, under } = kit;
        const parts = new THREE.Group();
        // The slope, the trunks and the boulders fold down together
        const land = new THREE.Group();
        const slope = hillBody({
          ...hill,
          colours: look.hill,
          seed: seed % 17,
        }).mesh;
        slope.position.set(hillAt.x, 0, hillAt.z);
        land.add(slope);

        // The firs: each built where it stands and its cards moved there
        const boughs: CardPose[] = [];
        const snow: CardPose[] = [];
        for (const fir of firs) {
          const crown = coneCrown({
            canopy: (cell) => cell.r < fir.reach,
            grid: shiftedGrid(grid, fir.x, fir.z),
            leaf: grow * (1.9 + (3.4 * fir.reach) / half),
            rand: random,
            shape: fir.shape,
            snowShare: look.snow,
            sprays: 8.5,
            tileOf,
            tones: look.needles,
          });
          boughs.push(...placeCards(crown.boughs, fir.x, fir.y, fir.z));
          snow.push(...placeCards(crown.snow, fir.x, fir.y, fir.z));
        }
        const needleCards = foliageMaterial(needleAtlas(), kit.state, "card");
        const fir = new Foliage(
          boughs,
          needleCards.material,
          needleCards.depth,
          random,
        );
        const sets = [fir];
        parts.add(fir.mesh);
        if (snow.length > 0) {
          const snowCards = foliageMaterial(
            snowAtlas(),
            kit.state,
            "card",
            0.5,
          );
          const lying = new Foliage(
            snow,
            snowCards.material,
            snowCards.depth,
            random,
          );
          parts.add(lying.mesh);
          sets.push(lying);
        }

        // The trunks under the lowest tiers, as one mesh
        const bark = barkTexture("bark");
        bark.repeat.set(2, 1);
        const trunks = new THREE.Mesh(
          joinGeometries(
            firs.map((f) =>
              trunkGeometry({
                height: f.shape.base + f.reach * 0.7,
                radius: Math.max(0.32, f.reach * 0.1),
              }).translate(f.x, f.y - 0.2, f.z),
            ),
          ),
          new THREE.MeshStandardMaterial({
            color: look.bark,
            map: bark,
            roughness: 0.9,
          }),
        );
        trunks.castShadow = true;
        land.add(trunks);

        // Boulders, a little sunk into the meadow
        const stones: THREE.BufferGeometry[] = [];
        for (const rock of ROCKS) {
          const x = rock.x * half;
          const z = rock.z * half;
          const r = rock.size * grow;
          const stone = new THREE.IcosahedronGeometry(1, 1);
          const position = stone.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < position.count; i++) {
            const k = 0.82 + 0.3 * random();
            position.setXYZ(
              i,
              position.getX(i) * k,
              position.getY(i) * k * 0.62,
              position.getZ(i) * k,
            );
          }
          stone.computeVertexNormals();
          stones.push(
            stone
              .scale(r, r, r)
              .rotateY(random() * Math.PI)
              .translate(x, ground(x, z) + r * 0.22, z),
          );
        }
        const boulders = new THREE.Mesh(
          joinGeometries(stones),
          new THREE.MeshStandardMaterial({
            color: look.rock,
            flatShading: true,
            roughness: 0.85,
          }),
        );
        boulders.castShadow = true;
        boulders.receiveShadow = true;
        land.add(boulders);
        parts.add(land);

        // Grass on the meadow, standing on the slope (not under the firs)
        const tufts = grassHedge({
          blades,
          cells: grid.darks,
          colours: look.grass,
          grow: grow * 0.6,
          inner: 0.75,
          rand: random,
          skip: under,
        });
        if (tufts) {
          const m = new THREE.Matrix4();
          const p = new THREE.Vector3();
          for (let i = 0; i < tufts.count; i++) {
            tufts.getMatrixAt(i, m);
            p.setFromMatrixPosition(m);
            m.setPosition(p.x, p.y + ground(p.x, p.z) - 0.05, p.z);
            tufts.setMatrixAt(i, m);
          }
          tufts.instanceMatrix.needsUpdate = true;
          parts.add(tufts);
        }
        const marks = accentMarks({
          colours: look.flecks,
          dark: kit.dark,
          grid,
          into: parts,
          kind: () => "round",
          rand: random,
          share: 0.5,
          where: (cell) => !under(cell),
        });
        const pale = new THREE.Color(look.pale);
        return {
          accents: marks.placed.length,
          foliage: sets,
          group: parts,
          turn(curves, t) {
            turnSets(sets, curves.k, t);
            foldBody(land, curves.k);
            // The grass comes down with the slope it stands on
            if (tufts) foldBody(tufts, curves.k);
            paleMarks(marks.materials, pale, base.stone.uStone.value);
          },
        };
      },
    };
  },
});
