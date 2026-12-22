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
 * Bengaluru garden: a formal garden seen from above, drawn with the code's
 * own modules. Every dark module is a tile in one family (rain-tree greens
 * by default) and the light modules inside the round lawn are pale grass.
 * A glasshouse lies across the middle (a long nave, a short transept and a
 * dome where they cross, ribbed in white), four beds of flowers curve round
 * it inside a ring path, and flowering trees stand in the park outside. At
 * an angle the glasshouse is a hall of glass under pitched roofs and a
 * dome, the beds are low brick planters and the trees stand on their trunks
 * (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  bloom: [number, number],
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    lawn: 0xd2_f0_b8,
    path: 0xf2_dc_a8,
    pathDark: 0x6a_4a_1c,
    glassDark: 0x1c_62_78,
    glassLight: 0x98_d8_ec,
    domeDark: 0x24_70_86,
    domeLight: 0xd0_f0_f8,
    rib: 0xff_ff_ff,
    ribDark: 0x2e_4e_5a,
    glassWall: 0xe4_f2_f4,
    bedWall: 0xb8_5a_32,
    pinkDark: 0xa0_1e_5a,
    pinkLight: 0xff_c0_dc,
    goldDark: 0x9a_62_08,
    goldLight: 0xff_e8_8a,
    violetDark: 0x5a_2a_9a,
    violetLight: 0xdc_c8_fa,
    redDark: 0xa8_22_1c,
    redLight: 0xff_c4_b4,
    flowerPink: 0xf0_5a_9a,
    flowerGold: 0xf2_b0_1e,
    flowerRed: 0xd8_2a_2a,
    flowerViolet: 0x7a_3a_d0,
    daisy: 0xff_fa_f0,
    trunk: 0x6a_42_22,
    shrub: 0x1e_5a_26,
    gulmoharSide: 0xe8_4a_1e,
    gulmoharTop: 0xa8_2a_12,
    jacarandaSide: 0x8a_62_e0,
    jacarandaTop: 0x5a_36_a8,
    tabebuiaSide: 0xf0_7a_b0,
    tabebuiaTop: 0xa8_2a_66,
    planter: 0x7a_3a_1e,
    bloomSide: bloom[0],
    bloomTop: bloom[1],
  },
});

const PALETTES: Record<string, PixelPalette> = {
  raintree: palette(
    [0x14_3e_22, 0x1e_62_2e, 0x3e_7e_2a],
    0x10_36_1c,
    0xb4_cc_ac,
    [0xe8_4a_1e, 0x8a_22_10],
  ),
  gulmohar: palette(
    [0x5a_16_10, 0xa0_2a_16, 0xb8_4e_1c],
    0x50_12_0e,
    0xe0_c0_b0,
    [0xf2_b0_1e, 0x7a_52_08],
  ),
  jacaranda: palette(
    [0x2e_1e_62, 0x52_32_96, 0x76_4a_a8],
    0x28_18_56,
    0xc8_bc_e0,
    [0x8a_62_e0, 0x4a_2a_8a],
  ),
  tabebuia: palette(
    [0x5a_12_3a, 0x96_22_5e, 0xb0_3e_76],
    0x50_10_32,
    0xe4_c0_d0,
    [0xf0_7a_b0, 0x8a_1e_52],
  ),
  lake: palette(
    [0x10_3a_4e, 0x12_60_72, 0x1a_7e_76],
    0x0e_32_42,
    0xa8_c8_cc,
    [0xf0_7a_b0, 0x8a_1e_52],
  ),
  dusk: palette(
    [0x1a_22_5a, 0x26_3e_8e, 0x2e_5e_9e],
    0x14_1a_4a,
    0xb4_bc_dc,
    [0xf2_b0_1e, 0x7a_52_08],
  ),
};

/** The beds' colours, clockwise from the far right quarter. */
const BEDS = [
  ["pinkDark", "pinkLight", "goldDark", "goldLight"],
  ["violetDark", "violetLight", "pinkDark", "pinkLight"],
  ["goldDark", "goldLight", "redDark", "redLight"],
  ["redDark", "redLight", "violetDark", "violetLight"],
] as const;

