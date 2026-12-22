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
 * London river: a clock tower beside a river seen from above, drawn with
 * the code's own modules. The tower's square roof and gold point stand at
 * the end of a long hall on the paved bank, a bridge crosses the river
 * with a red double-decker bus on it, a red phone box stands on the bank,
 * trees on the far lawn, and raindrops lie on the ground all round. At an
 * angle the tower rises over the hall with its clock face towards you,
 * the bridge stands on its piers and the bus rides it (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  brolly: number,
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    pave: 0xdc_d6_e4,
    lawn: 0xd2_ee_a6,
    riverDark: 0x1c_4a_8c,
    riverLight: 0xbc_e0_f8,
    stoneDark: 0x5e_46_1c,
    stoneLight: 0xf6_de_a4,
    stone: 0xcc_aa_66,
    slateDark: 0x26_3a_3e,
    slateLight: 0xc4_e2_dc,
    slate: 0x4e_6a_6c,
    goldDark: 0x7a_5a_06,
    goldLight: 0xff_e2_6a,
    bridgeDark: 0x3e_4a_3a,
    bridgeLight: 0xe2_ea_d4,
    bridgeWall: 0x9e_b0_92,
    pier: 0x7e_8e_76,
    busDark: 0x9a_14_14,
    busLight: 0xff_b0_a4,
    busTopDark: 0x5e_0c_0c,
    busTopLight: 0xff_e0_da,
    bus: 0xd8_1e_1e,
    leafDark: 0x2a_5e_1e,
    leafLight: 0xb4_e6_8a,
    leafWall: 0x4e_9a_3a,
    trunk: 0x5a_3a_22,
    clockRim: 0xe8_b4_1e,
    clockFace: 0xff_ff_ff,
    clockHand: 0x1e_1e_2e,
    dialDark: 0x1e_1e_2e,
    dialLight: 0xff_ff_ff,
    hat: 0x2a_2a_32,
    band: 0x6a_1e_26,
    drop: 0x5a_a2_ee,
    brolly,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  thames: palette(
    [0x10_3a_4a, 0x12_62_6e, 0x1a_80_72],
    0x0e_32_40,
    0xa8_cc_cc,
    0xd8_2a_2a,
  ),
  rain: palette(
    [0x1a_26_52, 0x26_42_7e, 0x34_5e_92],
    0x14_1e_46,
    0xb4_c0_d8,
    0xd8_2a_2a,
  ),
  brick: palette(
    [0x5e_14_32, 0x9a_2a_56, 0xb4_4a_6e],
    0x52_10_2a,
    0xe4_c0_cc,
    0xe8_a8_1e,
  ),
  park: palette(
    [0x10_3e_2e, 0x16_62_42, 0x2e_82_4a],
    0x0e_36_28,
    0xb0_cc_bc,
    0xd8_2a_2a,
  ),
  ale: palette(
    [0x5a_26_0a, 0x9a_4a_0e, 0xb2_72_18],
    0x50_20_08,
    0xe0_c8_a8,
    0x2a_6a_c8,
  ),
  dusk: palette(
    [0x4a_1e_5e, 0x7a_30_8e, 0x9a_4c_9e],
    0x40_1a_52,
    0xc8_bc_dc,
    0xe8_a8_1e,
  ),
};

/** A raindrop lying on the ground: round below, drawn to a point above. */
const DROP_POINTS: [number, number][] = [
  [0, 0.36],
  [0.17, 0.02],
  [0.2, -0.14],
  [0.12, -0.3],
  [0, -0.35],
  [-0.12, -0.3],
  [-0.2, -0.14],
  [-0.17, 0.02],
];
const DROP = flatShape(DROP_POINTS, 0.08);
const BROLLY = new THREE.ConeGeometry(0.44, 0.3, 8);
const EYE_BRIM = new THREE.CylinderGeometry(1.42, 1.42, 0.18, 14);
const EYE_BAND = new THREE.CylinderGeometry(1, 1, 0.4, 12);
const EYE_CROWN = new THREE.SphereGeometry(0.98, 10, 6).scale(1, 1.15, 1);

/** A bowler hat, filling the eye's middle. */
function eyeHat(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(EYE_BRIM, m.hat as THREE.Material, [0, 0.09, 0]),
    pixelPart(EYE_BAND, m.band as THREE.Material, [0, 0.38, 0]),
    pixelPart(EYE_CROWN, m.hat as THREE.Material, [0, 0.6, 0]),
  );
  return group;
}

