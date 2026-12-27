import * as THREE from "three";
import { createRandom } from "../random";
import {
  type FestiveLook,
  type FestiveSetting,
  festiveScene,
  marigoldHead,
} from "./organic-festive-kit";
import {
  bladeAtlas,
  foliageMaterial,
  grassHedge,
  type Module,
  ORGANIC_HERO,
  ORGANIC_LIGHT,
  ORGANIC_VIEW,
} from "./organic-kit";
import { bananaClump, shrinkAway } from "./organic-plants-kit";
import {
  foldBody,
  pieceMaterial,
  roofTexture,
  shadowed,
  spacedDarks,
} from "./organic-solids";
import {
  box,
  brassPotGeometry,
  floorPicture,
  hipRoofGeometry,
  liftTufts,
  mergeParts,
  type Outline,
  type Part,
  Props,
  palmParts,
  placed,
  post,
  soilTexture,
  steppedTankParts,
  stoneTexture,
  turnTo,
  viewAxes,
  waterSheet,
} from "./organic-states-kit";
import { paintTexture } from "./parts";
import type { SceneDefinition } from "./types";

/**
 * A Tamil Nadu house and tank in the organic look. Seen from straight
 * above it is a plain code: the dark modules under the kolam in its
 * family, the rest in the ground's, the finder eyes deeper. At an angle
 * the floor is swept red earth and a square kolam of white rice-flour
 * loops round a dot grid lies on it, a coloured band at its edge; a square
 * tank of pale granite stands in its middle, cut down in steps to green
 * water, brass pots by its edge. Behind it a Chettinad house front: a
 * raised verandah on a row of dark pillars under a sloping tiled roof, the
 * house behind it washed in the look's colour with a carved door and
 * shuttered windows, its main roof hipped and tiled. Banana plants and
 * three coconut palms stand at the sides, marigolds lie on the kolam and
 * grass grows at the edges. With motion on the water ripples and the
 * palms sway. As it turns the palms and bananas shrink into their feet,
 * the tank and house fold down, the earth, kolam and water fade and every
 * flower and tuft comes down onto its module. The colour choice is the
 * house's wash and the kolam's band.
 */

export const TAMIL_NADU_IDS = ["earth", "indigo", "leaf"] as const;
type TamilNaduId = (typeof TAMIL_NADU_IDS)[number];

interface TamilNaduLook extends FestiveLook {
  /** The house's walls at an angle */
  wall: number;
  /** The kolam's band and its flowers' fill (CSS) */
  kolam: readonly [string, string];
}

const LATERITE = [0x7a_4a_26, 0x80_50_2a, 0x74_46_22, 0x86_54_2e] as const;

const LOOKS: Record<TamilNaduId, TamilNaduLook> = {
  earth: {
    canopy: [0x9e_3a_16, 0xa6_40_18, 0x96_36_14, 0xaa_44_1c],
    ground: LATERITE,
    eye: 0x4a_1e_0c,
    flecks: [0xff_f6_e6, 0xf4_c8_2a],
    stone: [0xf0_e4_d0, 0xe2_d6_c0],
    wall: 0xf6_ee_dc,
    kolam: ["#c8342a", "#f4c82a"],
  },
  indigo: {
    canopy: [0x26_3e_92, 0x2a_46_9e, 0x22_38_86, 0x2e_4a_a4],
    ground: [0x2e_54_26, 0x32_5a_2a, 0x2a_4e_22, 0x36_5e_2e],
    eye: 0x16_22_5a,
    flecks: [0xf4_c8_2a, 0xff_f6_e6],
    stone: [0xec_e6_d8, 0xde_d8_c8],
    wall: 0xbc_d0_ec,
    kolam: ["#2a4aa8", "#f4c82a"],
  },
  leaf: {
    canopy: [0x1a_66_36, 0x1e_6c_3a, 0x18_60_30, 0x20_72_3e],
    ground: LATERITE,
    eye: 0x0e_3a_1c,
    flecks: [0xf4_c8_2a, 0xff_f6_e6],
    stone: [0xee_e4_d0, 0xe0_d6_c0],
    wall: 0xd4_e8_c4,
    kolam: ["#2a8a4a", "#f4c82a"],
  },
};

