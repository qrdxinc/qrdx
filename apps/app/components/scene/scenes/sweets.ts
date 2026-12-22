import * as THREE from "three";
import {
  ballGeometry,
  circlePoints,
  coilGeometry,
  type FoodLook,
  type FoodSetting,
  fillDisc,
  foodScene,
  liquidTexture,
  marigoldGeometry,
  metalTexture,
  metalTopTexture,
  pedaGeometry,
  printTexture,
  ringHomes,
  sheetGeometry,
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
  darksWithin,
  latheBody,
  lyingCards,
  pieceMaterial,
  roundedBlock,
  shadowed,
  spacedDarks,
} from "./organic-solids";
import type { SceneDefinition } from "./types";

/**
 * A thali of Indian sweets in the organic look. Seen from straight above
 * it is a plain code: the dark modules under the thali in a deep sweet
 * family, the rest a shade apart, the finder eyes their own. At an angle
 * the tiles pale to stone and a printed cloth lies on them with a metal
 * thali on it: a pyramid of laddoos at the back, diamonds of barfi with
 * silver leaf at the left, a heap of jalebi coils at the right and pedas
 * at the front, katoris of gulab jamun and rasgulla in the side finder
 * eyes and chopped pistachio in the back one, and marigold heads and
 * leaves on the cloth. As it turns the cloth and the thali fold
 * down into the slab and every sweet and flower comes down onto its
 * module. Festive but calm: nothing moves but the turn.
 */

export const SWEETS_IDS = ["kesar", "pista", "rose"] as const;
type SweetsId = (typeof SWEETS_IDS)[number];

interface SweetsLook extends FoodLook {
  /** The cloth: its ground and its print (CSS) */
  cloth: readonly [string, string];
  /** The thali's metal: base, light, deep (CSS) */
  metal: readonly [string, string, string];
}

const LOOKS: Record<SweetsId, SweetsLook> = {
  // Saffron browns, a brass thali on a maroon cloth
  kesar: {
    canopy: [0x5a_34_10, 0x5e_38_12, 0x56_32_0e, 0x62_3a_14],
    ground: [0x46_26_1a, 0x4a_28_1c, 0x42_24_18, 0x4e_2a_1e],
    eye: 0x6a_14_40,
    flecks: [0xf0_a0_2a],
    cloth: ["#6e1a26", "#b0663a"],
    metal: ["#d2a84e", "#f6dc94", "#8a6420"],
    stone: [0xd6_cc_bc, 0xc8_bd_aa],
  },
  // Pistachio greens, a steel thali on a deep green cloth
  pista: {
    canopy: [0x2e_44_18, 0x32_48_1a, 0x2a_40_16, 0x36_4c_1c],
    ground: [0x22_36_1e, 0x26_3a_22, 0x20_32_1c, 0x28_3e_24],
    eye: 0x6a_14_40,
    flecks: [0xb8_d8_70],
    cloth: ["#1e4a3a", "#6a8a4a"],
    metal: ["#c4c8ce", "#f2f4f6", "#7a8088"],
    stone: [0xd2_cc_c0, 0xc4_bd_b0],
  },
  // Rose and deep plum, a brass thali on a plum cloth
  rose: {
    canopy: [0x5e_1a_32, 0x62_1c_36, 0x5a_18_30, 0x66_1e_38],
    ground: [0x46_18_2a, 0x4a_1a_2e, 0x42_16_28, 0x4e_1c_30],
    eye: 0x1f_4a_1c,
    flecks: [0xf0_8a_b0],
    cloth: ["#4e1a46", "#a0607e"],
    metal: ["#d2a84e", "#f6dc94", "#8a6420"],
    stone: [0xd8_cc_c4, 0xca_bc_b4],
  },
};

const MARIGOLD_LEAF: LeafPaint = {
  heart: "#3e7a2a",
  shape: "oak",
  tip: "#8ac060",
  vein: "#c8e8a8",
};

