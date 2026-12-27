import * as THREE from "three";
import {
  discPoints,
  flatShape,
  type PixelInlay,
  type PixelMaterials,
  type PixelPalette,
  type PixelSubject,
  pixelPart,
  pixelScene,
  rectPoints,
  starPoints,
} from "./pixel-kit";

/**
 * Delhi garden: a formal garden seen from above as a plan, drawn with the
 * code's own modules. Every dark module is a tile in one family (red
 * sandstone by default) and the light modules of the garden are pale lawn.
 * Two channels of water cross at a square pool and cut the lawn in four,
 * a flower bed in each part, inside a red stone wall; a fort gate with a
 * turret at each end stands in the far wall, a tall fluted tower in one
 * quarter and a cycle-rickshaw waits outside. At an angle the gate stands
 * over its open arch, the tower rises in three stages and cypresses line
 * the lawns (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  bed: [number, number],
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    lawnDark: 0x2a_72_1e,
    lawnLight: 0xd0_f0_a4,
    lawn: 0x5a_a8_3a,
    wallDark: 0xb0_2e_14,
    wallLight: 0xff_b8_a0,
    sand: 0xd0_4a_2a,
    sandDeep: 0xa8_36_1e,
    waterDark: 0x12_5a_9a,
    waterLight: 0xa4_dc_f6,
    bedDark: bed[0],
    bedLight: bed[1],
    domeDark: 0x8a_6a_1a,
    domeLight: 0xff_f4_d0,
    dome: 0xf4_ec_dc,
    towerDark: 0x9a_3a_12,
    towerLight: 0xff_d0_a8,
    buff: 0xe8_a8_6a,
    hoodDark: 0x1a_3e_9a,
    hoodLight: 0xa8_c8_ff,
    hood: 0x2a_5a_d0,
    seatDark: 0xa8_14_14,
    seatLight: 0xff_c4_4a,
    seat: 0xd8_2a_1e,
    frame: 0x3a_3a_46,
    cypress: 0x14_4e_2a,
    petal: 0xf0_5a_9a,
    petalGold: 0xf2_b0_1e,
    marigold: 0xd0_6a_0a,
    kiosk: 0x8a_2a_12,
    kioskDome: 0x7a_5a_12,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  sandstone: palette(
    [0x5e_1a_0c, 0x9e_32_14, 0xb8_52_22],
    0x52_16_0a,
    0xe4_c4_b0,
    [0xa8_1e_62, 0xff_c0_dc],
  ),
  lawn: palette(
    [0x12_3e_26, 0x1a_66_36, 0x3e_82_32],
    0x0e_36_20,
    0xb0_cc_b0,
    [0xa8_1e_62, 0xff_c0_dc],
  ),
  indigo: palette(
    [0x1a_22_5e, 0x26_3e_92, 0x2e_5e_a2],
    0x14_1a_4e,
    0xb4_bc_dc,
    [0x9a_6a_00, 0xff_e4_6a],
  ),
  dusk: palette(
    [0x3a_16_56, 0x66_26_86, 0x86_3e_96],
    0x30_12_48,
    0xd0_bc_dc,
    [0x9a_6a_00, 0xff_e4_6a],
  ),
  winter: palette(
    [0x10_3a_4a, 0x12_62_6e, 0x1a_80_72],
    0x0e_32_40,
    0xa8_cc_cc,
    [0xa8_1e_62, 0xff_c0_dc],
  ),
  marigold: palette(
    [0x5e_22_0a, 0xa4_42_0e, 0xbc_6a_16],
    0x52_1c_08,
    0xe4_c8_a8,
    [0x5a_1e_8a, 0xe0_c8_ff],
  ),
};

const CYPRESS = new THREE.ConeGeometry(0.34, 2.6, 6);
const BLOOM = flatShape(starPoints(5, 0.3, 0.14), 0.1);
const DOT = flatShape(discPoints(0.2, 8), 0.1);
const PLINTH = new THREE.BoxGeometry(2.6, 0.4, 2.6);
const POST = new THREE.BoxGeometry(0.3, 1.4, 0.3);
const SLAB = new THREE.BoxGeometry(2.7, 0.26, 2.7);
const DOME = new THREE.SphereGeometry(
  1.05,
  10,
  5,
  0,
  Math.PI * 2,
  0,
  Math.PI / 2,
);

/** A domed kiosk on four posts, filling the eye's middle. */
function kiosk(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  const stone = m.kiosk as THREE.Material;
  group.add(pixelPart(PLINTH, stone, [0, 0.2, 0]));
  for (const [x, z] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    group.add(pixelPart(POST, stone, [x, 1.1, z]));
  }
  group.add(
    pixelPart(SLAB, stone, [0, 1.93, 0]),
    pixelPart(DOME, m.kioskDome as THREE.Material, [0, 2.06, 0]),
  );
  return group;
}

