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
  smoothStep,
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
  brassPotGeometry,
  kioskParts,
  liftTufts,
  mergeByMaterial,
  mergeParts,
  type Part,
  placed,
  post,
  ribbonGeometry,
  soilTexture,
  steppedTankParts,
  stoneTexture,
  viewAxes,
  waterSheet,
} from "./organic-states-kit";
import { paintTexture } from "./parts";
import type { SceneDefinition } from "./types";

/**
 * A Gujarat stepwell in the organic look. Seen from straight above it is a
 * plain code: the dark modules over the well in its stone family, the rest
 * in the field's green, the finder eyes deeper. At an angle the floor is a
 * raised grassy field and the well is cut down into it, square inside
 * square, in pale stone steps to green water, small flights of stairs
 * zigzagging down its sides, a low parapet round its mouth and a domed
 * kiosk at each corner; a trodden path crosses the grass to it. At one
 * side a cloth canopy embroidered and set with small round mirrors stands
 * on four posts over a striped rug with brass pots and kite-string
 * spools; kites fly over the back on long strings, two neem trees,
 * bougainvillea bushes and grass about. With motion on the kites bob on
 * their strings and the water ripples. As it turns the kites shrink down
 * their strings, the field, well and canopy fold down, the water fades and
 * every tuft, bush and leaf comes down onto its module. The colour choice
 * is the canopy's cloth and the well's stone.
 */

export const GUJARAT_IDS = ["sandstone", "indigo", "rose"] as const;
type GujaratId = (typeof GUJARAT_IDS)[number];

interface GujaratLook extends FestiveLook {
  /** The well's stone at an angle */
  well: number;
  /** The canopy cloth's ground, its border and stitching (CSS) */
  cloth: readonly [string, string, string];
}

const LOOKS: Record<GujaratId, GujaratLook> = {
  sandstone: {
    canopy: [0x92_54_0e, 0x9a_5a_14, 0x8a_4e_0c, 0xa0_60_18],
    ground: [0x4e_6a_1e, 0x54_70_22, 0x4a_64_1c, 0x58_74_26],
    eye: 0x4a_2a_0c,
    flecks: [0xe8_3a_8a, 0xff_e4_6a],
    stone: [0xee_e2_ca, 0xe0_d4_ba],
    well: 0xf2_d6_a4,
    cloth: ["#b8242a", "#f2b01e", "#2a8a5a"],
  },
  indigo: {
    canopy: [0x26_3e_92, 0x2a_46_9e, 0x22_38_86, 0x2e_4a_a4],
    ground: [0x2e_54_26, 0x32_5a_2a, 0x2a_4e_22, 0x36_5e_2e],
    eye: 0x16_22_58,
    flecks: [0xe8_3a_8a, 0xff_e4_6a],
    stone: [0xea_e4_d6, 0xdc_d6_c6],
    well: 0xe8_dc_c6,
    cloth: ["#26368a", "#f2b01e", "#e8467a"],
  },
  rose: {
    canopy: [0x9e_26_42, 0xa6_2c_48, 0x96_22_3c, 0xaa_30_4e],
    ground: [0x40_60_1f, 0x46_66_24, 0x3c_5a_1c, 0x4a_6a_28],
    eye: 0x56_12_26,
    flecks: [0x4a_7a_d0, 0xff_e4_6a],
    stone: [0xee_e0_d4, 0xe0_d2_c4],
    well: 0xf2_c8_b0,
    cloth: ["#a81e5a", "#f6c83a", "#2a6ac0"],
  },
};

/** The sizes every part shares, for a code `half` wide. */
function sizes({ big, grow, half }: FestiveSetting) {
  // The well: a square along the slab's own sides, a little towards the
  // free corner so it stays off the finder eyes
  const centre = 0.06 * half;
  const width = 1.0 * half;
  const steps = 5;
  const water = 0.24 * width;
  return {
    centre,
    /** The field's top: the well is cut down into it */
    floor: 2.2 * grow,
    height: 2.2 * grow,
    kiosk: 2.1 * grow,
    steps,
    tread: (width - water) / 2 / steps,
    water,
    width,
    /** The canopy's middle (x, z) and turn */
    canopy: [centre + width / 2 + 0.24 * half, centre + 0.06 * half] as const,
    big,
  };
}

