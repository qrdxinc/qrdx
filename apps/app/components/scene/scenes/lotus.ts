import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  type ColouredPart,
  type FestiveLook,
  type FestiveSetting,
  festiveScene,
  joinColoured,
  leafBlade,
} from "./organic-festive-kit";
import {
  bladeAtlas,
  type CardPose,
  foliageMaterial,
  grassFlowers,
  grassHedge,
  leafCardAtlas,
  type Module,
  ORGANIC_HERO,
  ORGANIC_LIGHT,
  ORGANIC_VIEW,
  smoothStep,
} from "./organic-kit";
import { flowerAtlas, roundCards, turnGrass } from "./organic-plants-kit";
import {
  bowlLeafGeometry,
  flyers,
  joinedMaterial,
  koiGeometry,
  lilyPadGeometry,
  type PetalRing,
  paintTips,
  part,
  petalRings,
  placed,
  rocks,
  shoreColour,
  type WaterTones,
  waterSheet,
} from "./organic-showpiece-kit";
import {
  foldBody,
  latheBody,
  pieceMaterial,
  shadowed,
  spacedDarks,
} from "./organic-solids";
import { CLOSE_FRAMING, framedClose } from "./organic-view";
import type { SceneDefinition } from "./types";

/**
 * A lotus pond in the organic look. Seen from straight above it is a
 * plain code: its dark modules in the look's deep colour, the finder eyes
 * in a third. At an angle a still pond lies over it, ringed by grassy
 * banks that widen into reed beds along the two far edges: lotus flowers
 * open on tall stalks (rings of cupped petals, pale at the foot and
 * coloured at the tips, round a yellow seed head), a few closed buds,
 * wide flat pads and round leaves held up out of the water, a frog on a
 * pad, koi just under the surface, reeds and bulrushes, mossy stones at
 * the water's edge, bushes, grass and wildflowers on the banks. Smaller
 * pads float on the modules, some with a flower, and a lotus in bloom
 * floats on a pad in each finder eye. With motion on the water ripples,
 * the koi swim and dragonflies dart over the pond. As the code turns to
 * face you the water fades, the banks and plants fold down into the slab
 * and every pad comes down onto its own module. The colour choice is the
 * code's colour, the water's and the petals'.
 */

export const LOTUS_IDS = ["teal", "jade", "dusk"] as const;
type LotusId = (typeof LOTUS_IDS)[number];

interface LotusLook extends FestiveLook {
  /** The petals: `base` at the foot, `tip` at the tips */
  petal: { base: number; tip: number };
  water: WaterTones;
}

const LOOKS: Record<LotusId, LotusLook> = {
  // A teal code, green-teal water, pink lotus
  teal: {
    canopy: [0x12_5a_68, 0x15_60_6e, 0x10_54_62, 0x18_66_74],
    ground: [0x12_5a_68, 0x15_60_6e, 0x10_54_62, 0x18_66_74],
    eye: 0x0a_34_3e,
    flecks: [0xf2_6a_9c, 0xf6_d0_4a],
    stone: [0xd8_d4_c8, 0xca_c6_ba],
    petal: { base: 0xff_f4_f2, tip: 0xf2_6a_9c },
    water: { deep: 0x1e_74_7a, foam: 0xb4_dc_c8, shallow: 0x4e_a8_96 },
  },
  // A jade code, green water, deep rose lotus
  jade: {
    canopy: [0x1a_62_4c, 0x1e_6a_52, 0x18_5e_48, 0x22_70_58],
    ground: [0x1a_62_4c, 0x1e_6a_52, 0x18_5e_48, 0x22_70_58],
    eye: 0x0e_3a_2c,
    flecks: [0xc8_2a_5e, 0xf6_d0_4a],
    stone: [0xd8_d4_c8, 0xca_c6_ba],
    petal: { base: 0xff_ee_f0, tip: 0xc8_2a_5e },
    water: { deep: 0x2a_6e_52, foam: 0xbc_dc_c0, shallow: 0x5e_a6_7a },
  },
  // A violet code, blue water at dusk, lilac lotus
  dusk: {
    canopy: [0x3e_32_82, 0x44_38_8a, 0x3a_2e_7c, 0x4a_3e_92],
    ground: [0x3e_32_82, 0x44_38_8a, 0x3a_2e_7c, 0x4a_3e_92],
    eye: 0x24_1c_52,
    flecks: [0xe0_7a_c8, 0xf6_d0_4a],
    stone: [0xd6_d4_ce, 0xc8_c6_c0],
    petal: { base: 0xff_f8_fa, tip: 0xe0_7a_c8 },
    water: { deep: 0x34_4e_8e, foam: 0xc4_d0_ec, shallow: 0x62_84_c0 },
  },
};

