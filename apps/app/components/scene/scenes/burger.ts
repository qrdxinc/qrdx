import * as THREE from "three";
import {
  bakedTexture,
  ballGeometry,
  bundleGeometry,
  drapeGeometry,
  type FoodLook,
  type FoodSetting,
  fillDisc,
  foodScene,
  frillGeometry,
  liquidTexture,
  ringGeometry,
  searTexture,
  sliceFaceTexture,
  smoothProfile,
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
  cutSliceGeometry,
  latheBody,
  lyingCards,
  pieceMaterial,
  roundedDiscProfile,
  shadowed,
  spacedDarks,
  tomatoSliceTexture,
  woodTexture,
} from "./organic-solids";
import type { SceneDefinition } from "./types";

/**
 * A burger in the organic look. Seen from straight above it is a plain
 * code: the dark modules under the burger and the fries in a deep toasted
 * family, the rest in the board's tone, the finder eyes their own. At an
 * angle the tiles pale to stone and a wooden board stands on them with a
 * tall burger in the middle (a toasted bottom bun, a seared patty, a slice
 * of cheese hanging over it, tomato, a frill of lettuce and a seeded top
 * bun), a cup of fries, ketchup and mustard in the side finder eyes and a
 * dip in the back one, and fries, pickles, onion rings, cherry tomatoes
 * and lettuce leaves on the board. As it turns the board and the burger
 * fold down into the slab and every fry and slice comes down onto its
 * module. Nothing moves but the turn.
 */

export const BURGER_IDS = ["classic", "garden", "smoky"] as const;
type BurgerId = (typeof BURGER_IDS)[number];

interface BurgerLook extends FoodLook {
  /** The fries cup's paper */
  cup: number;
  /** The board's wood: base and grain (CSS) */
  wood: readonly [string, string];
}

const LOOKS: Record<BurgerId, BurgerLook> = {
  // Toasted browns on a warm board, a red cup
  classic: {
    canopy: [0x4e_2a_12, 0x52_2c_14, 0x4a_28_10, 0x56_2e_16],
    ground: [0x3a_24_14, 0x3e_26_16, 0x38_22_12, 0x40_28_18],
    eye: 0x5e_14_10,
    flecks: [0xe0_a8_3a],
    cup: 0xb8_2a_22,
    stone: [0xd6_cc_bc, 0xc8_bd_aa],
    wood: ["#c08a56", "#7a4a26"],
  },
  // Lettuce greens on pale wood, a green cup
  garden: {
    canopy: [0x2a_3e_14, 0x2e_42_16, 0x28_3a_12, 0x32_46_18],
    ground: [0x1c_32_1e, 0x20_36_22, 0x1a_30_1c, 0x22_38_24],
    eye: 0x5e_14_10,
    flecks: [0x9a_c8_5a],
    cup: 0x3e_7a_2e,
    stone: [0xd2_cc_c0, 0xc4_bd_b0],
    wood: ["#d2a878", "#8a6040"],
  },
  // Charcoal on dark wood, a black cup
  smoky: {
    canopy: [0x3a_2a_24, 0x3e_2c_26, 0x36_28_22, 0x42_30_2a],
    ground: [0x2a_24_22, 0x2e_26_24, 0x28_22_20, 0x30_28_26],
    eye: 0x6a_18_10,
    flecks: [0xe8_a0_40],
    cup: 0x2a_26_24,
    stone: [0xd4_cc_c4, 0xc6_bd_b4],
    wood: ["#7a5236", "#3e2818"],
  },
};

const LETTUCE: LeafPaint = {
  heart: "#5aa83a",
  shape: "oval",
  tip: "#c8e890",
  vein: "#e8f6c8",
};

/** The burger's and the fries cup's sizes and places for a code `half` wide. */
function sizes({ big, grow, half }: FoodSetting) {
  const board = 0.75 * grow;
  const radius = 0.3 * half;
  const layers = {
    bottom: 1.7 * big,
    patty: 1.6 * big,
    tomato: 0.45 * big,
    top: 3.4 * big,
  };
  const cup = {
    depth: 4.2 * big,
    radius: 0.13 * half,
    x: 0.56 * half,
    z: -0.1 * half,
  };
  return { board, cup, layers, radius };
}

