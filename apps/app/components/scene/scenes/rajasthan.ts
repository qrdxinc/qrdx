import * as THREE from "three";
import { createRandom } from "../random";
import {
  type FestiveLook,
  type FestiveSetting,
  festiveScene,
} from "./organic-festive-kit";
import {
  type CardPose,
  crownSprays,
  crownWood,
  foliageMaterial,
  type LeafPaint,
  leafCardAtlas,
  type Module,
  ORGANIC_HERO,
  ORGANIC_LIGHT,
  ORGANIC_VIEW,
  sprayCrown,
} from "./organic-kit";
import { bentTube } from "./organic-plants-kit";
import {
  foldBody,
  pieceMaterial,
  placeCards,
  shiftedGrid,
  spacedDarks,
} from "./organic-solids";
import {
  bastionParts,
  box,
  clipOutline,
  duneTexture,
  insideOutline,
  kioskParts,
  landBody,
  mergeByMaterial,
  mergeParts,
  type Outline,
  type Part,
  type PropPart,
  Props,
  placed,
  rockGeometry,
  steppedTankParts,
  stoneTexture,
  turnTo,
  viewAxes,
  wallParts,
  waterSheet,
} from "./organic-states-kit";
import type { SceneDefinition } from "./types";

/**
 * A made-up Rajasthan hill fort in the organic look. Seen from straight
 * above it is a plain code: the dark modules under the hill in the fort's
 * stone family, the rest in the desert's umber, the finder eyes deeper. At
 * an angle the floor is sand rippled by the wind and a rocky rise stands
 * on it in two tiers: a sandstone curtain wall with round bastions and a
 * gatehouse runs round its top, a palace inside with rows of small windows,
 * projecting balconies and domed kiosks on its roof and tower; a stepped
 * water tank sits at the foot, two camels walk past, a few thorny trees,
 * shrubs and stones stand about. As it turns the camels shrink into their
 * feet, the hill, fort and tank fold down into the slab, the sand fades
 * and every shrub, stone and leaf comes down onto its module. The colour
 * choice is the fort's stone (and the palace's wash).
 */

export const RAJASTHAN_IDS = ["sandstone", "rose", "indigo"] as const;
type RajasthanId = (typeof RAJASTHAN_IDS)[number];

interface RajasthanLook extends FestiveLook {
  /** The fort's walls and bastions at an angle */
  fort: number;
  /** The palace's walls */
  palace: number;
  /** The kiosks' domes */
  dome: number;
}

const DESERT = [0x6e_40_1a, 0x76_46_1e, 0x66_3a_16, 0x7c_4a_20] as const;

const LOOKS: Record<RajasthanId, RajasthanLook> = {
  sandstone: {
    canopy: [0x92_54_0e, 0x9a_5a_14, 0x8a_4e_0c, 0xa0_60_18],
    ground: DESERT,
    eye: 0x5a_30_12,
    flecks: [0xe8_3a_8a, 0xff_e4_6a],
    stone: [0xea_d8_b4, 0xdc_ca_a4],
    fort: 0xf0_bc_5e,
    palace: 0xf8_d6_90,
    dome: 0xff_f2_dc,
  },
  rose: {
    canopy: [0x9e_26_42, 0xa6_2c_48, 0x96_22_3c, 0xaa_30_4e],
    ground: DESERT,
    eye: 0x5a_30_12,
    flecks: [0xff_e4_6a, 0xe8_3a_8a],
    stone: [0xec_d6_c0, 0xde_c8_b0],
    fort: 0xe2_92_7a,
    palace: 0xf0_b4_9c,
    dome: 0xff_f4_ee,
  },
  indigo: {
    canopy: [0x26_3e_92, 0x2a_46_9e, 0x22_38_86, 0x2e_4a_a4],
    ground: DESERT,
    eye: 0x5a_30_12,
    flecks: [0xff_e4_6a, 0xe8_3a_8a],
    stone: [0xe6_dc_c6, 0xd8_ce_b6],
    fort: 0xf0_bc_5e,
    palace: 0x86_a6_de,
    dome: 0xf6_f6_f2,
  },
};

