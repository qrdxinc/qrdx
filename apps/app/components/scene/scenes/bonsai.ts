import * as THREE from "three";
import { createRandom } from "../random";
import {
  accentMarks,
  barkTexture,
  type CardPose,
  Foliage,
  fallenLeaves,
  foliageMaterial,
  grassHedge,
  type LeafPaint,
  leafCardAtlas,
  limb,
  type Module,
  needleAtlas,
  paleMarks,
  type Spray,
  smoothStep,
  sprayCrown,
  underCrown,
} from "./organic-kit";
import {
  fold,
  glazeMaterial,
  gnarledTrunk,
  mossAtlas,
  type PlantLook,
  plantScene,
  turnGrass,
  turnSets,
  vessel,
} from "./organic-plants-kit";

/**
 * Bonsai: one old, wide tree in a shallow glazed pot. From straight above
 * it is a plain code: the dark modules under the pot and the pads in the
 * foliage's colour, the rest in the moss's, each a natural tone of its
 * family; the light modules cream. At an angle the tiles pale to stone and
 * the pot stands on them, moss on its soil, a gnarled trunk leaning and
 * turning out of it with long branches to flat pads of foliage at uneven
 * heights, the lowest reaching far out on the view's left. Short moss and
 * grass along the edges and in the finder eyes. Juniper needles, a red
 * maple or a tree in blossom.
 */

interface BonsaiLook extends PlantLook {
  bark: number;
  /** The pads' lit cards' tones, lightest first */
  crown: readonly number[];
  /** The pads' colour in shade */
  deep: number;
  /** What lies on the paving at an angle (none for the juniper) */
  fallen: readonly number[];
  glaze: number;
  glazeRim: number;
  /** The pads' cards: needle sprays or single leaves */
  leaf: "needles" | LeafPaint;
  leafSize: number;
  mark: "blossom" | "leaf";
  mix: number;
  moss: readonly number[];
}

const MOSS_GROUND = [0x3e_5a_22, 0x4a_66_26, 0x36_50_1e, 0x52_70_2c];
const STONE = [0xcf_c7_b5, 0xc0_b7_a3] as const;

const LOOKS: Record<string, BonsaiLook> = {
  juniper: {
    air: ["seeds"],
    bark: 0x9a_8a_7a,
    canopy: [0x1e_5a_3a, 0x24_66_3f, 0x19_4f_34, 0x2a_6e_46],
    ground: MOSS_GROUND,
    eye: 0x2e_4a_1c,
    crown: [0xb4_d8_7a, 0x96_c4_62, 0x78_ac_50, 0x5c_94_44],
    deep: 0x2a_50_48,
    fallen: [],
    flecks: [0x7a_b0_30],
    glaze: 0x2c_4c_7a,
    glazeRim: 0x9f_b4_cc,
    grass: [0x7a_b0_40, 0x8c_c0_4c, 0x6a_a0_36, 0x9c_c8_5a],
    grassHeight: 0.42,
    leaf: "needles",
    leafSize: 2.1,
    mark: "leaf",
    mix: 0.4,
    moss: [0x86_b4_4e, 0x9a_c4_5a, 0x72_a2_42],
    pale: 0xc8_d0_b0,
    stone: STONE,
    tip: 0xd8_e0_8a,
    tipMix: 0.4,
  },
  maple: {
    air: ["leaves"],
    airColours: { leaves: [0xe0_50_2e, 0xf0_7a_3a, 0xc8_3a_24] },
    bark: 0xa8_98_88,
    canopy: [0x9a_2a_1a, 0x8a_22_16, 0xa8_34_1e, 0x7e_1e_14],
    ground: MOSS_GROUND,
    eye: 0x2e_4a_1c,
    crown: [0xff_c8_8a, 0xff_a0_6a, 0xf4_7c_52, 0xe0_5a_3c],
    deep: 0x8a_34_30,
    fallen: [0xe0_50_2e, 0xf0_7a_3a, 0xc8_3a_24, 0xf4_a0_4a],
    flecks: [0xd8_5a_20],
    glaze: 0x6a_4a_3a,
    glazeRim: 0xc8_a8_88,
    grass: [0x7a_b0_40, 0x8c_c0_4c, 0x6a_a0_36, 0x9c_c8_5a],
    grassHeight: 0.42,
    leaf: { heart: "#e8826a", shape: "maple", tip: "#ffe6cc", vein: "#ffe0c4" },
    leafSize: 1.8,
    mark: "leaf",
    mix: 0.45,
    moss: [0x86_b4_4e, 0x9a_c4_5a, 0x72_a2_42],
    pale: 0xe8_b8_9a,
    stone: STONE,
    tip: 0xe8_c0_6a,
    tipMix: 0.35,
  },
  blossom: {
    air: ["petals"],
    bark: 0xb8_9a_90,
    canopy: [0xb3_2a_62, 0xa8_24_58, 0xc0_36_6e, 0x9c_20_50],
    ground: MOSS_GROUND,
    eye: 0x2e_4a_1c,
    crown: [0xff_ff_ff, 0xff_f6_f8, 0xfd_ec_f2, 0xf6_e0_ea],
    deep: 0xb2_9c_a8,
    fallen: [0xff_f0_f6, 0xff_e2_ee, 0xfb_d4_e4],
    flecks: [0xe0_5a_8c],
    glaze: 0x3a_42_50,
    glazeRim: 0xa8_b0_bc,
    grass: [0x7a_b0_40, 0x8c_c0_4c, 0x6a_a0_36, 0x9c_c8_5a],
    grassHeight: 0.42,
    leaf: { dots: "#fff4c8", heart: "#f4c4d8", shape: "maple", tip: "#fce4ee" },
    leafSize: 1.9,
    mark: "blossom",
    mix: 0.28,
    moss: [0x86_b4_4e, 0x9a_c4_5a, 0x72_a2_42],
    pale: 0xf4_e0_e8,
    stone: STONE,
    tip: 0xf0_a4_bc,
    tipMix: 0.45,
  },
};