const BLOSSOM = flatShape(starPoints(5, 0.4, 0.2), 0.12);
const DAISY = flatShape(starPoints(6, 0.3, 0.14), 0.08);
const BUD = new THREE.IcosahedronGeometry(0.2, 0);
const SHRUB = new THREE.ConeGeometry(0.4, 0.9, 6);
const TRUNK = new THREE.CylinderGeometry(0.16, 0.22, 1, 6);
const CROWN_SIDE = new THREE.CylinderGeometry(1, 1, 1, 9, 1, true);
const CROWN_TOP = new THREE.CylinderGeometry(1.01, 1.01, 0.08, 9);
const PLANTER = new THREE.CylinderGeometry(1.4, 1.4, 0.5, 10);

/**
 * A tree: a crown in two straight-sided tiers on a trunk, so only the
 * tiers' caps show from above. `r` is the crown's radius, `tall` the trunk.
 */
function tree(
  m: PixelMaterials,
  side: string,
  top: string,
  r: number,
  tall: number,
): THREE.Group {
  const group = new THREE.Group();
  const trunk = pixelPart(TRUNK, m.trunk as THREE.Material, [0, tall / 2, 0]);
  trunk.scale.set(r, tall, r);
  group.add(trunk);
  let y = tall;
  for (const [wide, deep] of [
    [r * 0.94, r * 0.95],
    [r * 0.62, r * 0.6],
  ] as const) {
    const tier = pixelPart(CROWN_SIDE, m[side] as THREE.Material, [
      0,
      y + deep / 2,
      0,
    ]);
    tier.scale.set(wide, deep, wide);
    const cap = pixelPart(CROWN_TOP, m[top] as THREE.Material, [
      0,
      y + deep + 0.04,
      0,
    ]);
    cap.scale.set(wide, 1, wide);
    group.add(tier, cap);
    y += deep;
  }
  return group;
}

/** A flowering tree in a round planter, filling the eye's middle. */
function eyeTree(m: PixelMaterials): THREE.Object3D {
  const group = tree(m, "bloomSide", "bloomTop", 1.45, 1.9);
  group.add(pixelPart(PLANTER, m.planter as THREE.Material, [0, 0.25, 0]));
  return group;
}

const flower = (slot: string) => (m: PixelMaterials, rand: () => number) => {
  const mesh = pixelPart(BLOSSOM, m[slot] as THREE.Material, [0, 0.07, 0]);
  mesh.rotation.y = rand() * Math.PI * 2;
  return mesh;
};

const streetTree =
  (side: string, top: string) => (m: PixelMaterials, _r: () => number) =>
    tree(m, side, top, 0.98, 1.5);

/** A part of a ring between two angles (radians, anticlockwise from the right). */
function sector(
  inner: number,
  outer: number,
  from: number,
  to: number,
): [number, number][] {
  const points: [number, number][] = [];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const a = from + ((to - from) * i) / steps;
    points.push([Math.cos(a) * outer, Math.sin(a) * outer]);
  }
  for (let i = steps; i >= 0; i--) {
    const a = from + ((to - from) * i) / steps;
    points.push([Math.cos(a) * inner, Math.sin(a) * inner]);
  }
  return points;
}

/** The glasshouse, the beds and the paths for a code's size. */
function layout(size: number) {
  const half = size / 2;
  return {
    half,
    k: (size / 29) ** 0.8,
    naveLong: half * 0.5,
    naveWide: half * 0.16,
    crossLong: half * 0.34,
    dome: half * 0.25,
    bedIn: half * 0.3,
    bedMid: half * 0.39,
    bedOut: half * 0.47,
    ringIn: half * 0.55,
    ringOut: half * 0.62,
    lawn: half * 0.72,
  };
}

const BED_FROM = (22 * Math.PI) / 180;
const BED_TO = (68 * Math.PI) / 180;