const PALM_LOOK = {
  frond: 0x5a_9a_34,
  nut: 0x8a_7a_2a,
  ring: 0x6a_5a_48,
  trunk: 0xa8_98_80,
  young: 0x9a_c8_4a,
};

/** The sizes every part shares, for a code `half` wide (x and z are the slab's own). */
function sizes({ big, grow, half }: FestiveSetting) {
  const tank = [0.16 * half, 0.16 * half] as const;
  return {
    floor: 0.3 * grow,
    /** The house's middle (x, z), its width along x and its plinth's depth along z */
    house: [0.04 * half, -0.78 * half] as const,
    houseWidth: 1.05 * half,
    kolam: 1.12 * half,
    palm: 11 * grow,
    plinth: 5.6 * big,
    tank,
    tankWidth: 0.58 * half,
  };
}

/** Palms and banana clumps at the side, between the finder eyes (x, z of the code's half). */
const PALMS = [
  { x: -0.82, z: -0.3, tall: 1.05 },
  { x: -0.7, z: 0.56, tall: 0.92 },
  { x: 0.86, z: -0.52, tall: 0.98 },
] as const;
const BANANAS = [
  { x: -0.72, z: 0.12, plants: 3 },
  { x: 0.9, z: 0.2, plants: 2 },
] as const;

/**
 * A square kolam: a band of colour between two white lines at its edge,
 * inside it a grid of dots with a pointed loop drawn round every other one
 * so the loops lock into a lattice, a lotus in each corner. CSS colours.
 */
function kolamSquareTexture([band, fill]: readonly [
  string,
  string,
]): THREE.CanvasTexture {
  const texture = paintTexture(512, 512, (context) => {
    // Washed earth, a little darker than the ground round it
    context.fillStyle = "#b8754a";
    context.fillRect(0, 0, 512, 512);
    context.strokeStyle = "#fff8ec";
    context.lineCap = "round";
    context.lineJoin = "round";
    context.lineWidth = 5;
    context.strokeRect(12, 12, 488, 488);
    context.fillStyle = band;
    context.fillRect(20, 20, 472, 22);
    context.fillRect(20, 470, 472, 22);
    context.fillRect(20, 20, 22, 472);
    context.fillRect(470, 20, 22, 472);
    context.strokeRect(48, 48, 416, 416);
    // The lattice of loops round a grid of dots
    const gap = 34;
    const first = 256 - gap * 6;
    const r = gap * 0.74;
    context.lineWidth = 4;
    for (let i = 0; i <= 12; i++) {
      for (let j = 0; j <= 12; j++) {
        const x = first + i * gap;
        const y = first + j * gap;
        if ((i + j) % 2 === 0) {
          context.beginPath();
          context.moveTo(x, y - r);
          context.quadraticCurveTo(x + r * 0.22, y - r * 0.22, x + r, y);
          context.quadraticCurveTo(x + r * 0.22, y + r * 0.22, x, y + r);
          context.quadraticCurveTo(x - r * 0.22, y + r * 0.22, x - r, y);
          context.quadraticCurveTo(x - r * 0.22, y - r * 0.22, x, y - r);
          context.stroke();
        }
        context.fillStyle = "#fff8ec";
        context.beginPath();
        context.arc(x, y, 3.5, 0, Math.PI * 2);
        context.fill();
      }
    }
    // A lotus in each corner
    for (const [cx, cy] of [
      [86, 86],
      [426, 86],
      [86, 426],
      [426, 426],
    ] as const) {
      context.fillStyle = "#b8754a";
      context.beginPath();
      context.arc(cx, cy, 34, 0, Math.PI * 2);
      context.fill();
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        context.save();
        context.translate(cx, cy);
        context.rotate(a);
        context.fillStyle = k % 2 === 0 ? fill : band;
        context.beginPath();
        context.moveTo(0, -6);
        context.quadraticCurveTo(12, -18, 0, -32);
        context.quadraticCurveTo(-12, -18, 0, -6);
        context.fill();
        context.stroke();
        context.restore();
      }
      context.fillStyle = fill;
      context.beginPath();
      context.arc(cx, cy, 6, 0, Math.PI * 2);
      context.fill();
    }
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/** A single-pitch roof `width` wide falling `drop` over `run` towards +z, its high edge on y = 0, uv in modules over `repeat`. */
function shedRoofGeometry(
  width: number,
  run: number,
  drop: number,
  repeat = 2,
): THREE.BufferGeometry {
  const slope = Math.hypot(run, drop);
  const geometry = new THREE.PlaneGeometry(width, slope, 6, 2);
  const uv = geometry.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (uv.getX(i) * width) / repeat, (uv.getY(i) * slope) / repeat);
  }
  geometry
    .rotateX(-Math.PI / 2 + Math.atan2(drop, run))
    .translate(0, -drop / 2, run / 2);
  return geometry;
}