function burgerBody(setting: FoodSetting) {
  const { big, grow, half, back, sides } = setting;
  const size = sizes(setting);
  const R = size.radius;
  const { bottom, patty, tomato, top } = size.layers;
  const group = new THREE.Group();

  // ---- A wooden board the size of the code
  const boardMaterial = bodyMaterial(0xff_ff_ff, undefined, 0.78);
  group.add(
    trayBody({
      corner: 2.4 * big,
      half: half + 0.25,
      height: size.board,
      material: boardMaterial,
    }).group,
  );

  // ---- The burger, bottom to top
  let y = size.board;
  const crumb = bodyMaterial(
    0xff_ff_ff,
    bakedTexture("#efc684", "#c8782e"),
    0.75,
  );
  const base = new THREE.Mesh(
    latheBody(
      [
        ...smoothProfile([
          [0, 0],
          [0.9 * R, 0],
          [R, 0.35 * bottom],
          [R, 0.75 * bottom],
          [0.95 * R, bottom],
        ]),
        [0, bottom],
      ],
      72,
    ),
    crumb,
  );
  base.position.y = y;
  group.add(base);
  y += bottom;
  const seared = searTexture("#5a2c14", "#24100a");
  seared.repeat.set(3, 1);
  const meat = new THREE.Mesh(
    latheBody(roundedDiscProfile(1.06 * R, patty, 0.45 * patty), 72),
    bodyMaterial(0xff_ff_ff, seared, 0.85),
  );
  meat.position.y = y - 0.05;
  group.add(meat);
  y += patty - 0.05;
  const cheese = new THREE.Mesh(
    drapeGeometry({ fall: 1.5 * big, over: 0.92 * R, size: 2.05 * R }),
    new THREE.MeshStandardMaterial({
      color: 0xf2_b0_2a,
      roughness: 0.45,
      side: THREE.DoubleSide,
    }),
  );
  cheese.position.y = y + 0.02;
  cheese.rotation.y = Math.PI / 4 + 0.2;
  group.add(cheese);
  y += 0.06;
  const tomatoes = new THREE.Mesh(
    cutSliceGeometry(),
    bodyMaterial(0xff_ff_ff, tomatoSliceTexture(), 0.45),
  );
  for (const k of [0, 1, 2]) {
    const slice = tomatoes.clone();
    const a = (k / 3) * Math.PI * 2 + 0.4;
    slice.scale.set(0.95 * R, tomato / 0.12, 0.95 * R);
    slice.position.set(Math.cos(a) * 0.42 * R, y, Math.sin(a) * 0.42 * R);
    group.add(slice);
  }
  y += tomato;
  const lettuce = new THREE.Mesh(
    frillGeometry({
      edge: 0xc4_e4_84,
      heart: 0x4a_9a_32,
      inner: 0.45 * R,
      lift: 0.9 * big,
      radius: 1.2 * R,
      waves: 9,
    }),
    new THREE.MeshStandardMaterial({
      color: 0xff_ff_ff,
      roughness: 0.55,
      side: THREE.DoubleSide,
      vertexColors: true,
    }),
  );
  lettuce.position.y = y;
  group.add(lettuce);
  y += 0.15;
  const crown = new THREE.Mesh(
    latheBody(
      smoothProfile([
        [0, 0],
        [0.95 * R, 0],
        [1.04 * R, 0.12 * top],
        [1.02 * R, 0.35 * top],
        [0.86 * R, 0.68 * top],
        [0.5 * R, 0.93 * top],
        [0, top],
      ]),
      72,
    ),
    bodyMaterial(0xff_ff_ff, bakedTexture("#b8641e", "#eab068", 110), 0.6),
  );
  crown.position.y = y;
  group.add(crown);
  y += top;

  // ---- A cup of fries to the right of the burger
  const paper = bodyMaterial(0xff_ff_ff, undefined, 0.7);
  const cupShape = vesselProfile({
    depth: size.cup.depth,
    foot: 0.78 * size.cup.radius,
    radius: size.cup.radius,
    ring: 0.05,
    round: 0.05,
    wall: 0.08,
  });
  const cup = new THREE.Mesh(latheBody(cupShape.profile, 48), paper);
  cup.position.set(size.cup.x, size.board, size.cup.z);
  group.add(cup);
  const fries = new THREE.Mesh(
    bundleGeometry({
      count: 20,
      height: size.cup.depth + 2.4 * big,
      radius: 0.72 * size.cup.radius,
      seed: 3,
      thick: 0.42 * big,
    }),
    bodyMaterial(0xe8_b4_4c, undefined, 0.6),
  );
  fries.position.set(size.cup.x, size.board + 0.3 * size.cup.depth, size.cup.z);
  group.add(fries);

  // ---- Ketchup and mustard in the side eyes, a dip in the back one
  const ceramic = bodyMaterial(0xf4_f0_e8, undefined, 0.3);
  const ramekin = vesselProfile({
    depth: 1.4 * grow,
    foot: 1.6,
    radius: 2.3,
    ring: 0.1,
    round: 0.5,
    wall: 0.16,
  });
  const dips = [
    { at: sides[0] as THREE.Vector3, fill: ["#c8201a", "#8a120e"] },
    { at: sides[1] as THREE.Vector3, fill: ["#e8b41e", "#c08a10"] },
    { at: back, fill: ["#f4ead0", "#d8caa4"] },
  ];
  for (const dip of dips) {
    const dish = new THREE.Mesh(latheBody(ramekin.profile, 40), ceramic);
    dish.position.set(dip.at.x, size.board, dip.at.z);
    group.add(dish);
    const level = ramekin.inside(0.8);
    const fill = fillDisc(
      level.r,
      size.board + level.y,
      bodyMaterial(
        0xff_ff_ff,
        liquidTexture({
          base: dip.fill[0] as string,
          deep: dip.fill[1] as string,
        }),
        0.25,
      ),
    );
    fill.position.x = dip.at.x;
    fill.position.z = dip.at.z;
    group.add(fill);
  }
  shadowed(group);

  const woods = new Map<BurgerId, THREE.Texture>();
  const paint = (id: BurgerId) => {
    const look = LOOKS[id];
    let wood = woods.get(id);
    if (!wood) {
      wood = woodTexture(look.wood[0], look.wood[1]);
      wood.repeat.set(1 / 9, 1 / 9);
      woods.set(id, wood);
    }
    boardMaterial.map = wood;
    boardMaterial.needsUpdate = true;
    paper.color.setHex(look.cup);
  };
  return { group, paint, tallest: y + 0.5 };
}

