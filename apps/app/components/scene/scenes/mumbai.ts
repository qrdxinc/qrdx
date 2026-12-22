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
 * Mumbai sea front: a bay seen from above, drawn with the code's own
 * modules. Every dark module is a tile in one family (dusk plum by default)
 * and the light modules of the bay are pale water. The sea fills the near
 * corner; a sand-coloured promenade curves round it with a string of lamps,
 * a road outside that with a black taxi under a yellow roof, and pastel
 * blocks stand in an arc behind. A stone arch gateway stands on its apron in
 * the water and a local train waits on its track along the far edge. At an
 * angle the blocks step up to a middle fin, the gateway stands over its open
 * arch and the lamps stand on their posts (see pixel-kit.ts).
 */

const PASTELS = ["pink", "mint", "butter", "peach"] as const;

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    seaDark: 0x14_58_a8,
    seaLight: 0xa8_dc_f8,
    promDark: 0x9a_72_26,
    promLight: 0xff_ea_b8,
    prom: 0xe0_c0_82,
    roadDark: 0x38_3c_48,
    roadLight: 0xd8_dc_e4,
    lampDark: 0xc8_96_00,
    lampLight: 0xff_de_1e,
    pole: 0x3a_3a_46,
    pinkDark: 0xb4_48_6a,
    pinkLight: 0xff_d0_d8,
    pink: 0xf2_a8_b0,
    mintDark: 0x1e_8a_6a,
    mintLight: 0xc8_f4_e0,
    mint: 0x9a_dc_c4,
    butterDark: 0xa8_7a_0a,
    butterLight: 0xff_f0_b0,
    butter: 0xf4_d8_7a,
    peachDark: 0xb8_5a_1e,
    peachLight: 0xff_dc_b8,
    peach: 0xf6_b8_88,
    finDark: 0x8a_7a_5a,
    finLight: 0xff_ff_f4,
    gateDark: 0x7a_3a_12,
    gateLight: 0xff_c4_8c,
    gate: 0xc8_a0_60,
    gateDeep: 0xa8_82_48,
    domeDark: 0x6a_5a_3a,
    domeLight: 0xff_fa_e6,
    taxiDark: 0xb8_8a_00,
    taxiLight: 0xff_e4_5a,
    taxi: 0x1c_1c_22,
    bonnetDark: 0x16_16_1c,
    trackDark: 0x46_4a_56,
    trackLight: 0xdc_e0_e8,
    trainDark: 0x8a_1e_3a,
    trainLight: 0xff_d0_d8,
    train: 0xf0_e0_b8,
    glow: 0xf2_b0_1e,
    glowPale: 0xff_9a_b0,
    hull: 0x6a_22_12,
    sail: 0xb0_4a_0a,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  dusk: palette([0x3a_16_56, 0x66_26_86, 0x86_3e_96], 0x30_12_48, 0xd0_bc_dc),
  slate: palette([0x22_2a_34, 0x3e_4a_58, 0x5a_68_76], 0x1c_22_2c, 0xc4_cc_d4),
  palm: palette([0x12_3e_26, 0x1a_66_36, 0x3e_82_32], 0x0e_36_20, 0xb0_cc_b0),
  coral: palette([0x5e_1a_1c, 0x9e_32_32, 0xb8_52_4a], 0x52_16_16, 0xe4_c0_b8),
  ochre: palette([0x52_38_08, 0x8e_62_0c, 0xa8_82_1c], 0x46_30_06, 0xe0_d0_a8),
  teal: palette([0x10_3a_4a, 0x12_62_6e, 0x1a_80_72], 0x0e_32_40, 0xa8_cc_cc),
};

const DOT = flatShape(discPoints(0.2, 8), 0.1);
const SPARK = flatShape(starPoints(4, 0.3, 0.12), 0.1);
const HULL = new THREE.BoxGeometry(2.5, 0.6, 1);
const MAST = new THREE.BoxGeometry(0.16, 2, 0.16);
const SAIL = new THREE.ConeGeometry(0.95, 1.7, 3);