const STALK = 0x5a_8a_3a;
const PAD_TONES = [0x5e_a8_48, 0x4e_96_3e, 0x6c_b0_50, 0x86_be_5a];

/** Lotus flowers on the body: where (in sixteenths of the code), their stalks' height and their size. */
const FLOWERS: readonly (readonly [number, number, number, number])[] = [
  [1.2, 2.2, 2.4, 1.15],
  [-1.8, 0.2, 1.8, 1],
  [3.8, -1, 2.8, 1.05],
  [-3.8, 4.6, 1.5, 0.9],
  [5.8, 4.2, 2, 0.95],
  [-5.2, -3, 2.2, 1],
  [0.6, -4.8, 1.6, 0.9],
];
/** Closed buds: where and their stalks' height. */
const BUDS: readonly (readonly [number, number, number])[] = [
  [0, 0.6, 2.6],
  [2.4, -2.6, 2],
  [-2.8, 2.6, 1.7],
  [4.6, 1, 2.3],
  [-1.2, -2, 1.4],
];
/** Round leaves held up out of the water: where, their stalks' height and their radius. */
const LEAVES: readonly (readonly [number, number, number, number])[] = [
  [2.8, 0.6, 1.3, 1.3],
  [-0.6, 3.6, 0.8, 1.1],
  [-3, -1, 1.5, 1.4],
  [4.6, 2.6, 0.7, 1],
  [-1.6, -3.6, 1, 1.2],
  [3.4, 5.8, 0.6, 1],
  [6.2, -3.6, 1.2, 1.2],
  [-4.6, 2, 0.9, 1.1],
];
/** Wide flat pads on the water: where and their radius (the last is the frog's). */
const PADS: readonly (readonly [number, number, number])[] = [
  [1.8, 2.8, 1.6],
  [-1.2, 1, 1.3],
  [4.2, -0.4, 1.4],
  [-3.4, 5.2, 1.2],
  [6.2, 4.8, 1.3],
  [-5, -2.4, 1.4],
  [1.2, -4.4, 1.2],
  [-7.4, 1.2, 1.1],
  [2.2, 8, 1.2],
  [7.8, -1.2, 1.1],
  [-2.2, -6.6, 1],
  [4.6, -6.8, 1],
  [-5.6, 8.2, 1],
  [8.2, 7, 1.5],
];
/** Reed beds at the water's edge on the far banks: where and their size. */
const REEDS: readonly (readonly [number, number, number])[] = [
  [-11.2, -1.2, 1],
  [-11, 2.2, 0.9],
  [-12.4, 4.4, 0.8],
  [-1, -11.2, 1],
  [2.4, -11, 0.9],
  [4.4, -12.4, 0.8],
  [13, 6, 0.7],
  [6, 13, 0.7],
];
/** Mossy stones along the banks: where and their size. */
const STONES: readonly (readonly [number, number, number])[] = [
  [-10.6, -0.4, 0.7],
  [-10.4, 3.2, 0.55],
  [-12, -3.4, 0.5],
  [-0.2, -10.6, 0.6],
  [3.2, -10.6, 0.55],
  [-3.2, -12, 0.5],
  [13.2, -2, 0.5],
  [13, 3.2, 0.55],
  [-3, 13.2, 0.5],
  [2.6, 13, 0.55],
  [11.4, 11, 0.7],
  [12.4, 9, 0.45],
  [9.2, 12.4, 0.5],
];
/** Koi: the middle of each one's loop, its radius, speed (and way round) and tint. */
const KOI: readonly (readonly [number, number, number, number, number])[] = [
  [-1.5, 6.6, 1.9, 0.35, 0xff_ff_ff],
  [5.4, -4.6, 1.6, -0.42, 0xff_d8_8a],
  [-6.4, 3.2, 1.5, 0.3, 0xff_ff_ff],
];

