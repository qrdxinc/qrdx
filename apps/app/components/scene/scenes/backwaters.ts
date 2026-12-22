import * as THREE from "three";
import { createRandom } from "../random";
import {
  type FestiveLook,
  type FestiveSetting,
  festiveScene,
} from "./organic-festive-kit";
import { weaveTexture } from "./organic-food-kit";
import {
  bladeAtlas,
  type CardPose,
  crownSprays,
  crownWood,
  foliageMaterial,
  grassHedge,
  type LeafPaint,
  leafCardAtlas,
  type Module,
  ORGANIC_HERO,
  ORGANIC_LIGHT,
  ORGANIC_VIEW,
  sprayCrown,
} from "./organic-kit";
import { bananaClump, shrinkAway } from "./organic-plants-kit";
import {
  bodyMaterial,
  foldBody,
  pieceMaterial,
  placeCards,
  shadowed,
  shiftedGrid,
  softHouse,
  spacedDarks,
} from "./organic-solids";
import {
  archRoof,
  box,
  clipOutline,
  hullGeometry,
  insideOutline,
  landBody,
  liftTufts,
  lotusGeometry,
  mergeByMaterial,
  mergeParts,
  type Outline,
  type Part,
  type PropSpot,
  Props,
  padGeometry,
  palmParts,
  placed,
  post,
  turnTo,
  viewAxes,
  waterSheet,
} from "./organic-states-kit";
import type { SceneDefinition } from "./types";

/**
 * Kerala backwaters in the organic look. Seen from straight above it is a
 * plain code: the dark modules under the canal in its water's family, the
 * rest in the banks' greens, the finder eyes deep green. At an angle the
 * tiles pale to stone and a canal runs across them between two raised
 * green banks: a long houseboat with a woven arched roof lies in the
 * middle, a canoe beside it, coconut palms lean out over the water from
 * both banks, a tiled house and a clump of bananas stand on the far bank,
 * lily pads and a few lotus flowers float by the banks, grass grows along
 * them. With motion on the light ripples on the water and the palms' crowns
 * rock a little. As it turns the palms and bananas shrink into their feet,
 * the banks and boats fold down into the slab, the water fades and every
 * pad and flower comes down onto its module. The colour choice is the
 * water's.
 */

export const BACKWATERS_IDS = ["monsoon", "lagoon", "paddy"] as const;
type BackwatersId = (typeof BACKWATERS_IDS)[number];

interface BackwatersLook extends FestiveLook {
  /** The water at an angle */
  water: number;
}

const BANKS = [0x24_52_1c, 0x2a_5a_20, 0x20_4a_1a, 0x2c_5e_22] as const;

const LOOKS: Record<BackwatersId, BackwatersLook> = {
  monsoon: {
    canopy: [0x0c_4e_56, 0x0e_56_60, 0x0a_46_4e, 0x10_5a_62],
    ground: BANKS,
    eye: 0x16_3e_1c,
    flecks: [0xd0_4a_8a, 0xe8_c8_4a],
    stone: [0xd6_cf_be, 0xc8_c0_ac],
    water: 0x3a_86_82,
  },
  lagoon: {
    canopy: [0x1a_4c_80, 0x1c_52_88, 0x18_46_76, 0x1e_56_8e],
    ground: BANKS,
    eye: 0x16_3e_1c,
    flecks: [0xd0_4a_8a, 0xe8_c8_4a],
    stone: [0xd4_d0_c4, 0xc6_c2_b4],
    water: 0x3a_6e_a0,
  },
  paddy: {
    canopy: [0x2a_4e_16, 0x30_56_18, 0x26_46_14, 0x34_5c_1a],
    ground: [0x1a_46_22, 0x1e_4e_26, 0x16_40_1e, 0x20_52_28],
    eye: 0x16_3e_1c,
    flecks: [0xe8_c8_4a, 0xd0_4a_8a],
    stone: [0xd8_d0_b8, 0xca_c2_a8],
    water: 0x3e_7e_6a,
  },
};

