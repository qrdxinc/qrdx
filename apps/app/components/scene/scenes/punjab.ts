import * as THREE from "three";
import { createRandom } from "../random";
import {
  type FestiveLook,
  type FestiveSetting,
  festiveScene,
} from "./organic-festive-kit";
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
import {
  foldBody,
  pieceMaterial,
  placeCards,
  shadowed,
  shiftedGrid,
  spacedDarks,
} from "./organic-solids";
import {
  box,
  brickTexture,
  liftTufts,
  mergeByMaterial,
  mergeParts,
  type Outline,
  type Part,
  type PropPart,
  Props,
  placed,
  post,
  ribbonGeometry,
  rippleTexture,
  rockGeometry,
  soilTexture,
  thatchTexture,
  waterSheet,
} from "./organic-states-kit";
import { paintTexture } from "./parts";
import type { SceneDefinition } from "./types";

/**
 * Punjab's mustard fields in the organic look. Seen from straight above it
 * is a plain code: the dark modules under the fields in their family, the
 * rest in the lanes' green, the finder eyes deeper. At an angle the floor
 * is ploughed soil in ridges and mustard in flower stands along them in
 * rows, yellow heads over green stalks; a round brick well with a beam on
 * two posts and a bucket stands by the fields, its water running off down
 * a brick-edged channel between them; a red tractor stands in a lane, a
 * string bed with an embroidered phulkari cloth on it by the well, three
 * haystacks and a tree at the side. With motion on the mustard sways in
 * the wind and the water ripples. As it turns the mustard shrinks into its
 * feet, the well, tractor, haystacks and bed fold down, the soil and water
 * fade and every tuft, stone and leaf comes down onto its module. The
 * colour choice is the fields' family seen from above and the phulkari
 * cloth's colours at an angle.
 */

export const PUNJAB_IDS = ["soil", "indigo", "phulkari"] as const;
type PunjabId = (typeof PUNJAB_IDS)[number];

interface PunjabLook extends FestiveLook {
  /** The phulkari cloth's ground and its embroidery (CSS) */
  cloth: readonly [string, string, string];
}

const LOOKS: Record<PunjabId, PunjabLook> = {
  soil: {
    canopy: [0x86_4e_12, 0x8e_54_16, 0x7e_48_10, 0x94_5a_1a],
    ground: [0x4e_6a_1e, 0x54_70_22, 0x4a_64_1c, 0x58_74_26],
    eye: 0x4a_2a_0c,
    flecks: [0xff_e0_3a, 0xe8_3a_2a],
    stone: [0xee_e2_ca, 0xe0_d4_ba],
    cloth: ["#c8402a", "#f6c42a", "#f6efe0"],
  },
  indigo: {
    canopy: [0x26_3e_92, 0x2a_46_9e, 0x22_38_86, 0x2e_4a_a4],
    ground: [0x2e_54_26, 0x32_5a_2a, 0x2a_4e_22, 0x36_5e_2e],
    eye: 0x16_22_5a,
    flecks: [0xff_e0_3a, 0xe8_3a_8a],
    stone: [0xea_e4_d6, 0xdc_d6_c6],
    cloth: ["#263e92", "#f6c42a", "#f0607a"],
  },
  phulkari: {
    canopy: [0x9a_1e_62, 0xa2_24_68, 0x92_1a_5c, 0xa8_28_70],
    ground: [0x40_60_1f, 0x46_66_24, 0x3c_5a_1c, 0x4a_6a_28],
    eye: 0x56_12_36,
    flecks: [0xff_e0_3a, 0xff_f6_e6],
    stone: [0xee_e0_d4, 0xe0_d2_c4],
    cloth: ["#a81e5a", "#f6c42a", "#f6efe0"],
  },
};

/** Where things stand, as fractions of the code's half (x, z the slab's own). */
const WELL = { x: -0.22, z: -0.14 } as const;
const TRACTOR = { x: -0.02, z: 0.6 } as const;
const BED = { x: -0.5, z: 0.12 } as const;
const STACKS = [
  { x: -0.8, z: 0.26, k: 1 },
  { x: -0.84, z: -0.12, k: 0.85 },
  { x: -0.66, z: -0.3, k: 0.7 },
] as const;
const TREE = { x: 0.04, z: -0.82, big: 0.66 } as const;

