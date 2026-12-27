import * as THREE from "three";
import {
  dumplingGeometry,
  eggHalfGeometry,
  type FoodLook,
  type FoodSetting,
  fillDisc,
  foodScene,
  liquidTexture,
  moundGeometry,
  noodleTexture,
  ringGeometry,
  sliceFaceTexture,
  trayBody,
  tubeAlong,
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
  darksWithin,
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
 * A bowl of ramen in the organic look. Seen from straight above it is a
 * plain code: the dark modules under the bowl in a deep broth family, the
 * rest in the board's tone, the finder eyes their own. At an angle the
 * tiles pale to stone and a dark wooden board stands on them with a deep
 * bowl in the middle: broth with a heap of noodles, halves of soft egg,
 * slices of pork and fish cake, spring onion and greens floating on it,
 * sheets of seaweed at the back of the rim and chopsticks across it, a cup
 * of tea and a dish of sauce in the side finder eyes, a ceramic spoon and a
 * plate of gyoza at the front; steam rises. As it
 * turns the board and the bowl fold down into the slab and every topping
 * comes down onto its module.
 */

export const RAMEN_IDS = ["shoyu", "miso", "spicy"] as const;
type RamenId = (typeof RAMEN_IDS)[number];

interface RamenLook extends FoodLook {
  /** The bowl's glaze */
  bowl: number;
  /** The broth: base, deep, oil drops (CSS) */
  broth: readonly [string, string, string];
}

const LOOKS: Record<RamenId, RamenLook> = {
  // Soy broth in a black bowl
  shoyu: {
    canopy: [0x46_26_12, 0x4a_2a_14, 0x42_24_10, 0x4e_2c_16],
    ground: [0x2c_24_20, 0x30_26_22, 0x2a_22_1e, 0x32_28_24],
    eye: 0x5a_14_14,
    flecks: [0xd8_9a_4a],
    bowl: 0x26_22_22,
    broth: ["#9a5a2a", "#5a2e12", "#e8b060"],
    stone: [0xd4_cc_c0, 0xc6_bd_b0],
  },
  // Miso broth in a pale bowl
  miso: {
    canopy: [0x4e_36_12, 0x52_3a_14, 0x4a_34_10, 0x56_3c_16],
    ground: [0x34_2e_1c, 0x38_32_1e, 0x32_2c_1a, 0x3a_34_20],
    eye: 0x1f_3a_24,
    flecks: [0xe0_b8_6a],
    bowl: 0xf0_ea_de,
    broth: ["#d8a868", "#a8743a", "#f6d498"],
    stone: [0xd6_cc_bc, 0xc8_bd_aa],
  },
  // Chilli-oil broth in an indigo bowl
  spicy: {
    canopy: [0x5a_18_0e, 0x60_1c_10, 0x54_16_0c, 0x64_1e_12],
    ground: [0x3e_16_16, 0x42_18_18, 0x3a_14_14, 0x46_1a_1a],
    eye: 0x1f_3a_24,
    flecks: [0xe8_5a_2a],
    bowl: 0x2a_34_48,
    broth: ["#c8481e", "#8a2a10", "#f08a3a"],
    stone: [0xd6_c8_bc, 0xc8_b8_aa],
  },
};

const GREENS: LeafPaint = {
  heart: "#3a7a2a",
  shape: "oval",
  tip: "#9ad07a",
  vein: "#cdeeb0",
};

/** The bowl's sizes for a code `half` wide. */
function sizes({ big, grow, half }: FoodSetting) {
  const board = 0.7 * grow;
  const radius = 0.64 * half;
  const depth = 5.4 * big;
  const shape = vesselProfile({
    depth,
    foot: 0.24 * half,
    radius,
    ring: 0.3,
    round: 0.75,
    wall: 0.45,
  });
  const broth = shape.inside(0.8);
  /** A plate of gyoza at the front corner */
  const plate = {
    at: new THREE.Vector3(0.68 * half, 0, 0.68 * half),
    radius: 0.25 * half,
  };
  /** A ceramic spoon at the front left, its bowl towards the ramen */
  const spoon = new THREE.Vector3(-0.3 * half, 0, 0.74 * half);
  return {
    board,
    broth: { r: broth.r, y: board + broth.y },
    depth,
    plate,
    radius,
    shape,
    spoon,
  };
}

function ramenBody(setting: FoodSetting) {
  const { back, big, grow, half, sides } = setting;
  const size = sizes(setting);
  const group = new THREE.Group();

  // ---- A dark wooden board
  const board = trayBody({
    corner: 2.4 * big,
    half: half + 0.25,
    height: size.board,
    material: bodyMaterial(
      0xff_ff_ff,
      (() => {
        const wood = woodTexture("#8a5a34", "#4a2c16");
        wood.repeat.set(1 / 9, 1 / 9);
        return wood;
      })(),
      0.7,
    ),
  });
  group.add(board.group);

  // ---- The bowl, its broth and a heap of noodles off to one side
  const glaze = bodyMaterial(0xff_ff_ff, undefined, 0.25);
  const bowl = new THREE.Mesh(latheBody(size.shape.profile, 96), glaze);
  bowl.position.y = size.board;
  group.add(bowl);
  const brothMaterial = bodyMaterial(0xff_ff_ff, undefined, 0.18);
  group.add(fillDisc(size.broth.r, size.broth.y, brothMaterial, 72));
  const noodles = noodleTexture("#f2d68a", "#b88a3e");
  noodles.repeat.set(3, 2);
  const heap = new THREE.Mesh(
    moundGeometry({
      height: 1.6 * big,
      lumps: 0.12,
      radius: size.broth.r * 0.62,
      seed: 3,
    }),
    bodyMaterial(0xff_ff_ff, noodles, 0.6),
  );
  heap.position.set(
    -0.18 * size.broth.r,
    size.broth.y - 0.2,
    -0.18 * size.broth.r,
  );
  group.add(heap);

  // ---- Seaweed standing at the back of the rim
  const nori = bodyMaterial(0x1a_24_1a, undefined, 0.6);
  nori.side = THREE.DoubleSide;
  for (const [i, a] of [-0.35, 0.3].entries()) {
    const angle = Math.PI * 1.25 + a;
    const sheet = new THREE.Mesh(
      new THREE.PlaneGeometry(3 * big, 3.4 * big),
      nori,
    );
    const r = size.broth.r - 0.8 * big;
    sheet.position.set(
      Math.cos(angle) * r,
      size.broth.y + 0.9 * big,
      Math.sin(angle) * r,
    );
    sheet.rotation.y = -angle + Math.PI / 2;
    sheet.rotation.x = -0.6 + i * 0.12;
    group.add(sheet);
  }

  // ---- Chopsticks across the rim, towards the front right
  const sticks = bodyMaterial(0x6a_3e_1e, undefined, 0.55);
  const rimY = size.board + size.depth + 0.35;
  for (const off of [-0.45, 0.45]) {
    const from = new THREE.Vector3(-0.78 * half, rimY + 0.1, 0.2 * half + off);
    const to = new THREE.Vector3(0.74 * half, rimY + 0.6, -0.04 * half + off);
    group.add(
      new THREE.Mesh(
        tubeAlong([from, from.clone().lerp(to, 0.5), to], [0.2, 0.12], 12, 8),
        sticks,
      ),
    );
  }

  // ---- A cup of tea and a dish of sauce in the side eyes, a little cup in the back one
  const ceramic = bodyMaterial(0xf2_ee_e6, undefined, 0.3);
  const smalls = [
    {
      at: sides[0] as THREE.Vector3,
      depth: 2.2,
      fill: ["#8ab04a", "#5a7a2a"],
      radius: 2,
    },
    {
      at: sides[1] as THREE.Vector3,
      depth: 0.7,
      fill: ["#3a1c0e", "#1e0e06"],
      radius: 2.6,
    },
    { at: back, depth: 1.8, fill: ["#8ab04a", "#5a7a2a"], radius: 1.7 },
  ];
  for (const one of smalls) {
    const shape = vesselProfile({
      depth: one.depth * grow,
      foot: one.radius * 0.6,
      radius: one.radius,
      ring: 0.1,
      round: 0.4,
      wall: 0.16,
    });
    const cup = new THREE.Mesh(latheBody(shape.profile, 40), ceramic);
    cup.position.set(one.at.x, size.board, one.at.z);
    group.add(cup);
    const level = shape.inside(0.8);
    const fill = fillDisc(
      level.r,
      size.board + level.y,
      bodyMaterial(
        0xff_ff_ff,
        liquidTexture({
          base: one.fill[0] as string,
          deep: one.fill[1] as string,
        }),
        0.2,
      ),
    );
    fill.position.x = one.at.x;
    fill.position.z = one.at.z;
    group.add(fill);
  }
  // ---- A ceramic spoon (a renge): a deep oval bowl and a handle rising from it
  {
    const s = 1.3 * big;
    const spoon = new THREE.Group();
    const scoop = new THREE.Mesh(
      new THREE.SphereGeometry(
        1,
        28,
        12,
        0,
        Math.PI * 2,
        Math.PI / 2,
        Math.PI / 2,
      ),
      ceramic,
    );
    scoop.material = ceramic.clone();
    (scoop.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    scoop.scale.set(1.15 * s, 0.5 * s, 0.85 * s);
    scoop.position.y = 0.5 * s;
    spoon.add(scoop);
    spoon.add(
      new THREE.Mesh(
        tubeAlong(
          [
            new THREE.Vector3(-1 * s, 0.45 * s, 0),
            new THREE.Vector3(-1.9 * s, 0.6 * s, 0),
            new THREE.Vector3(-2.7 * s, 1.05 * s, 0),
          ],
          [0.26 * s, 0.18 * s],
          16,
          8,
        ),
        ceramic,
      ),
    );
    spoon.position.set(size.spoon.x, size.board, size.spoon.z);
    // Its handle away from the bowl, its scoop towards it
    spoon.rotation.y = Math.atan2(size.spoon.z, -size.spoon.x);
    group.add(spoon);
  }

  // ---- Gyoza on a small plate at the front corner
  const plateShape = vesselProfile({
    depth: 0.7 * big,
    foot: 0.6 * size.plate.radius,
    radius: size.plate.radius,
    ring: 0.08,
    round: 0.8,
    wall: 0.14,
  });
  const plate = new THREE.Mesh(latheBody(plateShape.profile, 56), ceramic);
  plate.position.set(size.plate.at.x, size.board, size.plate.at.z);
  group.add(plate);
  const gyoza = new THREE.Mesh(
    dumplingGeometry(),
    new THREE.MeshStandardMaterial({
      color: 0xff_ff_ff,
      roughness: 0.55,
      vertexColors: true,
    }),
  );
  const plateFloor = size.board + plateShape.inside(0).y;
  for (let k = 0; k < 4; k++) {
    const one = gyoza.clone();
    const long = 3.1 * big;
    one.scale.set(long, long, long);
    // Lengths along the view's left to right, side by side towards the front, leaning a little
    const step = (k - 1.5) * 0.44 * long * Math.SQRT1_2;
    one.position.set(
      size.plate.at.x + step,
      plateFloor,
      size.plate.at.z + step,
    );
    one.rotation.order = "YXZ";
    one.rotation.y = Math.PI / 4;
    one.rotation.x = 0.14;
    group.add(one);
  }
  shadowed(group);

  const broths = new Map<RamenId, THREE.Texture>();
  const paint = (id: RamenId) => {
    const look = LOOKS[id];
    let map = broths.get(id);
    if (!map) {
      map = liquidTexture({
        base: look.broth[0],
        deep: look.broth[1],
        drops: look.broth[2],
        sheen: "#fff4e0",
      });
      broths.set(id, map);
    }
    brothMaterial.map = map;
    brothMaterial.needsUpdate = true;
    glaze.color.setHex(look.bowl);
  };
  const steam = risingAir({
    at: new THREE.Vector3(0, size.broth.y + 1.5 * big, 0),
    count: Math.round(10 * (setting.size / 29) ** 0.6),
    height: 9 * grow,
    opacity: 0.26,
    size: 3.2 * grow,
    speed: 0.8,
    width: size.radius * 0.8,
  });
  return {
    effects: setting.motion ? [steam] : [],
    group,
    paint,
    tallest: size.board + size.depth + 4.5 * big,
  };
}

const build = foodScene<RamenId, RamenLook>({
  body: ramenBody,
  canopy: (setting) => {
    const { radius } = sizes(setting);
    return (cell) => cell.r < radius + 0.4;
  },
  ids: RAMEN_IDS,
  looks: LOOKS,
  pieces(setting, _look, kit) {
    const { big, grid, side, state } = setting;
    const size = sizes(setting);
    const { random } = kit;
    const y = size.broth.y + 0.02;
    // Toppings round the noodles, on the broth
    const ring = darksWithin(grid, 0, 0, size.broth.r - 1.3 * big).filter(
      (cell) =>
        Math.hypot(
          cell.cx + 0.18 * size.broth.r,
          cell.cz + 0.18 * size.broth.r,
        ) >
        size.broth.r * 0.45,
    );
    const eggs: ReturnType<typeof kit.pose>[] = [];
    const pork: ReturnType<typeof kit.pose>[] = [];
    const naruto: ReturnType<typeof kit.pose>[] = [];
    const onion: ReturnType<typeof kit.pose>[] = [];
    const greens: typeof ring = [];
    for (const [i, cell] of spacedDarks(
      ring,
      1.9 * big,
      random,
      22,
    ).entries()) {
      const kind = i % 7;
      if (kind === 0 && eggs.length < 2) {
        eggs.push(
          kit.pose(cell, y, 3.2 * big, 3.2 * big, 0xff_ff_ff, {
            jitter: 0.15,
            tip: 0.1,
          }),
        );
      } else if ((kind === 1 || kind === 4) && pork.length < 3) {
        pork.push(
          kit.pose(cell, y + 0.05, 3 * big, 0.5, 0xff_ff_ff, {
            jitter: 0.15,
            tip: 0.35,
          }),
        );
      } else if (kind === 2 && naruto.length < 2) {
        naruto.push(
          kit.pose(cell, y + 0.08, 1.9 * big, 0.4, 0xff_ff_ff, {
            jitter: 0.15,
            tip: 0.2,
          }),
        );
      } else if (kind === 3 || kind === 6) {
        greens.push(cell);
      } else {
        onion.push(
          kit.pose(cell, y + 0.1, 0.9 * big, 0.9 * big, 0x6a_b0_3a, {
            tip: 0.2,
          }),
        );
      }
    }
    // More spring onion scattered over everything
    for (const cell of spacedDarks(
      darksWithin(grid, 0, 0, size.broth.r - 0.8),
      1.4,
      random,
      14,
    )) {
      onion.push(
        kit.pose(
          cell,
          y + 0.6 * big + random() * 0.4,
          0.8 * big,
          0.8 * big,
          0x7a_c0_44,
          { tip: 0.5 },
        ),
      );
    }
    kit.solid(
      eggs,
      eggHalfGeometry(),
      pieceMaterial(state, { roughness: 0.4, vertexColors: true }),
    );
    kit.solid(
      pork,
      cutSliceGeometry(),
      pieceMaterial(state, {
        map: sliceFaceTexture("#8a4a24", "#e8b48a", "#f6dcc0"),
        roughness: 0.6,
      }),
    );
    kit.solid(
      naruto,
      cutSliceGeometry(),
      pieceMaterial(state, {
        map: sliceFaceTexture("#f6f0ea", "#fbf8f4", "#e85a8a"),
        roughness: 0.5,
      }),
    );
    kit.solid(
      onion,
      ringGeometry(0.3),
      pieceMaterial(state, { roughness: 0.5 }),
    );
    kit.cards(
      lyingCards({
        cells: greens,
        lift: 0.4,
        rand: random,
        size: 2.6 * big,
        tileOf: kit.tileOf,
        tones: [0x3a_8a_2e, 0x4a_9a_36, 0x2e_7a_26],
        view: side.toward,
        y: y + 0.1,
      }),
      foliageMaterial(leafCardAtlas(GREENS), state, "card"),
    );
  },
});

/** The scene: calm light and one soft shadow, steam off the broth, a quick soft turn. */
export const ramen: SceneDefinition = {
  id: "ramen",
  limits: { maxW: 1, maxH: 1 },
  angled: ORGANIC_VIEW,
  ...ORGANIC_LIGHT,
  hero: ORGANIC_HERO,
  build,
};