/** The canal: its middle (towards the viewer) and half width at a point along the view's left to right. */
function canal(half: number) {
  const middle = (along: number) =>
    half * (0.12 + 0.07 * Math.sin((along / half) * 1.4 + 0.5));
  const width = (along: number) =>
    half * (0.4 + 0.05 * Math.cos((along / half) * 1.9));
  return { middle, width };
}

/** The sizes every part shares, for a code `half` wide. */
function sizes({ big, grow, half }: FestiveSetting) {
  const reach = half + 0.25;
  const { middle, width } = canal(half);
  const span = half * 1.6;
  const edge = (side: -1 | 1) => {
    const points: [number, number][] = [];
    for (let i = 0; i <= 40; i++) {
      const along = -span + (i / 40) * span * 2;
      points.push(viewAxes.at(along, middle(along) + side * width(along)));
    }
    return points;
  };
  const far = edge(-1);
  const near = edge(1);
  const water: Outline = clipOutline([...far, ...near.reverse()], reach);
  const farBank: Outline = clipOutline(
    [
      ...edge(-1),
      viewAxes.at(span, -span * 1.5),
      viewAxes.at(-span, -span * 1.5),
    ],
    reach,
  );
  const nearBank: Outline = clipOutline(
    [
      ...edge(1).reverse(),
      viewAxes.at(-span, span * 1.5),
      viewAxes.at(span, span * 1.5),
    ],
    reach,
  );
  return {
    big,
    farBank,
    farHigh: 1.15 * grow,
    middle,
    nearBank,
    nearHigh: 0.85 * grow,
    palm: 12.5 * grow,
    surface: 0.34 * grow,
    water,
    width,
  };
}

/** Palms: where along and towards, how tall against the tallest, and which way they lean (towards the water). */
const PALMS = [
  { along: -0.78, toward: -0.42, tall: 1, lean: 1, side: -1 },
  { along: -0.12, toward: -0.46, tall: 1.12, lean: 1, side: 1 },
  { along: 0.5, toward: -0.44, tall: 0.94, lean: 1, side: 1 },
  { along: 0.08, toward: -0.86, tall: 1.06, lean: 1, side: -1 },
  { along: -0.86, toward: 0.66, tall: 0.86, lean: -1, side: 1 },
  { along: 0.84, toward: 0.64, tall: 0.8, lean: -1, side: -1 },
] as const;

/** The far bank's two leafy trees (mango): where, and how big */
const TREES = [
  { along: 0.86, toward: -0.62, big: 1 },
  { along: -0.42, toward: -1.02, big: 0.85 },
] as const;

const LEAF: LeafPaint = {
  heart: "#9cc08e",
  shape: "oval",
  tip: "#f2ffe0",
  vein: "#eefcd6",
};
const LEAVES = [0x9a_d0_5a, 0x7c_bc_48, 0x62_a8_3e, 0x4c_92_36] as const;

/** The far bank's trees' crowns (the same in the bodies and in every look) */
function treeSprays(setting: FestiveSetting) {
  const { big, grow, half, seed } = setting;
  return TREES.map((tree, i) => {
    const [x, z] = viewAxes.at(tree.along * half, tree.toward * half);
    const k = tree.big;
    return {
      big: k,
      sprays: crownSprays(
        {
          axis: -Math.PI / 4,
          base: 3.6 * grow * k,
          open: 0.3,
          reach: [4.4 * big * k, 3.7 * big * k],
          tiers: 3,
          top: 9.5 * grow * k,
        },
        createRandom(seed + 21 + i * 7),
      ),
      x,
      z,
    };
  });
}

const PALM_LOOK = {
  frond: 0x5a_9a_34,
  nut: 0x8a_7a_2a,
  ring: 0x6a_5a_48,
  trunk: 0xa8_98_80,
  young: 0x9a_c8_4a,
};