/** A tier's edge round a middle: radius at each angle, a little irregular. */
function blob(
  [ca, ct]: readonly [number, number],
  radius: number,
  seed: number,
  steps = 40,
): Outline {
  const points: [number, number][] = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const r =
      radius *
      (1 + 0.08 * Math.sin(3 * a + seed) + 0.05 * Math.cos(5 * a - seed * 2));
    points.push(viewAxes.at(ca + Math.cos(a) * r, ct + Math.sin(a) * r));
  }
  return points;
}

/** The sizes every part shares, for a code `half` wide. */
function sizes({ big, grow, half }: FestiveSetting) {
  const middle = [0.02 * half, -0.12 * half] as const;
  const lowHigh = 2 * grow;
  const high = 4.6 * grow;
  const lower = clipOutline(blob(middle, 0.74 * half, 1), half + 0.2);
  const upper = blob(middle, 0.53 * half, 1);
  // The fort's corners: six, a little inside the upper tier
  const corners: Outline = [0, 1, 2, 3, 4, 5].map((i) => {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const r = 0.53 * half * (1 + 0.08 * Math.sin(3 * a + 1)) - 1.7 * big;
    return viewAxes.at(
      middle[0] + Math.cos(a) * r,
      middle[1] + Math.sin(a) * r,
    );
  });
  return {
    corners,
    high,
    lowHigh,
    lower,
    middle,
    sand: 0.32 * grow,
    upper,
    wall: 2.8 * grow,
  };
}

/** The tank at the hill's foot and the camels' walk, along and towards the view. */
const TANK = { along: -0.62, toward: 0.42 } as const;
const CAMELS = [
  { along: 0.4, toward: 0.74, scale: 1 },
  { along: 0.8, toward: 0.46, scale: 0.9 },
] as const;

/** Two thorny desert trees (khejri): where, and how big */
const TREES = [
  { along: -0.9, toward: 0.06, big: 0.75 },
  { along: -0.1, toward: 0.86, big: 0.62 },
] as const;

const LEAF: LeafPaint = {
  heart: "#a8b88a",
  shape: "oval",
  tip: "#eef6d8",
  vein: "#e4eecc",
};
const LEAVES = [0xa4_ac_62, 0x8e_9a_54, 0x7a_88_4a, 0xb0_b4_6c] as const;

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
          base: 2.6 * grow * k,
          open: 0.55,
          reach: [3.6 * big * k, 3 * big * k],
          tiers: 2,
          top: 6.2 * grow * k,
        },
        createRandom(seed + 31 + i * 7),
      ),
      x,
      z,
    };
  });
}

/** A camel about 3.2 tall walking along +x, its feet on y = 0, a red cloth over its hump. */
function camelParts(): PropPart[] {
  const coat = 0xa8_70_42;
  const parts: Part[] = [
    {
      colour: coat,
      geometry: new THREE.SphereGeometry(1, 12, 8).scale(1.25, 0.7, 0.6),
      matrix: placed(0, 1.95, 0),
    },
    {
      colour: coat,
      geometry: new THREE.SphereGeometry(
        0.55,
        10,
        6,
        0,
        Math.PI * 2,
        0,
        Math.PI / 2,
      ).scale(1.1, 1.1, 0.95),
      matrix: placed(-0.12, 2.42, 0),
    },
    // A saddle cloth over the back in front of the hump
    {
      colour: 0xb0_24_2a,
      geometry: new THREE.SphereGeometry(
        1.02,
        12,
        4,
        0,
        Math.PI * 2,
        0,
        Math.PI * 0.32,
      ).scale(0.62, 0.72, 0.64),
      matrix: placed(0.55, 1.98, 0),
    },
    {
      colour: coat,
      geometry: new THREE.SphereGeometry(0.34, 8, 6).scale(1.6, 0.78, 0.72),
      matrix: placed(2.12, 2.9, 0),
    },
    {
      colour: coat,
      geometry: new THREE.SphereGeometry(0.12, 5, 4),
      matrix: placed(-1.12, 2.02, 0),
    },
  ];
  const neck = bentTube(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.05, 2.05, 0),
      new THREE.Vector3(1.55, 1.95, 0),
      new THREE.Vector3(1.8, 2.45, 0),
      new THREE.Vector3(1.95, 2.92, 0),
    ]),
    (u) => 0.3 - 0.13 * u,
    8,
    7,
  );
  parts.push({ colour: coat, geometry: neck });
  // Legs, the near pair a step apart
  const leg = new THREE.CylinderGeometry(0.14, 0.1, 1.6, 6).translate(
    0,
    0.8,
    0,
  );
  for (const [x, z, lean] of [
    [0.66, 0.24, 0.12],
    [0.62, -0.24, -0.08],
    [-0.7, 0.24, -0.1],
    [-0.64, -0.24, 0.1],
  ] as const) {
    const m = placed(x, 0, z);
    m.multiply(new THREE.Matrix4().makeRotationZ(lean));
    parts.push({ colour: 0x96_60_38, geometry: leg, matrix: m });
  }
  return [
    {
      geometry: mergeParts(parts),
      material: new THREE.MeshStandardMaterial({
        roughness: 0.85,
        vertexColors: true,
      }),
    },
  ];
}

