import * as THREE from "three";
import {
  chilliGeometry,
  eggHalfGeometry,
  type FoodLook,
  type FoodSetting,
  fillDisc,
  foodScene,
  liquidTexture,
  lumpGeometry,
  metalTexture,
  moundGeometry,
  riceTexture,
  ringGeometry,
  smoothProfile,
  stickGeometry,
  trayBody,
  vesselProfile,
  weaveTexture,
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
  shadowed,
  spacedDarks,
} from "./organic-solids";
import type { SceneDefinition } from "./types";

/**
 * Biryani in the organic look. Seen from straight above it is a plain
 * code: the dark modules under the pot in a deep masala family, the rest a
 * shade apart, the finder eyes their own tone. At an angle the tiles pale
 * to stone and a woven mat lies on them with a handi in the middle, its
 * rice heaped in a dome above the rim with saffron streaks, pieces of
 * chicken, halves of egg, fried onion and mint on top, the lid set down
 * beside it, raita and salan in two finder eyes, and onion rings, chillies,
 * cinnamon and bay leaves on the mat; steam rises off the rice. As it turns
 * the mat, the pot and the rice fold down into the slab and every piece
 * comes down onto its module.
 */

export const BIRYANI_IDS = ["saffron", "mint", "kokum"] as const;
type BiryaniId = (typeof BIRYANI_IDS)[number];

interface BiryaniLook extends FoodLook {
  /** The mat's strands: lit and deep (CSS) */
  mat: readonly [string, string];
  /** The handi: metal (base, light, deep, CSS) or clay (one CSS colour) */
  pot: { clay: string } | { metal: readonly [string, string, string] };
}

const LOOKS: Record<BiryaniId, BiryaniLook> = {
  // A copper handi, the code in saffron and masala browns
  saffron: {
    canopy: [0x5a_2c_0e, 0x60_30_10, 0x54_2a_0c, 0x64_32_12],
    ground: [0x46_26_12, 0x4a_28_14, 0x42_24_10, 0x4e_2a_14],
    eye: 0x1f_4a_1c,
    flecks: [0xf0_a0_2a],
    mat: ["#d8ae62", "#a87a3a"],
    pot: { metal: ["#c8784a", "#f0b088", "#7a3a1e"] },
    stone: [0xd6_cc_bc, 0xc8_bd_aa],
  },
  // A clay handi, the code in deep mint greens
  mint: {
    canopy: [0x24_3a_18, 0x28_3e_1a, 0x22_36_16, 0x2c_42_1c],
    ground: [0x1a_30_22, 0x1e_34_26, 0x18_2e_20, 0x20_36_28],
    eye: 0x5a_26_10,
    flecks: [0x8a_c8_6a],
    mat: ["#d4c48e", "#8a945a"],
    pot: { clay: "#a8502a" },
    stone: [0xd2_cc_c0, 0xc4_bd_b0],
  },
  // A brass handi, the code in kokum's deep red purple
  kokum: {
    canopy: [0x52_14_26, 0x58_16_2a, 0x4e_12_24, 0x5c_18_2e],
    ground: [0x3e_14_2a, 0x42_16_2e, 0x3a_12_28, 0x46_18_30],
    eye: 0x1f_4a_1c,
    flecks: [0xe0_7a_9a],
    mat: ["#dab28a", "#a8664a"],
    pot: { metal: ["#d2a84e", "#f6dc94", "#8a6420"] },
    stone: [0xd8_cc_c4, 0xca_bc_b4],
  },
};

const MINT: LeafPaint = {
  heart: "#3e8a3a",
  shape: "oval",
  tip: "#a6dc8a",
  vein: "#d4f2c0",
};

const BAY: LeafPaint = {
  heart: "#6a7a3a",
  shape: "oval",
  tip: "#b8c084",
  vein: "#dfe2b8",
};

