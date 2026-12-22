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
 * Paris garden: an iron lattice tower seen from above as its plan, drawn
 * with the code's own modules. Four legs run in from the corners of a
 * square to two nested platforms and the spire's point, on a round formal
 * garden of four lawns between crossing gravel walks. Plane trees in
 * autumn gold ring the lawns and a café table with a checked cloth and two
 * chairs stands by the near walk. At an angle the tower rises on its four
 * legs, flaring to the ground, the trees stand on their trunks and the
 * table on its post (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  flowers: [number, number],
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    lawnDark: 0x2a_5a_1c,
    lawnLight: 0xd6_ee_a6,
    lawnWall: 0x6a_9a_3a,
    ironDark: 0x8a_4a_14,
    ironLight: 0xf6_cf_9a,
    iron: 0xb4_7a_3c,
    ironDeep: 0x8e_5a_28,
    ironBand: 0x5e_3c_20,
    deckDark: 0x2e_20_18,
    deckLight: 0xff_ec_cc,
    leafDark: 0x7a_52_06,
    leafLight: 0xff_dc_72,
    leafWall: 0xe8_a8_1e,
    trunk: 0x6a_4a_32,
    clothDark: 0x9a_1e_2a,
    clothLight: 0xff_ff_ff,
    chairDark: 0x1e_4a_5a,
    chairLight: 0xb8_e0_ea,
    post: 0x3a_3a_42,
    planter: 0x5a_3a_22,
    ball: 0x1e_5a_2a,
    topiary: 0x2a_6a_2a,
    rose: flowers[0],
    tulip: flowers[1],
  },
});

const PALETTES: Record<string, PixelPalette> = {
  slate: palette(
    [0x1a_26_52, 0x26_42_7e, 0x34_5e_92],
    0x14_1e_46,
    0xb4_c0_d8,
    [0xf2_5a_8a, 0xff_c8_3a],
  ),
  garden: palette(
    [0x10_3e_2e, 0x16_62_42, 0x2e_82_4a],
    0x0e_36_28,
    0xb0_cc_bc,
    [0xf2_5a_8a, 0xff_c8_3a],
  ),
  bordeaux: palette(
    [0x5e_14_32, 0x9a_2a_56, 0xb4_4a_6e],
    0x52_10_2a,
    0xe4_c0_cc,
    [0xff_ff_ff, 0xff_c8_3a],
  ),
  bronze: palette(
    [0x5a_26_0a, 0x9a_4a_0e, 0xb2_72_18],
    0x50_20_08,
    0xe0_c8_a8,
    [0xf2_5a_8a, 0xff_ff_ff],
  ),
  plum: palette(
    [0x4a_1e_5e, 0x7a_30_8e, 0x9a_4c_9e],
    0x40_1a_52,
    0xc8_bc_dc,
    [0xf2_5a_8a, 0xff_c8_3a],
  ),
  teal: palette(
    [0x10_3a_4a, 0x12_62_6e, 0x1a_80_72],
    0x0e_32_40,
    0xa8_cc_cc,
    [0xf2_5a_8a, 0xff_c8_3a],
  ),
};

const FLOWER = flatShape(starPoints(5, 0.32, 0.15), 0.12);
const CONE = new THREE.ConeGeometry(0.3, 0.9, 6);
const EYE_BOX = new THREE.BoxGeometry(2.5, 0.9, 2.5);
const EYE_BALL = new THREE.IcosahedronGeometry(1.2, 1);
const EYE_STEM = new THREE.CylinderGeometry(0.2, 0.2, 0.6, 6);

/** A clipped ball of box in its planter, filling the eye's middle. */
function eyeTopiary(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(EYE_BOX, m.planter as THREE.Material, [0, 0.45, 0]),
    pixelPart(EYE_STEM, m.planter as THREE.Material, [0, 1.2, 0]),
    pixelPart(EYE_BALL, m.ball as THREE.Material, [0, 2.4, 0]),
  );
  return group;
}

const single =
  (geometry: THREE.BufferGeometry, slot: string, y: number) =>
  (m: PixelMaterials, rand: () => number) => {
    const mesh = pixelPart(geometry, m[slot] as THREE.Material, [0, y, 0]);
    mesh.rotation.y = rand() * Math.PI * 2;
    return mesh;
  };