/** The palace: blocks aligned to the code, windows, balconies and kiosks, its foot on y = 0. */
function palace(big: number, grow: number) {
  const walls: Part[] = [];
  const dark: Part[] = [];
  const domes: Part[] = [];
  const window = box(0.34, 0.56, 0.08);
  /** A block and its windows on the two faces the view sees (+x and +z) */
  const block = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rows: number,
  ) => {
    walls.push({
      colour: 0xff_ff_ff,
      geometry: box(w, h, d),
      matrix: placed(x, y, z),
    });
    // A cornice along the top
    walls.push({
      colour: 0xf0_e6_d8,
      geometry: box(w + 0.24, 0.16, d + 0.24),
      matrix: placed(x, y + h - 0.08, z),
    });
    for (let row = 0; row < rows; row++) {
      const wy = y + 0.5 + row * (h / rows);
      const acrossX = Math.max(1, Math.floor(w / 0.95));
      for (let i = 0; i < acrossX; i++) {
        dark.push({
          colour: 0x3a_22_12,
          geometry: window,
          matrix: placed(x - w / 2 + (i + 0.5) * (w / acrossX), wy, z + d / 2),
        });
      }
      const acrossZ = Math.max(1, Math.floor(d / 0.95));
      for (let i = 0; i < acrossZ; i++) {
        dark.push({
          colour: 0x3a_22_12,
          geometry: window,
          matrix: placed(
            x + w / 2,
            wy,
            z - d / 2 + (i + 0.5) * (d / acrossZ),
            Math.PI / 2,
          ),
        });
      }
    }
  };
  const w = 7.4 * big;
  const d = 4.2 * big;
  const h = 3.4 * grow;
  block(0, 0, 0, w, h, d, 2);
  block(-0.4 * big, h, -0.2 * big, w * 0.62, 1.6 * grow, d * 0.7, 1);
  // A tower at the back corner
  const tx = -w / 2 + 0.9 * big;
  const tz = -d / 2 + 0.9 * big;
  block(tx, 0, tz, 1.9 * big, h + 3.2 * grow, 1.9 * big, 4);
  // Balconies jutting from the front face, each with a little dome
  for (const fx of [-0.3, 0.05, 0.38]) {
    const bx = fx * w;
    walls.push({
      colour: 0xff_ff_ff,
      geometry: box(0.9 * big, 0.9 * grow, 0.5),
      matrix: placed(bx, h * 0.52, d / 2 + 0.22),
    });
    domes.push({
      colour: 0xff_ff_ff,
      geometry: new THREE.SphereGeometry(
        0.42 * big,
        8,
        4,
        0,
        Math.PI * 2,
        0,
        Math.PI / 2,
      ),
      matrix: placed(bx, h * 0.52 + 0.9 * grow, d / 2 + 0.22),
    });
  }
  // Kiosks: four on the main roof's corners, a big one on the tower
  const kiosk = (x: number, y: number, z: number, width: number) => {
    for (const part of kioskParts({
      colour: 0xff_ff_ff,
      dome: 0xff_ff_ff,
      height: width * 0.95,
      width,
    })) {
      const m = placed(x, y, z).multiply(part.matrix ?? new THREE.Matrix4());
      // Domes (the half spheres and knobs) apart: their own colour
      const isDome = part.geometry.type === "SphereGeometry";
      (isDome ? domes : walls).push({ ...part, matrix: m });
    }
  };
  const top = h + 1.6 * grow;
  kiosk(w / 2 - 0.55 * big, h, d / 2 - 0.55 * big, 1 * big);
  kiosk(w / 2 - 0.55 * big, h, -d / 2 + 0.55 * big, 1 * big);
  kiosk(
    -0.4 * big + w * 0.31 - 0.5 * big,
    top,
    -0.2 * big + d * 0.35 - 0.5 * big,
    1.1 * big,
  );
  kiosk(tx, h + 3.2 * grow, tz, 1.5 * big);
  return { dark, domes, tall: h + 3.2 * grow + 2.4 * big, walls };
}