/** The sizes every part shares, for a code `half` wide. */
function sizes({ big, grow, half }: FestiveSetting) {
  const reach = half + 0.25;
  return {
    /** The channel runs along x from the well to the slab's edge, on this z */
    channel: WELL.z * half,
    channelWidth: 1.3 * big,
    floor: 0.3 * grow,
    reach,
    rowGap: 1.45 * big,
    well: [WELL.x * half, WELL.z * half] as const,
    wellRadius: 2.1 * big,
  };
}

/** Whether a point (x, z) is in the mustard: off the well, channel, bed, tractor, stacks and tree. */
function inField(setting: FestiveSetting, x: number, z: number) {
  const { big, half } = setting;
  const size = sizes(setting);
  const [wx, wz] = size.well;
  if (Math.hypot(x - wx, z - wz) < size.wellRadius + 2.4 * big) return false;
  if (
    x > wx &&
    Math.abs(z - size.channel) < size.channelWidth / 2 + 1.1 * big
  ) {
    return false;
  }
  for (const stack of STACKS) {
    if (Math.hypot(x - stack.x * half, z - stack.z * half) < 2.6 * big)
      return false;
  }
  if (Math.hypot(x - BED.x * half, z - BED.z * half) < 3 * big) return false;
  if (
    Math.abs(x - TRACTOR.x * half) < 4.4 * big &&
    Math.abs(z - TRACTOR.z * half) < 2.8 * big
  ) {
    return false;
  }
  if (Math.hypot(x - TREE.x * half, z - TREE.z * half) < 3 * big) return false;
  return true;
}

const LEAF: LeafPaint = {
  heart: "#6a8a3a",
  shape: "oval",
  tip: "#dcecb0",
  vein: "#c8dca0",
};
const LEAVES = [0x7a_9a_3a, 0x6a_8e_32, 0x8a_a8_46, 0x5a_7e_2c] as const;

function treeSprays(setting: FestiveSetting) {
  const { big, grow, half, seed } = setting;
  const k = TREE.big;
  return [
    {
      sprays: crownSprays(
        {
          axis: -Math.PI / 4,
          base: 3 * grow * k,
          open: 0.6,
          reach: [4.2 * big * k, 3.6 * big * k],
          tiers: 3,
          top: 8.5 * grow * k,
        },
        createRandom(seed + 71),
      ),
      x: TREE.x * half,
      z: TREE.z * half,
    },
  ];
}

/**
 * Mustard in flower on a card: a fan of green stalks with small leaves,
 * clusters of yellow flowers along their tops. Clear round it.
 */