/** The houseboat: a dark wooden hull, a plank deck, posts and a woven arched roof, along x, its keel's middle at the origin. */
function houseboat(big: number, grow: number): THREE.Group {
  const length = 15.5 * big;
  const beam = 3.7 * big;
  const depth = 1.35 * grow;
  const group = new THREE.Group();
  const hull = new THREE.Mesh(
    hullGeometry({
      beam,
      depth,
      length,
      look: { band: 0x8a_52_24, hull: 0x4a_28_16, inside: 0xb0_86_56 },
      sheer: 0.9 * grow,
    }),
    new THREE.MeshStandardMaterial({
      roughness: 0.6,
      side: THREE.DoubleSide,
      vertexColors: true,
    }),
  );
  group.add(hull);
  // A deck of planks just under the gunwale, posts and low rails on it
  const deckY = depth - 0.12;
  const wood: Part[] = [
    {
      colour: 0xb8_8a_58,
      geometry: box(length * 0.78, 0.14, beam * 0.8),
      matrix: placed(0, deckY - 0.14, 0),
    },
  ];
  const roofLength = length * 0.56;
  const roofFrom = -length * 0.06;
  const posts = 7;
  const wall = 1.45 * grow;
  for (let i = 0; i < posts; i++) {
    const x = roofFrom - roofLength / 2 + (i / (posts - 1)) * roofLength;
    for (const side of [-1, 1]) {
      wood.push({
        colour: 0x6a_3e_1e,
        geometry: post(0.1, wall, 6),
        matrix: placed(x, deckY, side * beam * 0.36),
      });
    }
  }
  // The cabin's shade inside, so the open sides read as dark windows between the posts
  wood.push({
    colour: 0x2e_1c_10,
    geometry: box(roofLength - 0.3, wall, beam * 0.62),
    matrix: placed(roofFrom, deckY, 0),
  });
  for (const side of [-1, 1]) {
    // A low panel wall along each side, windows open above it
    wood.push({
      colour: 0x8a_5a_30,
      geometry: box(roofLength, 0.5 * grow, 0.1),
      matrix: placed(roofFrom, deckY, side * beam * 0.36),
    });
  }
  // The second, lower arch at the stern
  const sternLength = length * 0.16;
  const sternAt = roofFrom + roofLength / 2 + sternLength / 2 + 0.25;
  for (const x of [
    sternAt - sternLength / 2 + 0.1,
    sternAt + sternLength / 2 - 0.1,
  ]) {
    for (const side of [-1, 1]) {
      wood.push({
        colour: 0x6a_3e_1e,
        geometry: post(0.08, wall * 0.75, 6),
        matrix: placed(x, deckY, side * beam * 0.32),
      });
    }
  }
  // Dark ribs over the woven roofs
  const arch = beam * 0.41;
  const rib = new THREE.TorusGeometry(arch, 0.07, 5, 16, Math.PI)
    .rotateY(Math.PI / 2)
    .scale(1, 1.05, 1);
  for (let i = 0; i < 6; i++) {
    wood.push({
      colour: 0x5a_34_16,
      geometry: rib,
      matrix: placed(
        roofFrom - roofLength / 2 + 0.3 + (i / 5) * (roofLength - 0.6),
        deckY + wall,
        0,
      ),
    });
  }
  const frame = new THREE.Mesh(
    mergeParts(wood),
    new THREE.MeshStandardMaterial({ roughness: 0.7, vertexColors: true }),
  );
  group.add(frame);
  const weave = weaveTexture("#d8b070", "#8a5e2a", 10);
  weave.repeat.set(3, 6);
  const coir = bodyMaterial(0xff_ff_ff, weave, 0.85);
  coir.side = THREE.DoubleSide;
  coir.vertexColors = true;
  const roof = new THREE.Mesh(
    archRoof({ length: roofLength + 0.5, radius: arch, rise: 1.05 }),
    coir,
  );
  roof.position.set(roofFrom, deckY + wall, 0);
  const stern = new THREE.Mesh(
    archRoof({ length: sternLength + 0.3, radius: beam * 0.4, rise: 0.7 }),
    coir,
  );
  stern.position.set(sternAt, deckY + wall * 0.75, 0);
  group.add(roof, stern);
  return shadowed(group);
}

