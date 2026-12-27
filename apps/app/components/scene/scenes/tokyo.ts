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
 * Tokyo garden: a red pagoda seen from above, drawn with the code's own
 * modules. Its five roofs show as squares nested inside squares, with the
 * four ridges running to a gold point, on a round moss garden among
 * blossom trees, with stepping stones to its door. Along the near edge a
 * white bullet train stands on a viaduct. At an angle the pagoda rises
 * tier by tier, each white storey under its red roof, the trees stand on
 * their trunks and the train rides its piers (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  petal: number,
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    moss: 0xd4_ec_a8,
    roofDark: 0x8e_1c_12,
    roofLight: 0xff_b6_a6,
    eaveDark: 0x58_10_0c,
    eaveLight: 0xff_dc_d2,
    ridgeDark: 0x3a_0c_0a,
    ridgeLight: 0xff_f0_c8,
    roofWall: 0xc8_2c_1e,
    plaster: 0xf6_ee_dc,
    goldDark: 0x7a_5a_06,
    goldLight: 0xff_e2_6a,
    spire: 0xe8_b4_1e,
    blossomDark: 0xa8_1e_5e,
    blossomLight: 0xff_c2_dc,
    blossomWall: 0xf4_86_b4,
    trunk: 0x4a_30_22,
    stoneLight: 0xe6_e2_d6,
    stoneDark: 0x4a_46_3e,
    viaLight: 0xdc_d2_be,
    concrete: 0x86_8c_9a,
    pier: 0x6e_74_82,
    trainDark: 0x1e_3e_a8,
    trainLight: 0xff_ff_ff,
    trainWall: 0xfa_fa_fc,
    bowl: 0x1e_3a_6a,
    tea: 0x3a_6a_1e,
    bud: 0xc8_2a_6a,
    petal,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  indigo: palette(
    [0x16_20_52, 0x24_3a_7e, 0x32_56_92],
    0x12_1a_46,
    0xb4_c0_d8,
    0xf4_7a_b0,
  ),
  matcha: palette(
    [0x10_3e_2e, 0x16_62_42, 0x2e_82_4a],
    0x0e_36_28,
    0xb0_cc_bc,
    0xf4_7a_b0,
  ),
  sakura: palette(
    [0x5e_14_32, 0x9a_2a_56, 0xb4_4a_6e],
    0x52_10_2a,
    0xe4_c0_cc,
    0xff_ff_ff,
  ),
  persimmon: palette(
    [0x5a_26_0a, 0x9a_4a_0e, 0xb2_72_18],
    0x50_20_08,
    0xe0_c8_a8,
    0xf4_7a_b0,
  ),
  wisteria: palette(
    [0x4a_1e_5e, 0x7a_30_8e, 0x9a_4c_9e],
    0x40_1a_52,
    0xc8_bc_dc,
    0xf4_7a_b0,
  ),
  celadon: palette(
    [0x10_3a_4a, 0x12_62_6e, 0x1a_80_72],
    0x0e_32_40,
    0xa8_cc_cc,
    0xf4_7a_b0,
  ),
};

const PETAL = flatShape(starPoints(5, 0.3, 0.15), 0.1);
const BUD = new THREE.ConeGeometry(0.2, 0.5, 5);
const EYE_BOWL = new THREE.CylinderGeometry(1.38, 0.8, 1.5, 10);
const EYE_FOOT = new THREE.CylinderGeometry(0.7, 0.8, 0.3, 10);
const EYE_TEA = new THREE.CylinderGeometry(1.14, 1.14, 0.1, 10);

/** A bowl of green tea, filling the eye's middle. */
function eyeBowl(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(EYE_FOOT, m.bowl as THREE.Material, [0, 0.15, 0]),
    pixelPart(EYE_BOWL, m.bowl as THREE.Material, [0, 1.05, 0]),
    pixelPart(EYE_TEA, m.tea as THREE.Material, [0, 1.82, 0]),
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

/** The spire: a slim mast with its rings, drawn upright. */
const SPIRE = (() => {
  const side: [number, number][] = [
    [0.035, -0.46],
    [0.035, -0.2],
    [0.13, -0.2],
    [0.13, -0.13],
    [0.035, -0.13],
    [0.035, -0.02],
    [0.1, -0.02],
    [0.1, 0.05],
    [0.035, 0.05],
    [0.035, 0.16],
    [0.075, 0.16],
    [0.075, 0.22],
    [0.03, 0.22],
    [0, 0.46],
  ];
  const shape = new THREE.Shape();
  const points = [
    ...side,
    ...side
      .slice(0, -1)
      .reverse()
      .map(([x, y]): [number, number] => [-x, y]),
  ];
  for (const [i, [x, y]] of points.entries()) {
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.06,
    bevelEnabled: false,
  }).translate(0, 0, -0.03);
})();