/** The sizes every part shares, for a code `half` wide. */
function sizes({ big, grow, half }: FestiveSetting) {
  const s = half / 14.5;
  /** The water's height */
  const level = 0.12;
  const k = 0.8 * s;
  /** A soft maximum, so the pond's corners are round */
  const smax = (a: number, b: number) => {
    const m = Math.max(a, b);
    return m + k * Math.log(Math.exp((a - m) / k) + Math.exp((b - m) / k));
  };
  const bump = (v: number) => Math.exp(-(((v - 0.5 * s) / (4.2 * s)) ** 2));
  /** How far a floor point is into the banks (above 0) or out on the pond (below 0) */
  const into = (x: number, z: number) =>
    smax(
      smax(
        (1.4 + 2.6 * bump(z)) * s +
          0.2 * s * Math.sin(z / (1.9 * s) + 0.7) -
          (x + half),
        (1.4 + 2.6 * bump(x)) * s +
          0.2 * s * Math.sin(x / (2.1 * s) + 1.9) -
          (z + half),
      ),
      smax(
        (1.2 + 0.25 * Math.sin(z / (1.7 * s) + 2.4)) * s - (half - x),
        (1.2 + 0.25 * Math.sin(x / (1.8 * s) + 0.3)) * s - (half - z),
      ),
    );
  /** The floor's height: the pond's bed under the water, the banks rising round it, flush with the slab at its edge */
  const ground = (x: number, z: number) => {
    const g = into(x, z);
    const rise = 0.32 * s + 0.45 * s * smoothStep(1.2 * s, 3.6 * s, g);
    return (
      0.02 +
      rise *
        smoothStep(-0.4 * s, 0.9 * s, g) *
        (1 -
          smoothStep(
            half - 0.55 * s,
            half + 0.3,
            Math.max(Math.abs(x), Math.abs(z)),
          ))
    );
  };
  return {
    ground,
    into,
    level,
    s,
    spread: (big / grow) ** 0.8,
    /** Where things float or stand: on the water or the bank, whichever is higher */
    surface: (x: number, z: number) => Math.max(level, ground(x, z)),
    tallest: 4.8 * s,
  };
}

/** Lotus petals in three rings for a flower `c` across its middle, open. */
const openRings = (c: number): PetalRing[] => [
  { at: 0.12 * c, count: 8, lean: 1.05, length: 0.95 * c, width: 0.52 * c },
  {
    at: 0.1 * c,
    count: 8,
    lean: 0.6,
    length: 0.9 * c,
    turn: Math.PI / 8,
    width: 0.48 * c,
  },
  {
    at: 0.06 * c,
    count: 6,
    lean: 0.22,
    length: 0.7 * c,
    turn: 0.3,
    width: 0.4 * c,
  },
];

/** A closed bud `c` tall: five petals bowed out and leaning in, two rings. */
const budRings = (c: number): PetalRing[] => [
  {
    at: 0.06 * c,
    bow: 0.2,
    count: 5,
    cup: 0.9,
    lean: -0.08,
    length: c,
    width: 0.5 * c,
  },
  {
    at: 0.04 * c,
    bow: 0.16,
    count: 5,
    cup: 0.9,
    lean: -0.06,
    length: 0.94 * c,
    turn: Math.PI / 5,
    width: 0.46 * c,
  },
];

/** A lotus seed head for `c` on y = 0: a flat-topped cone, its seed holes, a ring of stamens and green sepals under it. */
function seedHead(c: number, matrix: THREE.Matrix4): ColouredPart[] {
  const on = (m: THREE.Matrix4) => matrix.clone().multiply(m);
  const parts: ColouredPart[] = [
    part(
      latheBody(
        [
          [0, 0],
          [0.12 * c, 0],
          [0.24 * c, 0.2 * c],
          [0.22 * c, 0.25 * c],
          [0, 0.25 * c],
        ],
        12,
      ),
      0xd2_c8_46,
      matrix,
    ),
    part(
      new THREE.CylinderGeometry(0.3 * c, 0.24 * c, 0.12 * c, 12, 1, true),
      0xf4_c0_36,
      on(placed(0, 0.06 * c, 0)),
    ),
    part(
      new THREE.SphereGeometry(
        0.24 * c,
        8,
        3,
        0,
        Math.PI * 2,
        Math.PI / 2,
        Math.PI / 2,
      ),
      STALK,
      on(placed(0, 0.04 * c, 0)),
    ),
  ];
  const hole = new THREE.CircleGeometry(0.035 * c, 5).rotateX(-Math.PI / 2);
  for (let i = 0; i < 7; i++) {
    const a = (i / 6) * Math.PI * 2;
    const r = i === 6 ? 0 : 0.13 * c;
    parts.push(
      part(
        hole,
        0x8a_86_2a,
        on(placed(Math.cos(a) * r, 0.253 * c, Math.sin(a) * r)),
      ),
    );
  }
  return parts;
}