/**
 * The Chettinad house front, standing on y = 0 with its plinth's middle at
 * the origin and its front to +z: stone parts (plinth and steps), wall
 * parts (the house block), wood parts (pillars, beam, door, shutters) and
 * the roofs' geometries.
 */
function houseParts(
  width: number,
  plinthDepth: number,
  big: number,
  grow: number,
) {
  const stone: Part[] = [];
  const walls: Part[] = [];
  const wood: Part[] = [];
  const plinth = 0.55 * grow;
  const block = 3 * big;
  const high = 3.8 * grow;
  const back = -plinthDepth / 2;
  const face = back + block;
  // The raised plinth and the steps up to it
  stone.push({ geometry: box(width, plinth, plinthDepth) });
  for (let k = 0; k < 3; k++) {
    stone.push({
      colour: 0xf0_f0_f0,
      geometry: box(1.9 * big, plinth * ((3 - k) / 3), 0.42 * big),
      matrix: placed(0, 0, plinthDepth / 2 + (k + 0.5) * 0.42 * big),
    });
  }
  // The house block, washed
  walls.push({
    geometry: box(width - 0.4 * big, high, block),
    matrix: placed(0, plinth, back + block / 2),
  });
  // A carved door in a frame, shuttered windows either side
  wood.push(
    {
      colour: 0xc8_9a_5a,
      geometry: box(1.9 * big, 2.5 * grow, 0.1),
      matrix: placed(0, plinth, face + 0.05),
    },
    {
      colour: 0x5a_34_18,
      geometry: box(1.4 * big, 2.2 * grow, 0.16),
      matrix: placed(0, plinth, face + 0.08),
    },
  );
  const windows = Math.max(1, Math.round((width / big - 4) / 3.2));
  for (const side of [-1, 1]) {
    for (let k = 0; k < windows; k++) {
      const x =
        side * (1.8 * big + (k + 0.5) * ((width / 2 - 2.4 * big) / windows));
      wood.push(
        {
          colour: 0xc8_9a_5a,
          geometry: box(1.1 * big, 1.4 * grow, 0.1),
          matrix: placed(x, plinth + 0.9 * grow, face + 0.05),
        },
        {
          colour: 0x2a_5a_4a,
          geometry: box(0.85 * big, 1.15 * grow, 0.14),
          matrix: placed(x, plinth + 1.02 * grow, face + 0.07),
        },
      );
    }
  }
  // The verandah's row of dark pillars, a beam along their tops
  const pillar = 2.9 * grow;
  const front = plinthDepth / 2 - 0.4 * big;
  const count = Math.max(4, Math.round(width / (1.7 * big)));
  const shaft = post(0.16 * big, pillar - 0.4, 8);
  for (let k = 0; k < count; k++) {
    const x = -width / 2 + 0.45 * big + (k * (width - 0.9 * big)) / (count - 1);
    wood.push(
      {
        colour: 0x3a_2a_20,
        geometry: box(0.46 * big, 0.2, 0.46 * big),
        matrix: placed(x, plinth, front),
      },
      {
        colour: 0x3a_2a_20,
        geometry: shaft,
        matrix: placed(x, plinth + 0.2, front),
      },
      {
        colour: 0x3a_2a_20,
        geometry: box(0.5 * big, 0.2, 0.5 * big),
        matrix: placed(x, plinth + pillar - 0.2, front),
      },
    );
  }
  wood.push({
    colour: 0x5a_3a_22,
    geometry: box(width, 0.26 * grow, 0.4 * big),
    matrix: placed(0, plinth + pillar, front),
  });
  // The verandah's roof falls from the wall to past the beam
  const top = plinth + pillar + 0.26 * grow;
  const run = front - face + 0.9 * big;
  const drop = 1.2 * grow;
  const shed = shedRoofGeometry(width + 0.5 * big, run, drop).translate(
    0,
    top + drop * ((front - face) / run),
    face,
  );
  // The house's own roof, hipped over its block
  const hip = hipRoofGeometry({
    depth: block,
    overhang: 0.45 * big,
    rise: 1.9 * grow,
    ridge: width * 0.55,
    width: width - 0.4 * big,
  }).translate(0, plinth + high, back + block / 2);
  return { hip, shed, stone, walls, wood, plinth };
}

