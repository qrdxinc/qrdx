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
} from "./pixel-kit";

/**
 * Jaipur palace front: a pink palace front of many small windows, drawn
 * with the code's own modules. Every dark module is a tile in one family
 * (sky blue by default) and the light modules of the palace are pale pink.
 * From above the front lies as a picture: five floors, each narrower than
 * the one below, a small window in every bay and a gold dome on the top
 * one. A printed cloth lies before it, kites lie about the sky and
 * block-print flowers dot the ground. At an angle the floors stand steeply
 * one above the other to the crown, each face a row of window openings
 * between pink piers (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    roseDark: 0xc0_44_5a,
    roseLight: 0xff_c0_c4,
    coralDark: 0xd4_58_3a,
    coralLight: 0xff_d6_bc,
    pink: 0xea_84_72,
    pinkDeep: 0xd0_5e_5a,
    opening: 0x5a_1e_2e,
    winDark: 0x5a_12_28,
    winLight: 0xff_ff_ff,
    domeDark: 0xb8_8a_00,
    domeLight: 0xff_ec_8a,
    clothDark: 0xa8_1e_2e,
    clothLight: 0xff_f0_d0,
    cloth: 0xe8_d8_b0,
    dabDark: 0xd8_9a_00,
    dabLight: 0xff_9a_b0,
    kitePink: 0xf0_4a_8a,
    kiteGold: 0xf2_b0_1e,
    kiteGreen: 0x3a_b8_6a,
    paperRose: 0xff_a8_c4,
    paperSun: 0xff_e0_6a,
    kiteStick: 0xf0_c8_9a,
    print: 0xe0_30_4a,
    printGold: 0xe8_a0_0a,
    wood: 0x6a_3a_1a,
    knob: 0x8a_5a_2a,
    ink: 0xa8_14_2a,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  sky: palette([0x14_3a_7a, 0x1e_5e_b0, 0x2e_7e_c8], 0x10_30_68, 0xb4_c8_e4),
  indigo: palette([0x1a_22_5e, 0x26_3e_92, 0x2e_5e_a2], 0x14_1a_4e, 0xb4_bc_dc),
  teal: palette([0x10_3a_4a, 0x12_62_6e, 0x1a_80_72], 0x0e_32_40, 0xa8_cc_cc),
  emerald: palette(
    [0x12_3e_26, 0x1a_66_36, 0x3e_82_32],
    0x0e_36_20,
    0xb0_cc_b0,
  ),
  saffron: palette(
    [0x5e_22_0a, 0xa4_42_0e, 0xbc_6a_16],
    0x52_1c_08,
    0xe4_c8_a8,
  ),
  plum: palette([0x3a_16_56, 0x66_26_86, 0x86_3e_96], 0x30_12_48, 0xd0_bc_dc),
};

/** A flower's outline: `count` round petals out to `r`, cut in by `depth` between them. */
const petals = (count: number, r: number, depth: number): [number, number][] =>
  Array.from({ length: count * 8 }, (_, i) => {
    const theta = (i / (count * 8)) * Math.PI * 2;
    const reach =
      r * (1 - depth + depth * Math.abs(Math.cos((count / 2) * theta)));
    return [Math.cos(theta) * reach, Math.sin(theta) * reach];
  });

const KITE = flatShape(
  [
    [0, 0.46],
    [0.34, 0.08],
    [0, -0.46],
    [-0.34, 0.08],
  ],
  0.05,
);
const BIG_KITE = flatShape(
  [
    [0, 0.92],
    [0.7, 0.16],
    [0, -0.92],
    [-0.7, 0.16],
  ],
  0.06,
);
const BIG_SPINE = new THREE.BoxGeometry(0.1, 0.03, 1.7);
const BIG_BOW = new THREE.BoxGeometry(1.2, 0.03, 0.1);
const PRINT = flatShape(petals(6, 0.36, 0.5), 0.1);
const BLOCK = new THREE.BoxGeometry(2.5, 0.7, 2.5);
const KNOB = new THREE.CylinderGeometry(0.5, 0.62, 1.1, 10);
const RELIEF = flatShape(petals(6, 1.05, 0.5), 0.12);

