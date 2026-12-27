import * as THREE from "three";
import {
  bananaLeafTexture,
  chilliGeometry,
  crepeTexture,
  type FoodLook,
  type FoodSetting,
  fillDisc,
  foodScene,
  leafPlateGeometry,
  liquidTexture,
  metalTexture,
  rollGeometry,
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
  latheBody,
  lyingCards,
  pieceMaterial,
  risingAir,
  shadowed,
  spacedDarks,
  woodTexture,
} from "./organic-solids";
import type { SceneDefinition } from "./types";

/**
 * A masala dosa in the organic look. Seen from straight above it is a
 * plain code: the dark modules along the dosa in a deep golden brown, the
 * rest in the board's tone, the finder eyes their own. At an angle the
 * tiles pale to stone and a wooden board stands on them with a big piece
 * of banana leaf, a long golden dosa rolled across it (its open ends show
 * the roll and the potato inside), two vadas, sambar in a steel bowl in
 * the back finder eye and coconut and tomato chutney in the two side
 * ones, a tumbler of filter coffee in its dabara at the front, and curry
 * leaves and dried red chillies on the leaf; a little steam rises. As it turns the board, the leaf and the dosa fold down into
 * the slab and every leaf and chilli comes down onto its module.
 */

export const DOSA_IDS = ["leaf", "ghee", "chilli"] as const;
type DosaId = (typeof DOSA_IDS)[number];

interface DosaLook extends FoodLook {
  /** The board's wood: base and grain (CSS) */
  wood: readonly [string, string];
}

const LOOKS: Record<DosaId, DosaLook> = {
  // The dosa's gold over banana-leaf greens
  leaf: {
    canopy: [0x4c_2e_0e, 0x50_32_10, 0x48_2c_0c, 0x54_34_12],
    ground: [0x1a_34_18, 0x1e_38_1c, 0x18_30_16, 0x20_3a_1e],
    eye: 0x5a_1c_10,
    flecks: [0xe8_a8_3a],
    stone: [0xd4_cc_bc, 0xc6_bd_aa],
    wood: ["#8a5a32", "#4e2e16"],
  },
  // Ghee gold on a pale board
  ghee: {
    canopy: [0x5a_3a_0c, 0x5e_3e_0e, 0x56_38_0a, 0x62_40_10],
    ground: [0x42_2c_12, 0x46_30_14, 0x3e_2a_10, 0x4a_32_16],
    eye: 0x1f_4a_1c,
    flecks: [0xf0_c0_4a],
    stone: [0xd6_cc_bc, 0xc8_bd_aa],
    wood: ["#c8a070", "#8a6040"],
  },
  // Red chilli browns on a dark board
  chilli: {
    canopy: [0x5a_1c_0e, 0x60_20_10, 0x54_1a_0c, 0x64_22_12],
    ground: [0x46_16_16, 0x4a_18_18, 0x42_14_14, 0x4e_1a_1a],
    eye: 0x1f_4a_1c,
    flecks: [0xe0_5a_2a],
    stone: [0xd6_c8_bc, 0xc8_b8_aa],
    wood: ["#6a3e24", "#3a1e10"],
  },
};

const CURRY_LEAF: LeafPaint = {
  heart: "#2e6a22",
  shape: "oval",
  tip: "#7ab454",
  vein: "#b8e098",
};

/** The leaf as shares of the half width; the dosa's length (share) and radius (modules, times `big`). */
const LEAF = { curl: 0.7, length: 1.9, width: 1.2 };
const DOSA = { length: 1.5, radius: 1.75 };

/**
 * The dosa and the leaf lie along this line on the floor: a little off the
 * view's left to right, so the roll's open end turns towards the camera.
 */
const TURN = 0.4;
const ACROSS = new THREE.Vector3(Math.cos(TURN), 0, -Math.sin(TURN));
/** The filter coffee: a tumbler in its dabara at the board's front corner (shares of the half width). */
const COFFEE = { x: 0.56, z: 0.6 };

