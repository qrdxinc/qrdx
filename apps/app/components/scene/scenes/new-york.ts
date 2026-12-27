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
 * New York block: a city block seen from above, drawn with the code's own
 * modules. A green park rectangle with a pond lies in the middle, and
 * round it stand towers whose setbacks show as squares inside squares:
 * limestone, pink brick, blue steel under a copper crown, and lower brick
 * houses, one with a wooden water tank on its roof. A yellow cab waits in
 * the street by the park. At an angle the towers step up storey by storey
 * to their points, the tank stands on its legs and trees dot the park (see
 * pixel-kit.ts).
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
    pavement: 0xe6_ec_f8,
    parkDark: 0x2a_5a_1c,
    parkLight: 0xd2_ee_a2,
    parkWall: 0x6a_9a_3a,
    pondDark: 0x1a_4a_8a,
    pondLight: 0xbc_e2_fa,
    stoneDark: 0x5a_42_1e,
    stoneLight: 0xf8_e4_b8,
    stoneTrimDark: 0x3a_2a_14,
    stoneTrimLight: 0xff_f2_cc,
    stone: 0xdc_c8_a0,
    brickDark: 0x7a_2a_1e,
    brickLight: 0xff_d6_c6,
    brickTrimDark: 0x4e_1a_12,
    brickTrimLight: 0xff_e2_d6,
    brick: 0xc0_62_4a,
    steelDark: 0x2a_3e_6a,
    steelLight: 0xd4_e2_f8,
    steelTrimDark: 0x1a_5a_4a,
    steelTrimLight: 0xb4_f0_d8,
    steel: 0x9a_ac_c8,
    copper: 0x5a_b8_9a,
    houseDark: 0x5e_30_1a,
    houseLight: 0xfa_de_c4,
    houseTrimDark: 0x3c_1e_10,
    houseTrimLight: 0xff_e6_c8,
    house: 0x9a_52_36,
    tankDark: 0x6a_3a_0e,
    tankLight: 0xf2_c0_82,
    tankCapDark: 0x2e_1a_0a,
    tankCapLight: 0xff_ea_c0,
    glassDark: 0x12_2a_4a,
    glassLight: 0xc4_e4_fa,
    tank: 0x8a_5a_2e,
    leg: 0x3a_3a_42,
    cabDark: 0x7a_5e_06,
    cabLight: 0xff_dc_3a,
    cab: 0xf5_c5_18,
    trunk: 0x5a_3a_22,
    crown: 0x2a_6a_22,
    lamp: 0xff_d2_4a,
    apple: 0xa8_1c_1c,
    stalk: 0x4a_2e_12,
    leaf: 0x1e_5a_2a,
    bloom: flowers[0],
    daisy: flowers[1],
  },
});

const PALETTES: Record<string, PixelPalette> = {
  midnight: palette(
    [0x14_1e_4e, 0x22_36_76, 0x30_52_8e],
    0x10_18_42,
    0xb4_c0_d8,
    [0xf2_5a_8a, 0xff_ff_ff],
  ),
  brownstone: palette(
    [0x5a_22_0e, 0x92_42_16, 0xae_66_22],
    0x50_1e_0a,
    0xe0_c8_a8,
    [0xf2_5a_8a, 0xff_ff_ff],
  ),
  hudson: palette(
    [0x10_3a_4a, 0x12_62_6e, 0x1a_80_72],
    0x0e_32_40,
    0xa8_cc_cc,
    [0xf2_5a_8a, 0xff_ff_ff],
  ),
  park: palette(
    [0x10_3e_2e, 0x16_62_42, 0x2e_82_4a],
    0x0e_36_28,
    0xb0_cc_bc,
    [0xf2_5a_8a, 0xff_ff_ff],
  ),
  theatre: palette(
    [0x5e_14_32, 0x9a_2a_56, 0xb4_4a_6e],
    0x52_10_2a,
    0xe4_c0_cc,
    [0xff_c8_3a, 0xff_ff_ff],
  ),
  dusk: palette(
    [0x4a_1e_5e, 0x7a_30_8e, 0x9a_4c_9e],
    0x40_1a_52,
    0xc8_bc_dc,
    [0xff_c8_3a, 0xff_ff_ff],
  ),
};