/** A canoe with a paddle across it, along x, its keel's middle at the origin. */
function canoe(big: number, grow: number): THREE.Group {
  const group = new THREE.Group();
  const length = 6.4 * big;
  const hull = new THREE.Mesh(
    hullGeometry({
      beam: 1.25 * big,
      depth: 0.62 * grow,
      length,
      look: { band: 0x6a_3e_1c, hull: 0x3e_22_12, inside: 0x9a_6e_42 },
      sheer: 0.55 * grow,
    }),
    new THREE.MeshStandardMaterial({
      roughness: 0.6,
      side: THREE.DoubleSide,
      vertexColors: true,
    }),
  );
  const paddle = new THREE.Mesh(
    mergeParts([
      { colour: 0xb0_86_50, geometry: post(0.06, 2.6 * big, 6) },
      {
        colour: 0xb0_86_50,
        geometry: box(0.36 * big, 0.8 * big, 0.06),
        matrix: placed(0, 2.4 * big, 0),
      },
    ]),
    new THREE.MeshStandardMaterial({ roughness: 0.7, vertexColors: true }),
  );
  paddle.rotation.set(Math.PI / 2 - 0.12, 0, 0.3);
  paddle.position.set(-0.4, 0.62 * grow, -1.3 * big);
  group.add(hull, paddle);
  return shadowed(group);
}