/** A frog about 1 long sitting on y = 0, facing +z (placed by `matrix`): a plump body, big eyes, folded legs, as coloured parts. */
function frogParts(matrix: THREE.Matrix4): ColouredPart[] {
  const green = 0x5c_a8_3c;
  const dark = 0x4a_8e_30;
  const parts: ColouredPart[] = [
    part(
      new THREE.SphereGeometry(1, 12, 8),
      green,
      placed(
        0,
        0.26,
        -0.02,
        new THREE.Vector3(0.42, 0.3, 0.5),
        0,
        new THREE.Euler(-0.35, 0, 0),
      ),
    ),
    part(
      new THREE.SphereGeometry(1, 10, 6),
      0xd8_e0_9a,
      placed(0, 0.2, 0.2, new THREE.Vector3(0.3, 0.16, 0.26)),
    ),
  ];
  for (const side of [-1, 1]) {
    parts.push(
      part(
        new THREE.SphereGeometry(0.13, 10, 8),
        green,
        placed(side * 0.2, 0.5, 0.2),
      ),
      part(
        new THREE.SphereGeometry(0.095, 10, 8),
        0xf8_f4_e0,
        placed(side * 0.21, 0.53, 0.26),
      ),
      part(
        new THREE.SphereGeometry(0.055, 8, 6),
        0x1a_1a_14,
        placed(side * 0.22, 0.545, 0.33),
      ),
      part(
        new THREE.SphereGeometry(1, 10, 6),
        dark,
        placed(
          side * 0.36,
          0.11,
          -0.1,
          new THREE.Vector3(0.16, 0.12, 0.34),
          side * 0.4,
        ),
      ),
      part(
        new THREE.SphereGeometry(1, 8, 4),
        dark,
        placed(
          side * 0.42,
          0.03,
          0.26,
          new THREE.Vector3(0.12, 0.04, 0.16),
          side * 0.5,
        ),
      ),
      part(
        new THREE.CylinderGeometry(0.05, 0.05, 0.3, 6),
        green,
        placed(side * 0.22, 0.14, 0.32, 1, 0, new THREE.Euler(0.35, 0, 0)),
      ),
      part(
        new THREE.SphereGeometry(1, 8, 4),
        dark,
        placed(side * 0.24, 0.02, 0.42, new THREE.Vector3(0.08, 0.03, 0.1)),
      ),
    );
  }
  for (const one of parts) one.matrix.premultiply(matrix);
  return parts;
}

/** A pad about 1 across on y = 0 with a lotus open on it (`bloom` its size), in a look's petals: for a piece. */
function bloomGeometry(look: LotusLook, bloom: number): THREE.BufferGeometry {
  const c = 0.42 * bloom;
  const flower = petalRings(
    [
      { at: 0.1 * c, count: 7, lean: 1, length: 0.9 * c, width: 0.5 * c },
      {
        at: 0.08 * c,
        count: 7,
        lean: 0.5,
        length: 0.8 * c,
        turn: Math.PI / 7,
        width: 0.44 * c,
      },
    ],
    { across: 1, along: 3 },
  );
  paintTips(flower, look.petal.base, look.petal.tip);
  flower.deleteAttribute("tip");
  flower.translate(0.05, 0.05, 0.05);
  const rest = joinColoured([
    part(
      lilyPadGeometry({ radius: 0.5, segments: 16 }),
      PAD_TONES[0] as number,
    ),
    part(
      latheBody(
        [
          [0, 0],
          [0.1 * c, 0],
          [0.2 * c, 0.18 * c],
          [0, 0.2 * c],
        ],
        8,
      ),
      0xf0_c4_3a,
      placed(0.05, 0.05, 0.05),
    ),
  ]);
  const joined = mergeGeometries([rest, flower]) as THREE.BufferGeometry;
  rest.dispose();
  flower.dispose();
  return joined;
}

// ---- The body

