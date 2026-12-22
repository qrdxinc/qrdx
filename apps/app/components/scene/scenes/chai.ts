import * as THREE from "three";
import {
  biscuitGeometry,
  type FoodLook,
  type FoodSetting,
  fillDisc,
  foodScene,
  kettle,
  liquidTexture,
  metalTexture,
  metalTopTexture,
  stickGeometry,
  trayBody,
  vesselProfile,
} from "./organic-food-kit";
import {
  foliageMaterial,
  type LeafPaint,
  leafCardAtlas,
  ORGANIC_HERO,
  ORGANIC_LIGHT,
  ORGANIC_VIEW,
} from "./organic-kit";
import {
  bodyMaterial,
  clayTexture,
  darksWithin,
  latheBody,
  lyingCards,
  pieceMaterial,
  risingAir,
  roundedBlock,
  shadowed,
  spacedDarks,
  woodTexture,
} from "./organic-solids";
import type { SceneDefinition } from "./types";

/**
 * Chai in the organic look. Seen from straight above it is a plain code:
 * the dark modules under the tea things in a deep chai brown, the rest in
 * the board's wood, the finder eyes their own tone. At an angle the tiles
 * pale to stone and a wooden board stands on them with a small metal
 * kettle, a clay kulhad of chai in front with steam over it, a plate of
 * round biscuits, a kulhad in each side eye, and cardamom pods, cinnamon,
 * sugar cubes and tea leaves about them. As it turns the board and the tea
 * things fold down into the slab and every biscuit, pod and leaf comes
 * down onto its module. Warm and calm: one slow steam, nothing else moves.
 */

export const CHAI_IDS = ["masala", "elaichi", "kulhad"] as const;
type ChaiId = (typeof CHAI_IDS)[number];

interface ChaiLook extends FoodLook {
  /** The kettle's and the plate's metal: base, light, deep (CSS) */
  metal: readonly [string, string, string];
  /** The board's wood: base and grain (CSS) */
  wood: readonly [string, string];
}

const LOOKS: Record<ChaiId, ChaiLook> = {
  // Chai brown on a warm wooden board, a brass kettle
  masala: {
    canopy: [0x4a_28_10, 0x4e_2a_12, 0x46_26_0e, 0x52_2c_12],
    ground: [0x3a_26_14, 0x3e_28_16, 0x38_24_12, 0x40_2a_16],
    eye: 0x1f_4a_1c,
    flecks: [0xc8_8a_3a],
    metal: ["#d2a84e", "#f6dc94", "#8a6420"],
    stone: [0xd6_cc_bc, 0xc8_bd_aa],
    wood: ["#c08a56", "#7a4a26"],
  },
  // Cardamom green, a steel kettle on pale wood
  elaichi: {
    canopy: [0x2c_3a_12, 0x30_3e_14, 0x28_36_10, 0x34_42_16],
    ground: [0x1e_32_1a, 0x22_36_1e, 0x1c_30_18, 0x24_38_20],
    eye: 0x5a_26_10,
    flecks: [0x9a_c0_5a],
    metal: ["#c4c8ce", "#f2f4f6", "#7a8088"],
    stone: [0xd2_cc_c0, 0xc4_bd_b0],
    wood: ["#d2a878", "#8a6040"],
  },
  // The kulhad's terracotta, a copper kettle on dark wood
  kulhad: {
    canopy: [0x5a_24_10, 0x60_28_12, 0x54_22_0e, 0x64_2a_14],
    ground: [0x4c_1c_14, 0x52_20_16, 0x48_1a_12, 0x56_22_18],
    eye: 0x1f_4a_1c,
    flecks: [0xd0_7a_3a],
    metal: ["#c8784a", "#f0b088", "#7a3a1e"],
    stone: [0xd6_c8_bc, 0xc8_b8_aa],
    wood: ["#9a6236", "#5a3218"],
  },
};

const TEA_LEAF: LeafPaint = {
  heart: "#3a7a2e",
  shape: "oval",
  tip: "#9ad07a",
  vein: "#cdeeb0",
};

/** Where things stand, as shares of the code's half width. */
const KETTLE = { x: -0.17, z: -0.19 };
const CUP = { x: 0.2, z: 0.2 };
const PLATE = { x: 0.27, z: -0.15 };
const SECOND = { x: -0.31, z: 0.13 };
/** The round tray under the tea things, as a share of the half width, and its floor's foot and thickness */
const TRAY = 0.64;
const TRAY_RING = 0.08;
const TRAY_WALL = 0.22;

/** A clay kulhad: a narrow foot flaring a little to a thick lip. */
const kulhadProfile = (size: number) =>
  vesselProfile({
    depth: 2.3 * size,
    foot: 0.82 * size,
    radius: 1.22 * size,
    ring: 0.1 * size,
    round: 0.35,
    wall: 0.16 * size,
  });

