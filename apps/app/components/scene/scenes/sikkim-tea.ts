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
  leafAtlas,
  leafCardAtlas,
  type Module,
  paleMarks,
  sprayCrown,
} from "./organic-kit";
import {
  flowerAtlas,
  hedgeCards,
  joinedWood,
  joinGeometries,
  type PlantLook,
  plantScene,
  terraceBody,
  turnGrass,
  turnSets,
} from "./organic-plants-kit";
import { foldBody, placeCards, shiftedGrid } from "./organic-solids";

/**
 * Sikkim tea hill: terraces of tea round a hill. From straight above it is
 * a plain code: the dark modules under the rows of tea in the tea's deep
 * green, the rest in the earth's; the light modules cream. At an angle the
 * tiles pale to stone and the hill stands on them: terrace over terrace
 * of earth, each edged by a low wall and planted with a row of rounded,
 * clipped tea bushes, a few tall shade trees with light, airy crowns, and
 * slow mist drifting over the slopes.
 */

interface TeaLook extends PlantLook {
  bark: number;
  /** Flower trusses in the shade trees' crowns, and how many of their cards (rhododendrons in flower) */
  bloom?: { share: number; tones: readonly number[] };
  /** The tea's leaves, lightest first; the last is the rows' sides in shade */
  bush: readonly number[];
  /** The shade trees' leaves, lightest first */
  crown: readonly number[];
  /** The crowns' shade */
  deep: number;
  leaf: LeafPaint;
  /** How much of the shade the crowns take */
  mix: number;
  /** The mist's colour */
  mist: number;
  /** The terraces' flats and walls */
  soil: number;
  wall: number;
}

const EARTH = {
  eye: 0x2c_34_18,
  ground: [0x46_3a_1c, 0x4e_40_1e, 0x40_34_1a, 0x3a_30_18],
  grass: [0x6c_b0_34, 0x5a_a0_2e, 0x82_c0_42, 0x4e_92_2a],
  stone: [0xd4_cc_b6, 0xc4_bc_a4] as const,
  tip: 0xd8_e0_7a,
  tipMix: 0.4,
};

const LOOKS: Record<string, TeaLook> = {
  tea: {
    ...EARTH,
    air: [],
    bark: 0xc4_b8_a8,
    bush: [0xb0_dc_6e, 0x94_cc_5a, 0x78_b8_4a, 0x3c_74_32],
    canopy: [0x1e_5a_28, 0x22_60_2c, 0x1a_52_24],
    crown: [0xc4_dc_96, 0xa8_cc_80, 0x8c_b8_6a, 0x72_a2_58],
    deep: 0x3a_5c_4c,
    flecks: [0xc8_e8_7a, 0xe0_f0_9a],
    leaf: { heart: "#7e9c6a", shape: "oval", tip: "#f0f8e0", vein: "#e8f4d8" },
    mist: 0xff_ff_ff,
    mix: 0.4,
    pale: 0xdc_dc_b8,
    soil: 0x7a_76_44,
    wall: 0x8e_64_44,
  },
  mist: {
    ...EARTH,
    air: [],
    bark: 0xc0_bc_b4,
    bush: [0x9e_d4_a4, 0x82_c0_90, 0x66_aa_7a, 0x30_66_52],
    canopy: [0x1a_4e_44, 0x1e_56_48, 0x16_46_3e],
    crown: [0xb4_d4_c4, 0x98_c4_b0, 0x7e_b0_9c, 0x66_98_88],
    deep: 0x3a_54_5c,
    flecks: [0xb8_e8_c8, 0xe0_f4_e8],
    grass: [0x5c_a0_70, 0x4e_90_64, 0x70_b0_80, 0x44_84_5a],
    ground: [0x3e_3a_26, 0x44_40_2a, 0x38_34_22, 0x34_30_20],
    leaf: { heart: "#6e948a", shape: "oval", tip: "#eef8f4", vein: "#e4f2ec" },
    mist: 0xe8_f0_ff,
    mix: 0.45,
    pale: 0xd8_e0_dc,
    soil: 0x74_80_60,
    wall: 0x92_76_5c,
  },
  rhododendron: {
    ...EARTH,
    air: ["petals"],
    airColours: { petals: [0xf0_5a_6a, 0xff_8a_8a, 0xe0_44_5a] },
    bark: 0xc8_b4_a4,
    bloom: { share: 0.42, tones: [0xe8_2c_3e, 0xf4_4e_5e, 0xd0_20_36] },
    bush: [0xb0_dc_6e, 0x94_cc_5a, 0x78_b8_4a, 0x3c_74_32],
    canopy: [0x1e_5a_28, 0x22_60_2c, 0x1a_52_24],
    crown: [0x7a_a8_62, 0x62_96_54, 0x4e_84_48, 0x3e_72_3e],
    deep: 0x2c_4a_3a,
    flecks: [0xf0_5a_6a, 0xff_a0_a0],
    leaf: { heart: "#5e8a5e", shape: "oval", tip: "#eef8e4", vein: "#e4f2dc" },
    mist: 0xff_f4_f4,
    mix: 0.4,
    pale: 0xe8_d0_cc,
    soil: 0x7a_76_44,
    wall: 0x8e_64_44,
  },
};