export const bengaluruSubject: PixelSubject = {
  id: "bengaluru",
  palettes: PALETTES,
  lift: 1,
  side: 0.8,
  motif: [
    [0, 0.3],
    [0.2, 0],
    [0, -0.3],
    [-0.2, 0],
  ],
  slots: {
    lawn: "pale",
    path: "pale",
    pathDark: "bright",
    glassDark: "bright",
    glassLight: "pale",
    domeDark: "bright",
    domeLight: "pale",
    rib: "pale",
    ribDark: "base",
    glassWall: "free",
    bedWall: "free",
    pinkDark: "bright",
    pinkLight: "pale",
    goldDark: "bright",
    goldLight: "pale",
    violetDark: "bright",
    violetLight: "pale",
    redDark: "bright",
    redLight: "pale",
    flowerPink: "light",
    flowerGold: "light",
    flowerRed: "dark",
    flowerViolet: "dark",
    daisy: "light",
    trunk: "free",
    shrub: "base",
    gulmoharSide: "free",
    gulmoharTop: "bright",
    jacarandaSide: "free",
    jacarandaTop: "bright",
    tabebuiaSide: "free",
    tabebuiaTop: "bright",
    planter: "base",
    bloomSide: "free",
    bloomTop: "base",
  },
  plan: (size) => {
    const l = layout(size);
    return ({ dx, dz, r }) => {
      const ax = Math.abs(dx);
      const az = Math.abs(dz);
      if (r <= l.dome) {
        // The dome over the crossing
        return {
          h: (3.2 + 3 * Math.sqrt(1 - (r / l.dome) ** 2)) * l.k,
          inside: true,
          peak: 0.3,
          t: 0.6,
          v: 0.8,
          wall: "glassWall",
          zone: "house",
        };
      }
      const inNave = ax <= l.naveLong && az <= l.naveWide;
      const inCross = az <= l.crossLong && ax <= l.naveWide;
      if (inNave || inCross) {
        // The nave and the transept: glass walls under a pitched roof
        const off = (inNave ? az : ax) / l.naveWide;
        return {
          h: (1.7 + 2 * (1 - off)) * l.k,
          inside: true,
          peak: 0.45,
          t: 0.5,
          v: 0.8,
          wall: "glassWall",
          zone: "house",
        };
      }
      const turn = Math.abs(Math.atan2(az, ax));
      if (r >= l.bedIn && r <= l.bedOut && turn >= BED_FROM && turn <= BED_TO) {
        // A bed of flowers: a low brick planter
        return {
          h: (r > l.bedMid ? 0.5 : 0.75) * l.k,
          inside: true,
          peak: 0.12,
          t: 0.5,
          v: 0.85,
          wall: "bedWall",
          zone: "bed",
        };
      }
      if (r >= l.ringIn && r <= l.ringOut) {
        return { h: 0.1, t: 0.3, v: 0.7, zone: "path" };
      }
      if (r < l.lawn) {
        // The lawn, mown in rings
        const band = Math.floor((r / l.lawn) * 6) % 2;
        return {
          h: 0.16,
          t: 0.75,
          v: band === 0 ? 0.95 : 0.82,
          zone: "lawn",
        };
      }
      // The park outside: deepest
      return { h: 0.22, t: 0.1, v: 0.6, zone: "park" };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const beds: PixelInlay[] = [];
    for (let q = 0; q < 4; q++) {
      const [d0, l0, d1, l1] = BEDS[q] as (typeof BEDS)[number];
      const base = (q * Math.PI) / 2;
      const from = q % 2 === 0 ? base + BED_FROM : base + Math.PI / 2 - BED_TO;
      const to = q % 2 === 0 ? base + BED_TO : base + Math.PI / 2 - BED_FROM;
      beds.push(
        {
          at: [0, 0],
          dark: d0,
          light: l0,
          outline: sector(l.bedMid, l.bedOut, from, to),
        },
        {
          at: [0, 0],
          dark: d1,
          light: l1,
          outline: sector(l.bedIn, l.bedMid, from, to),
        },
      );
    }
    const line = Math.max(0.16, size * 0.006);
    const ribs: PixelInlay[] = [];
    const bays = Math.max(3, Math.round(l.naveLong / 1.6));
    for (let i = 1; i <= bays; i++) {
      const x = (i / bays) * l.naveLong;
      for (const sx of [-x, x]) {
        ribs.push({
          at: [sx, 0],
          dark: "ribDark",
          light: "rib",
          outline: rectPoints(line, l.naveWide * 2),
        });
      }
    }
    return [
      { at: [0, 0], light: "lawn", outline: discPoints(l.lawn, 48) },
      {
        at: [0, 0],
        dark: "pathDark",
        light: "path",
        outline: discPoints(l.ringOut, 48),
        hole: discPoints(l.ringIn, 48),
      },
      // The walk from the ring to the transept's doors
      ...[-1, 1].map(
        (s): PixelInlay => ({
          at: [0, (s * (l.crossLong + l.ringIn)) / 2],
          dark: "pathDark",
          light: "path",
          outline: rectPoints(l.naveWide * 0.7, l.ringIn - l.crossLong),
        }),
      ),
      ...beds,
      // The glasshouse: nave, transept, their ridges and ribs
      {
        at: [0, 0],
        dark: "glassDark",
        light: "glassLight",
        outline: rectPoints(l.naveLong * 2, l.naveWide * 2),
      },
      {
        at: [0, 0],
        dark: "glassDark",
        light: "glassLight",
        outline: rectPoints(l.naveWide * 2, l.crossLong * 2),
      },
      ...ribs,
      {
        at: [0, 0],
        dark: "ribDark",
        light: "rib",
        outline: rectPoints(l.naveLong * 2, line),
      },
      {
        at: [0, 0],
        dark: "ribDark",
        light: "rib",
        outline: rectPoints(line, l.crossLong * 2),
      },
      // The dome and its eight ribs
      {
        at: [0, 0],
        dark: "domeDark",
        light: "domeLight",
        outline: discPoints(l.dome, 8),
      },
      ...[0, 1, 2, 3].map((i): PixelInlay => {
        const a = (i * Math.PI) / 4;
        const c = Math.cos(a) * l.dome * 0.96;
        const s = Math.sin(a) * l.dome * 0.96;
        const nx = (-Math.sin(a) * line) / 2;
        const ny = (Math.cos(a) * line) / 2;
        return {
          at: [0, 0],
          dark: "ribDark",
          light: "rib",
          outline: [
            [c + nx, s + ny],
            [-c + nx, -s + ny],
            [-c - nx, -s - ny],
            [c - nx, s - ny],
          ],
        };
      }),
      {
        at: [0, 0],
        dark: "ribDark",
        light: "rib",
        outline: discPoints(l.dome, 8),
        hole: discPoints(l.dome - line, 8),
      },
    ];
  },
  eyePiece: eyeTree,
  things: [
    {
      on: "dark",
      where: "outside",
      zone: "park",
      share: 0,
      span: 2,
      count: (size) => size * 0.07,
      make: streetTree("gulmoharSide", "gulmoharTop"),
    },
    {
      on: "dark",
      where: "outside",
      zone: "park",
      share: 0,
      span: 2,
      count: (size) => size * 0.07,
      make: streetTree("jacarandaSide", "jacarandaTop"),
    },
    {
      on: "dark",
      where: "outside",
      zone: "park",
      share: 0,
      span: 2,
      count: (size) => size * 0.07,
      make: streetTree("tabebuiaSide", "tabebuiaTop"),
    },
    {
      on: "dark",
      where: "outside",
      zone: "park",
      share: 0,
      count: (size) => size * 0.5,
      make: (m) => pixelPart(SHRUB, m.shrub as THREE.Material, [0, 0.45, 0]),
    },
    {
      on: "light",
      where: "inside",
      zone: "bed",
      share: 1,
      make: flower("flowerPink"),
    },
    {
      on: "light",
      where: "inside",
      zone: "bed",
      share: 1,
      make: flower("flowerGold"),
    },
    {
      on: "dark",
      where: "inside",
      zone: "bed",
      share: 0.9,
      make: flower("flowerRed"),
    },
    {
      on: "dark",
      where: "inside",
      zone: "bed",
      share: 0.9,
      make: flower("flowerViolet"),
    },
    {
      on: "light",
      where: "outside",
      zone: "lawn",
      share: 0.3,
      make: (m, rand) => {
        const mesh = pixelPart(DAISY, m.daisy as THREE.Material, [0, 0.07, 0]);
        mesh.rotation.y = rand() * Math.PI * 2;
        return mesh;
      },
    },
    {
      on: "dark",
      where: "outside",
      zone: "lawn",
      share: 0.2,
      make: (m) => pixelPart(BUD, m.flowerRed as THREE.Material, [0, 0.2, 0]),
    },
  ],
};

export const bengaluru = pixelScene(bengaluruSubject);