/** The handi's and the rice's sizes for a code `half` wide. */
function sizes({ big, grow, half }: FoodSetting) {
  const radius = 0.42 * half;
  const height = 5 * big;
  const mat = 0.3 * grow;
  const rim = mat + height * 0.9;
  const rice = { height: 3.7 * big, radius: radius * 0.8 };
  // The lid leans on the belly, off to the front right of the pot
  const lid = { radius: 0.3 * half, tall: 0.9 * big };
  const lean = Math.asin(Math.min(0.9, (0.55 * height) / (2 * lid.radius)));
  const out = radius + lid.radius * Math.cos(lean);
  const toward = 0.35;
  return {
    height,
    lid: {
      ...lid,
      at: new THREE.Vector3(Math.cos(toward) * out, 0, Math.sin(toward) * out),
      lean,
      toward,
    },
    mat,
    radius,
    rice,
    rim,
  };
}

/** The rice's top over a point `r` from the pot's middle (the mound's own curve). */
const riceAt = (r: number, rice: { height: number; radius: number }) =>
  rice.height * Math.max(0, 1 - Math.min(1, r / rice.radius) ** 2.2) ** 0.75;

/** A handi: a round belly, a narrower neck and a flared lip, open (the rice fills it). */
function handiGeometry(radius: number, height: number) {
  const r = radius;
  const h = height;
  return latheBody(
    [
      ...smoothProfile(
        [
          [0, 0],
          [0.5 * r, 0],
          [0.82 * r, 0.1 * h],
          [0.98 * r, 0.32 * h],
          [r, 0.5 * h],
          [0.94 * r, 0.7 * h],
          [0.83 * r, 0.83 * h],
          [0.81 * r, 0.9 * h],
        ],
        28,
      ),
      [0.86 * r, 0.96 * h],
      [0.88 * r, h],
      [0.84 * r, h + 0.1],
      [0.79 * r, 0.97 * h],
      [0, 0.97 * h],
    ],
    72,
  );
}

/** A domed lid with a knob, `radius` across, lying on y = 0. */
function lidGeometry(radius: number, tall: number) {
  return latheBody(
    smoothProfile([
      [0, 0],
      [0.9 * radius, 0],
      [radius, 0.08 * tall],
      [0.9 * radius, 0.35 * tall],
      [0.55 * radius, 0.8 * tall],
      [0.2 * radius, tall],
      [0.12 * radius, 1.15 * tall],
      [0.2 * radius, 1.5 * tall],
      [0.14 * radius, 1.85 * tall],
      [0, 1.9 * tall],
    ]),
    56,
  );
}

