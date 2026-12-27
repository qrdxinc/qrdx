import * as THREE from "three";
import {
  type ColouredPart,
  type FestiveLook,
  type FestiveSetting,
  festiveScene,
  joinColoured,
  leafBlade,
} from "./organic-festive-kit";
import {
  bladeAtlas,
  type CardPose,
  foliageMaterial,
  grassFlowers,
  grassHedge,
  leafCardAtlas,
  type Module,
  ORGANIC_HERO,
  ORGANIC_LIGHT,
  ORGANIC_VIEW,
} from "./organic-kit";
import { flowerAtlas, roundCards, turnGrass } from "./organic-plants-kit";
import {
  flyers,
  joinedMaterial,
  joinedMesh,
  moundBody,
  moundHeight,
  onMound,
  palmGeometry,
  part,
  placed,
  rocks,
  type Stone,
  shellGeometry,
  shoreColour,
  starfishGeometry,
  unevenShore,
  type WaterTones,
  waterSheet,
} from "./organic-showpiece-kit";
import {
  foldBody,
  pieceMaterial,
  shadowed,
  spacedDarks,
} from "./organic-solids";
import { CLOSE_FRAMING, framedClose } from "./organic-view";
import type { SceneDefinition } from "./types";

/**
 * Treasure island in the organic look. Seen from straight above it is a
 * plain code: the dark modules under the island in warm sandy browns, the
 * sea's in deep blues, the finder eyes in a third colour. At an angle the
 * tiles pale under a sea that moves gently, and a small made-up island
 * rises from it: a beach of soft sand round a green middle with three
 * leaning palms, broad leaves and bushes, an open chest heaped with gold
 * coins and a few gems at the edge of the grass, a spade in a fresh hole
 * beside it, a rowing boat pulled up on the beach and a winding path of
 * stepping stones from the boat to the chest. Shells and starfish lie on
 * the sand and a barrel floats in each side eye. With motion on the
 * waves roll, the palms sway and gulls circle. As the code turns to face
 * you the sea fades, the island folds down into the slab and every shell,
 * starfish and barrel comes down onto its own module. The colour choice
 * is the sea's and the boat's. The island's outline is invented: it is
 * no real coast.
 */

export const TREASURE_ISLAND_IDS = ["lagoon", "ocean", "sunset"] as const;
type IslandId = (typeof TREASURE_ISLAND_IDS)[number];

interface IslandLook extends FestiveLook {
  /** The rowing boat's paint */
  boat: number;
  sea: WaterTones;
}

const LOOKS: Record<IslandId, IslandLook> = {
  // A turquoise lagoon and a red boat
  lagoon: {
    canopy: [0x42_36_22, 0x4a_3c_26, 0x3c_32_1e, 0x4e_40_2a],
    ground: [0x0e_3e_46, 0x12_44_4c, 0x0c_3a_42, 0x14_48_50],
    eye: 0x10_2a_30,
    flecks: [0xf6_b8_1a, 0xe0_5a_4a],
    stone: [0xd8_d4_c8, 0xca_c6_ba],
    boat: 0xd0_3a_32,
    sea: { deep: 0x1c_86_96, foam: 0xf6_fb_f8, shallow: 0x6e_dc_cc },
  },
  // A deep blue sea and a yellow boat
  ocean: {
    canopy: [0x42_36_22, 0x4a_3c_26, 0x3c_32_1e, 0x4e_40_2a],
    ground: [0x14_2c_5a, 0x18_32_62, 0x12_28_54, 0x1c_36_68],
    eye: 0x16_1e_3c,
    flecks: [0xf6_b8_1a, 0xe0_5a_4a],
    stone: [0xd6_d4_ce, 0xc8_c6_c0],
    boat: 0xf0_b8_2a,
    sea: { deep: 0x2a_62_b0, foam: 0xf6_fa_fc, shallow: 0x62_c0_e4 },
  },
  // An evening sea and a teal boat
  sunset: {
    canopy: [0x46_34_26, 0x4e_3a_2a, 0x40_30_22, 0x52_3e_2e],
    ground: [0x36_1e_40, 0x3c_22_48, 0x32_1a_3a, 0x42_26_4e],
    eye: 0x3a_14_2c,
    flecks: [0xf6_b8_1a, 0xe0_6a_6a],
    stone: [0xda_d2_cc, 0xcc_c4_be],
    boat: 0x1c_86_84,
    sea: { deep: 0x6e_64_b4, foam: 0xfb_f4_f0, shallow: 0xf4_b4_a6 },
  },
};

const ROCK = [0xa8_9e_8c, 0x94_8a_7a, 0xb6_ac_98, 0x86_7e_70] as const;
const SAND = 0xf2_de_a6;
const GOLD = 0xf6_c4_36;
const SHORE_SEED = 17;
const SHORE_AMOUNT = 0.15;

/** The palms: where they stand from the island's middle, how tall, which way they lean. */
const PALMS = [
  { at: [-2.4, -3.2], height: 10.5, toward: Math.PI / 2, lean: 0.3 },
  { at: [1.8, -4.4], height: 8.8, toward: -Math.PI / 4 - 0.3, lean: 0.34 },
  { at: [-4.8, 0.6], height: 7.2, toward: (3 * Math.PI) / 4, lean: 0.36 },
  { at: [-0.8, 5.6], height: 7.6, toward: Math.PI / 2 + 0.35, lean: 0.42 },
] as const;