/** A small boat with one sail, filling the eye's middle. */
function boat(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(HULL, m.hull as THREE.Material, [0, 0.3, 0]),
    pixelPart(MAST, m.hull as THREE.Material, [0, 1.5, 0]),
    pixelPart(SAIL, m.sail as THREE.Material, [0.1, 1.6, 0]),
  );
  return group;
}

const single =
  (geometry: THREE.BufferGeometry, slot: string, y = 0.03) =>
  (m: PixelMaterials) =>
    pixelPart(geometry, m[slot] as THREE.Material, [0, y, 0]);

/** A point on a circle round the bay's middle, by angle in degrees. */
const onArc = (c: number, r: number, degrees: number): [number, number] => {
  const theta = (degrees / 180) * Math.PI;
  return [c + Math.cos(theta) * r, c + Math.sin(theta) * r];
};

/** The sea front for a code's size (x right, z towards you). */
function layout(size: number) {
  const half = size / 2;
  const big = size > 40;
  const unit = big ? 2 : 1;
  const c = half * 0.6;
  const sea = half * 0.7;
  const prom = sea + 1.4 * unit;
  const road = prom + 2 * unit;
  const w = big ? 3 : 1;
  const near = road + w + unit;
  const far = near + 2 * w + 2 * unit;
  const k = (size / 29) ** 0.8;
  const blocks = (
    [
      [near, 200, 4.6],
      [near, 225, 5.4],
      [near, 250, 4.6],
      [far, 207, 6.2],
      [far, 225, 7.4],
      [far, 243, 6.2],
    ] as const
  ).map(([r, degrees, h], i) => {
    const [x, z] = onArc(c, r, degrees);
    return {
      x: Math.round(x),
      z: Math.round(z),
      h: h * k,
      colour: PASTELS[i % PASTELS.length] as string,
    };
  });
  const [gx, gz] = onArc(c, sea - 2.2 * unit, 225);
  const [tx, tz] = onArc(c, prom + unit, 190);
  const lampCount = big ? 12 : 8;
  const lamps = Array.from({ length: lampCount }, (_, i) =>
    onArc(c, sea + 0.7 * unit, 186 + (78 * i) / (lampCount - 1)),
  );
  const car = big ? 9 : 4;
  const gap = big ? 2 : 1;
  const count = big ? 3 : 2;
  const first = -Math.floor((count * car + (count - 1) * gap) / 2);
  return {
    half,
    k,
    unit,
    c,
    sea,
    prom,
    road,
    w,
    blocks,
    lamps,
    gate: { x: Math.round(gx), z: Math.round(gz), w: 2 * unit, deep: unit + 1 },
    apron: 2.5 * unit,
    // The taxi's far left corner: two wide, three long
    taxi: { x: Math.round(tx) - unit, z: Math.round(tz) - unit },
    track: { z: -Math.floor(half) + 1, wide: 2 * unit, reach: big ? 17 : 5 },
    cars: Array.from({ length: count }, (_, i) => ({
      x: first + i * (car + gap),
      long: car,
    })),
  };
}

type Layout = ReturnType<typeof layout>;

/** The block a point is in, if any, and how far from its middle. */
function blockAt(l: Layout, dx: number, dz: number) {
  for (const b of l.blocks) {
    const ax = Math.abs(dx - b.x);
    const az = Math.abs(dz - b.z);
    if (ax <= l.w && az <= l.w && !(l.w > 1 && ax === l.w && az === l.w)) {
      return { b, d: Math.max(ax, az) };
    }
  }
}

/** Which part of the taxi a point is, if any. */
function taxiPart(l: Layout, dx: number, dz: number) {
  const u = Math.floor((dx - l.taxi.x) / l.unit);
  const v = Math.floor((dz - l.taxi.z) / l.unit);
  if (u < 0 || u > 1 || v < 0 || v > 2) return;
  return v === 1 ? "roof" : "bonnet";
}