function chaiBody(setting: FoodSetting) {
  const { big, grow, half, sides } = setting;
  const group = new THREE.Group();

  // ---- A wooden board the size of the code
  const boardMaterial = bodyMaterial(0xff_ff_ff, undefined, 0.78);
  const board = trayBody({
    corner: 2.4 * big,
    half: half + 0.25,
    height: 0.75 * grow,
    material: boardMaterial,
  });
  group.add(board.group);
  // ---- A round tray of the kettle's metal, its floor a little above the board
  const metal = bodyMaterial(0xff_ff_ff, undefined, 0.32);
  metal.metalness = 0.6;
  const trayShape = vesselProfile({
    depth: 0.55 * grow,
    foot: TRAY * half * 0.9,
    radius: TRAY * half,
    ring: TRAY_RING,
    round: 0.9,
    wall: TRAY_WALL,
  });
  const tray = new THREE.Mesh(latheBody(trayShape.profile, 96), metal);
  tray.position.y = board.top;
  group.add(tray);
  const top = board.top + trayShape.inside(0).y;
  // Its floor brushed in circles round the middle
  const floorMaterial = bodyMaterial(0xff_ff_ff, undefined, 0.3);
  floorMaterial.metalness = 0.55;
  group.add(fillDisc(trayShape.inside(0.02).r, top + 0.01, floorMaterial, 96));

  // ---- The kettle (spout to the right)
  const pot = kettle({
    height: 7.2 * big,
    material: metal,
    radius: 3.1 * big,
    trim: bodyMaterial(0x2a_1c_14, undefined, 0.5),
  });
  pot.group.position.set(KETTLE.x * half, top, KETTLE.z * half);
  pot.group.rotation.y = Math.PI / 4;
  group.add(pot.group);
  pot.group.updateMatrixWorld(true);
  const spout = pot.spout.clone().applyMatrix4(pot.group.matrixWorld);

  // ---- Kulhads: the big one in front, one in each side eye
  const clay = bodyMaterial(0xff_ff_ff, clayTexture("#b4552c"), 0.85);
  const chai = bodyMaterial(
    0xff_ff_ff,
    liquidTexture({
      base: "#b07a48",
      deep: "#7a4a26",
      drops: "#e8c89a",
      sheen: "#fff0d8",
    }),
    0.25,
  );
  const cups = [
    {
      at: new THREE.Vector3(CUP.x * half, top, CUP.z * half),
      size: 2.05 * big,
    },
    {
      at: new THREE.Vector3(SECOND.x * half, top, SECOND.z * half),
      size: 1.7 * big,
    },
    ...sides.map((eye) => ({
      at: new THREE.Vector3(eye.x, board.top, eye.z),
      size: 1.45 * grow,
    })),
  ];
  for (const { at, size } of cups) {
    const shape = kulhadProfile(size);
    const cup = new THREE.Mesh(latheBody(shape.profile, 40), clay);
    cup.position.copy(at);
    group.add(cup);
    const level = shape.inside(0.86);
    const fill = fillDisc(level.r, at.y + level.y, chai);
    fill.position.x = at.x;
    fill.position.z = at.z;
    group.add(fill);
  }

  // ---- A shallow plate for the biscuits
  const plateShape = vesselProfile({
    depth: 0.5 * grow,
    foot: 2.5 * big,
    radius: 3.5 * big,
    ring: 0.1,
    round: 0.9,
    wall: 0.14,
  });
  const plateMaterial = bodyMaterial(0xff_ff_ff, undefined, 0.3);
  plateMaterial.metalness = 0.55;
  const plate = new THREE.Mesh(
    latheBody(plateShape.profile, 56),
    plateMaterial,
  );
  plate.position.set(PLATE.x * half, top, PLATE.z * half);
  group.add(plate);
  shadowed(group);

  const maps = new Map<
    ChaiId,
    { floor: THREE.Texture; metal: THREE.Texture; wood: THREE.Texture }
  >();
  const paint = (id: ChaiId) => {
    const look = LOOKS[id];
    let made = maps.get(id);
    if (!made) {
      const wood = woodTexture(look.wood[0], look.wood[1]);
      wood.repeat.set(1 / 9, 1 / 9);
      made = {
        floor: metalTopTexture(...look.metal),
        metal: metalTexture(...look.metal),
        wood,
      };
      maps.set(id, made);
    }
    boardMaterial.map = made.wood;
    boardMaterial.needsUpdate = true;
    metal.map = made.metal;
    metal.needsUpdate = true;
    plateMaterial.map = made.metal;
    plateMaterial.needsUpdate = true;
    floorMaterial.map = made.floor;
    floorMaterial.needsUpdate = true;
  };
  const cupTop = top + kulhadProfile(2.05 * big).inside(0.86).y;
  const steam = [
    risingAir({
      at: new THREE.Vector3(CUP.x * half, cupTop + 0.4, CUP.z * half),
      count: 7,
      height: 7 * grow,
      opacity: 0.3,
      size: 2.4 * grow,
      speed: 0.6,
      width: 1.6 * big,
    }),
    risingAir({
      at: spout.clone().add(new THREE.Vector3(0, 0.3, 0)),
      count: 5,
      height: 5 * grow,
      opacity: 0.22,
      size: 1.8 * grow,
      speed: 0.7,
      width: 1.1 * big,
    }),
  ];
  return {
    effects: setting.motion ? steam : [],
    group,
    paint,
    tallest: top + 7.2 * big + 1.2 * grow,
  };
}