/** Kites over the back: where each flies (along, towards, high) and the spool it is tied to. */
const KITES = [
  {
    along: -0.5,
    toward: -0.85,
    high: 11.5,
    from: "rug",
    colours: [0xf0_4a_8a, 0xf2_b0_1e],
  },
  {
    along: 0.1,
    toward: -1.05,
    high: 12.5,
    from: "rug",
    colours: [0x3a_b8_6a, 0x3a_7a_d0],
  },
  {
    along: 0.62,
    toward: -0.62,
    high: 10.5,
    from: "field",
    colours: [0xf0_7a_2a, 0xf6_f0_e4],
  },
  {
    along: -0.85,
    toward: -0.35,
    high: 9.8,
    from: "field",
    colours: [0x8a_4a_d0, 0xf6_d8_4a],
  },
] as const;

/** Two neem trees at the back, between the finder eyes: where (x, z, of the code's half) and how big */
const TREES = [
  { x: -0.74, z: 0.02, big: 0.72 },
  { x: 0.04, z: -0.74, big: 0.6 },
] as const;

const LEAF: LeafPaint = {
  heart: "#6a9a3a",
  shape: "oval",
  tip: "#dcf0b0",
  vein: "#c8e4a0",
};
const LEAVES = [0x6a_a0_3a, 0x5a_8e_30, 0x7c_ae_46, 0x4e_80_2a] as const;

function treeSprays(setting: FestiveSetting) {
  const { big, grow, half, seed } = setting;
  return TREES.map((tree, i) => {
    const [x, z] = [tree.x * half, tree.z * half];
    const k = tree.big;
    return {
      big: k,
      sprays: crownSprays(
        {
          axis: -Math.PI / 4,
          base: 3 * grow * k,
          open: 0.6,
          reach: [4 * big * k, 3.4 * big * k],
          tiers: 3,
          top: 8 * grow * k,
        },
        createRandom(seed + 41 + i * 7),
      ),
      x,
      z,
    };
  });
}

/**
 * Embroidered mirror-work cloth: a border band and, on the ground, rows of
 * small round mirrors, each ringed in stitches with four petals about it.
 */
function mirrorClothTexture([ground, border, stitch]: readonly [
  string,
  string,
  string,
]): THREE.CanvasTexture {
  return paintTexture(256, 256, (context) => {
    context.fillStyle = ground;
    context.fillRect(0, 0, 256, 256);
    // The border: a band along the top with a zigzag of stitches
    context.fillStyle = border;
    context.fillRect(0, 0, 256, 30);
    context.strokeStyle = stitch;
    context.lineWidth = 3;
    context.beginPath();
    for (let x = 0; x <= 256; x += 16) {
      context.lineTo(x, x % 32 === 0 ? 8 : 22);
    }
    context.stroke();
    // Rows of mirrors on the ground
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const x = 32 + col * 64 + (row % 2) * 32;
        const y = 62 + row * 52;
        for (const [dx, dy] of [
          [0, -16],
          [16, 0],
          [0, 16],
          [-16, 0],
        ] as const) {
          context.fillStyle = (dx + dy) % 32 === 0 ? border : stitch;
          context.beginPath();
          context.ellipse(x + dx, y + dy, 5, 5, 0, 0, Math.PI * 2);
          context.fill();
        }
        context.fillStyle = border;
        context.beginPath();
        context.arc(x % 256, y, 11, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = "#c8ccd2";
        context.beginPath();
        context.arc(x % 256, y, 8, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = "#ffffff";
        context.beginPath();
        context.arc((x % 256) - 2.5, y - 2.5, 3, 0, Math.PI * 2);
        context.fill();
      }
    }
  });
}