const FACE_RIM = new THREE.CylinderGeometry(0.46, 0.46, 0.05, 20).rotateX(
  Math.PI / 2,
);
const FACE = new THREE.CylinderGeometry(0.38, 0.38, 0.05, 20).rotateX(
  Math.PI / 2,
);
const HAND_LONG = new THREE.BoxGeometry(0.05, 0.3, 0.03);
const HAND_SHORT = new THREE.BoxGeometry(0.06, 0.2, 0.03);
const MARK = new THREE.BoxGeometry(0.05, 0.07, 0.03);

/** The clock's face, drawn upright: a gold rim, four marks and two hands. */
function clockFace(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  const hand = m.clockHand as THREE.Material;
  const long = pixelPart(HAND_LONG, hand, [0, 0.14, 0.05]);
  const short = pixelPart(HAND_SHORT, hand, [0.07, 0.05, 0.05]);
  short.rotation.z = -0.95;
  group.add(
    pixelPart(FACE_RIM, m.clockRim as THREE.Material),
    pixelPart(FACE, m.clockFace as THREE.Material, [0, 0, 0.02]),
    long,
    short,
  );
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const mark = pixelPart(MARK, hand, [
      Math.sin(a) * 0.31,
      Math.cos(a) * 0.31,
      0.05,
    ]);
    mark.rotation.z = -a;
    group.add(mark);
  }
  return group;
}

const single =
  (geometry: THREE.BufferGeometry, slot: string, y: number, spin = true) =>
  (m: PixelMaterials, rand: () => number) => {
    const mesh = pixelPart(geometry, m[slot] as THREE.Material, [0, y, 0]);
    mesh.rotation.y = spin ? rand() * Math.PI * 2 : (rand() - 0.5) * 0.8;
    return mesh;
  };

type Box = { x0: number; x1: number; z0: number; z1: number };
const inBox = (b: Box, dx: number, dz: number) =>
  dx >= b.x0 - 0.01 &&
  dx <= b.x1 + 0.01 &&
  dz >= b.z0 - 0.01 &&
  dz <= b.z1 + 0.01;
const boxInlay = (b: Box, inset = 0) => ({
  at: [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2] as const,
  outline: rectPoints(b.x1 - b.x0 + 1 - 2 * inset, b.z1 - b.z0 + 1 - 2 * inset),
});

/** The clock face's size at an angle, in modules. */
const faceSize = (size: number) => 3.6 * (size / 29);

/**
 * The riverside for a code's size, in whole modules from the subject's
 * middle (x right, z towards you). The middle is the tower's near corner,
 * where the clock face stands.
 */
function layout(size: number) {
  const u = size / 29;
  const c = (n: number) => Math.round(n * u);
  const step = Math.max(1, c(1));
  // The tower is five modules a side, so its roof and its four clock
  // faces show from above; the hall beside it is lower and narrower
  const wide = Math.max(5, c(5));
  const deep = Math.max(3, c(3));
  const tower = { x0: -wide + 1, x1: 0, z0: -wide + 1, z1: 0 };
  const hall = { x0: tower.x0 - c(4), x1: tower.x0 - 1, z0: -deep + 1, z1: 0 };
  const river = { z0: c(2), z1: c(6) };
  const lanes = Math.max(4, c(4));
  const bridge = {
    x0: c(2),
    x1: c(2) + lanes - 1,
    z0: river.z0 - step,
    z1: river.z1 + step,
  };
  const bus = {
    x0: bridge.x0 + step,
    x1: bridge.x1 - step,
    z0: river.z0,
    z1: river.z0 + Math.max(4, c(4)) - 1,
  };
  const box = {
    x0: c(7),
    x1: c(7) + step - 1,
    z0: -c(2),
    z1: -c(2) + step - 1,
  };
  return {
    u,
    k: u ** 0.8,
    step,
    size,
    tower,
    hall,
    river,
    bridge,
    bus,
    box,
    // The round picture: its middle and how far it reaches
    cx: c(1),
    cz: c(2),
    round: 9.6 * u,
    shaft: size * 0.42,
    deck: 1.7 * u ** 0.8,
    crown: 1.6 * u,
    treeTop: size * 0.12,
    trees: [
      [-c(4), c(9)],
      [c(0), c(10)],
      [-c(7), c(6) + 1.4 * u],
    ] as [number, number][],
  };
}

/** The part of the round picture between two rows, as an outline. */
function bandPoints(
  l: ReturnType<typeof layout>,
  from: number,
  to: number,
): [number, number][] {
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  for (let i = 0; i <= 16; i++) {
    const z = from + ((to - from) * i) / 16;
    const reach = Math.sqrt(Math.max(0, l.round ** 2 - (z - l.cz) ** 2));
    left.push([l.cx - reach, -z]);
    right.unshift([l.cx + reach, -z]);
  }
  return [...left, ...right];
}