function backwatersBody(setting: FestiveSetting) {
  const { big, grow, half, seed } = setting;
  const size = sizes(setting);
  const group = new THREE.Group();
  const folding = new THREE.Group();
  group.add(folding);

  // ---- The banks: raised green land either side of the canal
  const earth = [0x7a_42_22, 0x6e_5a_2a, 0x4a_7a_2a, 0x5a_8e_32];
  const far = landBody({
    colours: earth,
    height: size.farHigh,
    outline: size.farBank,
    round: 0.5 * grow,
    seed: 2,
  });
  const near = landBody({
    colours: earth,
    height: size.nearHigh,
    outline: size.nearBank,
    round: 0.45 * grow,
    seed: 5,
  });
  folding.add(far.mesh, near.mesh);
  const groundAt = (x: number, z: number) =>
    Math.max(far.heightAt(x, z), near.heightAt(x, z));

  // ---- The water between them
  const water = waterSheet({
    colour: LOOKS.monsoon.water,
    outline: size.water,
    y: size.surface,
  });
  group.add(water.mesh);

  // ---- The houseboat in the middle, the canoe to its left
  const boatAlong = 0.06 * half;
  const boat = houseboat(big, grow);
  const [bx, bz] = viewAxes.at(boatAlong, size.middle(boatAlong));
  boat.position.set(bx, size.surface - 0.45 * grow, bz);
  boat.rotation.y = turnTo(1, -1) + 0.05;
  const canoeAlong = -0.62 * half;
  const small = canoe(big, grow);
  const [cx, cz] = viewAxes.at(
    canoeAlong,
    size.middle(canoeAlong) + size.width(canoeAlong) * 0.35,
  );
  small.position.set(cx, size.surface - 0.24 * grow, cz);
  small.rotation.y = turnTo(1, -1) - 0.35;
  folding.add(boat, small);

  // ---- A tiled house on the far bank, facing the water
  const [hx, hz] = viewAxes.at(-0.5 * half, -0.66 * half);
  const house = softHouse({
    depth: 3.4 * big,
    height: 2.2 * grow,
    look: {
      door: 0x5a_34_1a,
      roof: ["#b0502e", "#6a2814", "#d88052"],
      trim: 0xf6_f0_e2,
      wall: "#f2e2c0",
    },
    rise: 1.9 * grow,
    width: 4.6 * big,
  });
  const home = mergeByMaterial(house.group);
  home.position.set(hx, groundAt(hx, hz) - 0.1, hz);
  home.rotation.y = Math.PI / 4;
  folding.add(home);

  // ---- Coconut palms leaning out over the water from both banks
  const parts = palmParts({
    lean: 4.6 * grow,
    look: PALM_LOOK,
    reach: 5.2 * grow,
    seed: seed % 7,
    tall: size.palm,
  });
  const spots: PropSpot[] = PALMS.map((palm) => {
    const [x, z] = viewAxes.at(palm.along * half, palm.toward * half);
    // Out towards the water, a little off square to it
    const toward = palm.lean;
    const [dx, dz] = viewAxes.at(0.55 * palm.side, toward);
    return {
      scale: palm.tall,
      turn: turnTo(dx, dz),
      x,
      y: groundAt(x, z) - 0.1,
      z,
    };
  });
  const palms = new Props(parts, spots);
  folding.add(palms.group);

  // ---- The far bank's leafy trees: their wood (their leaves are each look's), one mesh
  const woods = new THREE.Group();
  for (const tree of treeSprays(setting)) {
    const wood = crownWood({
      colour: 0xc8_b4_9c,
      limbGap: 2.2 * grow,
      radius: 0.62 * grow * tree.big,
      rand: createRandom(seed + 40),
      rings: 1,
      sprays: tree.sprays,
    });
    wood.group.position.set(tree.x, groundAt(tree.x, tree.z) - 0.15, tree.z);
    woods.add(wood.group);
  }
  folding.add(mergeByMaterial(woods));

  // ---- Bananas on the far bank, by the house
  const [ax, az] = viewAxes.at(-0.1 * half, -1.12 * half);
  const bananas = bananaClump({
    dry: 0xb0_9a_5a,
    leaf: 0x5a_a8_3a,
    plants: [
      { tall: 4.4 * grow, turn: 0.4, x: -1.2 * big, z: 0 },
      { tall: 3.6 * grow, turn: 2.1, x: 1.1 * big, z: 0.6 * big },
    ],
    rand: createRandom(seed + 3),
    stem: 0x8a_a8_4a,
  });
  const clump = new THREE.Group();
  clump.add(bananas.group);
  clump.position.set(ax, groundAt(ax, az) - 0.1, az);
  folding.add(clump);

  return {
    frame(time: number) {
      water.frame(time);
      palms.frame(time);
    },
    group,
    paint(id: BackwatersId) {
      water.paint(LOOKS[id].water);
    },
    tallest: size.palm * 1.12 + 1.5 * grow,
    turn(k: number, t: number) {
      foldBody(folding, k);
      palms.turn(k);
      shrinkAway(clump, k);
      water.turn(t);
    },
  };
}