/** A striped cotton rug: bands across it. */
function rugTexture(): THREE.CanvasTexture {
  return paintTexture(128, 128, (context) => {
    const bands = ["#e8d8b8", "#b8322a", "#e8d8b8", "#2a4a8a", "#f2b01e"];
    for (let i = 0; i < 16; i++) {
      context.fillStyle = bands[i % bands.length] as string;
      context.fillRect(0, i * 8, 128, 8);
    }
  });
}

/**
 * The cloth canopy: four posts, a cloth top sagging a little between them
 * and a band of pointed flaps hanging from its edges, over a striped rug
 * with brass pots and spools. `width` along x, `depth` along z, on y = 0.
 */
function clothCanopy(
  width: number,
  depth: number,
  high: number,
  big: number,
  cloth: THREE.Material,
) {
  const group = new THREE.Group();
  // The cloth's top: a grid sagging towards its middle
  const top = new THREE.PlaneGeometry(width, depth, 8, 6).rotateX(-Math.PI / 2);
  const position = top.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const u = position.getX(i) / (width / 2);
    const v = position.getZ(i) / (depth / 2);
    position.setY(i, high - 0.45 * (1 - u * u) * (1 - v * v));
  }
  const uv = top.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * 1.6);
  }
  top.computeVertexNormals();
  // Pointed flaps round its edge
  const flaps: number[] = [];
  const flapUv: number[] = [];
  const drop = 0.75;
  const corners = [
    [-width / 2, -depth / 2],
    [width / 2, -depth / 2],
    [width / 2, depth / 2],
    [-width / 2, depth / 2],
  ] as const;
  for (const [i, [ax, az]] of corners.entries()) {
    const [bx, bz] = corners[(i + 1) % 4] as readonly [number, number];
    const count = Math.max(
      3,
      Math.round(Math.hypot(bx - ax, bz - az) / (0.9 * big)),
    );
    for (let k = 0; k < count; k++) {
      const t0 = k / count;
      const t1 = (k + 1) / count;
      const tm = (t0 + t1) / 2;
      flaps.push(
        ax + (bx - ax) * t0,
        high,
        az + (bz - az) * t0,
        ax + (bx - ax) * t1,
        high,
        az + (bz - az) * t1,
        ax + (bx - ax) * tm,
        high - drop,
        az + (bz - az) * tm,
      );
      flapUv.push(0, 0, 0.25, 0, 0.125, 0.12);
    }
  }
  const valance = new THREE.BufferGeometry();
  valance.setAttribute("position", new THREE.Float32BufferAttribute(flaps, 3));
  valance.setAttribute("uv", new THREE.Float32BufferAttribute(flapUv, 2));
  valance.computeVertexNormals();
  const clothMesh = new THREE.Mesh(mergeGeometriesSafe([top, valance]), cloth);
  // Four posts with a knob each, a little in from the corners
  const wood: Part[] = [];
  for (const [x, z] of corners) {
    wood.push(
      {
        colour: 0x7a_4a_28,
        geometry: post(0.1 * big, high + 0.3, 6),
        matrix: placed(x * 0.94, 0, z * 0.94),
      },
      {
        colour: 0xd8_a8_40,
        geometry: new THREE.SphereGeometry(0.16 * big, 8, 5),
        matrix: placed(x * 0.94, high + 0.36, z * 0.94),
      },
    );
  }
  const posts = new THREE.Mesh(
    mergeParts(wood),
    new THREE.MeshStandardMaterial({ roughness: 0.6, vertexColors: true }),
  );
  // The rug, and on it brass pots and two spools of kite string
  const rug = new THREE.Mesh(
    box(width * 0.82, 0.08, depth * 0.78),
    new THREE.MeshStandardMaterial({ map: rugTexture(), roughness: 0.95 }),
  );
  const things: Part[] = [];
  const pot = brassPotGeometry();
  for (const [x, z, k] of [
    [-0.28, 0.22, 1],
    [-0.36, -0.08, 0.8],
  ] as const) {
    things.push({
      colour: 0xd8_a8_40,
      geometry: pot,
      matrix: placed(x * width, 0.08, z * depth, 0, k * big),
    });
  }
  for (const [i, [x, z]] of (
    [
      [0.22, 0.18],
      [0.3, -0.16],
    ] as const
  ).entries()) {
    things.push(
      {
        colour: 0xc8_9a_5a,
        geometry: new THREE.CylinderGeometry(
          0.22 * big,
          0.22 * big,
          0.36 * big,
          10,
        ).rotateX(Math.PI / 2),
        matrix: placed(x * width, 0.3 * big, z * depth, i * 0.8),
      },
      {
        colour: 0xf6_f0_e4,
        geometry: new THREE.CylinderGeometry(
          0.16 * big,
          0.16 * big,
          0.3 * big,
          10,
        ).rotateX(Math.PI / 2),
        matrix: placed(x * width, 0.3 * big, z * depth, i * 0.8, 1.02),
      },
    );
  }
  const brass = new THREE.Mesh(
    mergeParts(things),
    new THREE.MeshStandardMaterial({
      metalness: 0.45,
      roughness: 0.4,
      vertexColors: true,
    }),
  );
  group.add(clothMesh, posts, rug, brass);
  return shadowed(group);
}