/** The pot, in half widths of the code: half its length along the view's left to right, across, and its height. */
const POT = { across: 0.4, along: 0.62, high: 0.16 };
/** The view's left to right on the floor */
const AXIS = -Math.PI / 4;
const CA = Math.cos(AXIS);
const SA = Math.sin(AXIS);
/** A point along the view's left to right (`a`) and towards the viewer (`c`), on the floor */
const local = (a: number, c: number): [number, number] => [
  a * CA - c * SA,
  a * SA + c * CA,
];

/**
 * The pads, in modules on a 29-module code: along, height over the soil,
 * across, half length, half width. The lowest reaches far out on the left.
 */
const PADS = [
  [-9.8, 7.4, 1.0, 4.8, 3.5],
  [7.8, 9.8, -0.7, 4.2, 3.2],
  [-2.0, 11.6, -4.6, 3.9, 2.9],
  [-4.8, 12.6, 3.3, 3.5, 2.7],
  [4.0, 14.4, 1.8, 3.5, 2.8],
  [0.4, 17.2, -0.4, 3.7, 3.0],
] as const;
/** The trunk's line, in the same units: from the soil, leaning and turning */
const TRUNK = [
  [-1.4, 0, 0.4],
  [-0.4, 2.6, 0.1],
  [-2.2, 5.6, -0.4],
  [-1.2, 8.8, -0.7],
  [0.8, 11.8, -0.4],
  [0.2, 14.6, -0.2],
  [0.4, 16.4, -0.3],
] as const;