/** The sizes every part shares, for a code `half` wide. */
function sizes({ big, grow, half }: FestiveSetting) {
  const s = half / 14.5;
  const shore = unevenShore(SHORE_SEED, SHORE_AMOUNT);
  const island = {
    flat: 0.5,
    height: 2.2 * s,
    outline: shore,
    radius: 11 * s,
    x: -1.4 * s,
    z: -1.4 * s,
  };
  const at = (u: number, v: number) =>
    new THREE.Vector3(island.x + u * s, 0, island.z + v * s);
  const chest = at(3.8, 3.8);
  // The boat lies on the beach to the right, its bow toward the middle
  const boatTurn = -0.45;
  const boatOut = island.radius * shore(boatTurn) * 0.93;
  const boat = new THREE.Vector3(
    island.x + Math.cos(boatTurn) * boatOut,
    0,
    island.z + Math.sin(boatTurn) * boatOut,
  );
  const bow = new THREE.Vector3(
    island.x + Math.cos(boatTurn) * (boatOut - 3.2 * s),
    0,
    island.z + Math.sin(boatTurn) * (boatOut - 3.2 * s),
  );
  // The path winds from the boat's bow to the chest
  const curve = new THREE.CatmullRomCurve3([
    bow,
    at(5.4, -1.2),
    at(7.4, 0.6),
    at(7.0, 2.8),
    at(5.4, 3.8),
    at(6.2, 5.6),
  ]);
  const path = curve.getSpacedPoints(48);
  return {
    boat,
    boatTurn,
    chest,
    island,
    path,
    s,
    shore,
    spread: (big / grow) ** 0.8,
    tallest: island.height + 10.5 * s + 2 * s,
  };
}

/** Whether a floor point is within `gap` of the path. */
function nearPath(
  path: readonly THREE.Vector3[],
  x: number,
  z: number,
  gap: number,
) {
  return path.some((p) => Math.hypot(p.x - x, p.z - z) < gap);
}

// ---- The chest

/**
 * An open treasure chest for `c` (its unit), front toward +z, standing on
 * y = 0: a wooden box in boards with gold straps and a lock plate, its
 * round lid thrown back on its hinge, a heap of gold coins with a few gems
 * and a string of pearls over the front, and coins spilled on the sand.
 * Two meshes: the wood and the gold (shinier).
 */