function dosaBody(setting: FoodSetting) {
  const { back, big, grow, half, sides } = setting;
  const group = new THREE.Group();

  // ---- A wooden board, a big piece of banana leaf on it
  const boardMaterial = bodyMaterial(0xff_ff_ff, undefined, 0.78);
  const board = trayBody({
    corner: 2.4 * big,
    half: half + 0.25,
    height: 0.7 * grow,
    material: boardMaterial,
  });
  group.add(board.group);
  const top = board.top;
  const leaf = new THREE.Mesh(
    leafPlateGeometry({
      curl: LEAF.curl * grow,
      length: half * LEAF.length,
      width: half * LEAF.width,
    }),
    bodyMaterial(0xff_ff_ff, bananaLeafTexture("#6aa448", "#2f6a28"), 0.62),
  );
  leaf.rotation.y = TURN;
  leaf.position.y = top;
  group.add(leaf);
  const onLeaf = top + 0.1;

  // ---- The dosa, rolled, lying along the leaf; potato showing at its ends
  const length = DOSA.length * half;
  const radius = DOSA.radius * big;
  const crepe = crepeTexture("#d49034", "#8a4a14");
  const dosaMaterial = bodyMaterial(0xff_ff_ff, crepe, 0.55);
  dosaMaterial.side = THREE.DoubleSide;
  const roll = new THREE.Mesh(
    rollGeometry({ length, radius, taper: 0.24 }),
    dosaMaterial,
  );
  roll.rotation.y = TURN;
  roll.position.y = onLeaf;
  group.add(roll);
  const potato = bodyMaterial(0xe0_b0_48, undefined, 0.9);
  // The filling fills the roll's inner turn and shows at both ends
  for (const end of [-1, 1]) {
    const scale = end < 0 ? 1 : 1 - 0.24;
    const lump = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), potato);
    lump.scale.set(radius * 1.1, radius * 0.5 * scale, radius * 0.5 * scale);
    lump.position
      .copy(ACROSS)
      .multiplyScalar(end * (length / 2 - radius * 0.9))
      .setY(onLeaf + radius * scale);
    lump.rotation.y = TURN;
    group.add(lump);
  }

  // ---- Two vadas in front of the dosa
  const vadaTexture = crepeTexture("#b4621c", "#5a2a0a");
  vadaTexture.repeat.set(2, 1);
  const vadaMaterial = bodyMaterial(0xff_ff_ff, vadaTexture, 0.7);
  const vada = new THREE.TorusGeometry(1.25 * big, 0.62 * big, 14, 32).rotateX(
    -Math.PI / 2,
  );
  vada.scale(1, 0.8, 1);
  for (const [x, z, lift] of [
    [0.12, 0.42, 0],
    [-0.08, 0.5, 0.25],
  ] as const) {
    const one = new THREE.Mesh(vada, vadaMaterial);
    const under = leafLift(x * half, z * half, half, grow) ?? 0.08;
    one.position.set(x * half, top + under + 0.45 * big + lift, z * half);
    one.rotation.set(lift * 0.6, 0, lift * 0.4);
    group.add(one);
  }

  // ---- Sambar in the back eye, coconut and tomato chutney in the side eyes
  const steel = bodyMaterial(
    0xff_ff_ff,
    metalTexture("#c4c8ce", "#f2f4f6", "#7a8088"),
    0.3,
  );
  steel.metalness = 0.6;
  const bowls = [
    {
      at: back,
      fill: liquidTexture({
        base: "#c8661e",
        deep: "#8a3a10",
        drops: "#f0a040",
        specks: "#4a7a22",
        sheen: "#ffe0b8",
      }),
      radius: 3,
    },
    {
      at: sides[0] as THREE.Vector3,
      fill: liquidTexture({
        base: "#f4f0e2",
        deep: "#ddd6c2",
        specks: "#2a2a1a",
        sheen: "#ffffff",
      }),
      radius: 2.55,
    },
    {
      at: sides[1] as THREE.Vector3,
      fill: liquidTexture({
        base: "#c8361e",
        deep: "#8a1e10",
        drops: "#f07040",
        sheen: "#ffd0c0",
      }),
      radius: 2.55,
    },
  ];
  for (const bowl of bowls) {
    const shape = vesselProfile({
      depth: 1.4 * grow,
      foot: bowl.radius * 0.5,
      radius: bowl.radius,
      ring: 0.12,
      round: 0.85,
      wall: 0.18,
    });
    const vessel = new THREE.Mesh(latheBody(shape.profile, 48), steel);
    vessel.position.set(bowl.at.x, top, bowl.at.z);
    group.add(vessel);
    const level = shape.inside(0.8);
    const fill = fillDisc(
      level.r,
      top + level.y,
      bodyMaterial(0xff_ff_ff, bowl.fill, 0.3),
    );
    fill.position.x = bowl.at.x;
    fill.position.z = bowl.at.z;
    group.add(fill);
  }

  // ---- Filter coffee: a steel tumbler standing in its dabara
  const coffeeAt = new THREE.Vector3(COFFEE.x * half, 0, COFFEE.z * half);
  const dabara = vesselProfile({
    depth: 1.5 * big,
    foot: 1.5 * big,
    radius: 2.7 * big,
    ring: 0.1,
    round: 0.35,
    wall: 0.14,
  });
  const saucer = new THREE.Mesh(latheBody(dabara.profile, 48), steel);
  saucer.position.set(coffeeAt.x, top, coffeeAt.z);
  group.add(saucer);
  const tumblerShape = vesselProfile({
    depth: 4.4 * big,
    foot: 1.15 * big,
    radius: 1.5 * big,
    ring: 0.1,
    round: 0.15,
    wall: 0.12,
  });
  const tumblerFoot = top + dabara.inside(0).y;
  const tumbler = new THREE.Mesh(latheBody(tumblerShape.profile, 48), steel);
  tumbler.position.set(coffeeAt.x, tumblerFoot, coffeeAt.z);
  group.add(tumbler);
  const froth = tumblerShape.inside(0.88);
  const coffeeTop = fillDisc(
    froth.r,
    tumblerFoot + froth.y,
    bodyMaterial(
      0xff_ff_ff,
      liquidTexture({
        base: "#d2a87a",
        deep: "#9a6a42",
        drops: "#f2dcc0",
        sheen: "#fff4e4",
      }),
      0.5,
    ),
  );
  coffeeTop.position.x = coffeeAt.x;
  coffeeTop.position.z = coffeeAt.z;
  group.add(coffeeTop);
  shadowed(group);

  const woods = new Map<DosaId, THREE.Texture>();
  const paint = (id: DosaId) => {
    let wood = woods.get(id);
    if (!wood) {
      wood = woodTexture(...LOOKS[id].wood);
      wood.repeat.set(1 / 9, 1 / 9);
      woods.set(id, wood);
    }
    boardMaterial.map = wood;
    boardMaterial.needsUpdate = true;
  };
  const steam = [
    risingAir({
      at: new THREE.Vector3(0, onLeaf + radius * 1.6, 0),
      count: 7,
      height: 6 * grow,
      opacity: 0.26,
      size: 2.6 * grow,
      speed: 0.7,
      width: length * 0.4,
    }),
    risingAir({
      at: new THREE.Vector3(
        coffeeAt.x,
        tumblerFoot + froth.y + 0.3,
        coffeeAt.z,
      ),
      count: 5,
      height: 5 * grow,
      opacity: 0.3,
      size: 1.8 * grow,
      speed: 0.6,
      width: 1.1 * big,
    }),
  ];
  return {
    effects: setting.motion ? steam : [],
    group,
    paint,
    tallest: Math.max(onLeaf + radius * 2 + 1.6 * big, tumblerFoot + 4.6 * big),
  };
}