export const bonsai = plantScene<BonsaiLook>({
  id: "bonsai",
  looks: LOOKS,
  setup: ({ grid, grow, half, seed, size }) => {
    // Everything in units of a 29-module code's half, so a long link draws
    // the same tree, not a bigger one with small leaves
    const s = half / 14.5;
    const potAlong = half * POT.along;
    const potAcross = half * POT.across;
    const potHigh = half * POT.high;
    const soil = potHigh - 0.3 * s;
    const inPot = (x: number, z: number) => {
      const a = x * CA + z * SA;
      const c = -x * SA + z * CA;
      return Math.hypot(a / potAlong, c / potAcross);
    };
    const shape = createRandom(seed + 1);
    const pads: Spray[] = PADS.map(([a, y, c, ra, rc]) => {
      const [x, z] = local(a * s, c * s);
      const size = Math.max(ra, rc) * s;
      return {
        down: size * 0.16,
        lobes: Array.from({ length: 7 }, () => 0.8 + 0.34 * shape()),
        rx: ra * s,
        rz: rc * s,
        turn: AXIS,
        up: size * 0.44,
        x,
        y: soil + y * s,
        z,
      };
    });
    const trunkPoints = TRUNK.map(([a, y, c]) => {
      const [x, z] = local(a * s, c * s);
      return new THREE.Vector3(x, soil + y * s, z);
    });
    const top = Math.max(...pads.map((p) => p.y + p.up));
    return {
      canopy: (cell: Module) =>
        inPot(cell.cx, cell.cz) < 1.08 || underCrown(pads, cell.cx, cell.cz),
      shade: { opacity: 0.18, reach: half * 0.72 },
      tallest: top,
      make: (look, kit) => {
        const { blades, base, random, tileOf, under } = kit;
        const parts = new THREE.Group();
        const leafSize = look.leafSize * (size / 29) ** 0.85;
        const needles = look.leaf === "needles";
        const atlas =
          look.leaf === "needles" ? needleAtlas() : leafCardAtlas(look.leaf);
        const cards = foliageMaterial(atlas, kit.state, "card");
        // The pads' cards, then the moss's, then the sets (in this order)
        const padCards = sprayCrown({
          density: needles ? 9 : 7,
          grid,
          leaf: leafSize,
          rand: random,
          sprays: pads,
          sun: kit.side.sun,
          tileOf,
          tones: { lit: look.crown, mix: look.mix, shade: look.deep },
          view: kit.side.toward,
        });
        const moss: CardPose[] = [];
        const up = new THREE.Vector3(0, 1, 0);
        for (const cell of grid.darks) {
          const q = inPot(cell.cx, cell.cz);
          if (q > 0.97) continue;
          for (let j = 0; j < 3; j++) {
            const a = random() * Math.PI * 2;
            const d = random() * 0.6;
            const tilt = new THREE.Vector3(
              (random() - 0.5) * 0.5,
              1,
              (random() - 0.5) * 0.5,
            ).normalize();
            const tone = new THREE.Color(
              look.moss[Math.floor(random() * look.moss.length)] as number,
            ).multiplyScalar(0.8 + 0.3 * random());
            moss.push({
              home: [cell.cx, cell.cz],
              normal: up.clone(),
              position: new THREE.Vector3(
                cell.cx + Math.cos(a) * d,
                soil + 0.12 * s + random() * 0.12,
                cell.cz + Math.sin(a) * d,
              ),
              quaternion: new THREE.Quaternion().setFromUnitVectors(
                new THREE.Vector3(0, 0, 1),
                tilt,
              ),
              size: grow * (2.1 + 0.7 * random()),
              tile: tileOf(cell).clone(),
              tone,
              variant: Math.floor(random() * 4),
            });
          }
        }
        const crown = new Foliage(
          padCards,
          cards.material,
          cards.depth,
          random,
        );
        const mossMaterial = foliageMaterial(
          mossAtlas(),
          kit.state,
          "card",
          0.4,
        );
        const cushion = new Foliage(
          moss,
          mossMaterial.material,
          mossMaterial.depth,
          random,
        );
        parts.add(crown.mesh, cushion.mesh);

        // The wood: a gnarled trunk out of the soil, a branch to each pad
        const wood = new THREE.Group();
        const bark = barkTexture("bark", 1);
        bark.repeat.set(2, 3);
        const barkMaterial = new THREE.MeshStandardMaterial({
          color: look.bark,
          map: bark,
          roughness: 0.92,
        });
        const trunk = new THREE.Mesh(
          gnarledTrunk({
            knots: 4,
            points: trunkPoints,
            r0: 1.45 * s,
            r1: 0.32 * s,
            rand: random,
          }),
          barkMaterial,
        );
        trunk.castShadow = true;
        trunk.receiveShadow = true;
        wood.add(trunk);
        const line = new THREE.CatmullRomCurve3(trunkPoints);
        const along = line.getSpacedPoints(60);
        for (const pad of pads.slice(0, -1)) {
          // From the trunk a little under the pad, out into its middle
          const from = along.reduce((best, p) =>
            Math.abs(p.y - (pad.y - 2.2 * s)) <
            Math.abs(best.y - (pad.y - 2.2 * s))
              ? p
              : best,
          );
          const to = new THREE.Vector3(
            pad.x * 0.92,
            pad.y - pad.down * 0.4,
            pad.z * 0.92,
          );
          wood.add(limb(from, to, 0.46 * s, 0.16 * s, barkMaterial, 0.4));
        }

        // The pot, its soil
        const pot = new THREE.Group();
        const rim = 1.07;
        const profile: [number, number][] = [
          [0, 0.02],
          [0.88, 0.02],
          [0.9, 0.22 * potHigh],
          [0.97, 0.26 * potHigh],
          [1.0, 0.55 * potHigh],
          [1.03, potHigh],
          [rim, potHigh + 0.08 * s],
          [rim - 0.02, potHigh + 0.2 * s],
          [rim - 0.08, potHigh + 0.22 * s],
          [0.97, potHigh + 0.05 * s],
          [0.96, soil],
          [0, soil],
        ].map(([r, y]) => [(r as number) * potAlong, y as number]);
        const body = new THREE.Mesh(
          vessel({ axis: AXIS, oval: potAcross / potAlong, profile }),
          glazeMaterial(look.glaze, look.glazeRim, potHigh + 0.2 * s),
        );
        body.castShadow = true;
        body.receiveShadow = true;
        const earth = new THREE.Mesh(
          new THREE.CircleGeometry(potAlong * 0.96, 40)
            .rotateX(-Math.PI / 2)
            .scale(1, 1, potAcross / potAlong)
            .rotateY(-AXIS),
          new THREE.MeshStandardMaterial({ color: 0x3e_44_24, roughness: 1 }),
        );
        earth.position.y = soil + 0.02;
        earth.receiveShadow = true;
        pot.add(body, earth);
        parts.add(wood, pot);

        const tufts = grassHedge({
          blades,
          cells: grid.darks,
          colours: look.grass,
          grow: grow * (look.grassHeight ?? 1),
          inner: 0.05,
          rand: random,
          skip: (cell) => inPot(cell.cx, cell.cz) < 1.15,
        });
        if (tufts) parts.add(tufts);
        const lying =
          look.fallen.length > 0
            ? fallenLeaves({
                atlas,
                colours: look.fallen,
                count: Math.round(size * 0.9),
                rand: random,
                reach: half * 0.86,
                size: leafSize * 0.62,
              })
            : null;
        if (lying) {
          // On the paving round the pot, not inside it
          const m = new THREE.Matrix4();
          const p = new THREE.Vector3();
          for (let i = 0; i < lying.mesh.count; i++) {
            lying.mesh.getMatrixAt(i, m);
            p.setFromMatrixPosition(m);
            if (inPot(p.x, p.z) < 1.12) {
              const out = 1.16 / Math.max(0.2, inPot(p.x, p.z));
              m.setPosition(p.x * out, p.y, p.z * out);
              lying.mesh.setMatrixAt(i, m);
            }
          }
          parts.add(lying.mesh);
        }
        const marks = accentMarks({
          colours: look.flecks,
          dark: kit.dark,
          grid,
          into: parts,
          kind: () => look.mark,
          rand: random,
          share: 0.5,
          where: under,
        });
        const pale = new THREE.Color(look.pale);
        return {
          accents: marks.placed.length,
          foliage: [crown, cushion],
          group: parts,
          turn(curves, t) {
            turnSets([crown, cushion], curves.k, t);
            fold(wood, curves.k, 0.7);
            fold(pot, curves.k, 0.75);
            turnGrass(tufts, curves.k);
            lying?.gone(smoothStep(0.25, 0.8, t));
            paleMarks(marks.materials, pale, base.stone.uStone.value);
          },
        };
      },
    };
  },
});