function mustardTexture(): THREE.CanvasTexture {
  const texture = paintTexture(256, 256, (context) => {
    const random = createRandom(91);
    context.clearRect(0, 0, 256, 256);
    const stalks = 9;
    const tops: [number, number][] = [];
    context.lineCap = "round";
    for (let k = 0; k < stalks; k++) {
      const f = (k + 0.5) / stalks - 0.5;
      const footX = 128 + f * 40;
      const topX = 128 + f * 190 + (random() - 0.5) * 20;
      const topY = 40 + random() * 50;
      context.strokeStyle = k % 2 === 0 ? "#5a8a2a" : "#6e9a34";
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(footX, 256);
      context.quadraticCurveTo(footX + f * 30, 150, topX, topY);
      context.stroke();
      // A leaf or two low on the stalk
      context.fillStyle = "#4e7e26";
      for (const at of [0.25, 0.45]) {
        const y = 256 - at * (256 - topY);
        const x = footX + (topX - footX) * at;
        context.beginPath();
        context.ellipse(
          x + (k % 2 === 0 ? 10 : -10),
          y,
          14,
          5,
          k % 2 === 0 ? -0.6 : 0.6,
          0,
          Math.PI * 2,
        );
        context.fill();
      }
      tops.push([topX, topY]);
    }
    for (const [x, y] of tops) {
      for (let n = 0; n < 28; n++) {
        const a = random() * Math.PI * 2;
        const d = random() * 24;
        context.fillStyle = random() < 0.6 ? "#f6d21e" : "#ffe866";
        context.beginPath();
        context.arc(
          x + Math.cos(a) * d,
          y + 8 + Math.sin(a) * d * 1.3,
          4.5 + random() * 3.5,
          0,
          Math.PI * 2,
        );
        context.fill();
      }
    }
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/** Two crossed cards `width` wide and `tall` high standing on y = 0. */
function crossedCards(width: number, tall: number): THREE.BufferGeometry {
  const a = new THREE.PlaneGeometry(width, tall).translate(0, tall / 2, 0);
  const b = a.clone().rotateY(Math.PI / 2);
  return mergeParts([{ geometry: a }, { geometry: b }]);
}

/** Phulkari: a ground densely embroidered with diamonds in rows, a border at each end. CSS colours. */
function phulkariTexture([ground, thread, edge]: readonly [
  string,
  string,
  string,
]): THREE.CanvasTexture {
  return paintTexture(128, 128, (context) => {
    context.fillStyle = ground;
    context.fillRect(0, 0, 128, 128);
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const x = 16 + col * 32;
        const y = 16 + row * 32;
        context.fillStyle = (row + col) % 2 === 0 ? thread : edge;
        context.beginPath();
        context.moveTo(x, y - 12);
        context.lineTo(x + 12, y);
        context.lineTo(x, y + 12);
        context.lineTo(x - 12, y);
        context.closePath();
        context.fill();
        context.fillStyle = ground;
        context.fillRect(x - 3, y - 3, 6, 6);
      }
    }
  });
}

/** The tractor, about 4.4 long along +x with its rear wheels' axle at x = 0, on y = 0. */
function tractorParts(big: number, grow: number): Part[] {
  const red = 0xd8_30_2a;
  const dark = 0x2a_26_24;
  const hub = 0xf2_c4_2a;
  const parts: Part[] = [];
  const rear = 1.05 * grow;
  const front = 0.55 * grow;
  // Bonnet and engine, the seat, the mudguards over the big wheels
  parts.push(
    {
      colour: red,
      geometry: box(2.4 * big, 0.8 * grow, 1.05 * big),
      matrix: placed(1.55 * big, 0.75 * grow, 0),
    },
    {
      colour: dark,
      geometry: box(1.6 * big, 0.35 * grow, 0.8 * big),
      matrix: placed(1.4 * big, 0.45 * grow, 0),
    },
    {
      colour: 0xe8_e4_dc,
      geometry: box(0.12, 0.5 * grow, 0.9 * big),
      matrix: placed(2.78 * big, 0.85 * grow, 0),
    },
    {
      colour: red,
      geometry: box(1.1 * big, 0.5 * grow, 1.2 * big),
      matrix: placed(0, 0.85 * grow, 0),
    },
    {
      colour: dark,
      geometry: box(0.6 * big, 0.12, 0.6 * big),
      matrix: placed(-0.15 * big, 1.35 * grow, 0),
    },
    {
      colour: dark,
      geometry: box(0.12, 0.6 * grow, 0.6 * big),
      matrix: placed(-0.45 * big, 1.35 * grow, 0),
    },
    // Exhaust and steering
    {
      colour: dark,
      geometry: post(0.07 * big, 1.1 * grow, 6),
      matrix: placed(2.2 * big, 1.5 * grow, 0.3 * big),
    },
    {
      colour: dark,
      geometry: post(0.04 * big, 0.6 * grow, 5),
      matrix: placed(0.55 * big, 1.3 * grow, 0),
    },
    {
      colour: dark,
      geometry: new THREE.TorusGeometry(0.22 * big, 0.04 * big, 4, 10).rotateX(
        Math.PI / 2,
      ),
      matrix: placed(0.55 * big, 1.9 * grow, 0),
    },
  );
  for (const side of [-1, 1]) {
    parts.push(
      {
        colour: red,
        geometry: new THREE.CylinderGeometry(
          rear * 1.05,
          rear * 1.05,
          0.5 * big,
          12,
          1,
          true,
          0,
          Math.PI,
        )
          .rotateX(Math.PI / 2)
          .rotateZ(Math.PI / 2),
        matrix: placed(0, rear, side * 1.0 * big),
      },
      {
        colour: dark,
        geometry: new THREE.CylinderGeometry(
          rear,
          rear,
          0.55 * big,
          14,
        ).rotateX(Math.PI / 2),
        matrix: placed(0, rear, side * 1.0 * big),
      },
      {
        colour: hub,
        geometry: new THREE.CylinderGeometry(
          rear * 0.5,
          rear * 0.5,
          0.58 * big,
          10,
        ).rotateX(Math.PI / 2),
        matrix: placed(0, rear, side * 1.0 * big),
      },
      {
        colour: dark,
        geometry: new THREE.CylinderGeometry(
          front,
          front,
          0.36 * big,
          12,
        ).rotateX(Math.PI / 2),
        matrix: placed(2.5 * big, front, side * 0.72 * big),
      },
      {
        colour: hub,
        geometry: new THREE.CylinderGeometry(
          front * 0.5,
          front * 0.5,
          0.4 * big,
          8,
        ).rotateX(Math.PI / 2),
        matrix: placed(2.5 * big, front, side * 0.72 * big),
      },
    );
  }
  return parts;
}

/** A haystack about 2.4 across and 3 tall on y = 0: a rounded cone of straw with a pole out of its top. */
function haystackGeometry(): THREE.LatheGeometry {
  const profile: THREE.Vector2[] = [];
  for (let k = 0; k <= 8; k++) {
    const t = k / 8;
    profile.push(
      new THREE.Vector2(
        1.2 * Math.sin((1 - t) * Math.PI * 0.5) ** 0.7 * (1 - 0.15 * t),
        t * 2.8,
      ),
    );
  }
  profile.push(new THREE.Vector2(0, 2.9));
  const geometry = new THREE.LatheGeometry(profile, 12);
  const uv = geometry.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 1.5);
  geometry.computeVertexNormals();
  return geometry;
}