function tamilNaduBody(setting: FestiveSetting) {
  const { big, grow, half, seed } = setting;
  const size = sizes(setting);
  const group = new THREE.Group();
  const folding = new THREE.Group();
  group.add(folding);
  const look = LOOKS.earth;

  // ---- The swept earth over the whole floor, the kolam on it
  const reach = half + 0.6;
  const square: Outline = [
    [-reach, -reach],
    [reach, -reach],
    [reach, reach],
    [-reach, reach],
  ];
  const earth = waterSheet({
    colour: 0xc8_8c_60,
    drift: 0,
    map: soilTexture(),
    outline: square,
    repeat: 3,
    roughness: 0.95,
    sky: 0.1,
    y: size.floor,
  });
  group.add(earth.mesh);
  const [tx, tz] = size.tank;
  const kolamMaps = new Map<TamilNaduId, THREE.Texture>();
  const kolam = floorPicture({
    map: kolamSquareTexture(look.kolam),
    width: size.kolam,
    x: tx,
    y: size.floor + 0.02,
    z: tz,
  });
  kolamMaps.set("earth", kolam.material.map as THREE.Texture);
  group.add(kolam.mesh);

  // ---- The tank and the house's plinth: pale granite, one mesh
  const tank = steppedTankParts({
    colour: 0xff_ff_ff,
    floor: 0.25 * grow,
    height: 1.1 * grow,
    steps: 4,
    tread: 0.55 * big,
    width: size.tankWidth,
  });
  const [hx, hz] = size.house;
  const house = houseParts(size.houseWidth, size.plinth, big, grow);
  const at = (x: number, z: number) =>
    new THREE.Matrix4().makeTranslation(x, 0, z);
  const moved = (parts: readonly Part[], x: number, z: number) =>
    parts.map((part) => ({
      ...part,
      matrix: at(x, z).multiply(part.matrix ?? new THREE.Matrix4()),
    }));
  const stoneMesh = new THREE.Mesh(
    mergeParts(
      [...moved(tank.parts, tx, tz), ...moved(house.stone, hx, hz)],
      2.4,
    ),
    new THREE.MeshStandardMaterial({
      color: 0xd8_d2_c8,
      map: stoneTexture("#f4f0e8", "#c4bcae", 4, 0.4),
      roughness: 0.85,
      vertexColors: true,
    }),
  );
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;
  folding.add(stoneMesh);
  const r = tank.inner / 2;
  const water = waterSheet({
    colour: 0x3a_86_74,
    outline: [
      [tx - r, tz - r],
      [tx + r, tz - r],
      [tx + r, tz + r],
      [tx - r, tz + r],
    ],
    repeat: 3,
    sky: 0.2,
    y: 0.38 * grow,
  });
  group.add(water.mesh);

  // ---- The house front
  const wallMaterial = new THREE.MeshStandardMaterial({
    color: look.wall,
    roughness: 0.9,
    vertexColors: true,
  });
  const walls = new THREE.Mesh(
    mergeParts(moved(house.walls, hx, hz)),
    wallMaterial,
  );
  const wood = new THREE.Mesh(
    mergeParts(moved(house.wood, hx, hz)),
    new THREE.MeshStandardMaterial({ roughness: 0.6, vertexColors: true }),
  );
  const roofMaterial = new THREE.MeshStandardMaterial({
    map: roofTexture("#c0603a", "#7a3420", "#e08a5a"),
    roughness: 0.8,
    side: THREE.DoubleSide,
  });
  const roofs = new THREE.Mesh(
    mergeParts([
      { geometry: house.hip, matrix: at(hx, hz) },
      { geometry: house.shed, matrix: at(hx, hz) },
    ]),
    roofMaterial,
  );
  roofMaterial.vertexColors = true;
  folding.add(shadowed(walls), shadowed(wood), shadowed(roofs));

  // ---- Brass pots by the tank and on the verandah
  const pot = brassPotGeometry();
  const pots: Part[] = [];
  for (const [x, z, k] of [
    [tx + size.tankWidth / 2 + 0.9 * big, tz + 0.4 * big, 1.7],
    [tx + size.tankWidth / 2 + 1.1 * big, tz + 2 * big, 1.3],
    [
      tx + size.tankWidth / 2 - 0.4 * big,
      tz + size.tankWidth / 2 + 1 * big,
      1.5,
    ],
  ] as const) {
    pots.push({ geometry: pot, matrix: placed(x, size.floor, z, 0, k * big) });
  }
  for (const side of [-1, 1]) {
    pots.push({
      geometry: pot,
      matrix: placed(
        hx + side * 0.36 * size.houseWidth,
        house.plinth,
        hz + size.plinth / 2 - 1.3 * big,
        0,
        1.4 * big,
      ),
    });
  }
  const brass = new THREE.Mesh(
    mergeParts(pots),
    new THREE.MeshStandardMaterial({
      color: 0xd8_a8_40,
      metalness: 0.5,
      roughness: 0.35,
    }),
  );
  folding.add(shadowed(brass));

  // ---- Banana plants and two coconut palms at the side
  const clumps = BANANAS.map((spot, i) => {
    const random = createRandom(seed + 7 + i * 5);
    const plants = Array.from({ length: spot.plants }, (_, k) => ({
      tall: (4.4 - 0.5 * k) * grow,
      turn: k * 2.1 + i,
      x: (k - (spot.plants - 1) / 2) * 1.4 * big,
      z: (k % 2) * 0.8 * big,
    }));
    const clump = new THREE.Group();
    clump.add(
      bananaClump({
        dry: 0xb0_9a_5a,
        leaf: 0x5a_a8_3a,
        plants,
        rand: random,
        stem: 0x8a_a8_4a,
      }).group,
    );
    clump.position.set(spot.x * half, size.floor - 0.1, spot.z * half);
    folding.add(clump);
    return clump;
  });
  const palms = new Props(
    palmParts({
      lean: 3.4 * grow,
      look: PALM_LOOK,
      reach: 4.6 * grow,
      seed: 5,
      tall: size.palm,
    }),
    PALMS.map((palm) => {
      const x = palm.x * half;
      const z = palm.z * half;
      return {
        scale: palm.tall,
        turn: turnTo(...viewAxes.at(0.3, 1)),
        x,
        y: size.floor - 0.1,
        z,
      };
    }),
  );
  group.add(palms.group);

  return {
    frame(time: number) {
      water.frame(time);
      palms.frame(time);
    },
    group,
    paint(id: TamilNaduId) {
      const chosen = LOOKS[id];
      wallMaterial.color.setHex(chosen.wall);
      let map = kolamMaps.get(id);
      if (!map) {
        map = kolamSquareTexture(chosen.kolam);
        kolamMaps.set(id, map);
      }
      kolam.material.map = map;
      kolam.material.needsUpdate = true;
    },
    tallest: size.palm * 1.12 + 1.5 * grow,
    turn(k: number, t: number) {
      foldBody(folding, k);
      palms.turn(k);
      for (const clump of clumps) shrinkAway(clump, k);
      earth.turn(t);
      kolam.turn(t);
      water.turn(t);
    },
  };
}