export const londonSubject: PixelSubject = {
  id: "london",
  palettes: PALETTES,
  lift: 1,
  side: 0.8,
  motif: DROP_POINTS,
  slots: {
    pave: "pale",
    lawn: "pale",
    riverDark: "bright",
    riverLight: "pale",
    stoneDark: "bright",
    stoneLight: "pale",
    stone: "free",
    slateDark: "base",
    slateLight: "pale",
    slate: "free",
    goldDark: "bright",
    goldLight: "pale",
    bridgeDark: "base",
    bridgeLight: "pale",
    bridgeWall: "free",
    pier: "free",
    busDark: "bright",
    busLight: "pale",
    busTopDark: "base",
    busTopLight: "pale",
    bus: "free",
    leafDark: "bright",
    leafLight: "pale",
    leafWall: "free",
    trunk: "free",
    clockRim: "light",
    clockFace: "pale",
    clockHand: "light",
    dialDark: "base",
    dialLight: "pale",
    hat: "base",
    band: "base",
    drop: "light",
    brolly: "dark",
  },
  plan: (size) => {
    const l = layout(size);
    const face = faceSize(size);
    return ({ dx, dz }) => {
      if (inBox(l.tower, dx, dz)) {
        // The clock tower: a square shaft under a steep roof and a point
        if (Math.abs(dx) < 0.5 && Math.abs(dz) < 0.5) {
          // Its near corner stops short, and the clock face stands on it
          return {
            h: l.shaft - face,
            inside: true,
            peak: 0.05,
            t: 0.4,
            wall: "stone",
            zone: "tower",
          };
        }
        const ring = Math.min(
          dx - l.tower.x0,
          l.tower.x1 - dx,
          dz - l.tower.z0,
          l.tower.z1 - dz,
        );
        const corner =
          (dx === l.tower.x0 || dx === l.tower.x1) &&
          (dz === l.tower.z0 || dz === l.tower.z1);
        return {
          h: l.shaft + (ring > 0 ? 1.2 + 2.6 * ring : corner ? 1.3 : 0.5) * l.u,
          inside: true,
          peak: ring > 0 ? 1.4 : 0.6,
          t: 0.4,
          v: 0.8,
          wall: ring > 0 ? "slate" : "stone",
          zone: "tower",
        };
      }
      if (inBox(l.hall, dx, dz)) {
        // The long hall: a ridge roof between two rows of pinnacles
        const edge = dz === l.hall.z0 || dz === l.hall.z1;
        const spike = edge && (dx - l.hall.x0) % (2 * l.step) === 0;
        return {
          h: size * 0.13 + (edge ? (spike ? 1.4 : 0) : 1.2) * l.u,
          inside: true,
          peak: edge ? (spike ? 0.8 : 0.1) : 0.7,
          t: 0.4,
          v: 0.8,
          wall: edge ? "stone" : "slate",
          zone: "hall",
        };
      }
      if (inBox(l.bus, dx, dz)) {
        return {
          h: l.deck + 2.7 * l.k,
          from: l.deck - 0.6,
          inside: true,
          peak: 0.08,
          stem: { slot: "pier", w: 0.8 },
          t: 0.5,
          wall: "bus",
          zone: "bus",
        };
      }
      if (inBox(l.bridge, dx, dz)) {
        const rail = dx === l.bridge.x0 || dx === l.bridge.x1;
        return {
          h: l.deck + (rail ? 0.5 : 0),
          from: l.deck - 0.6,
          inside: true,
          peak: 0.05,
          stem:
            (dz - l.bridge.z0) % (2 * l.step) === 0
              ? { slot: "pier", w: 0.8 }
              : undefined,
          t: 0.3,
          v: 0.75,
          wall: "bridgeWall",
          zone: "bridge",
        };
      }
      if (inBox(l.box, dx, dz)) {
        return {
          h: 2.5 * l.k,
          inside: true,
          peak: 0.3,
          t: 0.5,
          wall: "bus",
          zone: "box",
        };
      }
      for (const [tx, tz] of l.trees) {
        const d = Math.hypot(dx - tx, dz - tz);
        if (d <= l.crown) {
          const h = l.treeTop * (1 - 0.3 * (d / l.crown) ** 1.5);
          return {
            h,
            from: h - 1.3,
            inside: true,
            peak: 0.35,
            stem: d < 0.8 ? { slot: "trunk", w: 0.6 } : undefined,
            t: 0.8,
            v: 0.9,
            wall: "leafWall",
            zone: "tree",
          };
        }
      }
      if (Math.hypot(dx - l.cx, dz - l.cz) <= l.round) {
        if (dz >= l.river.z0 && dz <= l.river.z1) {
          const ripple = 0.5 + 0.5 * Math.sin(dx * 1.3 + dz * 0.7);
          return {
            h: 0.12 + 0.1 * ripple,
            t: 0.6 + 0.3 * ripple,
            v: 0.8,
            zone: "river",
          };
        }
        return {
          h: 0.3,
          t: 0.5,
          v: 0.8,
          zone: dz < l.river.z0 ? "bank" : "lawn",
        };
      }
      return { h: 0.16, t: 0.1, v: 0.6, zone: "deep" };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const { tower, hall } = l;
    const wide = tower.x1 - tower.x0 + 1;
    return [
      {
        at: [0, 0],
        light: "pave",
        outline: bandPoints(l, l.cz - l.round, l.river.z0 - 0.5),
      },
      {
        at: [0, 0],
        light: "lawn",
        outline: bandPoints(l, l.river.z1 + 0.5, l.cz + l.round),
      },
      {
        at: [0, 0],
        dark: "riverDark",
        light: "riverLight",
        outline: bandPoints(l, l.river.z0 - 0.5, l.river.z1 + 0.5),
      },
      // The hall: stone walls under a slate ridge
      { ...boxInlay(hall), dark: "stoneDark", light: "stoneLight" },
      {
        at: boxInlay(hall).at,
        dark: "slateDark",
        light: "slateLight",
        outline: rectPoints(hall.x1 - hall.x0 + 1, hall.z1 - hall.z0 - 1),
      },
      // The tower: stone, its slate roof and the gold point
      { ...boxInlay(tower), dark: "stoneDark", light: "stoneLight" },
      {
        ...boxInlay(tower, wide * 0.17),
        dark: "slateDark",
        light: "slateLight",
      },
      // The roof's four hips, corner to corner, and the gold point
      ...[1, -1].map(
        (turn): PixelInlay => ({
          at: boxInlay(tower).at,
          dark: "goldDark",
          light: "goldLight",
          outline: [
            [-wide * 0.33 - 0.14, turn * (-wide * 0.33 + 0.14)],
            [-wide * 0.33 + 0.14, turn * (-wide * 0.33 - 0.14)],
            [wide * 0.33 + 0.14, turn * (wide * 0.33 - 0.14)],
            [wide * 0.33 - 0.14, turn * (wide * 0.33 + 0.14)],
          ],
        }),
      ),
      {
        at: boxInlay(tower).at,
        dark: "goldDark",
        light: "goldLight",
        outline: starPoints(4, wide * 0.22, wide * 0.08),
      },
      // A clock face in the middle of each side
      ...(
        [
          [0, 1],
          [0, -1],
          [1, 0],
          [-1, 0],
        ] as const
      ).flatMap(([sx, sz]): PixelInlay[] => {
        const at = [
          boxInlay(tower).at[0] + sx * (wide - 1) * 0.5,
          boxInlay(tower).at[1] + sz * (wide - 1) * 0.5,
        ] as const;
        return [
          {
            at,
            dark: "goldDark",
            light: "goldLight",
            outline: discPoints(0.14 * wide, 16),
          },
          {
            at,
            dark: "dialDark",
            light: "dialLight",
            outline: discPoints(0.095 * wide, 14),
          },
        ];
      }),
      // The bridge and the bus on it
      { ...boxInlay(l.bridge), dark: "bridgeDark", light: "bridgeLight" },
      { ...boxInlay(l.bus), dark: "busDark", light: "busLight" },
      {
        ...boxInlay(l.bus, 0.3 * l.step),
        dark: "busTopDark",
        light: "busTopLight",
      },
      { ...boxInlay(l.box), dark: "busDark", light: "busLight" },
      {
        ...boxInlay(l.box, 0.22 * l.step),
        dark: "busTopDark",
        light: "busTopLight",
      },
      ...l.trees.map(
        ([x, z]): PixelInlay => ({
          at: [x, z],
          dark: "leafDark",
          light: "leafLight",
          outline: starPoints(8, l.crown * 1.05, l.crown * 0.84),
        }),
      ),
    ];
  },
  eyePiece: eyeHat,
  topper: {
    slot: "clockRim",
    size: faceSize,
    make: clockFace,
  },
  things: [
    {
      on: "light",
      where: "outside",
      share: 1,
      make: single(DROP, "drop", 0.03, false),
    },
    {
      on: "dark",
      where: "outside",
      zone: "bank",
      share: 0.7,
      rise: { by: (size) => 0.9 * (size / 29) ** 0.8, slot: "pier" },
      make: single(BROLLY, "brolly", 0.15),
    },
    {
      on: "dark",
      where: "outside",
      zone: "lawn",
      share: 0.7,
      rise: { by: (size) => 0.9 * (size / 29) ** 0.8, slot: "pier" },
      make: single(BROLLY, "brolly", 0.15),
    },
  ],
};

export const london = pixelScene(londonSubject);