/** How far a point on the floor is from the dosa's line, and along it. */
const fromDosa = (x: number, z: number) => ({
  across: Math.abs(z * ACROSS.x - x * ACROSS.z),
  along: Math.abs(x * ACROSS.x + z * ACROSS.z),
});

/** The leaf's top over a point on the floor (as leafPlateGeometry curls it), or null off the leaf. */
function leafLift(x: number, z: number, half: number, grow: number) {
  const { across, along } = fromDosa(x, z);
  const u = along / ((LEAF.length * half) / 2);
  if (u >= 0.92) return null;
  const outline = (1 - u ** 5) ** 0.5;
  const w = across / (((LEAF.width * half) / 2) * outline);
  if (w >= 0.88) return null;
  return LEAF.curl * grow * w * w + 0.08;
}

const build = foodScene<DosaId, DosaLook>({
  body: dosaBody,
  canopy:
    ({ big, half }) =>
    (cell) => {
      const { across, along } = fromDosa(cell.cx, cell.cz);
      return (
        across < DOSA.radius * big + 0.8 &&
        along < (DOSA.length * half) / 2 + 0.5
      );
    },
  ids: DOSA_IDS,
  looks: LOOKS,
  pieces(setting, _look, kit) {
    const { big, grid, grow, half, side, state } = setting;
    const { random } = kit;
    // On the leaf, clear of the dosa and the vadas: curry leaves and dried chillies
    const vadas = [
      new THREE.Vector3(0.12 * half, 0, 0.42 * half),
      new THREE.Vector3(-0.08 * half, 0, 0.5 * half),
    ];
    const free = grid.darks.filter((cell) => {
      if (cell.eye || cell.edge > 0.94) return false;
      if (fromDosa(cell.cx, cell.cz).across < DOSA.radius * big + 1)
        return false;
      if (leafLift(cell.cx, cell.cz, half, grow) === null) return false;
      return vadas.every(
        (v) => Math.hypot(cell.cx - v.x, cell.cz - v.z) > 2.6 * big,
      );
    });
    const chillies: ReturnType<typeof kit.pose>[] = [];
    const leaves: typeof free = [];
    for (const [i, cell] of spacedDarks(
      free,
      2.1 * big,
      random,
      30,
    ).entries()) {
      const y = 0.7 * grow + (leafLift(cell.cx, cell.cz, half, grow) ?? 0);
      if (i % 3 === 0) {
        chillies.push(
          kit.pose(cell, y, 2.8 * big, 2.2, 0xb0_1c_12, { tip: 0.08 }),
        );
      } else {
        leaves.push(cell);
      }
    }
    kit.solid(
      chillies,
      chilliGeometry(),
      pieceMaterial(state, { roughness: 0.45, vertexColors: true }),
    );
    const cards = lyingCards({
      cells: leaves,
      lift: 0.3,
      rand: random,
      size: 2 * big,
      tileOf: kit.tileOf,
      tones: [0x2e_6a_22, 0x3a_7a_2a, 0x26_5a_1c],
      view: side.toward,
      y: 0,
    });
    for (const card of cards) {
      const lift =
        leafLift(card.position.x, card.position.z, half, grow) ?? 0.08;
      card.position.y = 0.7 * grow + lift + 0.12;
    }
    kit.cards(cards, foliageMaterial(leafCardAtlas(CURRY_LEAF), state, "card"));
  },
});

/** The scene: calm light and one soft shadow, a little steam, a quick soft turn. */
export const dosa: SceneDefinition = {
  id: "dosa",
  limits: { maxW: 1, maxH: 1 },
  angled: ORGANIC_VIEW,
  ...ORGANIC_LIGHT,
  hero: ORGANIC_HERO,
  build,
};