function rajasthanBody(setting: FestiveSetting) {
  const { big, grow, half, seed } = setting;
  const size = sizes(setting);
  const group = new THREE.Group();
  const folding = new THREE.Group();
  group.add(folding);

  // ---- The sand: the whole floor, wind-rippled
  const reach = half + 0.6;
  const sand = waterSheet({
    colour: 0xec_cc_92,
    drift: 0,
    map: duneTexture(),
    outline: clipOutline(
      [
        [-reach, -reach],
        [reach, -reach],
        [reach, reach],
        [-reach, reach],
      ],
      reach,
    ),
    repeat: 7,
    roughness: 0.95,
    sky: 0.12,
    y: size.sand,
  });
  group.add(sand.mesh);

  // ---- The rocky rise in two tiers
  const rock = [0x6a_48_34, 0x82_5e_40, 0x9a_72_4a, 0xae_84_56];
  const lower = landBody({
    colours: rock,
    height: size.lowHigh,
    outline: size.lower,
    round: 0.5 * grow,
    seed: 3,
  });
  const upper = landBody({
    colours: rock,
    height: size.high,
    outline: size.upper,
    round: 0.6 * grow,
    seed: 7,
  });
  folding.add(lower.mesh, upper.mesh);
  // Boulders round both tiers' feet
  const stones: Part[] = [];
  const random = createRandom(seed + 5);
  const rockShapes = [rockGeometry(1), rockGeometry(2), rockGeometry(3)];
  for (const [outline, y, count] of [
    [size.lower, 0.1, 40],
    [size.upper, size.lowHigh - 0.2, 30],
  ] as const) {
    for (let i = 0; i < count; i++) {
      const p = outline[Math.floor((i / count) * outline.length)] as readonly [
        number,
        number,
      ];
      const k = (0.9 + random() * 1.6) * big;
      const tone = new THREE.Color(rock[1] as number).multiplyScalar(
        0.85 + random() * 0.3,
      );
      stones.push({
        colour: tone,
        geometry: rockShapes[i % 3] as THREE.BufferGeometry,
        matrix: placed(p[0], y - 0.1, p[1], random() * 6, k),
      });
    }
  }
  const boulders = new THREE.Mesh(
    mergeParts(stones),
    new THREE.MeshStandardMaterial({
      flatShading: true,
      roughness: 0.95,
      vertexColors: true,
    }),
  );
  boulders.castShadow = true;
  boulders.receiveShadow = true;
  folding.add(boulders);

  // ---- The fort on the upper tier: curtain wall, bastions, gatehouse
  const stone = stoneTexture("#f8f2e8", "#d8ccba", 3, 0.35);
  const fortMaterial = new THREE.MeshStandardMaterial({
    color: LOOKS.sandstone.fort,
    map: stone,
    roughness: 0.9,
    vertexColors: true,
  });
  const fortParts: Part[] = wallParts({
    colour: 0xff_ff_ff,
    height: size.wall,
    merlon: 0.75 * big,
    outline: size.corners,
    round: true,
    thick: 0.6 * big,
  });
  for (const [x, z] of size.corners) {
    for (const part of bastionParts({
      colour: 0xf4_f0_ea,
      height: size.wall + 0.9 * grow,
      radius: 1.25 * big,
      round: true,
    })) {
      fortParts.push({
        ...part,
        matrix: placed(x, 0, z).multiply(part.matrix ?? new THREE.Matrix4()),
      });
    }
  }
  // Domed kiosks on every other bastion
  for (const [i, [x, z]] of size.corners.entries()) {
    if (i % 2 === 1) continue;
    for (const part of kioskParts({
      colour: 0xff_ff_ff,
      dome: 0xff_ff_ff,
      height: 1.05 * grow,
      width: 1.5 * big,
    })) {
      fortParts.push({
        ...part,
        matrix: placed(x, size.wall + 1.45 * grow, z).multiply(
          part.matrix ?? new THREE.Matrix4(),
        ),
      });
    }
  }
  // The gatehouse on the edge nearest the view, with its dark arch
  let front = 0;
  for (let i = 0; i < size.corners.length; i++) {
    const [ax, az] = size.corners[i] as readonly [number, number];
    const [bx, bz] = size.corners[(i + 1) % size.corners.length] as readonly [
      number,
      number,
    ];
    const [fx, fz] = size.corners[front] as readonly [number, number];
    const [gx, gz] = size.corners[
      (front + 1) % size.corners.length
    ] as readonly [number, number];
    if (ax + az + bx + bz > fx + fz + gx + gz) front = i;
  }
  const [ga, gz0] = size.corners[front] as readonly [number, number];
  const [gb, gz1] = size.corners[
    (front + 1) % size.corners.length
  ] as readonly [number, number];
  const gateX = (ga + gb) / 2;
  const gateZ = (gz0 + gz1) / 2;
  const gateTurn = turnTo(gb - ga, gz1 - gz0);
  const gate = placed(gateX, 0, gateZ, gateTurn);
  const gateParts: Part[] = [
    {
      colour: 0xff_ff_ff,
      geometry: box(2.6 * big, size.wall + 1.1 * grow, 1.3 * big),
    },
    {
      colour: 0x30_1c_10,
      geometry: box(1.1 * big, 1.7 * grow, 1.36 * big),
    },
    {
      colour: 0x30_1c_10,
      geometry: new THREE.CylinderGeometry(
        0.55 * big,
        0.55 * big,
        1.36 * big,
        10,
        1,
        false,
        0,
        Math.PI,
      )
        .rotateX(Math.PI / 2)
        .rotateZ(Math.PI / 2)
        .translate(0, 1.7 * grow, 0),
    },
  ];
  for (const part of gateParts) {
    fortParts.push({
      ...part,
      matrix: gate.clone().multiply(part.matrix ?? new THREE.Matrix4()),
    });
  }
  for (const part of kioskParts({
    colour: 0xff_ff_ff,
    dome: 0xff_ff_ff,
    height: 0.9 * grow,
    width: 1.2 * big,
  })) {
    fortParts.push({
      ...part,
      matrix: gate
        .clone()
        .multiply(placed(0, size.wall + 1.1 * grow, 0))
        .multiply(part.matrix ?? new THREE.Matrix4()),
    });
  }
  const fort = new THREE.Mesh(mergeParts(fortParts, 3.2), fortMaterial);
  fort.position.y = size.high - 0.05;
  fort.castShadow = true;
  fort.receiveShadow = true;
  folding.add(fort);

  // A path of steps from the gate down to the lower tier
  // Out of the gate: the wall's normal that points towards the view
  const outward = Math.sin(gateTurn) + Math.cos(gateTurn) > 0 ? 1 : -1;
  const [dx, dz] = [outward * Math.sin(gateTurn), outward * Math.cos(gateTurn)];
  const stepParts: Part[] = [];
  for (let i = 0; i < 6; i++) {
    const out = 1.2 * big + i * 0.75 * big;
    stepParts.push({
      colour: 0xd4_b0_7c,
      geometry: box(
        1.6 * big,
        size.high - (i / 6) * (size.high - size.lowHigh),
        0.8 * big,
      ),
      matrix: placed(gateX + dx * out, 0, gateZ + dz * out, gateTurn),
    });
  }
  const steps = new THREE.Mesh(
    mergeParts(stepParts, 3.2),
    new THREE.MeshStandardMaterial({
      map: stone,
      roughness: 0.9,
      vertexColors: true,
    }),
  );
  steps.castShadow = true;
  steps.receiveShadow = true;
  folding.add(steps);

  // ---- The palace inside, toward the back
  const built = palace(big, grow);
  const palaceMaterial = new THREE.MeshStandardMaterial({
    color: LOOKS.sandstone.palace,
    roughness: 0.85,
    vertexColors: true,
  });
  const domeMaterial = new THREE.MeshStandardMaterial({
    color: LOOKS.sandstone.dome,
    roughness: 0.6,
    vertexColors: true,
  });
  const palaceGroup = new THREE.Group();
  palaceGroup.add(
    new THREE.Mesh(mergeParts(built.walls), palaceMaterial),
    new THREE.Mesh(
      mergeParts(built.dark),
      new THREE.MeshStandardMaterial({ roughness: 0.8, vertexColors: true }),
    ),
    new THREE.Mesh(mergeParts(built.domes), domeMaterial),
  );
  for (const mesh of palaceGroup.children as THREE.Mesh[]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
  const [px, pz] = viewAxes.at(
    size.middle[0] - 0.02 * half,
    size.middle[1] - 0.12 * half,
  );
  palaceGroup.position.set(px, size.high - 0.05, pz);
  folding.add(palaceGroup);

  // ---- The stepped tank at the hill's foot
  const [kx, kz] = viewAxes.at(TANK.along * half, TANK.toward * half);
  const tank = steppedTankParts({
    colour: 0xff_ff_ff,
    floor: 0.3 * grow,
    height: 1.2 * grow,
    steps: 4,
    tread: 0.42 * big,
    width: 6 * big,
  });
  const tankMesh = new THREE.Mesh(
    mergeParts(tank.parts),
    new THREE.MeshStandardMaterial({
      color: 0xe0_b8_7c,
      roughness: 0.9,
      vertexColors: true,
    }),
  );
  tankMesh.position.set(kx, 0, kz);
  tankMesh.castShadow = true;
  tankMesh.receiveShadow = true;
  folding.add(tankMesh);
  const r = tank.inner / 2;
  const tankWater = waterSheet({
    colour: 0x3a_86_7a,
    outline: [
      [kx - r, kz - r],
      [kx + r, kz - r],
      [kx + r, kz + r],
      [kx - r, kz + r],
    ],
    repeat: 4,
    sky: 0.2,
    y: 0.55 * grow,
  });
  group.add(tankWater.mesh);

  // ---- Thorny trees' wood, one mesh
  const woods = new THREE.Group();
  for (const tree of treeSprays(setting)) {
    const wood = crownWood({
      colour: 0x9a_7a_5a,
      limbGap: 1.6 * grow,
      radius: 0.4 * grow * tree.big,
      rand: createRandom(seed + 50),
      rings: 1,
      sprays: tree.sprays,
    });
    wood.group.position.set(tree.x, size.sand - 0.1, tree.z);
    woods.add(wood.group);
  }
  folding.add(mergeByMaterial(woods));

  // ---- Camels walking past, side on to the view
  const camels = new Props(
    camelParts(),
    CAMELS.map((camel) => {
      const [x, z] = viewAxes.at(camel.along * half, camel.toward * half);
      const [ax, az] = viewAxes.at(-1, 0);
      return {
        scale: camel.scale * 1.5 * big,
        turn: turnTo(ax, az),
        x,
        y: size.sand - 0.05,
        z,
      };
    }),
  );
  group.add(camels.group);

  return {
    frame(time: number) {
      tankWater.frame(time);
    },
    group,
    paint(id: RajasthanId) {
      const look = LOOKS[id];
      fortMaterial.color.setHex(look.fort);
      palaceMaterial.color.setHex(look.palace);
      domeMaterial.color.setHex(look.dome);
    },
    tallest: size.high + built.tall,
    turn(k: number, t: number) {
      foldBody(folding, k);
      camels.turn(k);
      sand.turn(t);
      tankWater.turn(t);
    },
  };
}

const build = festiveScene<RajasthanId, RajasthanLook>({
  body: rajasthanBody,
  canopy: (setting) => {
    const { lower } = sizes(setting);
    return (cell) => insideOutline(lower, cell.cx, cell.cz);
  },
  ids: RAJASTHAN_IDS,
  looks: LOOKS,
  marks: { kind: (i) => (i % 2 === 0 ? "round" : "blossom") },
  margin: 0.4,
  pieces(setting, _look, kit) {
    const { big, grid, grow, half, state } = setting;
    const size = sizes(setting);
    const { random } = kit;
    const [kx, kz] = viewAxes.at(TANK.along * half, TANK.toward * half);
    const open = (cell: Module) =>
      !cell.eye &&
      !insideOutline(size.lower, cell.cx, cell.cz) &&
      Math.max(Math.abs(cell.cx - kx), Math.abs(cell.cz - kz)) > 3.4 * big;
    const ground = grid.darks.filter(open);
    // Low shrubs, grey-green, on the sand
    const shrubCells = spacedDarks(
      ground,
      2.6 * big,
      random,
      Math.round(22 * big),
    );
    const shrub = mergeParts([
      { geometry: new THREE.IcosahedronGeometry(0.5, 1).scale(1, 0.7, 1) },
      {
        geometry: new THREE.IcosahedronGeometry(0.36, 1).scale(1, 0.75, 1),
        matrix: placed(0.32, 0.05, 0.18),
      },
      {
        geometry: new THREE.IcosahedronGeometry(0.3, 1).scale(1, 0.8, 1),
        matrix: placed(-0.26, 0.02, -0.2),
      },
    ]);
    shrub.translate(0, 0.2, 0);
    kit.solid(
      shrubCells.map((cell, i) =>
        kit.pose(
          cell,
          size.sand,
          (1.2 + 0.4 * (i % 3)) * big,
          (1 + 0.3 * (i % 2)) * grow,
          [0x7e_8e_4a, 0x6a_7e_3e, 0x8a_92_52][i % 3] as number,
          { jitter: 0.25, tip: 0.05 },
        ),
      ),
      shrub,
      pieceMaterial(state, { flatShading: true, roughness: 0.9 }),
    );
    // Stones scattered between them
    const stoneCells = spacedDarks(
      ground.filter((cell) => !shrubCells.includes(cell)),
      3 * big,
      random,
      Math.round(14 * big),
    );
    kit.solid(
      stoneCells.map((cell, i) =>
        kit.pose(
          cell,
          size.sand - 0.05,
          (0.8 + 0.3 * (i % 3)) * big,
          0.8 * grow,
          [0xb4_86_52, 0x9a_70_44, 0xc4_9a_66][i % 3] as number,
          { jitter: 0.3, tip: 0.1 },
        ),
      ),
      rockGeometry(4),
      pieceMaterial(state, { flatShading: true, roughness: 0.95 }),
    );
    // The thorny trees' leaves, risen from the modules under them
    const leaves = foliageMaterial(leafCardAtlas(LEAF), state, "card");
    const cards: CardPose[] = [];
    for (const tree of treeSprays(setting)) {
      cards.push(
        ...placeCards(
          sprayCrown({
            grid: shiftedGrid(grid, tree.x, tree.z),
            leaf: 1.2 * grow,
            rand: random,
            sprays: tree.sprays,
            sun: setting.side.sun,
            tileOf: kit.tileOf,
            tones: { lit: LEAVES, mix: 0.35, shade: 0x4a_5a_34 },
            view: setting.side.toward,
          }),
          tree.x,
          size.sand - 0.1,
          tree.z,
        ),
      );
    }
    kit.cards(cards, leaves);
  },
});

/** The scene: calm light and one soft shadow, rippling water in the tank, a quick soft turn. */
export const rajasthan: SceneDefinition = {
  id: "rajasthan",
  limits: { maxW: 1, maxH: 1 },
  angled: ORGANIC_VIEW,
  ...ORGANIC_LIGHT,
  hero: ORGANIC_HERO,
  build,
};