const single =
  (geometry: THREE.BufferGeometry, slot: string, y = 0.03) =>
  (m: PixelMaterials) =>
    pixelPart(geometry, m[slot] as THREE.Material, [0, y, 0]);

/** A square with its corners cut off: `side` to each side, `cut` along each diagonal. */
const octagon = (side: number, cut: number): [number, number][] => [
  [side, cut - side],
  [cut - side, side],
  [side - cut, side],
  [-side, cut - side],
  [-side, side - cut],
  [side - cut, -side],
  [cut - side, -side],
  [side, side - cut],
];

/** The garden for a code's size (x right, z towards you). */
function layout(size: number) {
  const half = size / 2;
  const big = size > 40;
  const side = half * 0.5;
  const cut = half * 0.7;
  const unit = big ? 2 : 1;
  const tower = {
    x: -Math.round(side * 0.52),
    z: Math.round(side * 0.5),
    r: big ? 3.2 : 1.5,
  };
  return {
    half,
    k: (size / 29) ** 0.8,
    unit,
    side,
    cut,
    channel: (big ? 1 : 0) + 0.25,
    pool: half * 0.1,
    wall: unit + 0.05,
    bed: side * 0.26,
    quarter: side * 0.5,
    gate: { w: half * 0.2, depth: big ? 4 : 2 },
    tower,
    high: size * 0.42,
    // The rickshaw's far left corner, outside the near wall
    rickshaw: { x: Math.round(half * 0.06), z: Math.round(half * 0.62) },
    outline: octagon(side, cut),
  };
}

type Layout = ReturnType<typeof layout>;

/** Which part of the rickshaw a point is, if any. */
function rickshawPart(l: Layout, dx: number, dz: number) {
  const u = Math.floor((dx - l.rickshaw.x + 0.5) / l.unit);
  const v = Math.floor((dz - l.rickshaw.z + 0.5) / l.unit);
  if (u < 0 || u > 2 || v < 0 || v > 2) return;
  if (u === 2) return v === 1 ? "front" : undefined;
  return u === 0 ? "hood" : "seat";
}