function biryaniBody(setting: FoodSetting) {
  const { back, big, grow, half, sides } = setting;
  const size = sizes(setting);
  const group = new THREE.Group();

  // ---- A woven mat over the code
  const matMaterial = bodyMaterial(0xff_ff_ff, undefined, 0.92);
  const mat = trayBody({
    corner: 1.2 * big,
    half: half + 0.25,
    height: size.mat,
    material: matMaterial,
  });
  group.add(mat.group);

  // ---- The handi and its rice, heaped above the rim
  const potMaterial = bodyMaterial(0xff_ff_ff, undefined, 0.35);
  const handi = new THREE.Mesh(
    handiGeometry(size.radius, size.height),
    potMaterial,
  );
  handi.position.y = size.mat;
  group.add(handi);
  const rice = riceTexture({
    base: "#efe2c4",
    curls: "#7a3e12",
    grain: "#fffaf0",
    herb: "#3e8a2e",
    specks: "#4a2a10",
    streak: ["#f4a424", "#e8761c", "#f8c850"],
  });
  rice.repeat.set(5, 2);
  const heap = new THREE.Mesh(
    moundGeometry({
      height: size.rice.height,
      lumps: 0.1,
      radius: size.rice.radius,
      seed: 4,
    }),
    bodyMaterial(0xff_ff_ff, rice, 0.8),
  );
  heap.position.y = size.rim;
  group.add(heap);

  // ---- The lid, set aside: its far edge on the mat, its near edge on the pot's belly
  {
    const { at, lean, radius, tall, toward } = size.lid;
    const lid = new THREE.Mesh(lidGeometry(radius, tall), potMaterial);
    const holder = new THREE.Group();
    holder.position.set(at.x, size.mat + radius * Math.sin(lean), at.z);
    holder.rotation.y = -toward;
    lid.rotation.z = -lean;
    holder.add(lid);
    group.add(holder);
  }

  // ---- Raita and salan in the side eyes, a little bowl of spice in the back one
  const steel = bodyMaterial(
    0xff_ff_ff,
    metalTexture("#c4c8ce", "#f2f4f6", "#7a8088"),
    0.3,
  );
  steel.metalness = 0.6;
  const bowl = vesselProfile({
    depth: 1.3 * grow,
    foot: 1.3,
    radius: 2.55,
    ring: 0.12,
    round: 0.85,
    wall: 0.18,
  });
  const fills = [
    liquidTexture({
      base: "#f4efe2",
      deep: "#d8d2c2",
      specks: "#3a7a2a",
      sheen: "#ffffff",
    }),
    liquidTexture({
      base: "#b8561e",
      deep: "#7a3010",
      drops: "#f0a040",
      sheen: "#ffd8b0",
    }),
  ];
  for (const [i, eye] of sides.entries()) {
    const vessel = new THREE.Mesh(latheBody(bowl.profile, 48), steel);
    vessel.position.set(eye.x, size.mat, eye.z);
    group.add(vessel);
    const level = bowl.inside(0.8);
    const fill = fillDisc(
      level.r,
      size.mat + level.y,
      bodyMaterial(0xff_ff_ff, fills[i % 2], 0.3),
    );
    fill.position.x = eye.x;
    fill.position.z = eye.z;
    group.add(fill);
  }
  const small = new THREE.Mesh(
    latheBody(
      vesselProfile({
        depth: 0.9 * grow,
        foot: 1,
        radius: 2,
        ring: 0.1,
        round: 0.8,
        wall: 0.16,
      }).profile,
      40,
    ),
    steel,
  );
  small.position.set(back.x, size.mat, back.z);
  group.add(small);
  shadowed(group);

  const maps = new Map<BiryaniId, { mat: THREE.Texture; pot: THREE.Texture }>();
  const paint = (id: BiryaniId) => {
    const look = LOOKS[id];
    let made = maps.get(id);
    if (!made) {
      const weave = weaveTexture(look.mat[0], look.mat[1], 8);
      weave.repeat.set(1 / 7, 1 / 7);
      const pot =
        "clay" in look.pot
          ? clayTexture(look.pot.clay)
          : metalTexture(...look.pot.metal);
      made = { mat: weave, pot };
      maps.set(id, made);
    }
    matMaterial.map = made.mat;
    matMaterial.needsUpdate = true;
    potMaterial.map = made.pot;
    potMaterial.metalness = "clay" in look.pot ? 0 : 0.55;
    potMaterial.roughness = "clay" in look.pot ? 0.85 : 0.35;
    potMaterial.needsUpdate = true;
  };
  const steam = risingAir({
    at: new THREE.Vector3(0, size.rim + size.rice.height * 0.6, 0),
    count: Math.round(9 * (setting.size / 29) ** 0.6),
    height: 8 * grow,
    opacity: 0.34,
    size: 3 * grow,
    speed: 0.7,
    width: size.rice.radius * 0.9,
  });
  return {
    effects: setting.motion ? [steam] : [],
    group,
    paint,
    tallest: size.rim + size.rice.height + 1.2 * grow,
  };
}