/** The garden for a code's size (x right, z towards you). */
function layout(size: number) {
  const half = size / 2;
  const round = half * 0.72;
  const walk = Math.max(1, half * 0.075);
  const base = Math.max(6.5, half * 0.45);
  // The first platform, the body over it and the spire's foot, each a square
  const deck = Math.floor(base * 0.5 + 0.01);
  const body = Math.floor(base * 0.36 + 0.01);
  const top = Math.max(1, Math.floor(base * 0.2 + 0.01));
  const leg = Math.max(0.8, half * 0.06);
  const crown = half * 0.105;
  const ring = half * 0.56;
  const spots = [22.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5].map(
    (degrees): [number, number] => {
      const a = (degrees * Math.PI) / 180;
      return [Math.cos(a) * ring, Math.sin(a) * ring];
    },
  );
  const a = (67.5 * Math.PI) / 180;
  return {
    half,
    k: (size / 29) ** 0.8,
    round,
    walk,
    base,
    deck,
    top,
    body,
    leg,
    crown,
    height: size * 0.62,
    trees: spots,
    treeTop: size * 0.13,
    table: [Math.cos(a) * ring, Math.sin(a) * ring] as [number, number],
    cloth: Math.max(1.2, half * 0.085),
    chair: Math.max(0.55, half * 0.04),
  };
}

/** One lawn: a quarter of the round garden, between two walks. */
function lawnPoints(
  round: number,
  walk: number,
  sx: number,
  sy: number,
): [number, number][] {
  const from = Math.asin(walk / round);
  const points: [number, number][] = [[walk * sx, walk * sy]];
  for (let i = 0; i <= 12; i++) {
    const a = from + ((Math.PI / 2 - 2 * from) * i) / 12;
    points.push([Math.cos(a) * round * sx, Math.sin(a) * round * sy]);
  }
  return points;
}

/** One leg from above: a bar along the diagonal from the deck to its foot. */
function legPoints(
  l: ReturnType<typeof layout>,
  sx: number,
  sy: number,
): [number, number][] {
  const a = l.deck + 0.1;
  const b = l.base + 0.5;
  const w = l.leg;
  return [
    [(a + w) * sx, (a - w) * sy],
    [b * sx, (b - 2 * w) * sy],
    [b * sx, b * sy],
    [(b - 2 * w) * sx, b * sy],
    [(a - w) * sx, (a + w) * sy],
  ];
}

const CORNERS: [number, number][] = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