function chest(c: number) {
  const W = 2.6 * c;
  const D = 1.6 * c;
  const H = 1.3 * c;
  const wood: ColouredPart[] = [];
  const gold: ColouredPart[] = [];
  const tones = [0x8e_56_28, 0x7a_48_20, 0x86_50_24];
  for (let i = 0; i < 3; i++) {
    wood.push(
      part(
        new THREE.BoxGeometry(W, H / 3 - 0.02 * c, D),
        tones[i] as number,
        placed(0, (i + 0.5) * (H / 3), 0),
      ),
    );
  }
  wood.push(
    part(
      new THREE.BoxGeometry(W + 0.1 * c, 0.14 * c, D + 0.1 * c),
      0x5a_34_16,
      placed(0, 0.07 * c, 0),
    ),
  );
  // The lid: a half drum hinged at the back top edge, thrown back
  const open = new THREE.Euler(-1.85, 0, 0);
  const hinge = (x: number, y: number, z: number) =>
    new THREE.Matrix4()
      .makeTranslation(0, H, -D / 2)
      .multiply(new THREE.Matrix4().makeRotationFromEuler(open))
      .multiply(new THREE.Matrix4().makeTranslation(x, y, z));
  wood.push(
    part(
      new THREE.CylinderGeometry(
        D / 2,
        D / 2,
        W,
        18,
        1,
        true,
        0,
        Math.PI,
      ).rotateZ(Math.PI / 2),
      0x82_4e_24,
      hinge(0, 0, D / 2),
    ),
  );
  for (const side of [-1, 1]) {
    wood.push(
      part(
        new THREE.CircleGeometry(D / 2, 12, 0, Math.PI).rotateY(
          (side * Math.PI) / 2,
        ),
        0x6e_40_1c,
        hinge((side * W) / 2, 0, D / 2),
      ),
    );
  }
  // Gold straps on the box and the lid, a rim, the lock plate
  for (const x of [-0.3 * W, 0.3 * W]) {
    for (const z of [D / 2 + 0.02 * c, -D / 2 - 0.02 * c]) {
      gold.push(
        part(
          new THREE.BoxGeometry(0.2 * c, H, 0.05 * c),
          GOLD,
          placed(x, H / 2, z),
        ),
      );
    }
    gold.push(
      part(
        new THREE.TorusGeometry(
          D / 2 + 0.03 * c,
          0.06 * c,
          6,
          16,
          Math.PI,
        ).rotateY(Math.PI / 2),
        GOLD,
        hinge(x, 0, D / 2),
      ),
    );
  }
  gold.push(
    part(
      new THREE.BoxGeometry(W + 0.06 * c, 0.12 * c, D + 0.06 * c),
      0xd8_a2_26,
      placed(0, H - 0.04 * c, 0),
    ),
    part(
      new THREE.BoxGeometry(0.42 * c, 0.5 * c, 0.06 * c),
      GOLD,
      placed(0, H - 0.4 * c, D / 2 + 0.04 * c),
    ),
    part(
      new THREE.BoxGeometry(0.08 * c, 0.18 * c, 0.02 * c),
      0x2a_1c_10,
      placed(0, H - 0.44 * c, D / 2 + 0.08 * c),
    ),
  );
  // The heap of gold inside, coins on it and spilled on the sand, gems, pearls
  const heapTop = 0.62 * c;
  gold.push(
    part(
      new THREE.SphereGeometry(1, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(
        W / 2 - 0.08 * c,
        heapTop,
        D / 2 - 0.08 * c,
      ),
      0xf0_b8_2a,
      placed(0, H - 0.1 * c, 0),
    ),
  );
  const coin = new THREE.CylinderGeometry(0.2 * c, 0.2 * c, 0.05 * c, 14);
  const coinTones = [0xff_d8_4a, 0xf2_b4_22, 0xff_e6_7a];
  let n = 0;
  const shine = () => coinTones[n++ % coinTones.length] as number;
  for (let i = 0; i < 22; i++) {
    const a = i * 2.39996;
    const r = Math.sqrt((i + 0.5) / 22) * 0.92;
    const u = Math.cos(a) * r;
    const v = Math.sin(a) * r;
    const y = H - 0.1 * c + heapTop * Math.sqrt(Math.max(0, 1 - r * r)) + 0.01;
    gold.push(
      part(
        coin,
        shine(),
        placed(
          u * (W / 2 - 0.12 * c),
          y,
          v * (D / 2 - 0.12 * c),
          1,
          a,
          new THREE.Euler(u * 0.9 + Math.sin(i) * 0.2, 0, -v * 0.9),
        ),
      ),
    );
  }
  const spilled = [
    [-0.7, 1.4, 0.2],
    [-0.2, 1.75, -0.15],
    [0.5, 1.5, 0.1],
    [0.95, 1.9, 0.25],
    [0.1, 2.05, 0],
    [-1.05, 2.0, 0.3],
    [0.6, 2.2, -0.2],
    [1.6, 1.2, 0.1],
  ] as const;
  for (const [x, z, tilt] of spilled) {
    gold.push(
      part(
        coin,
        shine(),
        placed(
          x * c,
          0.04 * c,
          z * c,
          1,
          x * 3,
          new THREE.Euler(tilt, 0, tilt),
        ),
      ),
    );
  }
  for (let i = 0; i < 4; i++) {
    gold.push(
      part(coin, shine(), placed(1.35 * c, (0.03 + i * 0.055) * c, 0.95 * c)),
    );
  }
  const gems = [
    [0xe0_2a_4a, -0.55, 0.12],
    [0x2a_c0_6a, 0.35, -0.2],
    [0x3a_7a_e8, 0.7, 0.28],
    [0xa0_4a_e0, -0.15, -0.3],
  ] as const;
  for (const [colour, u, v] of gems) {
    const y =
      H -
      0.1 * c +
      heapTop * Math.sqrt(Math.max(0, 1 - u * u - v * v)) +
      0.06 * c;
    gold.push(
      part(
        new THREE.OctahedronGeometry(0.17 * c, 0).scale(1, 1.3, 1),
        colour,
        placed(u * (W / 2), y, v * (D / 2), 1, u * 4),
      ),
    );
  }
  for (let i = 0; i < 11; i++) {
    const f = i / 10;
    gold.push(
      part(
        new THREE.SphereGeometry(0.075 * c, 8, 6),
        0xfb_f6_ee,
        placed(
          (-0.2 + 0.7 * f) * c,
          H +
            0.25 * c -
            0.55 * c * Math.sin(Math.PI * f) ** 0.6 * (f > 0.35 ? 1 : f / 0.35),
          D / 2 + 0.06 * c + 0.12 * c * Math.sin(Math.PI * f),
        ),
      ),
    );
  }
  const group = new THREE.Group();
  group.add(
    joinedMesh(wood, { roughness: 0.78, side: THREE.DoubleSide }),
    joinedMesh(gold, { metalness: 0.25, roughness: 0.32 }),
  );
  return group;
}

// ---- The rowing boat

/** The hull's shape: a half egg pinched to a bow at +x, cut square at the stern, its sheer rising to the bow. */
function shapeHull(geometry: THREE.BufferGeometry, L: number, depth: number) {
  const p = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i);
    let y = p.getY(i);
    let z = p.getZ(i);
    const f = Math.max(0, x / (L / 2));
    z *= 1 - 0.72 * f ** 1.6;
    x = Math.max(x, -0.4 * L);
    y += 0.32 * depth * f ** 2 * (y / depth);
    p.setXYZ(i, x, y, z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A rowing boat `L` long along +x (bow at +x), its keel at y = 0: a painted hull, a wooden inside, two seats, two oars and a rope to a stake. */
function rowingBoat(L: number, look: IslandLook) {
  const beam = L * 0.38;
  const depth = L * 0.2;
  const egg = () =>
    new THREE.SphereGeometry(1, 24, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)
      .scale(L / 2, depth, beam / 2)
      .translate(0, depth, 0);
  const hullMaterial = new THREE.MeshStandardMaterial({
    color: look.boat,
    roughness: 0.55,
    side: THREE.DoubleSide,
  });
  const hull = shadowed(
    new THREE.Mesh(shapeHull(egg(), L, depth), hullMaterial),
  );
  const inside = shapeHull(egg(), L, depth)
    .scale(0.93, 0.86, 0.88)
    .translate(0, 0.16 * depth, 0);
  const parts: ColouredPart[] = [part(inside, 0xb8_86_50)];
  // The gunwale round the rim
  const rim: THREE.Vector3[] = [];
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    let x = (L / 2) * Math.cos(a);
    let z = (beam / 2) * Math.sin(a);
    const f = Math.max(0, x / (L / 2));
    z *= 1 - 0.72 * f ** 1.6;
    x = Math.max(x, -0.4 * L);
    rim.push(new THREE.Vector3(x, depth + 0.32 * depth * f ** 2, z));
  }
  parts.push(
    part(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(rim, true),
        80,
        0.028 * L,
        5,
        true,
      ),
      0xf6_f0_e4,
    ),
  );
  for (const x of [-0.12 * L, 0.16 * L]) {
    const f = Math.max(0, x / (L / 2));
    const across = beam * (1 - 0.72 * f ** 1.6) * 0.92;
    parts.push(
      part(
        new THREE.BoxGeometry(0.09 * L, 0.03 * L, across),
        0xa0_70_40,
        placed(x, depth * 0.78, 0),
      ),
    );
  }
  // Two oars resting across the seats, blades out over the stern
  for (const side of [-1, 1]) {
    parts.push(
      part(
        new THREE.CylinderGeometry(0.018 * L, 0.018 * L, 0.78 * L, 6).rotateZ(
          Math.PI / 2,
        ),
        0xc8_a0_6a,
        placed(-0.12 * L, depth * 0.92, side * 0.1 * beam, 1, side * 0.16),
      ),
      part(
        new THREE.BoxGeometry(0.2 * L, 0.012 * L, 0.075 * L),
        0xc8_a0_6a,
        placed(-0.56 * L, depth * 0.92, side * 0.16 * beam, 1, side * 0.16),
      ),
    );
  }
  // A rope from the bow to a stake in the sand
  const rope = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.5 * L, depth * 1.25, 0),
    new THREE.Vector3(0.62 * L, depth * 0.5, 0.05 * L),
    new THREE.Vector3(0.75 * L, depth * 0.35, 0.08 * L),
  ]);
  parts.push(
    part(new THREE.TubeGeometry(rope, 12, 0.012 * L, 4), 0xd8_c8_a0),
    part(
      new THREE.CylinderGeometry(0.025 * L, 0.03 * L, 0.18 * L, 6),
      0x7a_58_38,
      placed(
        0.76 * L,
        depth * 0.4,
        0.08 * L,
        1,
        0,
        new THREE.Euler(0, 0, -0.2),
      ),
    ),
  );
  const group = new THREE.Group();
  group.add(
    hull,
    shadowed(
      new THREE.Mesh(
        joinColoured(parts),
        joinedMaterial({ roughness: 0.75, side: THREE.DoubleSide }),
      ),
    ),
  );
  return {
    group,
    paint: (next: IslandLook) => hullMaterial.color.setHex(next.boat),
  };
}