const TIERS = 5;

/** The garden for a code's size (x right, z towards you), in whole modules. */
function layout(size: number) {
  const u = size / 29;
  const c = (n: number) => Math.round(n * u);
  const step = Math.max(1, c(1));
  const wide = step * (TIERS - 1);
  // The garden's middle sits a little beyond the code's, clear of the viaduct
  const oz = -c(1);
  const round = c(9);
  const ring = 7.3 * u;
  const band = Math.max(4, c(4));
  const z0 = c(10);
  const rail = step;
  return {
    u,
    step,
    wide,
    oz,
    round,
    crown: 1.55 * u,
    treeTop: size * 0.13,
    trees: [0, 52, 128, 180, 232, 308].map((degrees): [number, number] => {
      const a = (degrees * Math.PI) / 180;
      return [Math.cos(a) * ring, oz + Math.sin(a) * ring];
    }),
    path: { x0: -Math.floor(step / 2), x1: Math.floor(step / 2) },
    via: { x0: -c(4), x1: Math.floor(size / 2), z0, z1: z0 + band - 1 },
    train: {
      x0: -c(2),
      x1: c(11),
      z0: z0 + rail,
      z1: z0 + band - 1 - rail,
    },
    deck: 2.3 * u ** 0.8,
  };
}

/** How high a tier's roof stands. */
const tierTop = (level: number, u: number) => (2 + 2.5 * level) * u;

type Box = { x0: number; x1: number; z0: number; z1: number };
const inBox = (b: Box, dx: number, dz: number) =>
  dx >= b.x0 - 0.01 &&
  dx <= b.x1 + 0.01 &&
  dz >= b.z0 - 0.01 &&
  dz <= b.z1 + 0.01;
const boxInlay = (b: Box) => ({
  at: [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2] as const,
  outline: rectPoints(b.x1 - b.x0 + 1, b.z1 - b.z0 + 1),
});