const FLOWER = flatShape(starPoints(5, 0.3, 0.14), 0.12);
const CROWN = new THREE.IcosahedronGeometry(0.42, 0);
const LAMP = new THREE.OctahedronGeometry(0.2, 0);
const EYE_APPLE = new THREE.IcosahedronGeometry(1.3, 1);
const EYE_STALK = new THREE.CylinderGeometry(0.1, 0.14, 0.7, 5);
const EYE_LEAF = new THREE.ConeGeometry(0.34, 0.9, 4);

/** An apple with its stalk and a leaf, filling the eye's middle. */
function eyeApple(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  const apple = pixelPart(EYE_APPLE, m.apple as THREE.Material, [0, 1.25, 0]);
  apple.scale.set(1, 0.92, 1);
  const leaf = pixelPart(EYE_LEAF, m.leaf as THREE.Material, [0.4, 2.75, 0]);
  leaf.rotation.z = -1.1;
  group.add(
    apple,
    pixelPart(EYE_STALK, m.stalk as THREE.Material, [0, 2.65, 0]),
    leaf,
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

/** A building: its modules (bounds included), its storeys and its colours. */
interface Building {
  /** How high each setback stands, as a share of the code's size */
  heights: number[];
  name: string;
  /** How many modules each setback steps in */
  step: number;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

/** The block for a code's size (x right, z towards you), in whole modules. */
function layout(size: number) {
  const u = size / 29;
  const c = (n: number) => Math.round(n * u);
  const street = Math.max(1, c(1));
  const park = { x0: -c(3), x1: c(3), z0: -c(4), z1: c(4) };
  const west = park.x0 - street - 1;
  const east = park.x1 + street + 1;
  const north = park.z0 - street - 1;
  // The near street is wide enough for the cab
  const lane = Math.max(2, c(2));
  const south = park.z1 + lane + 1;
  const edge = c(9);
  const step = Math.max(1, c(1));
  const buildings: Building[] = [
    // The limestone tower, the tallest, on the far left
    {
      name: "stone",
      x0: -edge,
      x1: west,
      z0: north + 1,
      z1: -street,
      step,
      heights: [0.24, 0.4, 0.56],
    },
    // The pink brick slab along the back
    {
      name: "brick",
      x0: west + 1,
      x1: east - 1,
      z0: -edge,
      z1: north,
      step,
      heights: [0.2, 0.3],
    },
    // The steel tower with its copper crown, on the right
    {
      name: "steel",
      x0: east,
      x1: edge,
      z0: north + 1,
      z1: -street,
      step,
      heights: [0.22, 0.34, 0.46],
    },
    // Brick houses along the near side, with the water tank
    {
      name: "house",
      x0: west + 1,
      x1: east - 1,
      z0: south,
      z1: edge,
      step,
      heights: [0.07, 0.1],
    },
    {
      name: "house",
      x0: -edge,
      x1: west,
      z0: street,
      z1: south - 1,
      step,
      heights: [0.14, 0.18],
    },
    {
      name: "brick",
      x0: east,
      x1: edge,
      z0: street,
      z1: south - 1,
      step,
      heights: [0.09, 0.13, 0.16],
    },
  ];
  const house = buildings[4] as Building;
  const tank = Math.max(3, c(3));
  return {
    u,
    k: u ** 0.8,
    size,
    park,
    buildings,
    edge,
    arm: { x: east - 1, z: south - 1 },
    pond: {
      x: -c(0.5),
      z: -c(1.5),
      long: Math.max(1.6, 1.9 * u),
      wide: Math.max(1.1, 1.3 * u),
    },
    // The water tank: a square of modules on the left house's roof
    tank: {
      x0: house.x0 + step,
      x1: house.x0 + step + tank - 1,
      z0: house.z0 + step + step,
      z1: house.z0 + step + step + tank - 1,
      roof: size * 0.18,
    },
    // The cab: in the near street, under the park
    cab: {
      x0: -c(2),
      x1: -c(2) + Math.max(4, c(4)) - 1,
      z0: park.z1 + 1,
      z1: park.z1 + lane,
    },
  };
}

type Box = { x0: number; x1: number; z0: number; z1: number };
const inBox = (b: Box, dx: number, dz: number) =>
  dx >= b.x0 - 0.01 &&
  dx <= b.x1 + 0.01 &&
  dz >= b.z0 - 0.01 &&
  dz <= b.z1 + 0.01;

/** A box of modules as an inlay's place and outline, drawn in by `inset` modules a side. */
const boxInlay = (b: Box, inset = 0) => ({
  at: [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2] as const,
  outline: rectPoints(b.x1 - b.x0 + 1 - 2 * inset, b.z1 - b.z0 + 1 - 2 * inset),
});

export const newYorkSubject: PixelSubject = {
  id: "new-york",
  palettes: PALETTES,
  lift: 1,
  side: 0.8,
  motif: [
    [-0.3, -0.22],
    [0, 0.26],
    [0.3, -0.22],
    [0, -0.04],
  ],
  slots: {
    pavement: "pale",
    parkDark: "bright",
    parkLight: "pale",
    parkWall: "free",
    pondDark: "bright",
    pondLight: "pale",
    stoneDark: "bright",
    stoneLight: "pale",
    stoneTrimDark: "base",
    stoneTrimLight: "pale",
    stone: "free",
    brickDark: "bright",
    brickLight: "pale",
    brickTrimDark: "base",
    brickTrimLight: "pale",
    brick: "free",
    steelDark: "bright",
    steelLight: "pale",
    steelTrimDark: "bright",
    steelTrimLight: "pale",
    steel: "free",
    copper: "free",
    houseDark: "bright",
    houseLight: "pale",
    houseTrimDark: "base",
    houseTrimLight: "pale",
    house: "free",
    tankDark: "base",
    tankLight: "pale",
    tankCapDark: "base",
    tankCapLight: "pale",
    glassDark: "base",
    glassLight: "pale",
    tank: "free",
    leg: "free",
    cabDark: "bright",
    cabLight: "pale",
    cab: "free",
    trunk: "free",
    crown: "bright",
    lamp: "light",
    apple: "base",
    stalk: "base",
    leaf: "base",
    bloom: "light",
    daisy: "light",
  },
  plan: (size) => {
    const l = layout(size);
    return ({ dx, dz }) => {
      if (inBox(l.tank, dx, dz)) {
        // The water tank, clear of the roof on its legs
        const corner =
          (dx === l.tank.x0 || dx === l.tank.x1) &&
          (dz === l.tank.z0 || dz === l.tank.z1);
        const middle =
          dx > l.tank.x0 && dx < l.tank.x1 && dz > l.tank.z0 && dz < l.tank.z1;
        return {
          h: l.tank.roof + (middle ? 4.4 : 3.4) * l.k,
          from: l.tank.roof + 1.2 * l.k,
          inside: true,
          peak: middle ? 0.9 : 0.4,
          stem: corner ? { slot: "leg", w: 0.24 } : undefined,
          t: 0.3,
          v: 0.7,
          wall: "tank",
          zone: "roof",
        };
      }
      for (const b of l.buildings) {
        if (!inBox(b, dx, dz)) continue;
        // A tower: each ring of modules in from the street is a setback
        const ring = Math.min(dx - b.x0, b.x1 - dx, dz - b.z0, b.z1 - dz);
        const level = Math.min(
          b.heights.length - 1,
          Math.floor((ring + 0.01) / b.step),
        );
        const crowned = b.name === "steel" && level === b.heights.length - 1;
        return {
          h: size * (b.heights[level] as number),
          inside: true,
          peak: crowned ? 0.9 : 0.08,
          t: 0.4,
          v: level % 2 === 0 ? 0.75 : 0.95,
          wall: crowned ? "copper" : b.name,
          zone: "roof",
        };
      }
      if (inBox(l.cab, dx, dz)) {
        // The cab: a long yellow car, its roof over the middle
        const cabin = dx > l.cab.x0 && dx < l.cab.x1;
        return {
          h: (cabin ? 2 : 1.3) * l.k,
          inside: true,
          peak: 0.1,
          t: 0.5,
          wall: "cab",
          zone: "cab",
        };
      }
      if (inBox(l.park, dx, dz)) {
        return {
          h: 0.4 * l.k,
          inside: true,
          peak: 0.12,
          t: 0.7,
          v: 0.85,
          wall: "parkWall",
          zone: "park",
        };
      }
      const ax = Math.abs(dx);
      const az = Math.abs(dz);
      if (
        (ax <= l.edge && az <= l.arm.z) ||
        (az <= l.edge && ax <= l.arm.x) ||
        (dx > 0 && dz > 0 && ax <= l.edge && az <= l.edge)
      ) {
        return { h: 0.14, t: 0.3, v: 0.7, zone: "street" };
      }
      return { h: 0.16, t: 0.1, v: 0.6, zone: "deep" };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const { pond } = l;
    return [
      // The pavement: the whole block, between the three finder eyes
      ...[
        { x0: -l.edge, x1: l.edge, z0: -l.arm.z, z1: l.arm.z },
        { x0: -l.arm.x, x1: l.arm.x, z0: -l.edge, z1: l.edge },
        { x0: 0, x1: l.edge, z0: 0, z1: l.edge },
      ].map((b): PixelInlay => ({ ...boxInlay(b), light: "pavement" })),
      { ...boxInlay(l.park), dark: "parkDark", light: "parkLight" },
      {
        at: [pond.x, pond.z],
        dark: "pondDark",
        light: "pondLight",
        outline: discPoints(1, 20).map(([x, y]) => [
          x * pond.long,
          y * pond.wide,
        ]),
      },
      // Each building: its roof, then every setback inside it
      ...l.buildings.flatMap((b) =>
        b.heights.map(
          (_, level): PixelInlay => ({
            ...boxInlay(b, level * b.step),
            dark: `${b.name}${level % 2 === 0 ? "" : "Trim"}Dark`,
            light: `${b.name}${level % 2 === 0 ? "" : "Trim"}Light`,
          }),
        ),
      ),
      // The water tank: a round wooden tub under a pointed lid
      {
        at: boxInlay(l.tank).at,
        dark: "tankDark",
        light: "tankLight",
        outline: discPoints((l.tank.x1 - l.tank.x0 + 1) * 0.5, 20),
      },
      {
        at: boxInlay(l.tank).at,
        dark: "tankCapDark",
        light: "tankCapLight",
        outline: starPoints(
          8,
          (l.tank.x1 - l.tank.x0 + 1) * 0.3,
          (l.tank.x1 - l.tank.x0 + 1) * 0.2,
        ),
      },
      // The cab: yellow, with its two windows and a checked band between
      { ...boxInlay(l.cab), dark: "cabDark", light: "cabLight" },
      ...[-1, 1].map(
        (side): PixelInlay => ({
          at: [
            boxInlay(l.cab).at[0] + side * (l.cab.x1 - l.cab.x0 + 1) * 0.2,
            boxInlay(l.cab).at[1],
          ],
          dark: "glassDark",
          light: "glassLight",
          outline: rectPoints(
            (l.cab.x1 - l.cab.x0 + 1) * 0.13,
            (l.cab.z1 - l.cab.z0 + 1) * 0.72,
          ),
        }),
      ),
    ];
  },
  eyePiece: eyeApple,
  things: [
    {
      on: "dark",
      where: "inside",
      zone: "park",
      share: 0,
      count: (size) => size * 0.4,
      rise: { by: (size) => 1.2 * (size / 29) ** 0.8, slot: "trunk" },
      make: single(CROWN, "crown", 0.3),
    },
    {
      on: "light",
      where: "inside",
      zone: "park",
      share: 1,
      make: single(FLOWER, "bloom", 0.03),
    },
    {
      on: "light",
      where: "inside",
      zone: "park",
      share: 0.6,
      make: single(FLOWER, "daisy", 0.03),
    },
    {
      on: "light",
      where: "outside",
      zone: "street",
      share: 0.5,
      rise: { by: (size) => 1.6 * (size / 29) ** 0.8, slot: "leg" },
      make: single(LAMP, "lamp", 0.1),
    },
  ],
};

export const newYork = pixelScene(newYorkSubject);