/** The view's left to right on the floor */
const AXIS = -Math.PI / 4;
const DEGREE = Math.PI / 180;
/** Which way the stone steps climb the hill: up its front, a little to the right */
const PATH = 10 * DEGREE;
/** How far apart two angles are, 0 to pi */
const apart = (a: number, b: number) => {
  const d = (((a - b) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  return Math.min(d, Math.PI * 2 - d);
};

export const sikkimTea = plantScene<TeaLook>({
  id: "sikkim-tea",
  looks: LOOKS,
  setup: ({ grid, grow, half, seed }) => {
    const s = half / 14.5;
    // The hill: its middle a little towards the back, so its front
    // terraces sweep towards the viewer
    const centre = { x: -half * 0.08, z: -half * 0.08 };
    // Longer along the view's left to right, and not quite round
    const outline = (a: number) =>
      1 +
      0.1 * Math.cos(2 * (a - AXIS)) +
      0.05 * Math.sin(3 * a + 2.1) +
      0.03 * Math.sin(5 * a + 0.7);
    const around = (a: number, r: number) => ({
      x: centre.x + Math.cos(a) * r * outline(a),
      z: centre.z + Math.sin(a) * r * outline(a),
    });
    const levels = 5;
    const step = half * 0.095;
    const terrace = {
      bevel: 0.5,
      foot: half * 0.12,
      inner: 0.17,
      levels,
      outline,
      radius: half * 0.9,
      step,
    };
    // Where the flats are (the same numbers the body is built from)
    const { flats, heightAt } = terraceBody({ ...terrace, top: 0, wall: 0 });
    // The shade trees: one on the top, one either side low on the hill
    const trees = [
      { a: 0, flat: levels - 1, out: 0 },
      { a: 150, flat: 1, out: 0.5 },
      { a: 300, flat: 1, out: 0.5 },
    ].map(({ a, flat, out }) => {
      const f = flats[flat] as (typeof flats)[number];
      const at = around(a * DEGREE, f.inner + (f.outer - f.inner) * out);
      return {
        sprays: crownSprays(
          {
            axis: AXIS,
            base: 7.4 * s,
            open: 0,
            reach: [3.7 * s, 3.1 * s],
            tiers: 3,
            top: 10.4 * s,
          },
          createRandom(seed + 3 + flat * 7 + a),
        ),
        x: at.x,
        y: f.y,
        z: at.z,
      };
    });
    // The rows of tea: along each flat, one or two, clear of the trees
    // A row up the gentle bank at the hill's foot, then along each flat
    // (the top's a small ring round its tree)
    const rows = [
      { r: terrace.radius - terrace.foot * 0.5, wide: terrace.foot * 0.7 },
      ...flats.flatMap((f) => {
        const width = f.outer - f.inner;
        const count = Math.max(1, Math.floor(width / (2.6 * grow)));
        return Array.from({ length: count }, (_, j) => ({
          r:
            f.inner === 0
              ? f.outer * 0.62
              : f.outer - ((j + 0.5) * width) / count,
          wide: f.inner === 0 ? f.outer * 0.5 : (width / count) * 0.84,
        }));
      }),
    ];
    const top = flats[levels - 1] as (typeof flats)[number];
    /** How far out from the hill's middle, before the outline */
    const fromMiddle = (cell: Module) => {
      const dx = cell.cx - centre.x;
      const dz = cell.cz - centre.z;
      return Math.hypot(dx, dz) / outline(Math.atan2(dz, dx));
    };
    const inRow = (cell: Module) => {
      const d = fromMiddle(cell);
      return (
        d < top.outer * 0.8 ||
        rows.some((row) => Math.abs(d - row.r) < row.wide * 0.6)
      );
    };
    const tallest = top.y + 10.4 * s + 1;
    return {
      air: (look, box) => [
        createDrift({
          ...box,
          bottom: 0,
          colours: [look.mist],
          count: 14,
          fall: [0.02, 0.08],
          height: tallest * 0.75,
          opacity: 0.26,
          seed: 77,
          shape: "soft",
          size: 9 * grow,
          spin: 0,
          sway: 3.4,
          width: half * 2.6,
        }),
      ],
      canopy: inRow,
      tallest,
      make: (look, kit) => {
        const { blades, base, random, size, tileOf, under } = kit;
        const parts = new THREE.Group();
        const leafSize = 2.2 * (size / 29) ** 0.85;
        // The hill and the trees' wood fold down together
        const land = new THREE.Group();
        const hill = new THREE.Mesh(
          terraceBody({ ...terrace, top: look.soil, wall: look.wall }).geometry,
          new THREE.MeshStandardMaterial({
            roughness: 0.95,
            vertexColors: true,
          }),
        );
        hill.position.set(centre.x, 0, centre.z);
        hill.castShadow = true;
        hill.receiveShadow = true;
        land.add(hill);

        // The rows of tea, clipped round on top
        const tea: CardPose[] = [];
        for (const row of rows) {
          const length = 2 * Math.PI * row.r;
          const steps = Math.max(16, Math.round(length / (0.55 * grow)));
          const path = Array.from({ length: steps + 1 }, (_, k) => {
            const at = around((k / steps) * Math.PI * 2, row.r);
            return new THREE.Vector3(at.x, 0, at.z);
          });
          // The row's bushes: a soft rise and fall along it, one bush to
          // about a module and a quarter
          const bushes = Math.round(length / (1.25 * grow));
          for (const pose of hedgeCards({
            grid,
            high: 1.05 * grow,
            leaf: leafSize * 0.5,
            path,
            rand: random,
            step: 0.34 * grow,
            tileOf,
            tones: look.bush,
            wide: row.wide,
          })) {
            // Not over the steps, nor into a tree's trunk
            const r = Math.hypot(
              pose.position.x - centre.x,
              pose.position.z - centre.z,
            );
            if (
              apart(
                Math.atan2(
                  pose.position.z - centre.z,
                  pose.position.x - centre.x,
                ),
                PATH,
              ) *
                r <
              0.8 * grow
            ) {
              continue;
            }
            if (
              trees.some(
                (tree) =>
                  Math.hypot(
                    pose.position.x - tree.x,
                    pose.position.z - tree.z,
                  ) <
                  0.9 * s,
              )
            ) {
              continue;
            }
            const dx = pose.position.x - centre.x;
            const dz = pose.position.z - centre.z;
            const a = Math.atan2(dz, dx);
            pose.position.y =
              pose.position.y * (0.8 + 0.2 * Math.cos(a * bushes) ** 2) +
              heightAt(Math.hypot(dx, dz) / outline(a));
            tea.push(pose);
          }
        }

        // The shade trees: tall trunks, light crowns high over the tea
        const atlas = leafCardAtlas(look.leaf);
        const crownPoses: CardPose[] = [];
        const woods: ReturnType<typeof crownWood>[] = [];
        for (const tree of trees) {
          crownPoses.push(
            ...placeCards(
              sprayCrown({
                density: 3.8,
                grid: shiftedGrid(grid, tree.x, tree.z),
                leaf: leafSize * 0.8,
                rand: random,
                sprays: tree.sprays,
                sun: kit.side.sun,
                tileOf,
                tones: { lit: look.crown, mix: look.mix, shade: look.deep },
                view: kit.side.toward,
              }),
              tree.x,
              tree.y,
              tree.z,
            ),
          );
          const wood = crownWood({
            bark: "bark",
            colour: look.bark,
            limbGap: 2.4 * s,
            radius: 0.36 * s,
            rand: random,
            rings: 0,
            sprays: tree.sprays,
          });
          wood.group.position.set(tree.x, tree.y, tree.z);
          woods.push(wood);
        }
        const first = woods[0] as (typeof woods)[number];
        land.add(
          joinedWood(
            woods.map((wood) => wood.group),
            first.material,
          ),
        );
        // Stone steps straight up the hill, one to about half a module
        const steps: THREE.BufferGeometry[] = [];
        const reachTop = top.outer * 0.9;
        for (let r = terrace.radius + 0.3; r > reachTop; r -= 0.5 * grow) {
          const at = around(PATH, r);
          steps.push(
            new THREE.BoxGeometry(0.42 * grow, 0.22, 1.2 * grow)
              .rotateY(-PATH)
              .translate(at.x, heightAt(r) - 0.06, at.z),
          );
        }
        const stair = new THREE.Mesh(
          joinGeometries(steps),
          new THREE.MeshStandardMaterial({ color: look.wall, roughness: 0.9 }),
        );
        stair.material.color.lerp(new THREE.Color(0xe8_e0_d0), 0.55);
        stair.castShadow = true;
        stair.receiveShadow = true;
        land.add(stair);
        parts.add(land);

        const teaCards = foliageMaterial(leafAtlas(true), kit.state, "card");
        const leafCards = foliageMaterial(atlas, kit.state, "card");
        const rowsSet = new Foliage(
          tea,
          teaCards.material,
          teaCards.depth,
          random,
        );
        // Rhododendrons in flower: some of the crowns' cards are red trusses
        const trusses: CardPose[] = [];
        if (look.bloom) {
          for (let i = crownPoses.length - 1; i >= 0; i--) {
            if (random() > look.bloom.share) continue;
            const pose = crownPoses[i] as CardPose;
            pose.variant = random() < 0.5 ? 1 : 3;
            pose.tone = new THREE.Color(
              look.bloom.tones[
                Math.floor(random() * look.bloom.tones.length)
              ] as number,
            ).multiplyScalar(0.9 + 0.2 * random());
            pose.size *= 0.85;
            pose.position.addScaledVector(pose.normal, 0.18);
            trusses.push(pose);
            crownPoses.splice(i, 1);
          }
        }
        const crowns = new Foliage(
          crownPoses,
          leafCards.material,
          leafCards.depth,
          random,
        );
        parts.add(rowsSet.mesh, crowns.mesh);
        const sets = [rowsSet, crowns];
        if (trusses.length > 0) {
          const flowerCards = foliageMaterial(flowerAtlas(), kit.state, "card");
          const blooms = new Foliage(
            trusses,
            flowerCards.material,
            flowerCards.depth,
            random,
          );
          parts.add(blooms.mesh);
          sets.push(blooms);
        }

        // Grass round the hill's foot, in the corners and the finder eyes
        const tufts = grassHedge({
          blades,
          cells: grid.darks,
          colours: look.grass,
          grow: grow * 0.6,
          inner: 0.05,
          rand: random,
          skip: (cell) => fromMiddle(cell) < terrace.radius + 0.4,
        });
        if (tufts) parts.add(tufts);
        const marks = accentMarks({
          colours: look.flecks,
          dark: kit.dark,
          grid,
          into: parts,
          kind: () => "leaf",
          rand: random,
          share: 0.5,
          where: under,
        });
        const pale = new THREE.Color(look.pale);
        return {
          accents: marks.placed.length,
          foliage: sets,
          group: parts,
          turn(curves, t) {
            turnSets(sets, curves.k, t);
            foldBody(land, curves.k);
            turnGrass(tufts, curves.k);
            paleMarks(marks.materials, pale, base.stone.uStone.value);
          },
        };
      },
    };
  },
});