const build = foodScene<ChaiId, ChaiLook>({
  body: chaiBody,
  canopy:
    ({ half }) =>
    (cell) =>
      cell.r < half * TRAY,
  ids: CHAI_IDS,
  looks: LOOKS,
  pieces(setting, _look, kit) {
    const { big, grid, grow, half, side, state } = setting;
    const board = 0.75 * grow;
    const top = board + TRAY_RING + TRAY_WALL;
    const { random } = kit;
    const plateAt = new THREE.Vector3(PLATE.x * half, 0, PLATE.z * half);

    // ---- Biscuits on the plate, one leaning on another
    const onPlate = darksWithin(grid, plateAt.x, plateAt.z, 2.7 * big).filter(
      (cell) => !cell.eye,
    );
    const biscuits: ReturnType<typeof kit.pose>[] = [];
    for (const [i, cell] of spacedDarks(
      onPlate,
      1.3 * big,
      random,
      7,
    ).entries()) {
      biscuits.push(
        kit.pose(
          cell,
          top + 0.28 + (i % 2) * 0.4 * big,
          2.1 * big,
          2.1 * big,
          0xd8_a0_52,
          {
            jitter: 0.2,
            tip: 0.28,
          },
        ),
      );
    }

    // ---- About the board: a few more biscuits, cardamom, cinnamon, sugar and tea leaves
    const round = grid.darks.filter(
      (cell) =>
        !cell.eye &&
        cell.r > TRAY * half + 0.9 &&
        cell.r < half * 0.97 &&
        cell.edge < 0.95,
    );
    const pods: ReturnType<typeof kit.pose>[] = [];
    const sticks: ReturnType<typeof kit.pose>[] = [];
    const sugar: ReturnType<typeof kit.pose>[] = [];
    const leaves: typeof round = [];
    for (const [i, cell] of spacedDarks(
      round,
      2.2 * big,
      random,
      30,
    ).entries()) {
      const kind = i % 6;
      if (kind === 0) {
        biscuits.push(
          kit.pose(cell, board, 2.1 * big, 2.1 * big, 0xd8_a0_52, {
            tip: 0.05,
          }),
        );
      } else if (kind === 1 || kind === 4) {
        pods.push(
          kit.pose(cell, board, 1.15 * big, 1.15 * big, 0x8a_aa_4a, {
            tip: 0.2,
          }),
        );
      } else if (kind === 2) {
        sticks.push(
          kit.pose(cell, board, 2.6 * big, 2.6 * big, 0x8a_4a_24, {
            tip: 0.04,
          }),
        );
      } else if (kind === 3) {
        sugar.push(
          kit.pose(cell, board, 0.9 * big, 0.9 * big, 0xff_fc_f4, { tip: 0.1 }),
        );
      } else {
        leaves.push(cell);
      }
    }
    kit.solid(
      biscuits,
      biscuitGeometry(0.22),
      pieceMaterial(state, { roughness: 0.8 }),
    );
    kit.solid(
      pods,
      new THREE.SphereGeometry(0.5, 14, 8)
        .scale(1, 0.5, 0.56)
        .translate(0, 0.25, 0),
      pieceMaterial(state, { roughness: 0.7 }),
    );
    kit.solid(
      sticks,
      stickGeometry(0.2),
      pieceMaterial(state, { roughness: 0.85 }),
    );
    kit.solid(
      sugar,
      roundedBlock(1, 0.9, 1, 0.12),
      pieceMaterial(state, { roughness: 0.9 }),
    );
    kit.cards(
      lyingCards({
        cells: leaves,
        lift: 0.25,
        rand: random,
        size: 2.3 * big,
        tileOf: kit.tileOf,
        tones: [0x3e_8a_36, 0x4a_96_3e, 0x36_7a_30],
        view: side.toward,
        y: board + 0.1,
      }),
      foliageMaterial(leafCardAtlas(TEA_LEAF), state, "card"),
    );
  },
});

/** The scene: calm light and one soft shadow, a slow steam, a quick soft turn. */
export const chai: SceneDefinition = {
  id: "chai",
  limits: { maxW: 1, maxH: 1 },
  angled: ORGANIC_VIEW,
  ...ORGANIC_LIGHT,
  hero: ORGANIC_HERO,
  build,
};