/** Joins geometries that have position, normal and uv (only those). */
function mergeGeometriesSafe(
  geometries: THREE.BufferGeometry[],
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  for (const source of geometries) {
    const geometry = source.index ? source.toNonIndexed() : source;
    const p = geometry.attributes.position as THREE.BufferAttribute;
    const n = geometry.attributes.normal as THREE.BufferAttribute;
    const t = geometry.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      positions.push(p.getX(i), p.getY(i), p.getZ(i));
      normals.push(n.getX(i), n.getY(i), n.getZ(i));
      uvs.push(t.getX(i), t.getY(i));
    }
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  merged.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  merged.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  return merged;
}

/**
 * A kite on its string, the string's foot (its spool) at the origin and the
 * kite at `to`: a two-tone diamond on a spine with a little tail, facing
 * back down its string, and the string sagging between them.
 */
function kiteGeometry(
  to: THREE.Vector3,
  size: number,
  [a, b]: readonly [number, number],
): THREE.BufferGeometry {
  const s = size;
  // top, left, right, bottom, middle: in the kite's own plane (normal +z)
  const v = [
    [0, 1.2 * s],
    [-0.9 * s, 0.2 * s],
    [0.9 * s, 0.2 * s],
    [0, -1 * s],
    [0, 0.2 * s],
  ] as const;
  const sheet = (faces: readonly (readonly [number, number, number])[]) => {
    const positions: number[] = [];
    for (const face of faces) {
      for (const n of face) {
        const [x, y] = v[n] as readonly [number, number];
        positions.push(x, y, 0);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3),
    );
    geometry.computeVertexNormals();
    return geometry;
  };
  const first = sheet([
    [0, 1, 4],
    [4, 3, 2],
  ]);
  const second = sheet([
    [0, 4, 2],
    [1, 3, 4],
  ]);
  // The tail: two small streamers under the foot
  const tail = new THREE.BufferGeometry();
  tail.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [-1, 1].flatMap((side) => [
        0,
        -1 * s,
        0,
        side * 0.3 * s,
        -1.8 * s,
        0,
        side * 0.08 * s,
        -1.55 * s,
        0,
      ]),
      3,
    ),
  );
  tail.computeVertexNormals();
  // Face back down the string, upright
  const facing = new THREE.Matrix4().lookAt(
    to,
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 1, 0),
  );
  facing.setPosition(to);
  // The string: a sagging line from the spool up to the kite's middle
  const mid = to.clone().multiplyScalar(0.5);
  mid.y -= to.length() * 0.12;
  const string = new THREE.TubeGeometry(
    new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.3, 0), mid, to),
    18,
    0.035 * size,
    3,
    false,
  );
  return mergeParts([
    { colour: a, geometry: first, matrix: facing },
    { colour: b, geometry: second, matrix: facing },
    { colour: b, geometry: tail, matrix: facing },
    { colour: 0xf4_f0_e8, geometry: string },
  ]);
}