const build = foodScene<BurgerId, BurgerLook>({
  body: burgerBody,
  canopy: (setting) => {
    const { cup, radius } = sizes(setting);
    return (cell) =>
      cell.r < radius * 1.1 ||
      Math.hypot(cell.cx - cup.x, cell.cz - cup.z) < cup.radius + 0.4;
  },
  ids: BURGER_IDS,
  looks: LOOKS,
  pieces(setting, _look, kit) {
    const { big, grid, half, side, state } = setting;
    const size = sizes(setting);
    const { random } = kit;
    const y = size.board;
    const free = grid.darks.filter(
      (cell) =>
        !cell.eye &&
        cell.r > size.radius * 1.25 + 0.6 &&
        cell.r < half * 0.95 &&
        cell.edge < 0.95 &&
        Math.hypot(cell.cx - size.cup.x, cell.cz - size.cup.z) >
          size.cup.radius + 1.2,
    );
    const fries: ReturnType<typeof kit.pose>[] = [];
    const pickles: ReturnType<typeof kit.pose>[] = [];
    const rings: ReturnType<typeof kit.pose>[] = [];
    const tomatoes: ReturnType<typeof kit.pose>[] = [];
    const leaves: typeof free = [];
    for (const [i, cell] of spacedDarks(
      free,
      2.2 * big,
      random,
      26,
    ).entries()) {
      const kind = i % 6;
      if (kind === 0 || kind === 3) {
        fries.push(
          kit.pose(cell, y, 2.8 * big, 2.8 * big, 0xe8_b4_4c, { tip: 0.05 }),
        );
      } else if (kind === 1) {
        pickles.push(kit.pose(cell, y, 1.5 * big, 4, 0xff_ff_ff, { tip: 0.1 }));
      } else if (kind === 2) {
        rings.push(
          kit.pose(cell, y + 0.05, 1.8 * big, 0.9, 0xff_ff_ff, { tip: 0.1 }),
        );
      } else if (kind === 4 && tomatoes.length < 4) {
        tomatoes.push(
          kit.pose(cell, y, 1.3 * big, 1.3 * big, 0xd8_2a_1a, { tip: 0.1 }),
        );
      } else {
        leaves.push(cell);
      }
    }
    kit.solid(
      fries,
      stickGeometry(0.26),
      pieceMaterial(state, { roughness: 0.6 }),
    );
    kit.solid(
      pickles,
      cutSliceGeometry(),
      pieceMaterial(state, {
        map: sliceFaceTexture("#3e5a1e", "#a8b852", "#d0d880"),
        roughness: 0.4,
      }),
    );
    const ringShape = ringGeometry(0.16);
    {
      // White to a pink skin, as the samosa's onion
      const at = ringShape.attributes.position as THREE.BufferAttribute;
      const colour = new Float32Array(at.count * 3);
      const inner = new THREE.Color(0xf6_e6_ee);
      const skin = new THREE.Color(0x9a_3a_6e);
      const c = new THREE.Color();
      for (let i = 0; i < at.count; i++) {
        const r = Math.hypot(at.getX(i), at.getZ(i));
        c.copy(inner).lerp(skin, Math.min(1, Math.max(0, (r - 0.4) / 0.1)));
        colour.set([c.r, c.g, c.b], i * 3);
      }
      ringShape.setAttribute("color", new THREE.BufferAttribute(colour, 3));
    }
    kit.solid(
      rings,
      ringShape,
      pieceMaterial(state, { roughness: 0.4, vertexColors: true }),
    );
    kit.solid(
      tomatoes,
      ballGeometry("berry"),
      pieceMaterial(state, { roughness: 0.3 }),
    );
    kit.cards(
      lyingCards({
        cells: leaves,
        lift: 0.3,
        rand: random,
        size: 2.8 * big,
        tileOf: kit.tileOf,
        tones: [0x6a_b0_44, 0x5a_a0_3a, 0x7a_c0_4e],
        view: side.toward,
        y: y + 0.1,
      }),
      foliageMaterial(leafCardAtlas(LETTUCE), state, "card"),
    );
  },
});

/** The scene: calm light and one soft shadow, a quick soft turn; nothing else moves. */
export const burger: SceneDefinition = {
  id: "burger",
  limits: { maxW: 1, maxH: 1 },
  angled: ORGANIC_VIEW,
  ...ORGANIC_LIGHT,
  hero: ORGANIC_HERO,
  build,
};