export const delhiSubject: PixelSubject = {
  id: "delhi",
  palettes: PALETTES,
  lift: 1,
  side: 0.8,
  motif: starPoints(4, 0.26, 0.12),
  slots: {
    lawnDark: "bright",
    lawnLight: "pale",
    lawn: "free",
    wallDark: "bright",
    wallLight: "pale",
    sand: "free",
    sandDeep: "free",
    waterDark: "bright",
    waterLight: "pale",
    bedDark: "bright",
    bedLight: "pale",
    domeDark: "bright",
    domeLight: "pale",
    dome: "free",
    towerDark: "bright",
    towerLight: "pale",
    buff: "free",
    hoodDark: "bright",
    hoodLight: "pale",
    hood: "free",
    seatDark: "bright",
    seatLight: "pale",
    seat: "free",
    frame: "free",
    cypress: "base",
    petal: "light",
    petalGold: "light",
    marigold: "dark",
    kiosk: "base",
    kioskDome: "base",
  },
  plan: (size) => {
    const l = layout(size);
    const g = l.gate;
    return ({ dx, dz, x, y }) => {
      const ax = Math.abs(dx);
      const az = Math.abs(dz);
      const notch = (x + y) % 2 === 0 ? 0.4 : 0;
      const part = rickshawPart(l, dx, dz);
      if (part) {
        return {
          h: { hood: 2.9, seat: 1.5, front: 1.1 }[part] * l.k,
          from: part === "hood" ? 1.2 * l.k : 0,
          inside: true,
          peak: part === "hood" ? 0.3 : 0.06,
          stem: part === "hood" ? { slot: "frame", w: 0.7 } : undefined,
          t: 0.3,
          v: 0.7,
          wall: part === "hood" ? "hood" : part === "seat" ? "seat" : "frame",
          zone: "rickshaw",
        };
      }
      const back = dz + l.side + 0.25;
      if (ax <= g.w && back >= 0 && back < g.depth) {
        // The gate: a turret at each end, an open arch in the middle
        const turret = ax > g.w - 1.2 * l.unit;
        const arch = ax < 0.6 * l.unit;
        return {
          h: (turret ? 7 : arch ? 4.6 : 5.2 + notch) * l.k,
          from: arch ? 2.6 * l.k : 0,
          inside: true,
          peak: turret ? 0.5 : 0.05,
          t: 0.5,
          v: 0.8,
          wall: turret ? "sandDeep" : "sand",
          zone: turret ? "turret" : "gate",
        };
      }
      const d = Math.hypot(dx - l.tower.x, dz - l.tower.z);
      if (d <= l.tower.r) {
        // The tower: three stages, each drawn in, fluted all the way up
        const stage = d < l.tower.r * 0.36 ? 2 : d < l.tower.r * 0.75 ? 1 : 0;
        return {
          h: l.high * (0.5 + 0.25 * stage),
          inside: true,
          peak: stage === 2 ? 0.6 : 0.08,
          t: 0.6,
          v: 0.85,
          wall: (x + y) % 2 === 0 ? "sand" : "buff",
          zone: "tower",
        };
      }
      if (ax <= l.side && az <= l.side && ax + az <= l.cut) {
        if (
          ax > l.side - l.wall ||
          az > l.side - l.wall ||
          ax + az > l.cut - l.wall * 1.3
        ) {
          return {
            h: (1.3 + notch) * l.k,
            inside: true,
            peak: 0.05,
            t: 0.5,
            v: 0.8,
            wall: "sand",
            zone: "wall",
          };
        }
        if (Math.max(ax, az) <= l.pool || Math.min(ax, az) <= l.channel) {
          return { h: 0.16, t: 0.9, v: 0.95, zone: "water" };
        }
        const bed =
          Math.abs(ax - l.quarter) + Math.abs(az - l.quarter) <= l.bed;
        return {
          h: (bed ? 0.9 : 0.5) * l.k,
          inside: true,
          peak: bed ? 0.3 : 0.08,
          t: bed ? 0.8 : 0.4,
          v: 0.85,
          wall: "lawn",
          zone: bed ? "bed" : "lawn",
        };
      }
      return { h: 0.16, t: 0.2, v: 0.65, zone: "ground" };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const g = l.gate;
    const inner = octagon(l.side - l.wall, l.cut - l.wall * 1.3);
    const water = { dark: "waterDark", light: "waterLight" } as const;
    const channel = l.channel * 2 + 0.5;
    const run = (l.side - l.wall) * 2;
    const gateZ = -l.side - 0.25 + g.depth / 2;
    const r = l.rickshaw;
    return [
      {
        at: [0, 0],
        dark: "wallDark",
        light: "wallLight",
        outline: l.outline,
      },
      { at: [0, 0], dark: "lawnDark", light: "lawnLight", outline: inner },
      { at: [0, 0], ...water, outline: rectPoints(channel, run) },
      { at: [0, 0], ...water, outline: rectPoints(run, channel) },
      { at: [0, 0], ...water, outline: rectPoints(l.pool * 2, l.pool * 2) },
      ...[
        [1, 1],
        [1, -1],
        [-1, -1],
      ].map(
        ([sx, sz]): PixelInlay => ({
          at: [(sx as number) * l.quarter, (sz as number) * l.quarter],
          dark: "bedDark",
          light: "bedLight",
          outline: [
            [l.bed, 0],
            [0, l.bed],
            [-l.bed, 0],
            [0, -l.bed],
          ],
        }),
      ),
      // The tower from above: a ring for each stage
      ...[1, 0.75, 0.36].map(
        (f, i): PixelInlay => ({
          at: [l.tower.x, l.tower.z],
          dark: i === 1 ? "wallDark" : "towerDark",
          light: i === 1 ? "wallLight" : "towerLight",
          outline: discPoints(l.tower.r * f + 0.2, 16),
        }),
      ),
      // The gate, and the pale dome on each turret
      {
        at: [0, gateZ],
        dark: "wallDark",
        light: "wallLight",
        outline: rectPoints(g.w * 2 + 0.6, g.depth),
      },
      ...[-1, 1].map(
        (s): PixelInlay => ({
          at: [s * (g.w - 0.5 * l.unit), gateZ],
          dark: "domeDark",
          light: "domeLight",
          outline: discPoints(0.75 * l.unit, 10),
        }),
      ),
      // The rickshaw: its hood, its seat and its front wheel
      {
        at: [r.x + l.unit * 0.5 - 0.5, r.z + l.unit * 1.5 - 0.5],
        dark: "hoodDark",
        light: "hoodLight",
        outline: rectPoints(l.unit, l.unit * 3),
      },
      {
        at: [r.x + l.unit * 1.5 - 0.5, r.z + l.unit * 1.5 - 0.5],
        dark: "seatDark",
        light: "seatLight",
        outline: rectPoints(l.unit, l.unit * 3),
      },
      {
        at: [r.x + l.unit * 2.5 - 0.5, r.z + l.unit * 1.5 - 0.5],
        dark: "seatDark",
        light: "seatLight",
        outline: rectPoints(l.unit, l.unit * 0.5),
      },
    ];
  },
  eyePiece: kiosk,
  things: [
    {
      on: "dark",
      where: "inside",
      zone: "lawn",
      share: 0,
      count: (size) => size * 0.5,
      make: single(CYPRESS, "cypress", 1.3),
    },
    {
      on: "light",
      where: "inside",
      zone: "lawn",
      share: 0.5,
      make: single(BLOOM, "petal"),
    },
    {
      on: "light",
      where: "outside",
      zone: "ground",
      share: 0.3,
      make: single(DOT, "petalGold"),
    },
    {
      on: "dark",
      where: "outside",
      zone: "ground",
      share: 0.3,
      make: single(DOT, "marigold"),
    },
  ],
};

export const delhi = pixelScene(delhiSubject);