// ---- Pieces on the modules

/** A barrel about 0.8 across and 1 tall standing on y = 0: bulged staves, two dark hoops, a lid. */
function barrelGeometry(): THREE.BufferGeometry {
  const profile: THREE.Vector2[] = [];
  for (let i = 0; i <= 8; i++) {
    const y = i / 8;
    profile.push(new THREE.Vector2(0.36 + 0.06 * Math.sin(Math.PI * y), y));
  }
  profile.push(new THREE.Vector2(0.3, 1), new THREE.Vector2(0, 0.98));
  return joinColoured([
    part(new THREE.LatheGeometry(profile, 16), 0xb0_7a_42),
    part(
      new THREE.TorusGeometry(0.4, 0.03, 4, 18).rotateX(Math.PI / 2),
      0x4a_3a_2e,
      placed(0, 0.2, 0),
    ),
    part(
      new THREE.TorusGeometry(0.4, 0.03, 4, 18).rotateX(Math.PI / 2),
      0x4a_3a_2e,
      placed(0, 0.8, 0),
    ),
  ]);
}

// ---- The body

function islandBody(setting: FestiveSetting) {
  const { back, grow, half, motion } = setting;
  const size = sizes(setting);
  const { chest: chestAt, island, path, s, shore } = size;
  const group = new THREE.Group();
  const folding = new THREE.Group();
  group.add(folding);

  // ---- The island: wet sand at the shore, dry sand, grass on its middle
  const land = moundBody({
    bands: [
      { at: 0, colour: 0xc8_aa_72 },
      { at: 0.08, colour: 0xe6_ce_92 },
      { at: 0.3, colour: SAND },
      { at: 0.74, colour: 0x9a_c4_52 },
      { at: 0.9, colour: 0x86_b6_46 },
    ],
    flat: island.flat,
    height: island.height,
    lump: 0.12,
    outline: shore,
    radius: island.radius,
    seed: 5,
    x: island.x,
    z: island.z,
  });
  folding.add(land.mesh);
  const ground = land.heightAt;

  // ---- A sandbar in the back eye
  const bar = moundBody({
    bands: [
      { at: 0, colour: 0xc8_aa_72 },
      { at: 0.25, colour: SAND },
    ],
    flat: 0.3,
    height: 0.7 * s,
    outline: unevenShore(4, 0.2),
    radius: 2.9 * s,
    seed: 2,
    x: back.x,
    z: back.z,
  });
  folding.add(bar.mesh);

  // ---- Rocks in a few groups at the shore and out in the sea
  const stones: Stone[] = [];
  for (const [a, count] of [
    [-1.35, 4],
    [2.35, 4],
    [0.9, 2],
    [-2.6, 3],
  ] as const) {
    for (let i = 0; i < count; i++) {
      const turn = a + (i - count / 2) * 0.09;
      const r = island.radius * shore(turn) * (0.93 + 0.08 * Math.sin(i * 2.7));
      stones.push({
        flat: 0.5 + 0.3 * Math.abs(Math.cos(i * 1.9)),
        size: (0.6 + 1.1 * Math.abs(Math.sin(i * 2.3 + a))) * s,
        x: island.x + Math.cos(turn) * r,
        z: island.z + Math.sin(turn) * r,
      });
    }
  }
  for (const [u, v, r] of [
    [12.4, -6.2, 1.1],
    [-7.5, 10.8, 1.0],
  ] as const) {
    stones.push({ size: r * s, x: island.x + u * s, z: island.z + v * s });
  }
  // Stepping stones along the path
  const steps: Stone[] = [];
  for (let i = 2; i < path.length - 1; i += 3) {
    const p = path[i] as THREE.Vector3;
    const q = path[Math.min(path.length - 1, i + 1)] as THREE.Vector3;
    const side = Math.round((i - 2) / 3) % 2 === 0 ? 1 : -1;
    const nx = -(q.z - p.z);
    const nz = q.x - p.x;
    const nl = Math.hypot(nx, nz) || 1;
    const x = p.x + (nx / nl) * 0.26 * s * side;
    const z = p.z + (nz / nl) * 0.26 * s * side;
    steps.push({
      flat: 0.22,
      size: 0.58 * s,
      x,
      y: ground(x, z) - 0.06 * s,
      z,
    });
  }
  folding.add(
    shadowed(
      new THREE.Mesh(
        rocks([...stones, ...steps], ROCK, 7),
        joinedMaterial({ roughness: 0.92 }),
      ),
    ),
  );

  // ---- The path: a trodden ribbon of darker sand under the stepping stones
  const ribbon = new THREE.BufferGeometry();
  const positions: number[] = [];
  const colours: number[] = [];
  const index: number[] = [];
  const edge = new THREE.Color(0xdc_bc_80);
  const middle = new THREE.Color(0xc6_9e_62);
  for (let i = 0; i < path.length; i++) {
    const p = path[i] as THREE.Vector3;
    const q = path[Math.min(path.length - 1, i + 1)] as THREE.Vector3;
    const o = path[Math.max(0, i - 1)] as THREE.Vector3;
    const tx = q.x - o.x;
    const tz = q.z - o.z;
    const tl = Math.hypot(tx, tz) || 1;
    const w = 1.05 * s;
    for (const k of [-1, 0, 1]) {
      const x = p.x + (-tz / tl) * w * k;
      const z = p.z + (tx / tl) * w * k;
      positions.push(x, ground(x, z) + 0.04 * s, z);
      const c = k === 0 ? middle : edge;
      colours.push(c.r, c.g, c.b);
    }
    if (i > 0) {
      const a = (i - 1) * 3;
      const b = i * 3;
      index.push(
        a,
        a + 1,
        b,
        b,
        a + 1,
        b + 1,
        a + 1,
        a + 2,
        b + 1,
        b + 1,
        a + 2,
        b + 2,
      );
    }
  }
  ribbon.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  ribbon.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  ribbon.setIndex(index);
  ribbon.computeVertexNormals();
  const trail = new THREE.Mesh(
    ribbon,
    joinedMaterial({
      polygonOffset: true,
      polygonOffsetFactor: -2,
      roughness: 0.95,
      side: THREE.DoubleSide,
    }),
  );
  trail.receiveShadow = true;
  folding.add(trail);

  // ---- Palms, and broad leaves at their feet
  const palms: THREE.Mesh[] = [];
  const leafColours = [0x5e_a8_3a, 0x4a_92_30, 0x72_b8_44];
  const palmMaterial = joinedMaterial({
    roughness: 0.7,
    side: THREE.DoubleSide,
  });
  for (const [i, palm] of PALMS.entries()) {
    const x = island.x + palm.at[0] * s;
    const z = island.z + palm.at[1] * s;
    const { geometry } = palmGeometry({
      fronds: 10,
      height: palm.height * s,
      lean: palm.lean,
      leaf: leafColours,
      seed: 11 + i * 7,
      toward: palm.toward,
      trunk: 0xa0_7a_4e,
    });
    const mesh = shadowed(new THREE.Mesh(geometry, palmMaterial));
    mesh.position.set(x, ground(x, z) - 0.2 * s, z);
    palms.push(mesh);
    folding.add(mesh);
  }
  {
    const x = back.x + 0.4 * s;
    const z = back.z + 0.2 * s;
    const { geometry } = palmGeometry({
      fronds: 8,
      height: 5.2 * s,
      lean: 0.32,
      leaf: leafColours,
      seed: 41,
      toward: (3 * Math.PI) / 4,
      trunk: 0xa0_7a_4e,
    });
    const mesh = shadowed(new THREE.Mesh(geometry, palmMaterial));
    mesh.position.set(x, bar.heightAt(x, z) - 0.15 * s, z);
    palms.push(mesh);
    folding.add(mesh);
  }
  const clumps: ColouredPart[] = [];
  for (const [u, v, k] of [
    [-0.6, -1.6, 1],
    [-4.4, -2.6, 0.9],
    [3.0, -2.0, 0.85],
    [-2.8, 2.0, 0.8],
    [0.6, -6.4, 0.9],
    [-6.0, 2.2, 0.85],
    [-5.4, -5.0, 0.9],
    [1.6, 3.4, 0.7],
  ] as const) {
    const x = island.x + u * s;
    const z = island.z + v * s;
    const y = ground(x, z) - 0.05 * s;
    for (let i = 0; i < 7; i++) {
      const turn = (i / 7) * Math.PI * 2 + u;
      clumps.push(
        part(
          leafBlade({
            droop: 1.1 + 0.3 * Math.sin(i * 3.1),
            fold: 0.35,
            length: (2.1 + 0.4 * Math.sin(i * 1.7)) * s * k,
            rise: 1.05,
            segments: 6,
            width: 0.85 * s * k,
          }),
          leafColours[i % leafColours.length] as number,
          placed(x, y, z, 1, turn),
        ),
      );
    }
  }
  folding.add(
    shadowed(
      new THREE.Mesh(
        joinColoured(clumps),
        joinedMaterial({ roughness: 0.7, side: THREE.DoubleSide }),
      ),
    ),
  );

  // ---- The chest at the edge of the grass, facing the view
  const unit = 1.25 * s;
  const treasure = chest(unit);
  treasure.position.set(
    chestAt.x,
    ground(chestAt.x, chestAt.z) - 0.12 * s,
    chestAt.z,
  );
  treasure.rotation.y = Math.PI / 4;
  folding.add(treasure);

  // ---- A spade in a sand heap beside a fresh hole, square to the slope
  const dig = new THREE.Vector3(chestAt.x - 1.3 * s, 0, chestAt.z + 2.1 * s);
  const e = 0.05 * s;
  const slope = new THREE.Vector3(
    -(ground(dig.x + e, dig.z) - ground(dig.x - e, dig.z)) / (2 * e),
    1,
    -(ground(dig.x, dig.z + e) - ground(dig.x, dig.z - e)) / (2 * e),
  ).normalize();
  const tool = placed(
    -1.35 * s,
    0.2 * s,
    -0.25 * s,
    1,
    0,
    new THREE.Euler(0, 0, 0.38),
  );
  const onTool = (m: THREE.Matrix4) => tool.clone().multiply(m);
  const digSite = joinedMesh(
    [
      part(
        new THREE.CircleGeometry(0.78 * s, 20)
          .rotateX(-Math.PI / 2)
          .scale(1, 1, 0.8),
        0x8a_68_3a,
        placed(0, 0.06 * s, 0),
      ),
      part(
        new THREE.TorusGeometry(0.84 * s, 0.18 * s, 6, 22)
          .rotateX(Math.PI / 2)
          .scale(1, 0.55, 0.8),
        0xe2_c8_8e,
        placed(0, 0.03 * s, 0),
      ),
      part(
        new THREE.SphereGeometry(
          1,
          14,
          8,
          0,
          Math.PI * 2,
          0,
          Math.PI / 2,
        ).scale(1.05 * s, 0.62 * s, 0.85 * s),
        0xe8_d0_98,
        placed(-1.55 * s, -0.04 * s, -0.25 * s),
      ),
      part(
        new THREE.BoxGeometry(0.66 * s, 0.8 * s, 0.07 * s),
        0x8a_92_9a,
        onTool(placed(0, 0.2 * s, 0)),
      ),
      part(
        new THREE.CylinderGeometry(0.1 * s, 0.1 * s, 2.3 * s, 8),
        0x9a_6a_3a,
        onTool(placed(0, 1.75 * s, 0)),
      ),
      part(
        new THREE.BoxGeometry(0.62 * s, 0.13 * s, 0.13 * s),
        0x9a_6a_3a,
        onTool(placed(0, 2.9 * s, 0)),
      ),
    ],
    { roughness: 0.65 },
  );
  digSite.position.set(dig.x, ground(dig.x, dig.z) - 0.02 * s, dig.z);
  digSite.quaternion
    .setFromUnitVectors(new THREE.Vector3(0, 1, 0), slope)
    .multiply(
      new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(0, 1, 0),
        Math.PI / 4,
      ),
    );
  folding.add(digSite);

  // ---- The rowing boat on the beach, its bow toward the middle
  const boat = rowingBoat(5.8 * s, LOOKS.lagoon);
  // Bow up the beach: pitched to the sand under its two ends
  const along = new THREE.Vector3(
    -Math.cos(size.boatTurn),
    0,
    -Math.sin(size.boatTurn),
  );
  const bowAt = size.boat.clone().addScaledVector(along, 2.2 * s);
  const sternAt = size.boat.clone().addScaledVector(along, -2.2 * s);
  const lift = ground(bowAt.x, bowAt.z) - ground(sternAt.x, sternAt.z);
  boat.group.position.set(
    size.boat.x,
    Math.max(0.05 * s, ground(size.boat.x, size.boat.z) - 0.1 * s),
    size.boat.z,
  );
  boat.group.rotation.y = -(size.boatTurn + Math.PI) + 0.25;
  boat.group.rotation.z = Math.atan2(lift, 4.4 * s) * 0.8;
  folding.add(boat.group);

  // ---- The sea: gentle waves, foam round the island, the sandbar and the rocks
  const colourAt =
    (look: IslandLook) => (x: number, z: number, out: THREE.Color) => {
      const dx = x - island.x;
      const dz = z - island.z;
      let near = Math.hypot(dx, dz) - island.radius * shore(Math.atan2(dz, dx));
      near = Math.min(near, Math.hypot(x - back.x, z - back.z) - 2.9 * s);
      for (const stone of stones)
        near = Math.min(
          near,
          Math.hypot(x - stone.x, z - stone.z) - stone.size * 1.1 + 0.4,
        );
      return shoreColour(look.sea, near, out, { fade: 5 * s, foam: 0.8 * s });
    };
  const sea = waterSheet({
    colourAt: colourAt(LOOKS.lagoon),
    depth: 2 * half + 1.2,
    motion,
    segments: 48,
    wave: 0.07 * s,
    width: 2 * half + 1.2,
  });
  group.add(sea.mesh);

  // ---- With motion on: gulls over the island
  const gulls = motion
    ? flyers({
        centre: new THREE.Vector3(island.x, 0, island.z),
        count: 3,
        high: size.tallest * 0.9,
        kind: "gull",
        low: size.tallest * 0.65,
        reach: island.radius * 0.75,
        size: 1.2 * grow,
      })
    : null;
  if (gulls) group.add(gulls.group);

  return {
    frame(time: number) {
      sea.frame(time);
      gulls?.frame(time);
      for (const [i, palm] of palms.entries()) {
        palm.rotation.z = 0.018 * Math.sin(time * 0.9 + i * 1.7);
        palm.rotation.x = 0.014 * Math.sin(time * 0.7 + i * 2.3);
      }
    },
    group,
    paint(id: IslandId) {
      sea.paint(colourAt(LOOKS[id]));
      boat.paint(LOOKS[id]);
    },
    tallest: size.tallest,
    turn(k: number, t: number) {
      foldBody(folding, k);
      sea.fade(t);
      if (gulls) {
        gulls.group.visible = t < 0.5;
        gulls.group.scale.setScalar(Math.max(0.001, 1 - t));
      }
    },
  };
}