export const parisSubject: PixelSubject = {
  id: "paris",
  palettes: PALETTES,
  lift: 1,
  side: 0.8,
  motif: starPoints(4, 0.3, 0.12),
  slots: {
    lawnDark: "bright",
    lawnLight: "pale",
    lawnWall: "free",
    ironDark: "bright",
    ironLight: "pale",
    iron: "free",
    ironDeep: "free",
    ironBand: "free",
    deckDark: "base",
    deckLight: "pale",
    leafDark: "bright",
    leafLight: "pale",
    leafWall: "free",
    trunk: "free",
    clothDark: "bright",
    clothLight: "pale",
    chairDark: "bright",
    chairLight: "pale",
    post: "free",
    planter: "base",
    ball: "base",
    topiary: "dark",
    rose: "light",
    tulip: "light",
  },
  plan: (size) => {
    const l = layout(size);
    return ({ dx, dz, r, x, y }) => {
      const ax = Math.abs(dx);
      const az = Math.abs(dz);
      const m = Math.max(ax, az);
      const onLeg =
        m <= l.base + 0.01 &&
        m > l.deck &&
        Math.abs(ax - az) <= Math.max(1, l.leg * 1.3);
      if (m <= l.deck || onLeg) {
        // The tower: four legs flare to the ground and carry the first
        // platform; over it they run on, drawing together, to the second,
        // and the spire stands on that. Between the legs it stays open
        const first = 0.5 + l.height * 0.33;
        const second = 0.5 + l.height * 0.58;
        const diagonal = Math.abs(ax - az) <= Math.max(1, l.leg * 1.3);
        const lattice = (x + y) % 2 === 0 ? "iron" : "ironDeep";
        if (onLeg) {
          const f = (l.base - m) / Math.max(1, l.base - l.deck - 1);
          return {
            h: 1.6 * l.k + (first + 0.1 - 1.6 * l.k) * Math.min(1, f) ** 0.85,
            inside: true,
            peak: 0.12,
            t: 0.4,
            v: 0.8,
            wall: lattice,
            zone: "tower",
          };
        }
        if (m > l.top) {
          // The first platform, and the legs going on up from its corners
          const f = (l.deck - m + 1) / Math.max(1, l.deck - l.top);
          return {
            h: diagonal
              ? first + (second - first) * Math.min(1, f) ** 0.9
              : first,
            from: first - 1,
            inside: true,
            peak: 0.12,
            t: 0.4,
            v: 0.8,
            wall: diagonal ? lattice : "ironBand",
            zone: "tower",
          };
        }
        return {
          h: second + (0.5 + l.height - second) * (1 - m / (l.top + 1)) ** 1.3,
          from: second - 1,
          inside: true,
          peak: 0.12,
          t: 0.4,
          v: 0.8,
          wall: lattice,
          zone: "tower",
        };
      }
      for (const [tx, tz] of l.trees) {
        const d = Math.hypot(dx - tx, dz - tz);
        if (d <= l.crown) {
          // A plane tree's round crown on its trunk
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
      if (r < l.round && ax > l.walk && az > l.walk) {
        return {
          h: 0.42 * l.k,
          inside: true,
          peak: 0.12,
          t: 0.7,
          v: 0.85,
          wall: "lawnWall",
          zone: "lawn",
        };
      }
      if (r < l.round) return { h: 0.14, t: 0.55, v: 0.95, zone: "walk" };
      return { h: 0.16, t: 0.1, v: 0.6, zone: "deep" };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const [tx, tz] = l.table;
    return [
      // Four lawns between the crossing walks
      ...CORNERS.map(
        ([sx, sy]): PixelInlay => ({
          at: [0, 0],
          dark: "lawnDark",
          light: "lawnLight",
          outline: lawnPoints(l.round, l.walk, sx, sy),
        }),
      ),
      // The tower's plan: four legs, two platforms, the spire's point
      ...CORNERS.map(
        ([sx, sy]): PixelInlay => ({
          at: [0, 0],
          dark: "ironDark",
          light: "ironLight",
          outline: legPoints(l, sx, sy),
        }),
      ),
      ...[l.deck, l.body, l.top].flatMap((ring): PixelInlay[] => [
        {
          at: [0, 0],
          dark: "deckDark",
          light: "deckLight",
          outline: rectPoints(ring * 2 + 1, ring * 2 + 1),
        },
        {
          at: [0, 0],
          dark: "ironDark",
          light: "ironLight",
          outline: rectPoints(ring * 2 + 0.3, ring * 2 + 0.3),
        },
      ]),
      {
        at: [0, 0],
        dark: "deckDark",
        light: "deckLight",
        outline: starPoints(4, l.top + 0.4, (l.top + 0.4) * 0.3),
      },
      // The plane trees' crowns
      ...l.trees.map(
        ([x, z]): PixelInlay => ({
          at: [x, z],
          dark: "leafDark",
          light: "leafLight",
          outline: starPoints(9, l.crown * 1.05, l.crown * 0.86),
        }),
      ),
      // The café table and its two chairs
      ...[-1, 1].map(
        (s): PixelInlay => ({
          at: [tx + s * (l.cloth + l.chair * 0.9), tz],
          dark: "chairDark",
          light: "chairLight",
          outline: discPoints(l.chair, 10),
          height: () => 0.9 * l.k,
          post: "post",
        }),
      ),
      {
        at: [tx, tz],
        dark: "clothDark",
        light: "clothLight",
        outline: discPoints(l.cloth, 20),
        height: () => 1.5 * l.k,
        post: "post",
      },
    ];
  },
  eyePiece: eyeTopiary,
  things: [
    {
      on: "light",
      where: "inside",
      zone: "lawn",
      share: 1,
      make: single(FLOWER, "rose", 0.03),
    },
    {
      on: "light",
      where: "inside",
      zone: "lawn",
      share: 0.6,
      make: single(FLOWER, "tulip", 0.03),
    },
    {
      on: "dark",
      where: "inside",
      zone: "lawn",
      share: 0.5,
      make: single(CONE, "topiary", 0.45),
    },
  ],
};

export const paris = pixelScene(parisSubject);