/** The thali's size and where its floor is, for a code `half` wide. */
function sizes({ big, grow, half }: FoodSetting) {
  const cloth = 0.35 * grow;
  const shape = vesselProfile({
    depth: 0.8 * grow,
    foot: 0.56 * half,
    radius: 0.62 * half,
    ring: 0.06,
    round: 0.9,
    wall: 0.22,
  });
  const floor = cloth + shape.inside(0).y;
  return {
    cloth,
    floor,
    laddoo: 2.3 * big,
    radius: 0.62 * half,
    shape,
    /** The floor's reach, inside the rim */
    within: shape.inside(0.02).r,
  };
}

function sweetsBody(setting: FoodSetting) {
  const { back, big, grow, half, sides } = setting;
  const size = sizes(setting);
  const group = new THREE.Group();

  // ---- A printed cloth over the code
  const clothMaterial = bodyMaterial(0xff_ff_ff, undefined, 0.92);
  group.add(
    trayBody({
      corner: 1.2 * big,
      half: half + 0.25,
      height: size.cloth,
      material: clothMaterial,
    }).group,
  );

  // ---- The thali and its brushed floor
  const metal = bodyMaterial(0xff_ff_ff, undefined, 0.3);
  metal.metalness = 0.6;
  const thali = new THREE.Mesh(latheBody(size.shape.profile, 96), metal);
  thali.position.y = size.cloth;
  group.add(thali);
  const floorMaterial = bodyMaterial(0xff_ff_ff, undefined, 0.3);
  floorMaterial.metalness = 0.55;
  group.add(fillDisc(size.within, size.floor + 0.01, floorMaterial, 96));

  // ---- Katoris: gulab jamun and rasgulla in syrup in the side eyes, pistachio in the back one
  const katori = vesselProfile({
    depth: 1.3 * grow,
    foot: 1.4,
    radius: 2.5,
    ring: 0.1,
    round: 0.85,
    wall: 0.16,
  });
  const smalls = [
    {
      at: sides[0] as THREE.Vector3,
      ball: 0x5a_22_0e,
      fill: ["#b0601e", "#7a3a10"],
    },
    {
      at: sides[1] as THREE.Vector3,
      ball: 0xf8_f2_e4,
      fill: ["#f4ecd8", "#e0d4b8"],
    },
    { at: back, ball: 0, fill: ["#b4cc5a", "#7a9a34"] },
  ];
  const ballShape = new THREE.SphereGeometry(0.5, 20, 14);
  for (const one of smalls) {
    const bowl = new THREE.Mesh(latheBody(katori.profile, 48), metal);
    bowl.position.set(one.at.x, size.cloth, one.at.z);
    group.add(bowl);
    const level = katori.inside(0.86);
    const fill = fillDisc(
      level.r,
      size.cloth + level.y,
      bodyMaterial(
        0xff_ff_ff,
        liquidTexture({
          base: one.fill[0] as string,
          deep: one.fill[1] as string,
          specks: one.ball === 0 ? "#4e6a1e" : undefined,
        }),
        one.ball === 0 ? 0.8 : 0.15,
      ),
    );
    fill.position.x = one.at.x;
    fill.position.z = one.at.z;
    group.add(fill);
    if (one.ball !== 0) {
      const sweet = bodyMaterial(
        one.ball,
        undefined,
        one.ball === 0x5a_22_0e ? 0.3 : 0.6,
      );
      for (const [k, p] of circlePoints(0.62, 3, 0, 0.5).entries()) {
        const ball = new THREE.Mesh(ballShape, sweet);
        const d = 1.25 + 0.08 * k;
        ball.scale.set(d, d * 0.92, d);
        ball.position.set(
          one.at.x + p.x,
          size.cloth + level.y + 0.15,
          one.at.z + p.z,
        );
        group.add(ball);
      }
    }
  }
  shadowed(group);

  const maps = new Map<
    SweetsId,
    { cloth: THREE.Texture; floor: THREE.Texture; metal: THREE.Texture }
  >();
  const paint = (id: SweetsId) => {
    const look = LOOKS[id];
    let made = maps.get(id);
    if (!made) {
      const cloth = printTexture(look.cloth[0], look.cloth[1], 6);
      cloth.repeat.set(1 / (9 * big), 1 / (9 * big));
      made = {
        cloth,
        floor: metalTopTexture(...look.metal),
        metal: metalTexture(...look.metal),
      };
      maps.set(id, made);
    }
    clothMaterial.map = made.cloth;
    clothMaterial.needsUpdate = true;
    metal.map = made.metal;
    metal.needsUpdate = true;
    floorMaterial.map = made.floor;
    floorMaterial.needsUpdate = true;
  };
  return {
    group,
    paint,
    tallest: size.floor + 3.2 * size.laddoo,
  };
}