const build = festiveScene<BackwatersId, BackwatersLook>({
  body: backwatersBody,
  canopy: (setting) => {
    const { water } = sizes(setting);
    return (cell) => insideOutline(water, cell.cx, cell.cz);
  },
  ids: BACKWATERS_IDS,
  looks: LOOKS,
  marks: { kind: (i) => (i % 2 === 0 ? "round" : "blossom") },
  margin: 0.3,
  pieces(setting, _look, kit) {
    const { big, grid, grow, half, state } = setting;
    const size = sizes(setting);
    const { random } = kit;
    const inWater = (cell: Module) =>
      !cell.eye && insideOutline(size.water, cell.cx, cell.cz);
    // Pads near the banks, clear of the boats' middle
    const byBank = grid.darks.filter((cell) => {
      if (!inWater(cell)) return false;
      const along = viewAxes.along(cell.cx, cell.cz);
      const toward = viewAxes.toward(cell.cx, cell.cz);
      const off = Math.abs(toward - size.middle(along));
      return off > size.width(along) - 2.6 && Math.abs(along) < half * 1.25;
    });
    const padCells = spacedDarks(
      byBank,
      1.9 * big,
      random,
      Math.round(26 * big),
    );
    const pads = padCells.map((cell, i) =>
      kit.pose(
        cell,
        size.surface + 0.02,
        (1.35 + 0.4 * (i % 3) * 0.5) * big,
        1,
        0x4e_8e_2e,
        {
          jitter: 0.25,
          tip: 0.04,
        },
      ),
    );
    const padSet = kit.solid(
      pads,
      padGeometry(),
      pieceMaterial(state, { roughness: 0.55, vertexColors: true }),
    );
    // Flat on the water: a shadow would not show
    if (padSet) padSet.mesh.castShadow = false;
    // A few lotus flowers among them
    const flowerCells = spacedDarks(
      byBank.filter((cell) => !padCells.includes(cell)),
      3.4 * big,
      random,
      Math.round(7 * big),
    );
    const lotusSet = kit.solid(
      flowerCells.map((cell, i) =>
        kit.pose(
          cell,
          size.surface + 0.04,
          1.1 * big,
          1.1 * grow,
          i % 3 === 2 ? 0xf6_f0_f4 : 0xf0_7a_b0,
          { jitter: 0.2, tip: 0.1 },
        ),
      ),
      lotusGeometry(),
      pieceMaterial(state, { roughness: 0.6, vertexColors: true }),
    );
    if (lotusSet) lotusSet.mesh.castShadow = false;
    // The far bank's trees' leaves, risen from the modules under them
    const leaves = foliageMaterial(leafCardAtlas(LEAF), state, "card");
    const groundOf = (x: number, z: number) =>
      insideOutline(size.farBank, x, z) ? size.farHigh : 0;
    const cards: CardPose[] = [];
    for (const tree of treeSprays(setting)) {
      cards.push(
        ...placeCards(
          sprayCrown({
            grid: shiftedGrid(grid, tree.x, tree.z),
            leaf: 2.1 * grow,
            rand: random,
            sprays: tree.sprays,
            sun: setting.side.sun,
            tileOf: kit.tileOf,
            tones: { lit: LEAVES, mix: 0.35, shade: 0x2e_62_48 },
            view: setting.side.toward,
          }),
          tree.x,
          groundOf(tree.x, tree.z) - 0.15,
          tree.z,
        ),
      );
    }
    kit.cards(cards, leaves);

    // Grass along the banks, standing on them
    const blades = foliageMaterial(bladeAtlas(), state, "blade", 0.7);
    const tufts = grassHedge({
      blades,
      // Not on the eyes the canal runs over either: grass would float
      cells: grid.darks.filter(
        (cell) => !insideOutline(size.water, cell.cx, cell.cz),
      ),
      colours: [0x7c_c0_3a, 0x6a_b0_30, 0x8e_c8_46, 0x5c_a2_2c],
      grow: grow * 0.5,
      inner: 0.16,
      rand: random,
    });
    if (tufts) {
      const groundAt = (x: number, z: number) =>
        insideOutline(size.farBank, x, z)
          ? size.farHigh
          : insideOutline(size.nearBank, x, z)
            ? size.nearHigh
            : 0;
      liftTufts(tufts, groundAt);
      kit.group.add(tufts);
      kit.turn((k) => {
        tufts.visible = k < 0.985;
        tufts.scale.y = Math.max(0.001, 1 - Math.min(1, k / 0.6));
      });
    }
  },
});

/** The scene: calm light and one soft shadow, ripples and swaying palms, a quick soft turn. */
export const backwaters: SceneDefinition = {
  id: "backwaters",
  limits: { maxW: 1, maxH: 1 },
  angled: ORGANIC_VIEW,
  ...ORGANIC_LIGHT,
  hero: ORGANIC_HERO,
  build,
};