const build = foodScene<BiryaniId, BiryaniLook>({
  body: biryaniBody,
  canopy: (setting) => {
    const { radius } = sizes(setting);
    return (cell) => cell.r < radius * 1.02;
  },
  ids: BIRYANI_IDS,
  looks: LOOKS,
  pieces(setting, _look, kit) {
    const { big, grid, half, side, state } = setting;
    const size = sizes(setting);
    const { random } = kit;
    const onRice = (cell: { r: number }) =>
      size.rim + riceAt(cell.r, size.rice);

    // ---- On the rice: chicken, halves of egg, fried onion, mint
    const top = darksWithin(grid, 0, 0, size.rice.radius - 1.1 * big);
    const spots = spacedDarks(top, 1.3 * big, random, 26);
    const chicken: ReturnType<typeof kit.pose>[] = [];
    const eggs: ReturnType<typeof kit.pose>[] = [];
    const onion: ReturnType<typeof kit.pose>[] = [];
    const mint: typeof top = [];
    for (const [i, cell] of spots.entries()) {
      const kind = i % 6;
      const y = onRice(cell) - 0.15;
      if (kind === 0 || kind === 2 || kind === 5) {
        chicken.push(
          kit.pose(cell, y, 2.2 * big, 1.8 * big, 0xa8_5a_22, { tip: 0.3 }),
        );
      } else if (kind === 1 && eggs.length < 3) {
        eggs.push(
          kit.pose(cell, y, 2.1 * big, 2.1 * big, 0xff_ff_ff, { tip: 0.25 }),
        );
      } else if (kind === 3) {
        onion.push(
          kit.pose(cell, y + 0.1, 1.4 * big, 1.4 * big, 0x7a_38_10, {
            tip: 0.5,
          }),
        );
      } else {
        mint.push(cell);
      }
    }
    kit.solid(
      chicken,
      lumpGeometry(3),
      pieceMaterial(state, { roughness: 0.7 }),
    );
    kit.solid(
      eggs,
      eggHalfGeometry(),
      pieceMaterial(state, { roughness: 0.5, vertexColors: true }),
    );
    kit.solid(
      onion,
      ringGeometry(0.22),
      pieceMaterial(state, { roughness: 0.75 }),
    );
    const mintCards = lyingCards({
      cells: mint,
      lift: 0.3,
      rand: random,
      size: 1.9 * big,
      tileOf: kit.tileOf,
      tones: [0x4a_9a_40, 0x3e_8a_36, 0x5a_aa_4a],
      view: side.toward,
      y: 0,
    });
    for (const card of mintCards) {
      card.position.y =
        onRice({ r: Math.hypot(card.position.x, card.position.z) }) + 0.12;
    }
    kit.cards(mintCards, foliageMaterial(leafCardAtlas(MINT), state, "card"));

    // ---- On the mat: onion rings, chillies, cinnamon and bay leaves
    const lidAt = size.lid.at;
    const round = grid.darks.filter(
      (cell) =>
        !cell.eye &&
        cell.r > size.radius + 1.2 * big &&
        cell.r < half * 0.95 &&
        cell.edge < 0.95 &&
        Math.hypot(cell.cx - lidAt.x, cell.cz - lidAt.z) > size.lid.radius + 1,
    );
    const rings: ReturnType<typeof kit.pose>[] = [];
    const chillies: ReturnType<typeof kit.pose>[] = [];
    const sticks: ReturnType<typeof kit.pose>[] = [];
    const bay: typeof round = [];
    for (const [i, cell] of spacedDarks(
      round,
      2.3 * big,
      random,
      24,
    ).entries()) {
      const kind = i % 4;
      if (kind === 0) {
        rings.push(
          kit.pose(cell, size.mat + 0.1, 1.9 * big, 0.9, 0xff_ff_ff, {
            tip: 0.12,
          }),
        );
      } else if (kind === 1 && chillies.length < 5) {
        chillies.push(
          kit.pose(cell, size.mat, 3.2 * big, 2.2, 0x3a_8a_24, { tip: 0.06 }),
        );
      } else if (kind === 2) {
        sticks.push(
          kit.pose(cell, size.mat, 2.4 * big, 2.4 * big, 0x8a_4a_24, {
            tip: 0.04,
          }),
        );
      } else {
        bay.push(cell);
      }
    }
    const ringShape = ringGeometry(0.15);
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
      chillies,
      chilliGeometry(),
      pieceMaterial(state, { roughness: 0.35, vertexColors: true }),
    );
    kit.solid(
      sticks,
      stickGeometry(0.2),
      pieceMaterial(state, { roughness: 0.85 }),
    );
    kit.cards(
      lyingCards({
        cells: bay,
        lift: 0.25,
        rand: random,
        size: 2.4 * big,
        tileOf: kit.tileOf,
        tones: [0x7a_8a_44, 0x6a_7a_3a, 0x8a_96_50],
        view: side.toward,
        y: size.mat + 0.1,
      }),
      foliageMaterial(leafCardAtlas(BAY), state, "card"),
    );
  },
});

/** The scene: calm light and one soft shadow, steam off the rice, a quick soft turn. */
export const biryani: SceneDefinition = {
  id: "biryani",
  limits: { maxW: 1, maxH: 1 },
  angled: ORGANIC_VIEW,
  ...ORGANIC_LIGHT,
  hero: ORGANIC_HERO,
  build,
};