const build = festiveScene<IslandId, IslandLook>({
  body: islandBody,
  canopy: (setting) => {
    const { island } = sizes(setting);
    return (cell) => onMound(island, cell.cx, cell.cz, 0.92);
  },
  ids: TREASURE_ISLAND_IDS,
  looks: LOOKS,
  marks: { kind: (i) => (i % 2 === 0 ? "round" : "dot") },
  margin: 0.3,
  pieces(setting, _look, kit) {
    const { big, grid, grow, inEye, sides, state } = setting;
    const { boat, chest: chestAt, island, path, s, spread } = sizes(setting);
    const { random } = kit;
    const ground = moundHeight(island);
    const share = (cell: Module) => ground(cell.cx, cell.cz) / island.height;
    const clear = (cell: Module) =>
      !cell.eye &&
      Math.hypot(cell.cx - chestAt.x, cell.cz - chestAt.z) > 3 * s &&
      Math.hypot(
        cell.cx - (chestAt.x - 2.2 * s),
        cell.cz - (chestAt.z + 2.1 * s),
      ) >
        2.2 * s &&
      Math.hypot(cell.cx - boat.x, cell.cz - boat.z) > 3.4 * s &&
      !nearPath(path, cell.cx, cell.cz, 1.1 * s) &&
      PALMS.every(
        (palm) =>
          Math.hypot(
            cell.cx - (island.x + palm.at[0] * s),
            cell.cz - (island.z + palm.at[1] * s),
          ) >
          1.2 * s,
      );
    const onGrass = (cell: Module) =>
      onMound(island, cell.cx, cell.cz, 0.7) &&
      share(cell) > 0.78 &&
      clear(cell);
    const onSand = (cell: Module) =>
      onMound(island, cell.cx, cell.cz, 0.9) &&
      share(cell) < 0.7 &&
      clear(cell);

    // ---- Grass and flowers on the island's green middle
    const tufts = grassHedge({
      blades: foliageMaterial(bladeAtlas(), state, "blade", 0.7),
      cells: grid.darks.filter(onGrass),
      colours: [0x8e_c4_4e, 0x76_ac_3e, 0xa6_cc_5a],
      grow: grow * 0.6,
      inner: 0.6,
      rand: random,
    });
    if (tufts) {
      const m = new THREE.Matrix4();
      const p = new THREE.Vector3();
      for (let i = 0; i < tufts.count; i++) {
        tufts.getMatrixAt(i, m);
        p.setFromMatrixPosition(m);
        m.setPosition(p.x, p.y + ground(p.x, p.z) - 0.08, p.z);
        tufts.setMatrixAt(i, m);
      }
      tufts.instanceMatrix.needsUpdate = true;
      kit.group.add(tufts);
      kit.turn((k) => turnGrass(tufts, k));
    }
    const flowers = grassFlowers({
      cells: grid.darks.filter(onGrass),
      colours: [0xf0_4a_5a, 0xff_9a_3a, 0xf8_d0_4a],
      grow: grow * 1.2,
      rand: random,
      tileOf: kit.tileOf,
    });
    for (const pose of flowers)
      pose.position.y += ground(pose.position.x, pose.position.z) - 0.1;
    kit.cards(flowers, foliageMaterial(flowerAtlas(), state, "card", 0.5));

    // ---- Leafy bushes round the palms
    const bushes: CardPose[] = [];
    for (const [u, v, r] of [
      [-1.4, -6.2, 1.8],
      [-6.4, -2.6, 1.6],
      [4.0, -3.4, 1.4],
      [2.0, 1.4, 1.3],
      [-3.8, 3.6, 1.2],
    ] as const) {
      const x = island.x + u * s;
      const z = island.z + v * s;
      const r1 = r * s;
      bushes.push(
        ...roundCards({
          accept: (cell) => onMound(island, cell.cx, cell.cz, 0.85),
          centre: new THREE.Vector3(x, ground(x, z) + r1 * 0.35, z),
          count: Math.round(34 * r * r * spread),
          grid,
          high: r1 * 0.9,
          leaf: 1.8 * big,
          pull: true,
          radius: r1,
          rand: random,
          tileOf: kit.tileOf,
          tones: [0xa0_cc_58, 0x80_b6_46, 0x62_9a_3c, 0x34_62_42],
        }),
      );
    }
    kit.cards(
      bushes,
      foliageMaterial(
        leafCardAtlas({
          heart: "#5e8a3a",
          shape: "oval",
          tip: "#c8e08a",
          vein: "#4a6e2e",
        }),
        state,
        "card",
      ),
    );

    // ---- Shells and starfish on the sand
    const sand = spacedDarks(
      grid.darks.filter(onSand),
      2.6 * big,
      random,
      Math.round(14 * big),
    );
    const shellTones = [0xf8_c8_c0, 0xfa_ee_e0, 0xf0_b4_8e];
    const shells = sand
      .filter((_, i) => i % 3 !== 2)
      .map((cell, i) =>
        kit.pose(
          cell,
          ground(cell.cx, cell.cz) - 0.04,
          0.95 * big,
          0.95 * big,
          shellTones[i % shellTones.length] as number,
          { jitter: 0.3, tip: 0.08 },
        ),
      );
    kit.solid(
      shells,
      shellGeometry(),
      pieceMaterial(state, { roughness: 0.5, vertexColors: true }),
    );
    const starTones = [0xf0_7a_3a, 0xe8_4e_4a, 0xf4_a2_3a];
    const stars = sand
      .filter((_, i) => i % 3 === 2)
      .map((cell, i) =>
        kit.pose(
          cell,
          ground(cell.cx, cell.cz) - 0.04,
          1.05 * big,
          1.05 * big,
          starTones[i % starTones.length] as number,
          { jitter: 0.3, tip: 0.05 },
        ),
      );
    kit.solid(
      stars,
      starfishGeometry(),
      pieceMaterial(state, { roughness: 0.65, vertexColors: true }),
    );

    // ---- A barrel floating in each side eye
    const barrels = [];
    for (const eye of sides) {
      const middle = grid.darks.find(
        (cell) =>
          cell.eyeCore &&
          inEye(cell, eye) &&
          Math.hypot(cell.cx - eye.x, cell.cz - eye.z) < 0.8,
      );
      if (middle) {
        barrels.push(
          kit.pose(middle, 0.02, 1.6 * big, 1.7 * big, 0xff_ff_ff, {
            jitter: 0,
            tip: 0.1,
          }),
        );
      }
    }
    kit.solid(
      barrels,
      barrelGeometry(),
      pieceMaterial(state, { roughness: 0.6, vertexColors: true }),
    );
  },
});

/** The scene: calm light, a gentle sea, swaying palms and gulls with motion on, a quick soft turn, seen closer (organic-view.ts). */
export const treasureIsland: SceneDefinition = framedClose(
  {
    id: "treasure-island",
    limits: { maxW: 1, maxH: 1 },
    angled: ORGANIC_VIEW,
    ...ORGANIC_LIGHT,
    hero: ORGANIC_HERO,
    build,
  },
  CLOSE_FRAMING,
);