function punjabBody(setting: FestiveSetting) {
  const { big, grow, half, seed } = setting;
  const size = sizes(setting);
  const group = new THREE.Group();
  const folding = new THREE.Group();
  group.add(folding);
  const look = LOOKS.soil;
  const { reach } = size;

  // ---- The ploughed soil over the whole floor
  const square: Outline = [
    [-reach - 0.35, -reach - 0.35],
    [reach + 0.35, -reach - 0.35],
    [reach + 0.35, reach + 0.35],
    [-reach - 0.35, reach + 0.35],
  ];
  const soil = waterSheet({
    colour: 0xa8_7a_4e,
    drift: 0,
    map: soilTexture(),
    outline: square,
    repeat: 3,
    roughness: 0.95,
    sky: 0.1,
    y: size.floor,
  });
  group.add(soil.mesh);

  // ---- Ridges along x, the mustard standing on them in rows
  const ridges: Part[] = [];
  const spots: {
    scale: number;
    turn: number;
    x: number;
    y: number;
    z: number;
  }[] = [];
  const random = createRandom(seed + 19);
  const step = 1.05 * big;
  for (let z = -reach + size.rowGap / 2; z < reach; z += size.rowGap) {
    // Each ridge in runs between the things standing in the field
    let start: number | null = null;
    for (let x = -reach + step / 2; x <= reach + step; x += step) {
      const inside = x < reach && inField(setting, x, z);
      if (inside && start === null) start = x;
      if (!inside && start !== null) {
        const length = x - step / 2 - (start - step / 2);
        ridges.push({
          colour: 0x8a_5e_38,
          geometry: box(length, 0.32 * grow, size.rowGap * 0.55),
          matrix: placed(start - step / 2 + length / 2, size.floor - 0.1, z),
        });
        start = null;
      }
      if (inside) {
        spots.push({
          scale: 0.85 + random() * 0.35,
          turn: random() * Math.PI,
          x: x + (random() - 0.5) * 0.3 * big,
          y: size.floor + 0.2 * grow,
          z: z + (random() - 0.5) * 0.25 * big,
        });
      }
    }
  }
  const ridgeMesh = new THREE.Mesh(
    mergeParts(ridges, 3),
    new THREE.MeshStandardMaterial({
      map: soilTexture(),
      roughness: 0.95,
      vertexColors: true,
    }),
  );
  ridgeMesh.receiveShadow = true;
  folding.add(ridgeMesh);
  const mustardMaterial = new THREE.MeshStandardMaterial({
    alphaTest: 0.5,
    map: mustardTexture(),
    roughness: 0.8,
    side: THREE.DoubleSide,
  });
  const mustardPart: PropPart = {
    geometry: crossedCards(1.9 * big, 2 * grow),
    material: mustardMaterial,
    shadow: false,
    sway: { amount: 0.1, pivot: new THREE.Vector3(0, 0, 0) },
  };
  const mustard = new Props([mustardPart], spots);
  group.add(mustard.group);

  // ---- The round brick well, a beam on two posts over it, its channel
  const [wx, wz] = size.well;
  const R = size.wellRadius;
  const ringHigh = 1.3 * grow;
  const ring = new THREE.LatheGeometry(
    [
      new THREE.Vector2(R - 0.45 * big, 0),
      new THREE.Vector2(R, 0),
      new THREE.Vector2(R, ringHigh),
      new THREE.Vector2(R - 0.45 * big, ringHigh),
      new THREE.Vector2(R - 0.45 * big, 0.3 * grow),
    ],
    24,
  );
  const ringUv = ring.attributes.uv as THREE.BufferAttribute;
  const ringPosition = ring.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < ringUv.count; i++) {
    ringUv.setXY(
      i,
      ringUv.getX(i) * ((2 * Math.PI * R) / 2.4),
      ringPosition.getY(i) / 2.4,
    );
  }
  ring.computeVertexNormals();
  const brick = new THREE.MeshStandardMaterial({
    map: brickTexture("#b8583a", "#e8d4bc"),
    roughness: 0.9,
  });
  const wellMesh = new THREE.Mesh(ring, brick);
  wellMesh.position.set(wx, size.floor - 0.05, wz);
  const frame: Part[] = [];
  for (const side of [-1, 1]) {
    frame.push({
      colour: 0x7a_52_30,
      geometry: post(0.13 * big, 3.1 * grow, 6),
      matrix: placed(wx, size.floor, wz + side * (R + 0.15 * big)),
    });
  }
  frame.push(
    {
      colour: 0x6a_44_26,
      geometry: post(0.11 * big, 2 * R + 0.8 * big, 6)
        .rotateX(Math.PI / 2)
        .translate(0, 0, -(R + 0.4 * big)),
      matrix: placed(wx, size.floor + 3.05 * grow, wz),
    },
    {
      colour: 0x8a_8a_86,
      geometry: new THREE.CylinderGeometry(
        0.28 * big,
        0.28 * big,
        0.2 * big,
        10,
      ).rotateX(Math.PI / 2),
      matrix: placed(wx, size.floor + 2.8 * grow, wz),
    },
    {
      colour: 0xc0_c0_bc,
      geometry: post(0.015 * big + 0.01, 1.1 * grow, 3),
      matrix: placed(wx, size.floor + 1.7 * grow, wz),
    },
    {
      colour: 0xb0_8a_3a,
      geometry: new THREE.CylinderGeometry(
        0.3 * big,
        0.22 * big,
        0.45 * big,
        10,
      ),
      matrix: placed(wx, size.floor + 1.5 * grow, wz),
    },
  );
  const frameMesh = new THREE.Mesh(
    mergeParts(frame),
    new THREE.MeshStandardMaterial({ roughness: 0.7, vertexColors: true }),
  );
  folding.add(shadowed(wellMesh), shadowed(frameMesh));
  const wellWater = waterSheet({
    colour: 0x3a_7a_8a,
    outline: Array.from({ length: 16 }, (_, k) => {
      const a = (k / 16) * Math.PI * 2;
      const r = R - 0.45 * big;
      return [wx + Math.cos(a) * r, wz + Math.sin(a) * r] as [number, number];
    }),
    repeat: 2,
    sky: 0.2,
    y: size.floor + 0.6 * grow,
  });
  group.add(wellWater.mesh);
  // The channel: water between two brick edges, from the well to the edge
  const line: [number, number][] = [];
  for (let x = wx + R - 0.2; x <= reach; x += 1) line.push([x, size.channel]);
  line.push([reach, size.channel]);
  const channelWater = new THREE.Mesh(
    ribbonGeometry(line, size.channelWidth, size.floor + 0.06, 3),
    new THREE.MeshStandardMaterial({
      color: 0x4a_8a_9a,
      map: rippleTexture(),
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      roughness: 0.2,
      transparent: true,
    }),
  );
  channelWater.renderOrder = 1;
  group.add(channelWater);
  const edges: Part[] = [];
  for (const side of [-1, 1]) {
    const from = wx + R - 0.3;
    edges.push({
      geometry: box(reach - from, 0.32 * grow, 0.3 * big),
      matrix: placed(
        (from + reach) / 2,
        size.floor - 0.05,
        size.channel + side * (size.channelWidth / 2 + 0.15 * big),
      ),
    });
  }
  const edgeMesh = new THREE.Mesh(mergeParts(edges, 2.4), brick);
  folding.add(shadowed(edgeMesh));

  // ---- The red tractor in its lane, turned a little
  const tractor = new THREE.Mesh(
    mergeParts(tractorParts(big, grow)),
    new THREE.MeshStandardMaterial({ roughness: 0.55, vertexColors: true }),
  );
  tractor.position.set(TRACTOR.x * half, size.floor - 0.02, TRACTOR.z * half);
  tractor.rotation.y = 0.35;
  tractor.scale.setScalar(1.3);
  folding.add(shadowed(tractor));

  // ---- The string bed with its phulkari cloth by the well
  const bedParts: Part[] = [];
  const bedW = 2.6 * big;
  const bedD = 1.4 * big;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      bedParts.push({
        colour: 0x6a_44_26,
        geometry: post(0.08 * big, 0.75 * grow, 6),
        matrix: placed((sx * bedW) / 2, 0, (sz * bedD) / 2),
      });
    }
  }
  bedParts.push({
    colour: 0xd8_c8_a0,
    geometry: box(bedW, 0.1, bedD),
    matrix: placed(0, 0.62 * grow, 0),
  });
  const bed = new THREE.Mesh(
    mergeParts(bedParts),
    new THREE.MeshStandardMaterial({ roughness: 0.8, vertexColors: true }),
  );
  const cloth = new THREE.MeshStandardMaterial({
    map: phulkariTexture(look.cloth),
    roughness: 0.85,
  });
  const clothMesh = new THREE.Mesh(box(bedW * 0.55, 0.12, bedD * 1.08), cloth);
  clothMesh.position.set(-bedW * 0.12, 0.66 * grow, 0);
  const bedGroup = new THREE.Group();
  bedGroup.add(shadowed(bed), shadowed(clothMesh));
  bedGroup.position.set(BED.x * half, size.floor, BED.z * half);
  bedGroup.rotation.y = 0.5;
  folding.add(bedGroup);
  const clothMaps = new Map<PunjabId, THREE.Texture>([
    ["soil", cloth.map as THREE.Texture],
  ]);

  // ---- Three haystacks at the side
  const stack = haystackGeometry();
  const stacks = new THREE.Mesh(
    mergeParts(
      STACKS.map((s, i) => ({
        geometry: stack,
        matrix: placed(
          s.x * half,
          size.floor - 0.05,
          s.z * half,
          i,
          s.k * 1.25 * big,
        ),
      })),
    ),
    new THREE.MeshStandardMaterial({
      map: thatchTexture("#d8b060", "#9a7430", "#f0d48a"),
      roughness: 0.95,
      vertexColors: true,
    }),
  );
  folding.add(shadowed(stacks));

  // ---- The tree's wood
  const woods = new THREE.Group();
  for (const tree of treeSprays(setting)) {
    const wood = crownWood({
      colour: 0x7a_62_4a,
      limbGap: 1.8 * grow,
      radius: 0.45 * grow * TREE.big,
      rand: createRandom(seed + 80),
      rings: 1,
      sprays: tree.sprays,
    });
    wood.group.position.set(tree.x, size.floor - 0.1, tree.z);
    woods.add(wood.group);
  }
  folding.add(mergeByMaterial(woods));

  return {
    frame(time: number) {
      mustard.frame(time);
      wellWater.frame(time);
    },
    group,
    paint(id: PunjabId) {
      let map = clothMaps.get(id);
      if (!map) {
        map = phulkariTexture(LOOKS[id].cloth);
        clothMaps.set(id, map);
      }
      cloth.map = map;
      cloth.needsUpdate = true;
    },
    tallest: 8.5 * grow * TREE.big + 2 * grow,
    turn(k: number, t: number) {
      foldBody(folding, k);
      mustard.turn(k);
      soil.turn(t);
      wellWater.turn(t);
      const left = 1 - Math.min(1, t / 0.45);
      (channelWater.material as THREE.MeshStandardMaterial).opacity = left;
      channelWater.visible = left > 0.01;
    },
  };
}