/** A wooden printing block with a flower cut in it and a knob to hold. */
function printBlock(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(BLOCK, m.wood as THREE.Material, [0, 0.35, 0]),
    pixelPart(RELIEF, m.ink as THREE.Material, [0, 0.7, 0]),
    pixelPart(KNOB, m.knob as THREE.Material, [0, 1.35, 0]),
  );
  return group;
}

/** A kite lying on the ground, tipped towards you, turned a little. */
const kite = (slot: string) => (m: PixelMaterials, rand: () => number) => {
  const mesh = pixelPart(KITE, m[slot] as THREE.Material, [0, 0.1, 0]);
  mesh.rotation.order = "YXZ";
  mesh.rotation.y = (rand() - 0.5) * 0.9;
  mesh.rotation.x = 0.3;
  return mesh;
};

/** A large paper kite over a block of four light modules, its two sticks showing. */
const bigKite = (slot: string) => (m: PixelMaterials, rand: () => number) => {
  const group = new THREE.Group();
  const stick = m.kiteStick as THREE.Material;
  group.add(
    pixelPart(BIG_KITE, m[slot] as THREE.Material, [0, 0, 0]),
    pixelPart(BIG_SPINE, stick, [0, 0.08, 0]),
    pixelPart(BIG_BOW, stick, [0, 0.08, -0.16]),
  );
  group.rotation.y = (rand() - 0.5) * 0.7;
  return group;
};

const FLOORS = 5;

/** The palace front for a code's size (x right, z towards you). */
function layout(size: number) {
  const half = size / 2;
  const big = size > 40;
  const unit = big ? 2 : 1;
  // The code's own marks, which large things keep off: the timing lines
  // and the small squares it is lined up by
  const timing = 6 - (size - 1) / 2;
  const marks = big ? [-22, 0, 22] : [8];
  return {
    half,
    k: (size / 29) ** 0.8,
    unit,
    deep: 2 * unit,
    front: big ? 9 : 4,
    // Each floor's reach to either side of the middle module, from the ground up
    reach: big ? [18, 15, 12, 8, 3] : [7, 6, 5, 3, 1],
    cloth: { z: big ? 15 : 7, w: big ? 12 : 4, d: big ? 2.5 : 1 },
    marked: (dx: number, dz: number) =>
      dx === timing ||
      dz === timing ||
      (marks.some((m) => Math.abs(dx - m) <= 2) &&
        marks.some((m) => Math.abs(dz - m) <= 2)),
  };
}

type Layout = ReturnType<typeof layout>;

/** The floor a point is on, if any (0 is the ground floor). */
function floorAt(l: Layout, dx: number, dz: number) {
  if (dz > l.front) return;
  const floor = Math.floor((l.front - dz) / l.deep);
  if (floor >= FLOORS || Math.abs(dx) > (l.reach[floor] as number)) return;
  return floor;
}