function lotusBody(setting: FestiveSetting) {
  const { grow, half, motion } = setting;
  const size = sizes(setting);
  const { ground, into, level, s } = size;
  const group = new THREE.Group();
  const folding = new THREE.Group();
  group.add(folding);
  const width = 2 * half + 1.2;

  // ---- The floor: the pond's dark bed, mud at the water's edge, grassy banks
  const floor = new THREE.PlaneGeometry(width, width, 44, 44).rotateX(
    -Math.PI / 2,
  );
  {
    const p = floor.attributes.position as THREE.BufferAttribute;
    const colour = new Float32Array(p.count * 3);
    const c = new THREE.Color();
    const bed = new THREE.Color(0x2e_44_30);
    const mud = new THREE.Color(0x8a_7a_52);
    const grass = new THREE.Color(0x62_a2_3e);
    const lush = new THREE.Color(0x48_86_32);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const g = into(x, z);
      p.setY(i, ground(x, z));
      c.copy(bed).lerp(mud, smoothStep(-1.4 * s, -0.1 * s, g));
      c.lerp(grass, smoothStep(0.15 * s, 0.7 * s, g));
      c.lerp(
        lush,
        (0.25 + 0.45 * smoothStep(1.4 * s, 3 * s, g)) *
          (0.5 + 0.5 * Math.sin(x * 1.3 + z * 0.7)),
      );
      c.multiplyScalar(
        0.94 + 0.06 * Math.sin(x * 2.1 + z * 0.9) * Math.sin(z * 1.7 - x * 0.6),
      );
      colour.set([c.r, c.g, c.b], i * 3);
    }
    floor.setAttribute("color", new THREE.BufferAttribute(colour, 3));
    floor.computeVertexNormals();
  }
  const banks = new THREE.Mesh(
    floor,
    new THREE.MeshStandardMaterial({ roughness: 0.95, vertexColors: true }),
  );
  banks.receiveShadow = true;
  folding.add(banks);

  // ---- The water: still, a little clear, paler at its edges
  const pond = half - 0.6 * s;
  const colourAt =
    (look: LotusLook) => (x: number, z: number, out: THREE.Color) =>
      shoreColour(look.water, -into(x, z), out, {
        fade: 4 * s,
        foam: 0.35 * s,
      });
  const water = waterSheet({
    breathe: 0.015,
    colourAt: colourAt(LOOKS.teal),
    depth: 2 * pond,
    level,
    motion,
    segments: 36,
    wave: 0.012 * s,
    width: 2 * pond,
  });
  // Things float just above the water: a light depth offset, so they show
  water.material.polygonOffsetFactor = -0.4;
  group.add(water.mesh);

  // ---- The flowers and buds (one mesh, repainted per look), their stalks, seed heads, leaves and pads
  const petals: THREE.BufferGeometry[] = [];
  const greens: ColouredPart[] = [];
  const stalk = (x: number, z: number, high: number, r: number) =>
    greens.push(
      part(
        new THREE.CylinderGeometry(r * 0.8, r, high + 0.2 * s, 5, 1, true),
        STALK,
        placed(x, level - 0.2 * s + (high + 0.2 * s) / 2, z),
      ),
    );
  for (const [u, v, high, k] of FLOWERS) {
    const x = u * s;
    const z = v * s;
    const c = 1.22 * k * s;
    const top = level + high * s;
    stalk(x, z, high * s, 0.07 * s);
    petals.push(petalRings(openRings(c)).applyMatrix4(placed(x, top, z, 1, u)));
    greens.push(...seedHead(c, placed(x, top, z)));
  }
  for (const [u, v, high] of BUDS) {
    const x = u * s;
    const z = v * s;
    const c = 0.95 * s;
    const top = level + high * s;
    stalk(x, z, high * s, 0.06 * s);
    petals.push(petalRings(budRings(c)).applyMatrix4(placed(x, top, z, 1, v)));
    greens.push(
      part(
        new THREE.SphereGeometry(
          0.16 * c,
          8,
          3,
          0,
          Math.PI * 2,
          Math.PI / 2,
          Math.PI / 2,
        ),
        STALK,
        placed(x, top + 0.06 * c, z),
      ),
    );
  }
  const petalGeometry = mergeGeometries(petals) as THREE.BufferGeometry;
  for (const one of petals) one.dispose();
  paintTips(petalGeometry, LOOKS.teal.petal.base, LOOKS.teal.petal.tip);
  folding.add(
    shadowed(
      new THREE.Mesh(
        petalGeometry,
        new THREE.MeshStandardMaterial({
          roughness: 0.55,
          side: THREE.DoubleSide,
          vertexColors: true,
        }),
      ),
    ),
  );
  for (const [i, [u, v, high, r]] of LEAVES.entries()) {
    const x = u * s;
    const z = v * s;
    stalk(x, z, high * s, 0.06 * s);
    greens.push(
      part(
        bowlLeafGeometry({ depth: 0.3, radius: r * s, wave: 0.09 }),
        [0x4e_92_3e, 0x5a_a0_46, 0x46_86_38][i % 3] as number,
        placed(
          x,
          level + high * s,
          z,
          1,
          i * 1.3,
          new THREE.Euler(
            0.12 * Math.sin(i * 2.1),
            0,
            0.12 * Math.cos(i * 1.7),
          ),
        ),
      ),
    );
  }
  const pad = lilyPadGeometry({ radius: 1, segments: 18 });
  for (const [i, [u, v, r]] of PADS.entries()) {
    greens.push(
      part(
        pad,
        PAD_TONES[i % 3] as number,
        placed(u * s, level + 0.045 * s, v * s, r * s, i * 2.3),
      ),
    );
  }

  // ---- Reeds and bulrushes at the water's edge on the far banks
  for (const [j, [u, v, k]] of REEDS.entries()) {
    const x = u * s;
    const z = v * s;
    const y = size.surface(x, z) - 0.1 * s;
    for (let i = 0; i < 8; i++) {
      greens.push(
        part(
          leafBlade({
            droop: 0.12 + 0.1 * Math.sin(i * 2.3),
            fold: 0.3,
            length: (2.8 + 0.8 * Math.sin(i * 1.7 + j)) * s * k,
            rise: 1.42,
            segments: 4,
            width: 0.24 * s * k,
          }),
          [0x6a_a0_44, 0x58_8e_3a, 0x7c_b0_4e][i % 3] as number,
          placed(x, y, z, 1, (i / 8) * Math.PI * 2 + j),
        ),
      );
    }
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + j;
      const high = (3.2 + 0.5 * Math.sin(i * 1.9 + j)) * s * k;
      const foot = placed(
        x + Math.cos(a) * 0.3 * s,
        y,
        z + Math.sin(a) * 0.3 * s,
        1,
        0,
        new THREE.Euler(0.08 * Math.sin(a), 0, 0.08 * Math.cos(a)),
      );
      greens.push(
        part(
          new THREE.CylinderGeometry(0.03 * s, 0.035 * s, high, 4),
          0x6a_8a_3a,
          foot.clone().multiply(placed(0, high / 2, 0)),
        ),
        part(
          new THREE.CapsuleGeometry(0.12 * s * k, 0.6 * s * k, 2, 6),
          0x6a_44_22,
          foot.clone().multiply(placed(0, high - 0.1 * s, 0)),
        ),
      );
    }
  }

  // ---- Grass in clumps all along the banks
  for (let gx = -half; gx <= half; gx += 1.1 * s) {
    for (let gz = -half; gz <= half; gz += 1.1 * s) {
      const x = gx + 0.5 * s * Math.sin(gz * 1.7 + gx);
      const z = gz + 0.5 * s * Math.sin(gx * 1.3 - gz);
      const g = into(x, z);
      if (g < 0.3 * s || g > 2.6 * s) continue;
      if (Math.max(Math.abs(x), Math.abs(z)) > half - 0.3 * s) continue;
      const y = ground(x, z) - 0.05 * s;
      for (let i = 0; i < 4; i++) {
        greens.push(
          part(
            leafBlade({
              droop: 0.6,
              fold: 0.3,
              length: (1.05 + 0.4 * Math.sin(x * 3.1 + i * 2)) * s,
              rise: 1.25,
              segments: 2,
              width: 0.18 * s,
            }),
            [0x6a_a8_44, 0x58_96_3a, 0x80_b8_50, 0x4e_8a_34][i] as number,
            placed(x, y, z, 1, i * 1.6 + x * 0.7),
          ),
        );
      }
    }
  }

  // ---- A frog on the near pad
  const [frogU, frogV] = PADS[PADS.length - 1] as readonly [
    number,
    number,
    number,
  ];
  greens.push(
    ...frogParts(
      placed(
        frogU * s + 0.2 * s,
        level + 0.06 * s,
        frogV * s + 0.1 * s,
        1.4 * s,
        Math.PI / 4,
      ),
    ),
  );
  folding.add(
    shadowed(
      new THREE.Mesh(
        joinColoured(greens),
        joinedMaterial({ roughness: 0.6, side: THREE.DoubleSide }),
      ),
    ),
  );

  // ---- Mossy stones along the banks
  folding.add(
    shadowed(
      new THREE.Mesh(
        rocks(
          STONES.map(([u, v, k]) => ({
            size: k * s,
            x: u * s,
            y: ground(u * s, v * s) - 0.15 * k * s,
            z: v * s,
          })),
          [0x9a_9a_8a, 0x8a_8e_7a, 0xa8_a4_94],
          11,
        ),
        joinedMaterial({ roughness: 0.9 }),
      ),
    ),
  );

  // ---- Koi just under the surface (they swim with motion on)
  const koi = new THREE.InstancedMesh(
    koiGeometry(),
    joinedMaterial({ roughness: 0.4 }),
    KOI.length,
  );
  koi.frustumCulled = false;
  for (const [i, fish] of KOI.entries()) {
    koi.setColorAt(i, new THREE.Color(fish[4]));
  }
  const swim = (time: number) => {
    for (const [i, [u, v, r, speed]] of KOI.entries()) {
      const a = i * 2.1 + time * speed;
      const turn = Math.atan2(
        -Math.sin(a) * Math.sign(speed),
        Math.cos(a) * Math.sign(speed),
      );
      koi.setMatrixAt(
        i,
        placed(
          u * s + Math.cos(a) * r * s,
          level - 0.02 * s,
          v * s + Math.sin(a) * r * s,
          1.9 * s,
          turn + 0.12 * Math.sin(time * 3 + i),
        ),
      );
    }
    koi.instanceMatrix.needsUpdate = true;
  };
  swim(1.2);
  group.add(koi);

  // ---- With motion on: dragonflies over the pond
  const darts = motion
    ? flyers({
        centre: new THREE.Vector3(0.5 * s, 0, 0.5 * s),
        count: 4,
        high: 3.6 * s,
        kind: "dragonfly",
        low: 1.6 * s,
        reach: 6.5 * s,
        size: 0.9 * grow,
      })
    : null;
  // The dragonflies show from the first frame on, so the close framing is the same with motion on or off
  let flying = true;
  if (darts) {
    darts.group.visible = false;
    group.add(darts.group);
  }

  return {
    frame(time: number) {
      water.frame(time);
      if (motion) swim(time + 1.2);
      if (darts) {
        darts.frame(time);
        darts.group.visible = flying;
      }
    },
    group,
    paint(id: LotusId) {
      const look = LOOKS[id];
      water.paint(colourAt(look));
      paintTips(petalGeometry, look.petal.base, look.petal.tip);
    },
    tallest: size.tallest,
    turn(k: number, t: number) {
      foldBody(folding, k);
      water.fade(t);
      koi.visible = t < 0.3;
      if (darts) {
        flying = t < 0.5;
        darts.group.visible = flying;
        darts.group.scale.setScalar(Math.max(0.001, 1 - t));
      }
    },
  };
}