function gujaratBody(setting: FestiveSetting) {
  const { big, grow, half, motion, seed } = setting;
  const size = sizes(setting);
  const group = new THREE.Group();
  const folding = new THREE.Group();
  group.add(folding);
  const look = LOOKS.sandstone;

  // ---- The field: a raised slab of earth with grass on top, the well cut
  // down into it (four blocks round the well's mouth)
  const { centre, height, steps, tread, width } = size;
  const reach = half + 0.25;
  const mouth = [centre - width / 2, centre + width / 2] as const;
  const blocks: [number, number, number, number][] = [
    [-reach, reach, -reach, mouth[0]],
    [-reach, reach, mouth[1], reach],
    [-reach, mouth[0], mouth[0], mouth[1]],
    [mouth[1], reach, mouth[0], mouth[1]],
  ];
  const field: Part[] = [];
  const turf = 0.22 * grow;
  for (const [x0, x1, z0, z1] of blocks) {
    const w = x1 - x0;
    const d = z1 - z0;
    if (w <= 0.01 || d <= 0.01) continue;
    const at = placed((x0 + x1) / 2, 0, (z0 + z1) / 2);
    field.push(
      { colour: 0x9a_74_4a, geometry: box(w, height - turf, d), matrix: at },
      {
        colour: 0x82_a2_4a,
        geometry: box(w, turf, d),
        matrix: placed((x0 + x1) / 2, height - turf, (z0 + z1) / 2),
      },
    );
  }
  const fieldMesh = new THREE.Mesh(
    mergeParts(field, 3),
    new THREE.MeshStandardMaterial({
      map: soilTexture(),
      roughness: 0.95,
      vertexColors: true,
    }),
  );
  fieldMesh.castShadow = true;
  fieldMesh.receiveShadow = true;
  folding.add(fieldMesh);
  // A trodden path across the grass from the near edge to the well's mouth
  const pathLine: [number, number][] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const z = reach - 0.3 - t * (reach - 0.3 - mouth[1]);
    pathLine.push([
      centre + 0.35 * half * (1 - t) ** 2 - 0.1 * half * t * (1 - t),
      z,
    ]);
  }
  const path = new THREE.Mesh(
    ribbonGeometry(pathLine, 1.9 * big, height + 0.02),
    new THREE.MeshStandardMaterial({
      color: 0xd8_c0_8e,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      roughness: 0.95,
    }),
  );
  path.receiveShadow = true;
  folding.add(path);

  // ---- The stepwell: square inside square, stairs zigzagging down
  const floor = 0.4 * grow;
  const well = steppedTankParts({
    colour: 0xff_ff_ff,
    floor,
    height,
    steps,
    tread,
    width,
  });
  const rise = (height - floor) / steps;
  const parts: Part[] = [...well.parts];
  // A flight of three steps down each level's wall on every side, to the
  // left and right in turn so they zigzag down
  const flight = 1.5 * big;
  const deep = tread / 4;
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    for (let k = 0; k < steps; k++) {
      // The wall between level k and k + 1 stands at this distance out
      const wall = width / 2 - (k + 1) * tread;
      const lower = height - (k + 1) * rise;
      const across =
        (k % 2 === 0 ? 1 : -1) * (width / 2 - (k + 1) * tread) * 0.45;
      for (let e = 1; e <= 3; e++) {
        const out = wall - (e - 0.5) * deep;
        const x = across;
        const z = out;
        parts.push({
          colour: new THREE.Color(0xff_ff_ff).multiplyScalar(
            1 - 0.08 * (k + 1),
          ),
          geometry: box(flight, lower + (rise * (4 - e)) / 4, deep),
          matrix: placed(x * cos + z * sin, 0, -x * sin + z * cos, a),
        });
      }
    }
  }
  // A low parapet round the top and a kiosk at each corner
  const wall = 0.5 * grow;
  for (const s of [-1, 1]) {
    parts.push(
      {
        geometry: box(width, wall, 0.3 * big),
        matrix: placed(0, height, s * (width / 2 - 0.15 * big)),
      },
      {
        geometry: box(0.3 * big, wall, width),
        matrix: placed(s * (width / 2 - 0.15 * big), height, 0),
      },
    );
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (const part of kioskParts({
        colour: 0xff_ff_ff,
        dome: 0xff_f8_f0,
        height: size.kiosk,
        width: 1.9 * big,
      })) {
        const at = new THREE.Matrix4().makeTranslation(
          sx * (width / 2 - 0.95 * big),
          height,
          sz * (width / 2 - 0.95 * big),
        );
        parts.push({
          ...part,
          matrix: at.multiply(part.matrix ?? new THREE.Matrix4()),
        });
      }
    }
  }
  const wellMaterial = new THREE.MeshStandardMaterial({
    color: look.well,
    map: stoneTexture("#fbf4e6", "#d8c8ac", 4, 0.35),
    roughness: 0.9,
    vertexColors: true,
  });
  const wellMesh = new THREE.Mesh(mergeParts(parts, 2.6), wellMaterial);
  wellMesh.position.set(centre, 0, centre);
  wellMesh.castShadow = true;
  wellMesh.receiveShadow = true;
  folding.add(wellMesh);
  const r = well.inner / 2;
  const water = waterSheet({
    colour: 0x3e_7e_4a,
    outline: [
      [centre - r, centre - r],
      [centre + r, centre - r],
      [centre + r, centre + r],
      [centre - r, centre + r],
    ],
    repeat: 3,
    sky: 0.2,
    y: floor + 0.12 * grow,
  });
  group.add(water.mesh);

  // ---- The cloth canopy at one side
  const cloth = new THREE.MeshStandardMaterial({
    map: mirrorClothTexture(look.cloth),
    roughness: 0.8,
    side: THREE.DoubleSide,
  });
  const clothMaps = new Map<GujaratId, THREE.Texture>();
  const canopy = clothCanopy(4.8 * big, 3.8 * big, 2.9 * grow, big, cloth);
  const [cx, cz] = size.canopy;
  canopy.position.set(cx, height - 0.02, cz);
  canopy.rotation.y = Math.PI / 2;
  folding.add(canopy);

  // ---- Neem trees' wood, one mesh
  const woods = new THREE.Group();
  for (const tree of treeSprays(setting)) {
    const wood = crownWood({
      colour: 0x7a_62_4a,
      limbGap: 1.8 * grow,
      radius: 0.45 * grow * tree.big,
      rand: createRandom(seed + 60),
      rings: 1,
      sprays: tree.sprays,
    });
    wood.group.position.set(tree.x, height - 0.1, tree.z);
    woods.add(wood.group);
  }
  folding.add(mergeByMaterial(woods));

  // ---- Kites over the back, tied to spools on the rug and in the field
  const kiteMaterial = new THREE.MeshStandardMaterial({
    roughness: 0.7,
    side: THREE.DoubleSide,
    vertexColors: true,
  });
  const kites = KITES.map((kite, i) => {
    const [fx, fz] =
      kite.from === "rug"
        ? [cx + (i === 0 ? -0.6 : 0.5) * big, cz + (i === 0 ? 0.7 : -0.6) * big]
        : i === 2
          ? [0.86 * half, -0.28 * half]
          : [0.22 * half, 0.84 * half];
    const [kx, kz] = viewAxes.at(kite.along * half, kite.toward * half);
    const mesh = new THREE.Mesh(
      kiteGeometry(
        new THREE.Vector3(kx - fx, kite.high * grow, kz - fz),
        1.7 * big,
        kite.colours,
      ),
      kiteMaterial,
    );
    mesh.position.set(fx, height + (kite.from === "rug" ? 0.1 : 0), fz);
    group.add(mesh);
    return mesh;
  });

  return {
    frame(time: number) {
      water.frame(time);
      if (!motion) return;
      for (const [i, mesh] of kites.entries()) {
        mesh.rotation.set(
          0.035 * Math.sin(time * 0.9 + i * 1.7),
          0.02 * Math.sin(time * 0.5 + i),
          0.04 * Math.cos(time * 0.7 + i * 2.3),
        );
      }
    },
    group,
    paint(id: GujaratId) {
      const chosen = LOOKS[id];
      wellMaterial.color.setHex(chosen.well);
      let map = clothMaps.get(id);
      if (!map) {
        map =
          id === "sandstone"
            ? (cloth.map as THREE.Texture)
            : mirrorClothTexture(chosen.cloth);
        clothMaps.set(id, map);
      }
      cloth.map = map;
      cloth.needsUpdate = true;
    },
    tallest: Math.max(height + size.kiosk + 1.4 * grow, 15 * grow),
    turn(k: number, t: number) {
      foldBody(folding, k);
      water.turn(t);
      const kitesLeft = 1 - smoothStep(0, 0.5, k);
      for (const mesh of kites) {
        mesh.scale.setScalar(Math.max(0.001, kitesLeft));
        mesh.visible = kitesLeft > 0.002;
      }
    },
  };
}