export const jaipurSubject: PixelSubject = {
  id: "jaipur",
  palettes: PALETTES,
  lift: 1,
  side: 0.8,
  motif: petals(6, 0.3, 0.5),
  slots: {
    roseDark: "base",
    roseLight: "pale",
    coralDark: "base",
    coralLight: "pale",
    pink: "free",
    pinkDeep: "free",
    opening: "free",
    winDark: "bright",
    winLight: "pale",
    domeDark: "bright",
    domeLight: "pale",
    clothDark: "bright",
    clothLight: "pale",
    cloth: "free",
    dabDark: "bright",
    dabLight: "pale",
    kitePink: "light",
    kiteGold: "light",
    kiteGreen: "light",
    paperRose: "pale",
    paperSun: "pale",
    kiteStick: "pale",
    print: "dark",
    printGold: "dark",
    wood: "base",
    knob: "base",
    ink: "base",
  },
  plan: (size) => {
    const l = layout(size);
    const c = l.cloth;
    return ({ dx, dz, x, y }) => {
      const floor = floorAt(l, dx, dz);
      if (floor !== undefined) {
        // A floor of the front: each stands well above the one before it,
        // and its face is a row of window openings between pink piers
        const face = (l.front - dz) % l.deep < l.unit;
        const bay = Math.floor((dx + 40 * l.unit) / l.unit) % 2 === floor % 2;
        const h = (2.2 + 2.5 * floor + (bay ? 0.35 : 0)) * l.k;
        const window = face && bay;
        return {
          h,
          from: window ? h - 0.9 * l.k : undefined,
          inside: true,
          peak: bay ? 0.35 : 0.1,
          stem: window ? { slot: "opening", w: 0.72 } : undefined,
          t: 0.5,
          v: 0.85,
          wall: (x + y) % 2 === 0 ? "pink" : "pinkDeep",
          zone: "palace",
        };
      }
      if (Math.abs(dx) <= c.w && Math.abs(dz - c.z) <= c.d) {
        return {
          h: 0.3 * l.k,
          inside: true,
          peak: 0.03,
          t: 0.5,
          v: 0.85,
          wall: "cloth",
          zone: "cloth",
        };
      }
      return {
        h: 0.16,
        t: 0.3,
        v: 0.7,
        zone: l.marked(dx, dz) ? "marks" : "sky",
      };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const u = l.unit;
    const c = l.cloth;
    const inlays: PixelInlay[] = [];
    for (let floor = 0; floor < FLOORS; floor++) {
      const reach = l.reach[floor] as number;
      const z = l.front - floor * l.deep - l.deep / 2 + 0.5;
      const tone = floor % 2 === 0 ? "rose" : "coral";
      inlays.push({
        at: [0, z],
        dark: `${tone}Dark`,
        light: `${tone}Light`,
        outline: rectPoints(reach * 2 + 1, l.deep),
      });
    }
    // A small window in every bay, each row set off from the one below
    for (let floor = 0; floor < FLOORS; floor++) {
      const reach = l.reach[floor] as number;
      for (let row = 0; row < 2; row++) {
        const z = l.front - floor * l.deep - row * u - (u - 1) / 2;
        const shift = u > 1 && row === 1 ? 1 : 0;
        const start = -reach + (u - 1) / 2 + shift;
        for (let x = start; x <= reach - (u - 1) / 2; x += u) {
          inlays.push({
            at: [x, z],
            dark: "winDark",
            light: "winLight",
            outline: discPoints(0.28 * u, 8),
          });
        }
      }
    }
    const top = l.front - (FLOORS - 1) * l.deep - l.deep / 2 + 0.5;
    inlays.push(
      // The gold dome on the top floor
      {
        at: [0, top],
        dark: "domeDark",
        light: "domeLight",
        outline: discPoints(0.8 * u, 12),
      },
      // The printed cloth before the palace, a dab of colour all along it
      {
        at: [0, c.z],
        dark: "clothDark",
        light: "clothLight",
        outline: rectPoints(c.w * 2 + 1, c.d * 2 + 1),
      },
    );
    for (let x = -c.w + u; x <= c.w - u; x += 2 * u) {
      inlays.push({
        at: [x, c.z],
        dark: "dabDark",
        light: "dabLight",
        outline: petals(6, 0.48 * u, 0.4),
      });
    }
    return inlays;
  },
  eyePiece: printBlock,
  things: [
    ...(["paperRose", "paperSun"] as const).map((slot) => ({
      on: "light" as const,
      where: "outside" as const,
      zone: "sky",
      share: 0,
      span: 2,
      count: (size: number) => size * 0.1,
      make: bigKite(slot),
    })),
    ...(["kitePink", "kiteGold", "kiteGreen"] as const).map((slot) => ({
      on: "light" as const,
      where: "outside" as const,
      zone: "sky",
      share: 0.25,
      make: kite(slot),
    })),
    ...(["print", "printGold"] as const).map((slot) => ({
      on: "dark" as const,
      where: "outside" as const,
      zone: "sky",
      share: 0.35,
      make: (m: PixelMaterials) =>
        pixelPart(PRINT, m[slot] as THREE.Material, [0, 0.03, 0]),
    })),
  ],
};

export const jaipur = pixelScene(jaipurSubject);