export const tokyoSubject: PixelSubject = {
  id: "tokyo",
  palettes: PALETTES,
  lift: 1,
  side: 0.8,
  motif: starPoints(5, 0.3, 0.16),
  slots: {
    moss: "pale",
    roofDark: "bright",
    roofLight: "pale",
    eaveDark: "base",
    eaveLight: "pale",
    ridgeDark: "base",
    ridgeLight: "pale",
    roofWall: "free",
    plaster: "free",
    goldDark: "bright",
    goldLight: "pale",
    spire: "light",
    blossomDark: "bright",
    blossomLight: "pale",
    blossomWall: "free",
    trunk: "free",
    stoneLight: "pale",
    stoneDark: "base",
    viaLight: "pale",
    concrete: "free",
    pier: "free",
    trainDark: "bright",
    trainLight: "pale",
    trainWall: "free",
    bowl: "base",
    tea: "base",
    bud: "dark",
    petal: "light",
  },
  plan: (size) => {
    const l = layout(size);
    return ({ dx, dz }) => {
      if (inBox(l.train, dx, dz)) {
        // The train: a long white body, lower at its two noses
        const end = Math.min(dx - l.train.x0, l.train.x1 - dx) / l.u;
        const body = end < 0.9 ? 0.7 : end < 1.9 ? 1.15 : 1.5;
        return {
          h: l.deck + body * l.u ** 0.8,
          from: l.deck - 0.6,
          inside: true,
          peak: 0.08,
          stem:
            (dx - l.via.x0) % (3 * l.step) === 0
              ? { slot: "pier", w: 0.5 }
              : undefined,
          t: 0.4,
          v: 0.8,
          wall: "trainWall",
          zone: "train",
        };
      }
      if (inBox(l.via, dx, dz)) {
        return {
          h: l.deck,
          from: l.deck - 0.6,
          inside: true,
          peak: 0.05,
          stem:
            (dx - l.via.x0) % (3 * l.step) === 0
              ? { slot: "pier", w: 0.5 }
              : undefined,
          t: 0.3,
          v: 0.7,
          wall: "concrete",
          zone: "viaduct",
        };
      }
      const gz = dz - l.oz;
      const m = Math.max(Math.abs(dx), Math.abs(gz));
      if (m <= l.wide + 0.01) {
        // The pagoda: each ring of modules is a storey under its own roof
        const level = Math.min(
          TIERS - 1,
          Math.floor((l.wide - m + 0.01) / l.step),
        );
        const top = tierTop(level, l.u);
        return {
          h: top,
          from: top - 1.1,
          inside: true,
          peak: 0.45,
          stem: { slot: "plaster", w: 0.7 },
          t: 0.4,
          v: level % 2 === 0 ? 0.75 : 0.9,
          wall: "roofWall",
          zone: "pagoda",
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
            wall: "blossomWall",
            zone: "tree",
          };
        }
      }
      if (Math.hypot(dx, gz) <= l.round) {
        const stone = inBox({ ...l.path, z0: 0, z1: l.round }, dx, gz);
        return {
          h: stone ? 0.3 : 0.16,
          t: 0.55,
          v: 0.85,
          zone: stone ? "path" : "garden",
        };
      }
      return { h: 0.16, t: 0.1, v: 0.6, zone: "deep" };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const full = l.wide + 0.5;
    const ridge = Math.max(0.2, 0.22 * l.step);
    const stones: PixelInlay[] = [];
    for (let z = l.wide + l.step; z + l.step <= l.round; z += 2 * l.step) {
      stones.push({
        at: [0, l.oz + z + (l.step - 1) / 2],
        dark: "stoneDark",
        light: "stoneLight",
        outline: discPoints(l.step * 0.5, 8),
      });
    }
    const nose = 1.6 * l.u;
    const t = l.train;
    const half = (t.x1 - t.x0 + 1) / 2;
    const broad = (t.z1 - t.z0 + 1) / 2;
    return [
      { at: [0, l.oz], light: "moss", outline: discPoints(l.round, 48) },
      ...stones,
      // The pagoda's roofs, the widest first
      ...Array.from(
        { length: TIERS },
        (_, level): PixelInlay => ({
          at: [0, l.oz],
          dark: level % 2 === 0 ? "roofDark" : "eaveDark",
          light: level % 2 === 0 ? "roofLight" : "eaveLight",
          outline: rectPoints(
            (full - level * l.step) * 2,
            (full - level * l.step) * 2,
          ),
        }),
      ),
      // Its four ridges, running from the corners to the point
      ...[1, -1].map(
        (s): PixelInlay => ({
          at: [0, l.oz],
          dark: "ridgeDark",
          light: "ridgeLight",
          outline: [
            [-full, -full * s + ridge * s],
            [-full + ridge, -full * s],
            [full, full * s - ridge * s],
            [full - ridge, full * s],
          ],
        }),
      ),
      {
        at: [0, l.oz],
        dark: "goldDark",
        light: "goldLight",
        outline: starPoints(4, l.step * 0.95, l.step * 0.4),
      },
      ...l.trees.map(
        ([x, z]): PixelInlay => ({
          at: [x, z],
          dark: "blossomDark",
          light: "blossomLight",
          outline: starPoints(7, l.crown * 1.05, l.crown * 0.8),
        }),
      ),
      // The viaduct and the train on it
      { ...boxInlay(l.via), light: "viaLight" },
      {
        at: boxInlay(t).at,
        dark: "trainDark",
        light: "trainLight",
        outline: [
          [-half, 0],
          [-half + nose, broad],
          [half - nose, broad],
          [half, 0],
          [half - nose, -broad],
          [-half + nose, -broad],
        ],
      },
    ];
  },
  eyePiece: eyeBowl,
  topper: {
    slot: "spire",
    size: (codeSize) => 5.2 * (codeSize / 29),
    make: (m) => pixelPart(SPIRE, m.spire as THREE.Material),
  },
  things: [
    {
      on: "light",
      where: "outside",
      zone: "garden",
      share: 1,
      make: single(PETAL, "petal", 0.03),
    },
    {
      on: "dark",
      where: "outside",
      zone: "garden",
      share: 0.4,
      make: single(BUD, "bud", 0.25),
    },
  ],
};

export const tokyo = pixelScene(tokyoSubject);