/** Whether a point (x, z) is inside the kolam's square. */
function inKolam(setting: FestiveSetting, x: number, z: number, pad = 0) {
  const { kolam, tank } = sizes(setting);
  return (
    Math.abs(x - tank[0]) < kolam / 2 + pad &&
    Math.abs(z - tank[1]) < kolam / 2 + pad
  );
}

const build = festiveScene<TamilNaduId, TamilNaduLook>({
  body: tamilNaduBody,
  canopy: (setting) => (cell) => inKolam(setting, cell.cx, cell.cz),
  ids: TAMIL_NADU_IDS,
  looks: LOOKS,
  marks: { kind: (i) => (i % 2 === 0 ? "round" : "blossom") },
  margin: 0.4,
  pieces(setting, _look, kit) {
    const { big, grid, grow, half, state } = setting;
    const size = sizes(setting);
    const { random } = kit;
    const [tx, tz] = size.tank;
    const [hx, hz] = size.house;
    const underHouse = (cell: Module) =>
      Math.abs(cell.cx - hx) < size.houseWidth / 2 + 0.6 &&
      Math.abs(cell.cz - hz) < size.plinth / 2 + 2 * big;
    const inTank = (cell: Module) =>
      Math.max(Math.abs(cell.cx - tx), Math.abs(cell.cz - tz)) <
      size.tankWidth / 2 + 0.5;
    // Marigolds lying on the kolam
    const onKolam = grid.darks.filter(
      (cell) =>
        !cell.eye && inKolam(setting, cell.cx, cell.cz, -0.6) && !inTank(cell),
    );
    const flowerCells = spacedDarks(
      onKolam,
      2.2 * big,
      random,
      Math.round(16 * big),
    );
    kit.solid(
      flowerCells.map((cell, i) =>
        kit.pose(
          cell,
          size.floor + 0.02,
          (0.7 + 0.15 * (i % 3)) * big,
          0.7 * grow,
          [0xf2_9a_1a, 0xf6_c4_2a, 0xe8_6a_1a][i % 3] as number,
          { jitter: 0.25, tip: 0.1 },
        ),
      ),
      marigoldHead(4, 8),
      pieceMaterial(state, { roughness: 0.8 }),
    );
    // Grass at the edges, off the kolam and the house
    const edge = grid.darks.filter(
      (cell) =>
        !cell.eye &&
        !inKolam(setting, cell.cx, cell.cz, 1.2) &&
        !underHouse(cell),
    );
    const blades = foliageMaterial(bladeAtlas(), state, "blade", 0.7);
    const tufts = grassHedge({
      blades,
      cells: edge.filter(
        (cell) => Math.max(Math.abs(cell.cx), Math.abs(cell.cz)) > 0.55 * half,
      ),
      colours: [0x7a_9a_3a, 0x6a_8e_32, 0x8e_a8_4a, 0x5e_82_2e],
      grow: grow * 0.38,
      inner: 0.24,
      rand: random,
    });
    if (tufts) {
      liftTufts(tufts, () => size.floor);
      kit.group.add(tufts);
      kit.turn((k) => {
        tufts.visible = k < 0.985;
        tufts.scale.y = Math.max(0.001, 1 - Math.min(1, k / 0.6));
      });
    }
  },
});

/** The scene: warm calm light and one soft shadow, the tank's water rippling and the palms swaying with motion on, a quick soft turn. */
export const tamilNadu: SceneDefinition = {
  id: "tamil-nadu",
  limits: { maxW: 1, maxH: 1 },
  angled: ORGANIC_VIEW,
  ...ORGANIC_LIGHT,
  hero: ORGANIC_HERO,
  build,
};