const build = foodScene<SweetsId, SweetsLook>({
  body: sweetsBody,
  canopy: (setting) => {
    const { radius } = sizes(setting);
    return (cell) => cell.r < radius + 0.3;
  },
  ids: SWEETS_IDS,
  looks: LOOKS,
  pieces(setting, _look, kit) {
    const { big, grid, half, side, state } = setting;
    const size = sizes(setting);
    const { random } = kit;
    const taken = new Set<number>();
    const free = (cell: { eye: boolean; index: number }) =>
      !cell.eye && !taken.has(cell.index);
    /** A spot on the thali's floor: `share` of the way out towards (x, z) */
    const toward = (x: number, z: number, share: number) =>
      new THREE.Vector3(x, 0, z)
        .normalize()
        .multiplyScalar(share * size.within);
    type Pose = ReturnType<typeof kit.pose>;
    const settle = (
      at: THREE.Vector3,
      cell: Parameters<typeof kit.pose>[0],
      pose: Pose,
    ) => {
      taken.add(cell.index);
      pose.position.x = at.x;
      pose.position.z = at.z;
      return pose;
    };

    // ---- A pyramid of laddoos at the back: six, three, one
    const D = size.laddoo;
    const mound = toward(-1, -1, 0.42);
    const laddoos: Pose[] = [];
    const rings = [
      { count: 6, radius: 1.05 * D, y: size.floor },
      { count: 3, radius: 0.6 * D, y: size.floor + 0.72 * D },
      { count: 1, radius: 0, y: size.floor + 1.4 * D },
    ];
    for (const [i, ring] of rings.entries()) {
      const points = circlePoints(
        ring.radius,
        ring.count,
        ring.y,
        i * 0.5,
        mound.x,
        mound.z,
      );
      for (const { at, cell } of ringHomes(grid, points, free)) {
        laddoos.push(
          settle(
            at,
            cell,
            kit.pose(cell, at.y, D, D, 0xf2_a2_26, { jitter: 0, tip: 0.3 }),
          ),
        );
      }
    }
    kit.solid(
      laddoos,
      ballGeometry("laddoo"),
      pieceMaterial(state, { roughness: 0.7 }),
    );

    // ---- Diamonds of barfi at the left, silver leaf on each: cashew and pistachio
    const block = 2.1 * big;
    const tray = toward(-1, 1, 0.48);
    const barfi: Pose[] = [];
    const leaf: Pose[] = [];
    const spots: THREE.Vector3[] = [];
    for (const u of [-1, 0, 1]) {
      for (const v of [-0.5, 0.5]) {
        const along = new THREE.Vector3(1, 0, 1)
          .normalize()
          .multiplyScalar(u * 1.15 * block);
        const across = new THREE.Vector3(-1, 0, 1)
          .normalize()
          .multiplyScalar(v * 1.15 * block);
        spots.push(tray.clone().add(along).add(across).setY(size.floor));
      }
    }
    for (const [i, { at, cell }] of ringHomes(grid, spots, free).entries()) {
      const pose = settle(
        at,
        cell,
        kit.pose(
          cell,
          at.y,
          block,
          block,
          i % 3 === 1 ? 0xb4_cc_7a : 0xf2_e4_c8,
          { jitter: 0, tip: 0 },
        ),
      );
      pose.quaternion.setFromAxisAngle(
        new THREE.Vector3(0, 1, 0),
        (random() - 0.5) * 0.12,
      );
      barfi.push(pose);
      const sheet = kit.pose(
        cell,
        at.y + 0.45 * block,
        0.8 * block,
        1,
        0xe6_e8_ee,
        { jitter: 0, tip: 0 },
      );
      sheet.position.x = at.x;
      sheet.position.z = at.z;
      sheet.quaternion.copy(pose.quaternion);
      leaf.push(sheet);
    }
    kit.solid(
      barfi,
      roundedBlock(1, 0.45, 1, 0.1),
      pieceMaterial(state, { roughness: 0.75 }),
    );
    kit.solid(
      leaf,
      sheetGeometry(),
      pieceMaterial(state, { metalness: 0.7, roughness: 0.25 }),
    );

    // ---- A heap of jalebi at the right, coils lying on coils
    const heap = toward(1, -1, 0.46);
    const coils: Pose[] = [];
    const near = darksWithin(grid, heap.x, heap.z, 0.3 * size.within).filter(
      free,
    );
    const out = (cell: { cx: number; cz: number }) =>
      Math.hypot(cell.cx - heap.x, cell.cz - heap.z);
    const picked = spacedDarks(near, 1.6 * big, random, 10).sort(
      (a, b) => out(a) - out(b),
    );
    for (const [i, cell] of picked.entries()) {
      taken.add(cell.index);
      // The middle coil on top, the next three on the ring below
      const layer = i === 0 ? 2 : i < 4 ? 1 : 0;
      coils.push(
        kit.pose(
          cell,
          size.floor + layer * 0.4 * big,
          2.9 * big,
          2.9 * big,
          0xf0_74_14,
          {
            jitter: 0.15,
            tip: 0.2 + 0.1 * layer,
          },
        ),
      );
    }
    kit.solid(coils, coilGeometry(), pieceMaterial(state, { roughness: 0.2 }));

    // ---- Pedas at the front
    const front = toward(1, 1, 0.5);
    const pedas: Pose[] = [];
    const ring = circlePoints(
      1.15 * 2 * big,
      5,
      size.floor,
      0.3,
      front.x,
      front.z,
    );
    for (const [i, { at, cell }] of ringHomes(
      grid,
      [front.clone().setY(size.floor), ...ring],
      free,
    ).entries()) {
      pedas.push(
        settle(
          at,
          cell,
          kit.pose(
            cell,
            at.y,
            2 * big,
            2 * big,
            i % 2 ? 0xe8_c4_8a : 0xd8_a8_6a,
            { jitter: 0, tip: 0.05 },
          ),
        ),
      );
    }
    kit.solid(pedas, pedaGeometry(), pieceMaterial(state, { roughness: 0.85 }));

    // ---- Marigolds and their leaves on the cloth
    const cloth = grid.darks.filter(
      (cell) =>
        free(cell) &&
        cell.r > size.radius + 0.9 &&
        cell.r < half * 0.95 &&
        cell.edge < 0.95,
    );
    const flowers: Pose[] = [];
    const leaves: typeof cloth = [];
    for (const [i, cell] of spacedDarks(
      cloth,
      2.6 * big,
      random,
      Math.round(18 * big),
    ).entries()) {
      if (i % 3 === 2) {
        leaves.push(cell);
      } else {
        flowers.push(
          kit.pose(
            cell,
            size.cloth,
            2.2 * big,
            2.2 * big,
            i % 2 ? 0xf8_be_1a : 0xf0_78_10,
            {
              tip: 0.12,
            },
          ),
        );
      }
    }
    kit.solid(
      flowers,
      marigoldGeometry(),
      pieceMaterial(state, { roughness: 0.85, vertexColors: true }),
    );
    kit.cards(
      lyingCards({
        cells: leaves,
        lift: 0.3,
        rand: random,
        size: 2.6 * big,
        tileOf: kit.tileOf,
        tones: [0x3e_7a_2a, 0x4a_8a_32, 0x36_6e_26],
        view: side.toward,
        y: size.cloth + 0.1,
      }),
      foliageMaterial(leafCardAtlas(MARIGOLD_LEAF), state, "card"),
    );
  },
});

/** The scene: calm light and one soft shadow, a quick soft turn; nothing else moves. */
export const sweets: SceneDefinition = {
  id: "sweets",
  limits: { maxW: 1, maxH: 1 },
  angled: ORGANIC_VIEW,
  ...ORGANIC_LIGHT,
  hero: ORGANIC_HERO,
  build,
};