const build = festiveScene<PunjabId, PunjabLook>({
  body: punjabBody,
  canopy: (setting) => (cell) => inField(setting, cell.cx, cell.cz),
  ids: PUNJAB_IDS,
  looks: LOOKS,
  marks: { kind: (i) => (i % 2 === 0 ? "round" : "blossom") },
  margin: 0.4,
  pieces(setting, _look, kit) {
    const { big, grid, grow, half, state } = setting;
    const size = sizes(setting);
    const { random } = kit;
    const lanes = grid.darks.filter(
      (cell) => !cell.eye && !inField(setting, cell.cx, cell.cz),
    );
    const [wx, wz] = size.well;
    const clear = (cell: Module) =>
      Math.hypot(cell.cx - wx, cell.cz - wz) > size.wellRadius + 0.8 &&
      Math.abs(cell.cz - size.channel) > size.channelWidth / 2 + 0.6 &&
      Math.hypot(cell.cx - TRACTOR.x * half, cell.cz - TRACTOR.z * half) >
        3 * big &&
      Math.hypot(cell.cx - BED.x * half, cell.cz - BED.z * half) > 2 * big;
    // Grass in the lanes and round the stacks
    const blades = foliageMaterial(bladeAtlas(), state, "blade", 0.7);
    const tufts = grassHedge({
      blades,
      cells: lanes.filter(clear),
      colours: [0x7a_a0_3a, 0x6a_92_32, 0x8e_b0_4a, 0x5e_86_2e],
      grow: grow * 0.36,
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
    // Clods and stones by the lanes
    const stoneCells = spacedDarks(
      lanes.filter(clear),
      3 * big,
      random,
      Math.round(12 * big),
    );
    kit.solid(
      stoneCells.map((cell, i) =>
        kit.pose(
          cell,
          size.floor - 0.05,
          (0.7 + 0.25 * (i % 3)) * big,
          0.7 * grow,
          [0x9a_7a_5a, 0x84_66_4a, 0xae_8e_6a][i % 3] as number,
          { jitter: 0.3, tip: 0.1 },
        ),
      ),
      rockGeometry(6),
      pieceMaterial(state, { flatShading: true, roughness: 0.95 }),
    );
    // The tree's leaves
    const leaves = foliageMaterial(leafCardAtlas(LEAF), state, "card");
    const cards: CardPose[] = [];
    for (const tree of treeSprays(setting)) {
      cards.push(
        ...placeCards(
          sprayCrown({
            grid: shiftedGrid(grid, tree.x, tree.z),
            leaf: 1.1 * grow,
            rand: random,
            sprays: tree.sprays,
            sun: setting.side.sun,
            tileOf: kit.tileOf,
            tones: { lit: LEAVES, mix: 0.35, shade: 0x3a_5a_22 },
            view: setting.side.toward,
          }),
          tree.x,
          size.floor - 0.1,
          tree.z,
        ),
      );
    }
    kit.cards(cards, leaves);
  },
});

/** The scene: bright calm light and one soft shadow, the mustard swaying and the water rippling with motion on, a quick soft turn. */
export const punjab: SceneDefinition = {
  id: "punjab",
  limits: { maxW: 1, maxH: 1 },
  angled: ORGANIC_VIEW,
  ...ORGANIC_LIGHT,
  hero: ORGANIC_HERO,
  build,
};