const onTrack = (l: Layout, dz: number) =>
  dz >= l.track.z && dz < l.track.z + l.track.wide;

export const mumbaiSubject: PixelSubject = {
  id: "mumbai",
  palettes: PALETTES,
  lift: 1,
  side: 0.8,
  motif: discPoints(0.16, 8),
  slots: {
    seaDark: "bright",
    seaLight: "pale",
    promDark: "bright",
    promLight: "pale",
    prom: "free",
    roadDark: "bright",
    roadLight: "pale",
    lampDark: "bright",
    lampLight: "pale",
    pole: "free",
    pinkDark: "bright",
    pinkLight: "pale",
    pink: "free",
    mintDark: "bright",
    mintLight: "pale",
    mint: "free",
    butterDark: "bright",
    butterLight: "pale",
    butter: "free",
    peachDark: "bright",
    peachLight: "pale",
    peach: "free",
    finDark: "bright",
    finLight: "pale",
    gateDark: "bright",
    gateLight: "pale",
    gate: "free",
    gateDeep: "free",
    domeDark: "bright",
    domeLight: "pale",
    taxiDark: "bright",
    taxiLight: "pale",
    taxi: "free",
    bonnetDark: "base",
    trackDark: "bright",
    trackLight: "pale",
    trainDark: "bright",
    trainLight: "pale",
    train: "free",
    glow: "dark",
    glowPale: "light",
    hull: "base",
    sail: "base",
  },
  plan: (size) => {
    const l = layout(size);
    const g = l.gate;
    return ({ dx, dz }) => {
      const block = blockAt(l, dx, dz);
      if (block) {
        // A block: a step down at its edge, a fin up its middle
        const fin = block.d <= l.w / 3;
        const edge = l.w > 1 && block.d === l.w;
        return {
          h: block.b.h + (fin ? 1.6 : edge ? -1.1 : 0) * l.k,
          inside: true,
          peak: 0.05,
          t: 0.5,
          v: 0.85,
          wall: block.b.colour,
          zone: "block",
        };
      }
      const ax = Math.abs(dx - g.x);
      if (ax <= g.w && dz >= g.z && dz < g.z + g.deep) {
        // The gateway: a turret at each end, an open arch in the middle
        const turret = ax > g.w - 0.6 * l.unit;
        const arch = ax < 0.6 * l.unit;
        return {
          h: (turret ? 5 : arch ? 5.6 : 4.4) * l.k,
          from: arch ? 3 * l.k : 0,
          inside: true,
          peak: turret || arch ? 0.4 : 0.05,
          t: 0.5,
          v: 0.8,
          wall: turret ? "gateDeep" : "gate",
          zone: "gate",
        };
      }
      const part = taxiPart(l, dx, dz);
      if (part) {
        return {
          h: (part === "roof" ? 1.9 : 1.2) * l.k,
          inside: true,
          peak: 0.06,
          t: 0.2,
          v: 0.6,
          wall: "taxi",
          zone: "taxi",
        };
      }
      if (onTrack(l, dz) && Math.abs(dx) <= l.track.reach) {
        const car = l.cars.some((c) => dx >= c.x && dx < c.x + c.long);
        return car
          ? {
              h: 2.5 * l.k,
              inside: true,
              peak: 0.06,
              t: 0.4,
              v: 0.75,
              wall: "train",
              zone: "train",
            }
          : { h: 0.3, t: 0.3, v: 0.7, zone: "track" };
      }
      const d = Math.hypot(dx - l.c, dz - l.c);
      const apron = Math.max(ax, Math.abs(dz - g.z)) <= l.apron;
      if (apron || (d > l.sea && d <= l.prom)) {
        return {
          h: 0.6 * l.k,
          inside: true,
          peak: 0.04,
          t: 0.6,
          v: 0.9,
          wall: "prom",
          zone: "prom",
        };
      }
      if (d <= l.sea) return { h: 0.12, t: 0.9, v: 0.95, zone: "sea" };
      if (d <= l.road) return { h: 0.3 * l.k, t: 0.2, v: 0.6, zone: "road" };
      return { h: 0.16, t: 0.3, v: 0.7, zone: "ground" };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const g = l.gate;
    const u = l.unit;
    const prom = { dark: "promDark", light: "promLight" } as const;
    const t = l.track;
    const trackZ = t.z + t.wide / 2 - 0.5;
    const gateZ = g.z + g.deep / 2 - 0.5;
    const taxiX = l.taxi.x + u - 0.5;
    const roof = l.w * 2 + 1;
    return [
      // The bay: the road, the promenade inside it, the sea inside that
      {
        at: [l.c, l.c],
        dark: "roadDark",
        light: "roadLight",
        outline: discPoints(l.road, 64),
      },
      { at: [l.c, l.c], ...prom, outline: discPoints(l.prom, 64) },
      {
        at: [l.c, l.c],
        dark: "seaDark",
        light: "seaLight",
        outline: discPoints(l.sea, 64),
      },
      // The gateway on its apron
      {
        at: [g.x, g.z],
        ...prom,
        outline: rectPoints(l.apron * 2 + 1, l.apron * 2 + 1),
      },
      {
        at: [g.x, gateZ],
        dark: "gateDark",
        light: "gateLight",
        outline: rectPoints(g.w * 2 + 1, g.deep),
      },
      ...[-1, 0, 1].map(
        (s): PixelInlay => ({
          at: [g.x + s * g.w, gateZ],
          dark: "domeDark",
          light: "domeLight",
          outline: discPoints((s === 0 ? 0.62 : 0.45) * u, 10),
        }),
      ),
      // The blocks' roofs, each with its pale fin
      ...l.blocks.flatMap((b): PixelInlay[] => [
        {
          at: [b.x, b.z],
          dark: `${b.colour}Dark`,
          light: `${b.colour}Light`,
          outline: rectPoints(roof, roof),
        },
        {
          at: [b.x, b.z],
          dark: "finDark",
          light: "finLight",
          outline: discPoints(l.w * 0.5, 12),
        },
      ]),
      // The taxi: a yellow roof, a black bonnet and boot
      {
        at: [taxiX, l.taxi.z + u * 1.5 - 0.5],
        dark: "bonnetDark",
        outline: rectPoints(u * 2, u * 3),
      },
      {
        at: [taxiX, l.taxi.z + u * 1.5 - 0.5],
        dark: "taxiDark",
        light: "taxiLight",
        outline: rectPoints(u * 2, u),
      },
      // The track and the train's cars
      {
        at: [0, trackZ],
        dark: "trackDark",
        light: "trackLight",
        outline: rectPoints(t.reach * 2 + 1, t.wide),
      },
      ...l.cars.map(
        (c): PixelInlay => ({
          at: [c.x + c.long / 2 - 0.5, trackZ],
          dark: "trainDark",
          light: "trainLight",
          outline: rectPoints(c.long, t.wide),
        }),
      ),
      // The lamps along the promenade, each on its post
      ...l.lamps.map(
        ([x, z]): PixelInlay => ({
          at: [x, z],
          dark: "lampDark",
          light: "lampLight",
          height: () => 2.4 * l.k,
          outline: discPoints(0.48 * u, 10),
          post: "pole",
        }),
      ),
    ];
  },
  eyePiece: boat,
  things: [
    {
      on: "dark",
      where: "outside",
      zone: "ground",
      share: 0.5,
      make: single(DOT, "glow"),
    },
    {
      on: "light",
      where: "outside",
      zone: "ground",
      share: 0.3,
      make: single(SPARK, "glowPale"),
    },
  ],
};

export const mumbai = pixelScene(mumbaiSubject);