const build = festiveScene<LotusId, LotusLook>({
  body: lotusBody,
  canopy: () => () => true,
  ids: LOTUS_IDS,
  looks: LOOKS,
  marks: { kind: (i) => (i % 2 === 0 ? "round" : "dot") },
  margin: 0.3,
  pieces(setting, look, kit) {
    const { back, big, grid, grow, inEye, sides, state } = setting;
    const { ground, into, level, s, spread } = sizes(setting);
    const { random } = kit;
    const clearOfPads = (cell: Module) =>
      PADS.every(
        ([u, v, r]) =>
          Math.hypot(cell.cx - u * s, cell.cz - v * s) > (r + 0.6) * s,
      ) &&
      FLOWERS.every(
        ([u, v]) => Math.hypot(cell.cx - u * s, cell.cz - v * s) > 1.2 * s,
      );

    // ---- Grass and wildflowers on the banks
    const bank = (cell: Module, from: number) =>
      !cell.eye && into(cell.cx, cell.cz) > from;
    const tufts = grassHedge({
      blades: foliageMaterial(bladeAtlas(), state, "blade", 0.7),
      cells: grid.darks.filter((cell) => bank(cell, 0.5 * s)),
      colours: [0x8e_c4_4e, 0x76_ac_3e, 0xa6_cc_5a],
      grow: grow * 0.6,
      inner: 0.5,
      rand: random,
    });
    if (tufts) {
      const m = new THREE.Matrix4();
      const p = new THREE.Vector3();
      for (let i = 0; i < tufts.count; i++) {
        tufts.getMatrixAt(i, m);
        p.setFromMatrixPosition(m);
        m.setPosition(p.x, p.y + ground(p.x, p.z) - 0.08, p.z);
        tufts.setMatrixAt(i, m);
      }
      tufts.instanceMatrix.needsUpdate = true;
      kit.group.add(tufts);
      kit.turn((k) => turnGrass(tufts, k));
    }
    const flowers = grassFlowers({
      cells: grid.darks.filter((cell) => bank(cell, 0.5 * s)),
      colours: [0xf6_f2_ea, 0xf8_d0_4a, 0xb4_8a_e8],
      grow: grow * 1.1,
      rand: random,
      tileOf: kit.tileOf,
    });
    for (const pose of flowers)
      pose.position.y += ground(pose.position.x, pose.position.z) - 0.1;
    kit.cards(flowers, foliageMaterial(flowerAtlas(), state, "card", 0.5));

    // ---- Leafy bushes on the far banks
    const bushes: CardPose[] = [];
    for (const [u, v, r] of [
      [-13, 0.6, 1.5],
      [0.6, -13, 1.5],
      [-13.4, -8.4, 1],
      [-8.4, -13.4, 1],
    ] as const) {
      const x = u * s;
      const z = v * s;
      const r1 = r * s;
      bushes.push(
        ...roundCards({
          centre: new THREE.Vector3(x, ground(x, z) + r1 * 0.35, z),
          count: Math.round(34 * r * r * spread),
          grid,
          high: r1 * 0.85,
          leaf: 1.7 * big,
          pull: true,
          radius: r1,
          rand: random,
          tileOf: kit.tileOf,
          tones: [0x9a_c8_5a, 0x7e_b4_4a, 0x62_9a_40, 0x3a_64_44],
        }),
      );
    }
    kit.cards(
      bushes,
      foliageMaterial(
        leafCardAtlas({
          heart: "#5e8a3a",
          shape: "oval",
          tip: "#c8e08a",
          vein: "#4a6e2e",
        }),
        state,
        "card",
      ),
    );

    // ---- Pads floating on the modules, some with a flower
    const spots = spacedDarks(
      grid.darks.filter(
        (cell) =>
          !cell.eye && into(cell.cx, cell.cz) < -0.7 * s && clearOfPads(cell),
      ),
      1.7 * big,
      random,
      Math.round(30 * big),
    );
    const padMaterial = pieceMaterial(state, {
      roughness: 0.6,
      vertexColors: true,
    });
    kit.solid(
      spots
        .filter((_, i) => i % 4 !== 3)
        .map((cell, i) => {
          const w = (1.1 + 0.5 * random()) * big;
          return kit.pose(
            cell,
            level + 0.03 * s,
            w,
            w,
            PAD_TONES[i % 4] as number,
            { jitter: 0.25, tip: 0.02 },
          );
        }),
      lilyPadGeometry({ radius: 0.5, segments: 16 }),
      padMaterial,
    );
    const blooms = spots
      .filter((_, i) => i % 4 === 3)
      .map((cell) =>
        kit.pose(cell, level + 0.03 * s, 1.4 * big, 1.4 * big, 0xff_ff_ff, {
          jitter: 0.2,
          tip: 0.02,
        }),
      );

    // ---- A lotus in bloom on a pad in each finder eye (a bush where an eye is on the bank)
    const eyeBlooms = [];
    for (const eye of [back, ...sides]) {
      const middle = grid.darks.find(
        (cell) =>
          cell.eyeCore &&
          inEye(cell, eye) &&
          Math.hypot(cell.cx - eye.x, cell.cz - eye.z) < 0.8,
      );
      if (!middle) continue;
      eyeBlooms.push(
        kit.pose(
          middle,
          Math.max(level + 0.03 * s, ground(middle.cx, middle.cz)),
          2.4 * big,
          2.4 * big,
          0xff_ff_ff,
          { jitter: 0, tip: 0.02 },
        ),
      );
    }
    const bloomMaterial = pieceMaterial(state, {
      roughness: 0.55,
      side: THREE.DoubleSide,
      vertexColors: true,
    });
    kit.solid(blooms, bloomGeometry(look, 1), bloomMaterial);
    kit.solid(eyeBlooms, bloomGeometry(look, 1.5), bloomMaterial);
  },
});

/** The scene: calm light, still water with koi, lotus flowers and dragonflies with motion on, a quick soft turn, seen closer (organic-view.ts). */
export const lotus: SceneDefinition = framedClose(
  {
    id: "lotus",
    limits: { maxW: 1, maxH: 1 },
    angled: ORGANIC_VIEW,
    ...ORGANIC_LIGHT,
    hero: ORGANIC_HERO,
    build,
  },
  CLOSE_FRAMING,
);