const build = festiveScene<GujaratId, GujaratLook>({
  body: gujaratBody,
  canopy: (setting) => {
    const { centre, width } = sizes(setting);
    return (cell) =>
      Math.abs(cell.cx - centre) < width / 2 &&
      Math.abs(cell.cz - centre) < width / 2;
  },
  ids: GUJARAT_IDS,
  looks: LOOKS,
  marks: { kind: (i) => (i % 2 === 0 ? "round" : "blossom") },
  margin: 0.4,
  pieces(setting, _look, kit) {
    const { big, grid, grow, state } = setting;
    const size = sizes(setting);
    const { random } = kit;
    const [cx, cz] = size.canopy;
    const open = (cell: Module) =>
      !cell.eye &&
      Math.max(
        Math.abs(cell.cx - size.centre),
        Math.abs(cell.cz - size.centre),
      ) >
        size.width / 2 + 0.6 &&
      Math.max(Math.abs(cell.cx - cx), Math.abs(cell.cz - cz)) > 3 * big;
    const field = grid.darks.filter(open);
    // Grass in clumps round the edges
    const blades = foliageMaterial(bladeAtlas(), state, "blade", 0.7);
    const tufts = grassHedge({
      blades,
      cells: field,
      colours: [0x7a_a0_3a, 0x6a_92_32, 0x8e_b0_4a, 0x5e_86_2e],
      grow: grow * 0.4,
      inner: 0.22,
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
    // Bougainvillea bushes here and there
    const bushCells = spacedDarks(
      field,
      3.6 * big,
      random,
      Math.round(8 * big),
    );
    const bush = mergeParts([
      { geometry: new THREE.IcosahedronGeometry(0.5, 1).scale(1, 0.75, 1) },
      {
        geometry: new THREE.IcosahedronGeometry(0.34, 1).scale(1, 0.8, 1),
        matrix: placed(0.32, 0.06, 0.16),
      },
    ]);
    bush.translate(0, 0.22, 0);
    kit.solid(
      bushCells.map((cell, i) =>
        kit.pose(
          cell,
          size.floor,
          (1.1 + 0.3 * (i % 3)) * big,
          1 * grow,
          [0xd8_30_7a, 0xe8_50_9a, 0xc0_20_68][i % 3] as number,
          { jitter: 0.25, tip: 0.05 },
        ),
      ),
      bush,
      pieceMaterial(state, { flatShading: true, roughness: 0.85 }),
    );
    // The neem trees' leaves, risen from the modules under them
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

/** The scene: calm light and one soft shadow, kites bobbing and water rippling with motion on, a quick soft turn. */
export const gujarat: SceneDefinition = {
  id: "gujarat",
  limits: { maxW: 1, maxH: 1 },
  angled: ORGANIC_VIEW,
  ...ORGANIC_LIGHT,
  hero: ORGANIC_HERO,
  build,
};
