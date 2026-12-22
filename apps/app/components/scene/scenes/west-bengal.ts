import * as THREE from "three";
import { createRandom } from "../random";
import {
  type FestiveLook,
  type FestiveSetting,
  festiveScene,
} from "./organic-festive-kit";
import {
  bladeAtlas,
  type CardPose,
  crownSprays,
  crownWood,
  foliageMaterial,
  grassHedge,
  type LeafPaint,
  leafCardAtlas,
  type Module,
  ORGANIC_HERO,
  ORGANIC_LIGHT,
  ORGANIC_VIEW,
  sprayCrown,
} from "./organic-kit";
import { bananaClump, shrinkAway } from "./organic-plants-kit";
import {
  foldBody,
  pieceMaterial,
  placeCards,
  roofTexture,
  shadowed,
  shiftedGrid,
  spacedDarks,
} from "./organic-solids";
import {
  box,
  brassPotGeometry,
  brickTexture,
  floorPicture,
  hipRoofGeometry,
  insideOutline,
  liftTufts,
  lotusGeometry,
  mergeByMaterial,
  mergeParts,
  type Outline,
  type Part,
  Props,
  padGeometry,
  palmParts,
  placed,
  post,
  ribbonGeometry,
  soilTexture,
  stoneTexture,
  turnTo,
  waterSheet,
} from "./organic-states-kit";
import { paintTexture } from "./parts";
import type { SceneDefinition } from "./types";

/**
 * A Bengal courtyard in the organic look. Seen from straight above it is a
 * plain code: the dark modules under the round floor in its family, the
 * rest in the ground's, the finder eyes deeper. At an angle the floor is
 * grass and a round red floor stands a step up in its middle, an
 * alpana painted on it in white: a central lotus, a ring of leaves with
 * curls between them, a scalloped edge and a band of the look's colour.
 * Behind it a mud hut with a cream wall over a red skirting, its door and
 * shutters in the look's colour, stands on a raised plinth with a bamboo
 * verandah under a tiled roof that bows up to its ridge and droops to its
 * corners. At the side a small pond with brick steps down to it holds
 * lotus pads, lotus flowers and three white ducks; a coconut palm leans
 * over it and banana plants, two trees, hibiscus bushes and grass grow
 * about.
 * Along the near edge a yellow tram of two cars stands on its track under
 * its wire. With motion on the tram rolls along its track and back, the
 * ducks paddle round the pond, the water ripples and the palm sways. As it
 * turns the palm, the bananas and the trees shrink into their feet, the
 * floor, hut, steps and tram fold down, the grass, painting and water fade
 * and every pad, flower, bush, tuft and leaf comes down onto its module.
 * The colour choice is the floor's family seen from above, and the
 * painting's band and the hut's door and shutters at an angle.
 */

export const WEST_BENGAL_IDS = ["leaf", "indigo", "teal"] as const;
type WestBengalId = (typeof WEST_BENGAL_IDS)[number];

interface WestBengalLook extends FestiveLook {
  /** The hut's door and shutters */
  trim: number;
  /** The painting's band (CSS) */
  band: string;
}

const LATERITE = [0x7a_4a_26, 0x80_50_2a, 0x74_46_22, 0x86_54_2e] as const;
const FLECKS = [0xe8_3a_2a, 0xf4_c8_2a] as const;
const STONE = [0xee_e4_d0, 0xe0_d6_c0] as const;

const LOOKS: Record<WestBengalId, WestBengalLook> = {
  leaf: {
    canopy: [0x1a_66_36, 0x1e_6c_3a, 0x18_60_30, 0x20_72_3e],
    ground: LATERITE,
    eye: 0x0e_3a_1c,
    flecks: FLECKS,
    stone: STONE,
    trim: 0x2a_7a_44,
    band: "#2a8a4a",
  },
  indigo: {
    canopy: [0x26_3e_92, 0x2a_46_9e, 0x22_38_86, 0x2e_4a_a4],
    ground: [0x2e_54_26, 0x32_5a_2a, 0x2a_4e_22, 0x36_5e_2e],
    eye: 0x16_22_5a,
    flecks: FLECKS,
    stone: STONE,
    trim: 0x2a_4a_a8,
    band: "#2a4aa8",
  },
  teal: {
    canopy: [0x12_62_6e, 0x16_68_74, 0x10_5c_68, 0x1a_6e_7a],
    ground: LATERITE,
    eye: 0x08_36_3e,
    flecks: FLECKS,
    stone: STONE,
    trim: 0x16_7a_86,
    band: "#16808c",
  },
};

const PALM_LOOK = {
  frond: 0x5a_9a_34,
  nut: 0x8a_7a_2a,
  ring: 0x6a_5a_48,
  trunk: 0xa8_98_80,
  young: 0x9a_c8_4a,
};

const LEAF: LeafPaint = {
  heart: "#5a8a34",
  shape: "oval",
  tip: "#d8ecb0",
  vein: "#c4dca0",
};
const LEAVES = [0x6a_9a_3a, 0x5a_8e_32, 0x7a_a8_46, 0x4e_7e_2c] as const;

/** Where things stand (x, z of the code's half). */
const TREES = [
  { x: -0.8, z: 0.22, big: 0.62, seed: 71 },
  { x: 0.16, z: -0.88, big: 0.52, seed: 77 },
] as const;
const PALM = { x: 0.94, z: -0.08 } as const;
const BANANAS = { x: 0.92, z: 0.32, plants: 2 } as const;

/** The sizes every part shares, for a code `half` wide (x and z are the slab's own). */
function sizes({ big, grow, half }: FestiveSetting) {
  return {
    floor: 0.3 * grow,
    /** The round floor's middle, radius and height */
    court: [0.02 * half, 0.02 * half] as const,
    courtRadius: 0.47 * half,
    courtHigh: 0.28 * grow,
    /** The hut's middle, its turn (its front faces the floor) and its width */
    hut: [-0.55 * half, -0.6 * half] as const,
    hutTurn: 0.62,
    hutWidth: 0.8 * half,
    hutDepth: 6 * big,
    /** The pond's middle and radius */
    pond: [0.6 * half, -0.5 * half] as const,
    pondRadius: 0.3 * half,
    /** The track's line (z) along the near-left edge, its half gauge */
    track: 0.82 * half,
    gauge: 0.55 * big,
    wire: 5.4 * grow,
    palm: 10 * grow,
  };
}

/** The pond's edge: a rounded, slightly uneven outline. */
function pondOutline(setting: FestiveSetting): Outline {
  const { pond, pondRadius } = sizes(setting);
  const [px, pz] = pond;
  return Array.from({ length: 30 }, (_, i) => {
    const a = (i / 30) * Math.PI * 2;
    const r =
      pondRadius * (1 + 0.1 * Math.sin(3 * a + 1) + 0.05 * Math.sin(5 * a + 2));
    return [px + Math.cos(a) * r, pz + Math.sin(a) * r * 0.92] as const;
  });
}

/** Whether (x, z) lies under the hut and its plinth (with `pad` round it). */
function underHut(setting: FestiveSetting, x: number, z: number, pad = 0) {
  const { hut, hutDepth, hutTurn, hutWidth } = sizes(setting);
  const dx = x - hut[0];
  const dz = z - hut[1];
  // Into the hut's own frame (its front to +z)
  const c = Math.cos(hutTurn);
  const s = Math.sin(hutTurn);
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  return (
    Math.abs(lx) < hutWidth / 2 + 0.6 + pad &&
    Math.abs(lz) < hutDepth / 2 + 0.8 + pad
  );
}

/**
 * The alpana: white rice-paste lines on the red floor, clear elsewhere so
 * the floor shows through. A band of `band` (CSS) at the rim between two
 * white lines, a scalloped edge with dots inside it, a ring of twelve
 * pointed leaves with curls between them and a lotus of two rings of
 * petals in the middle.
 */
function alpanaTexture(band: string): THREE.CanvasTexture {
  const texture = paintTexture(512, 512, (context) => {
    const c = 256;
    const white = "#fff8ee";
    const ring = (r: number) => {
      context.beginPath();
      context.arc(c, c, r, 0, Math.PI * 2);
      context.stroke();
    };
    const petal = (a: number, from: number, to: number, wide: number) => {
      const ux = Math.cos(a);
      const uy = Math.sin(a);
      const mid = from + (to - from) * 0.45;
      context.beginPath();
      context.moveTo(c + ux * from, c + uy * from);
      context.quadraticCurveTo(
        c + ux * mid - uy * wide,
        c + uy * mid + ux * wide,
        c + ux * to,
        c + uy * to,
      );
      context.quadraticCurveTo(
        c + ux * mid + uy * wide,
        c + uy * mid - ux * wide,
        c + ux * from,
        c + uy * from,
      );
      context.closePath();
    };
    context.clearRect(0, 0, 512, 512);
    context.lineCap = "round";
    context.lineJoin = "round";
    // The band at the rim between two white lines
    context.strokeStyle = band;
    context.lineWidth = 18;
    ring(240);
    context.strokeStyle = white;
    context.lineWidth = 6;
    ring(251);
    ring(229);
    // A scalloped edge, a dot inside each scallop
    context.lineWidth = 7;
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      context.beginPath();
      context.arc(
        c + Math.cos(a) * 206,
        c + Math.sin(a) * 206,
        20,
        a - Math.PI / 2,
        a + Math.PI / 2,
      );
      context.stroke();
      context.fillStyle = white;
      context.beginPath();
      context.arc(
        c + Math.cos(a) * 214,
        c + Math.sin(a) * 214,
        4.5,
        0,
        Math.PI * 2,
      );
      context.fill();
    }
    context.lineWidth = 6;
    ring(186);
    // Twelve pointed leaves, cut hollow, a curl between each two
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      context.fillStyle = white;
      petal(a, 84, 178, 34);
      context.fill();
      context.globalCompositeOperation = "destination-out";
      petal(a, 98, 164, 20);
      context.fill();
      context.globalCompositeOperation = "source-over";
      context.fillStyle = white;
      petal(a, 112, 150, 7);
      context.fill();
      const b = a + Math.PI / 12;
      const x = c + Math.cos(b) * 146;
      const y = c + Math.sin(b) * 146;
      context.lineWidth = 5;
      context.beginPath();
      context.arc(x, y, 12, b, b + Math.PI * 1.6);
      context.stroke();
      context.beginPath();
      context.arc(
        c + Math.cos(b) * 112,
        c + Math.sin(b) * 112,
        5,
        0,
        Math.PI * 2,
      );
      context.fill();
    }
    context.lineWidth = 6;
    ring(78);
    // The lotus: eight white petals, eight of the band's colour inside them
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      context.fillStyle = white;
      petal(a, 18, 70, 22);
      context.fill();
    }
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * Math.PI * 2;
      context.fillStyle = band;
      petal(a, 14, 50, 13);
      context.fill();
    }
    context.fillStyle = white;
    context.beginPath();
    context.arc(c, c, 15, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = band;
    context.beginPath();
    context.arc(c, c, 6, 0, Math.PI * 2);
    context.fill();
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/**
 * The hut, standing on y = 0 with its plinth's middle at the origin and
 * its front to +z: mud parts (plinth, steps, walls and skirting), trim
 * parts (door and shutters, the look's colour), wood parts (frames and
 * bamboo posts) and the roof's geometry.
 */
function hutParts(width: number, depth: number, big: number, grow: number) {
  const mud: Part[] = [];
  const trim: Part[] = [];
  const wood: Part[] = [];
  const plinth = 0.5 * grow;
  const block = 0.6 * depth;
  const high = 2.8 * grow;
  const back = -depth / 2;
  const face = back + block;
  // The raised plinth and two steps up to it
  mud.push({
    colour: 0xa8_80_56,
    geometry: box(width + 0.4 * big, plinth, depth + 0.3 * big),
  });
  for (let k = 0; k < 2; k++) {
    mud.push({
      colour: 0x9e_78_50,
      geometry: box(1.7 * big, plinth * ((2 - k) / 3), 0.45 * big),
      matrix: placed(0, 0, depth / 2 + 0.15 * big + (k + 0.5) * 0.45 * big),
    });
  }
  // The walls, cream over a red skirting
  mud.push(
    {
      colour: 0xf0_e4_ca,
      geometry: box(width, high, block),
      matrix: placed(0, plinth, back + block / 2),
    },
    {
      colour: 0xa8_44_2a,
      geometry: box(width + 0.06, 0.6 * grow, block + 0.06),
      matrix: placed(0, plinth, back + block / 2),
    },
  );
  // A door in a frame, a shuttered window either side
  wood.push({
    colour: 0x5a_3a_22,
    geometry: box(1.35 * big, 1.95 * grow, 0.1),
    matrix: placed(0, plinth, face + 0.05),
  });
  trim.push({
    geometry: box(1.05 * big, 1.8 * grow, 0.14),
    matrix: placed(0, plinth, face + 0.07),
  });
  for (const side of [-1, 1]) {
    const x = side * width * 0.3;
    wood.push({
      colour: 0x5a_3a_22,
      geometry: box(1.05 * big, 1 * grow, 0.1),
      matrix: placed(x, plinth + 0.8 * grow, face + 0.05),
    });
    trim.push({
      geometry: box(0.82 * big, 0.82 * grow, 0.14),
      matrix: placed(x, plinth + 0.89 * grow, face + 0.07),
    });
  }
  // Bamboo posts along the verandah's front
  const front = depth / 2 - 0.35 * big;
  const count = Math.max(3, Math.round(width / (2.6 * big)));
  const shaft = post(0.13 * big, high - 0.15 * grow, 6);
  for (let k = 0; k < count; k++) {
    const x = -width / 2 + 0.3 * big + (k * (width - 0.6 * big)) / (count - 1);
    wood.push({
      colour: 0xc8_b0_7a,
      geometry: shaft,
      matrix: placed(x, plinth, front),
    });
  }
  // The roof over walls and verandah, bowed to its ridge, drooping at the corners
  const roof = hipRoofGeometry({
    depth,
    droop: 0.6 * grow,
    overhang: 0.6 * big,
    repeat: 1.6,
    ridge: width * 0.4,
    rise: 2.6 * grow,
    width,
  }).translate(0, plinth + high - 0.12 * grow, 0);
  return { mud, plinth, roof, trim, wood };
}

/** A white duck about 1.3 long along +z on y = 0 (floating): body, tail, head and an orange beak. */
function duckParts(): Part[] {
  const white = 0xf8_f4_ec;
  return [
    {
      colour: white,
      geometry: new THREE.SphereGeometry(0.5, 10, 7).scale(0.72, 0.5, 1.15),
      matrix: placed(0, 0.18, 0),
    },
    {
      colour: white,
      geometry: new THREE.ConeGeometry(0.2, 0.42, 5).rotateX(-1.1),
      matrix: placed(0, 0.38, -0.55),
    },
    {
      colour: white,
      geometry: new THREE.SphereGeometry(0.24, 8, 6),
      matrix: placed(0, 0.62, 0.44),
    },
    {
      colour: 0xf0_9a_2a,
      geometry: new THREE.ConeGeometry(0.09, 0.3, 5).rotateX(Math.PI / 2),
      matrix: placed(0, 0.6, 0.74),
    },
  ];
}

/**
 * The tram: two cars coupled, about `2 * length` long along x with its
 * middle at the origin on y = 0 (the rails' top): a dark underframe, a
 * yellow body with a cream window band and dark windows, a pale roof, and
 * a trolley pole from the front car's roof up to `wire`.
 */
function tramParts(big: number, grow: number, wire: number): Part[] {
  const yellow = 0xf2_c0_2a;
  const cream = 0xfa_f2_dc;
  const dark = 0x2e_2c_2a;
  const glass = 0x34_44_56;
  const length = 5.4 * big;
  const wide = 1.9 * big;
  const parts: Part[] = [];
  for (const side of [-1, 1]) {
    const x = side * (length / 2 + 0.22 * big);
    parts.push(
      {
        colour: dark,
        geometry: box(length - 0.8 * big, 0.4 * grow, wide - 0.4 * big),
        matrix: placed(x, 0.05, 0),
      },
      {
        colour: yellow,
        geometry: box(length, 1.05 * grow, wide),
        matrix: placed(x, 0.4 * grow, 0),
      },
      {
        colour: cream,
        geometry: box(length, 0.85 * grow, wide),
        matrix: placed(x, 1.45 * grow, 0),
      },
      {
        colour: yellow,
        geometry: box(length, 0.32 * grow, wide),
        matrix: placed(x, 2.3 * grow, 0),
      },
      {
        colour: 0xdc_d8_d0,
        geometry: box(length - 0.2 * big, 0.2 * grow, wide - 0.15 * big),
        matrix: placed(x, 2.62 * grow, 0),
      },
      {
        colour: 0xc8_c4_bc,
        geometry: box(length * 0.62, 0.16 * grow, wide * 0.42),
        matrix: placed(x, 2.82 * grow, 0),
      },
      // A lamp at the car's outer end
      {
        colour: 0xff_f4_d0,
        geometry: box(0.08, 0.26 * grow, 0.36 * big),
        matrix: placed(x + side * (length / 2 + 0.03), 0.95 * grow, 0),
      },
      // The end window
      {
        colour: glass,
        geometry: box(0.08, 0.6 * grow, wide * 0.62),
        matrix: placed(x + side * (length / 2 + 0.02), 1.57 * grow, 0),
      },
    );
    // Five windows down each side
    for (let k = 0; k < 5; k++) {
      const wx = x - length / 2 + ((k + 0.5) * length) / 5;
      for (const face of [-1, 1]) {
        parts.push({
          colour: glass,
          geometry: box(0.74 * big, 0.6 * grow, 0.08),
          matrix: placed(wx, 1.57 * grow, (face * wide) / 2),
        });
      }
    }
  }
  // The coupling between the cars
  parts.push({
    colour: dark,
    geometry: box(0.7 * big, 0.3 * grow, 0.5 * big),
    matrix: placed(0, 0.35 * grow, 0),
  });
  // The trolley pole: from the front car's roof back and up to the wire
  const foot = new THREE.Vector3(length * 0.78, 2.98 * grow, 0);
  const reach = 2.6 * big;
  const rise = wire - foot.y;
  const pole = Math.hypot(reach, rise);
  parts.push(
    {
      colour: dark,
      geometry: box(0.5 * big, 0.16 * grow, 0.5 * big),
      matrix: placed(foot.x, foot.y - 0.08 * grow, 0),
    },
    {
      colour: dark,
      geometry: post(0.05 * big, pole, 5),
      matrix: new THREE.Matrix4()
        .makeTranslation(foot.x, foot.y, 0)
        .multiply(new THREE.Matrix4().makeRotationZ(Math.atan2(reach, rise))),
    },
  );
  return parts;
}

function westBengalBody(setting: FestiveSetting) {
  const { big, grow, half, motion, seed } = setting;
  const size = sizes(setting);
  const group = new THREE.Group();
  const folding = new THREE.Group();
  group.add(folding);
  const look = LOOKS.leaf;

  // ---- Grass over the whole floor
  const reach = half + 0.6;
  const square: Outline = [
    [-reach, -reach],
    [reach, -reach],
    [reach, reach],
    [-reach, reach],
  ];
  const ground = waterSheet({
    colour: 0x9e_b8_62,
    drift: 0,
    map: soilTexture(),
    outline: square,
    repeat: 3,
    roughness: 0.95,
    sky: 0.1,
    y: size.floor,
  });
  group.add(ground.mesh);

  // ---- The round red floor a step up, the alpana on it
  const [cx, cz] = size.court;
  const radius = size.courtRadius;
  const court = new THREE.Group();
  folding.add(court);
  const floorMesh = new THREE.Mesh(
    mergeParts([
      {
        colour: 0x8e_3c_26,
        geometry: new THREE.CylinderGeometry(
          radius + 0.4 * big,
          radius + 0.5 * big,
          0.14 * grow,
          64,
        ).translate(0, 0.07 * grow, 0),
      },
      {
        colour: 0xb4_46_2c,
        geometry: new THREE.CylinderGeometry(
          radius,
          radius,
          size.courtHigh,
          64,
        ).translate(0, size.courtHigh / 2, 0),
      },
    ]),
    new THREE.MeshStandardMaterial({ roughness: 0.5, vertexColors: true }),
  );
  floorMesh.position.set(cx, size.floor - 0.04, cz);
  floorMesh.receiveShadow = true;
  court.add(floorMesh);
  const alpanaMaps = new Map<WestBengalId, THREE.Texture>();
  const alpana = floorPicture({
    map: alpanaTexture(look.band),
    width: radius * 2,
    x: cx,
    y: size.floor - 0.04 + size.courtHigh + 0.02,
    z: cz,
  });
  alpanaMaps.set("leaf", alpana.material.map as THREE.Texture);
  court.add(alpana.mesh);

  // ---- The hut
  const [hx, hz] = size.hut;
  const hut = hutParts(size.hutWidth, size.hutDepth, big, grow);
  const hutGroup = new THREE.Group();
  hutGroup.position.set(hx, size.floor - 0.02, hz);
  hutGroup.rotation.y = size.hutTurn;
  const trimMaterial = new THREE.MeshStandardMaterial({
    color: look.trim,
    roughness: 0.7,
    vertexColors: true,
  });
  const roofMaterial = new THREE.MeshStandardMaterial({
    map: roofTexture("#c0603a", "#7a3420", "#e08a5a"),
    roughness: 0.8,
    side: THREE.DoubleSide,
  });
  hutGroup.add(
    shadowed(
      new THREE.Mesh(
        mergeParts(hut.mud),
        new THREE.MeshStandardMaterial({ roughness: 0.95, vertexColors: true }),
      ),
    ),
    shadowed(new THREE.Mesh(mergeParts(hut.trim), trimMaterial)),
    shadowed(
      new THREE.Mesh(
        mergeParts(hut.wood),
        new THREE.MeshStandardMaterial({ roughness: 0.7, vertexColors: true }),
      ),
    ),
    shadowed(new THREE.Mesh(hut.roof, roofMaterial)),
  );
  folding.add(hutGroup);
  /** A point in the hut's own frame, in the slab's. */
  const hutAt = (x: number, z: number) => {
    const c = Math.cos(size.hutTurn);
    const s = Math.sin(size.hutTurn);
    return [hx + x * c + z * s, hz - x * s + z * c] as const;
  };

  // ---- The pond: water, a muddy bank round it, brick steps down to it
  const outline = pondOutline(setting);
  const [px, pz] = size.pond;
  const water = waterSheet({
    colour: 0x3a_7a_66,
    outline,
    repeat: 4,
    sky: 0.25,
    y: size.floor + 0.04,
  });
  water.mesh.renderOrder = 2;
  group.add(water.mesh);
  const bankMaterial = new THREE.MeshStandardMaterial({
    color: 0x7a_66_44,
    depthWrite: false,
    map: soilTexture(),
    polygonOffset: true,
    polygonOffsetFactor: -1,
    roughness: 0.95,
    transparent: true,
  });
  const bank = new THREE.Mesh(
    ribbonGeometry(
      [...outline, outline[0] as readonly [number, number]],
      1.1 * big,
      size.floor + 0.03,
      2,
    ),
    bankMaterial,
  );
  bank.renderOrder = 1;
  bank.receiveShadow = true;
  group.add(bank);
  // Brick steps on the side towards the floor, down into the water
  const toward = Math.atan2(cz - pz, cx - px);
  const edge = size.pondRadius * 0.98;
  const gx = px + Math.cos(toward) * edge;
  const gz = pz + Math.sin(toward) * edge;
  const ghat: Part[] = [];
  for (let k = 0; k < 4; k++) {
    ghat.push({
      geometry: box(2.6 * big, (0.5 - 0.12 * k) * grow, 0.6 * big),
      matrix: placed(0, 0, (k - 1) * 0.6 * big),
    });
  }
  for (const side of [-1, 1]) {
    ghat.push({
      geometry: box(0.45 * big, 0.75 * grow, 2.6 * big),
      matrix: placed(side * 1.5 * big, 0, 0.4 * big),
    });
  }
  const steps = new THREE.Mesh(
    mergeParts(ghat, 1.2),
    new THREE.MeshStandardMaterial({
      map: brickTexture("#b8583a", "#e8d4bc"),
      roughness: 0.9,
      vertexColors: true,
    }),
  );
  steps.position.set(gx, size.floor - 0.02, gz);
  // Its +z into the pond
  steps.rotation.y = Math.atan2(-Math.cos(toward), -Math.sin(toward));
  folding.add(shadowed(steps));

  // ---- Clay pots by the steps and on the verandah
  const potGeometry = brassPotGeometry();
  const pots: Part[] = [];
  const side = toward + Math.PI / 2;
  for (const [along, out, k] of [
    [2.3, 0.9, 1.5],
    [2.6, -0.6, 1.2],
  ] as const) {
    pots.push({
      geometry: potGeometry,
      matrix: placed(
        gx + Math.cos(side) * along * big + Math.cos(toward) * out * big,
        size.floor,
        gz + Math.sin(side) * along * big + Math.sin(toward) * out * big,
        0,
        k * big,
      ),
    });
  }
  for (const [x, z, k] of [
    [-0.34, 0.36, 1.4],
    [0.36, 0.38, 1.2],
  ] as const) {
    const [wx, wz] = hutAt(x * size.hutWidth, z * size.hutDepth);
    pots.push({
      geometry: potGeometry,
      matrix: placed(wx, size.floor + hut.plinth - 0.02, wz, 0, k * big),
    });
  }
  folding.add(
    shadowed(
      new THREE.Mesh(
        mergeParts(pots),
        new THREE.MeshStandardMaterial({ color: 0xb0_5a_36, roughness: 0.85 }),
      ),
    ),
  );

  // ---- Three ducks paddling round the pond
  const ducks = new THREE.Group();
  ducks.position.set(px, size.floor + 0.04, pz);
  const duck = duckParts();
  const flock: Part[] = [];
  for (const [r, a] of [
    [0.55, 0.4],
    [0.62, 1.1],
    [0.4, 3.6],
  ] as const) {
    const d = r * size.pondRadius;
    const turn = new THREE.Matrix4()
      .makeTranslation(Math.cos(a) * d, 0, Math.sin(a) * d)
      // Facing round the pond (anticlockwise seen from above)
      .multiply(new THREE.Matrix4().makeRotationY(-a))
      .multiply(new THREE.Matrix4().makeScale(1.1 * big, 1.1 * big, 1.1 * big));
    for (const part of duck) {
      flock.push({
        ...part,
        matrix: turn.clone().multiply(part.matrix ?? new THREE.Matrix4()),
      });
    }
  }
  ducks.add(
    shadowed(
      new THREE.Mesh(
        mergeParts(flock),
        new THREE.MeshStandardMaterial({ roughness: 0.6, vertexColors: true }),
      ),
    ),
  );
  folding.add(ducks);

  // ---- The track along the near-left edge, its wire on two poles
  const track = new THREE.Group();
  const line = size.track;
  const long = 2 * (half + 0.45);
  const bed = new THREE.Mesh(
    mergeParts([{ geometry: box(long, 0.12, 2.8 * big) }], 1.4),
    new THREE.MeshStandardMaterial({
      color: 0xa4_9e_94,
      map: stoneTexture("#e4e0d8", "#a8a298", 3, 0.5),
      roughness: 0.9,
      vertexColors: true,
    }),
  );
  bed.position.set(0, size.floor - 0.04, line);
  bed.receiveShadow = true;
  track.add(bed);
  const rails: Part[] = [];
  for (const side of [-1, 1]) {
    rails.push(
      {
        colour: 0x5a_58_56,
        geometry: box(long, 0.1, 0.16),
        matrix: placed(0, 0.08, side * size.gauge),
      },
      {
        colour: 0xd8_d6_d2,
        geometry: box(long, 0.03, 0.1),
        matrix: placed(0, 0.18, side * size.gauge),
      },
    );
  }
  const wireY = size.wire;
  for (const end of [-1, 1]) {
    const x = end * (half - 0.4);
    const outer = 1.7 * big;
    rails.push(
      {
        colour: 0x4a_56_4c,
        geometry: post(0.12 * big, wireY - size.floor + 0.5 * grow, 6),
        matrix: placed(x, -0.04, outer),
      },
      {
        colour: 0x4a_56_4c,
        geometry: box(0.1, 0.1, outer + 0.2),
        matrix: placed(x, wireY - size.floor + 0.2 * grow, outer / 2),
      },
    );
  }
  rails.push({
    colour: 0x3a_3a_3a,
    geometry: box(long - 0.6, 0.05, 0.05),
    matrix: placed(0, wireY - size.floor + 0.2 * grow - 0.05, 0),
  });
  const railMesh = new THREE.Mesh(
    mergeParts(rails),
    new THREE.MeshStandardMaterial({
      metalness: 0.3,
      roughness: 0.5,
      vertexColors: true,
    }),
  );
  railMesh.position.set(0, size.floor, line);
  track.add(shadowed(railMesh));
  folding.add(track);
  // The tram on it, standing a little right of the middle until it moves
  const tram = new THREE.Mesh(
    mergeParts(
      tramParts(big, grow, wireY - size.floor - 0.18 + 0.2 * grow - 0.05),
    ),
    new THREE.MeshStandardMaterial({ roughness: 0.5, vertexColors: true }),
  );
  const rest = 0.16 * half;
  tram.position.set(rest, size.floor + 0.18, line);
  folding.add(shadowed(tram));
  const run = half - (5.4 * big + 0.22 * big) - 0.8;
  const phase = Math.asin(Math.min(0.99, rest / (1.3 * run)));

  // ---- A coconut palm leaning over the pond, banana plants, two trees
  const palms = new Props(
    palmParts({
      lean: 3.6 * grow,
      look: PALM_LOOK,
      reach: 4.4 * grow,
      seed: 9,
      tall: size.palm,
    }),
    [
      {
        scale: 1,
        turn: turnTo(px - PALM.x * half, pz - PALM.z * half),
        x: PALM.x * half,
        y: size.floor - 0.1,
        z: PALM.z * half,
      },
    ],
  );
  group.add(palms.group);
  const random = createRandom(seed + 13);
  const plants = Array.from({ length: BANANAS.plants }, (_, k) => ({
    tall: (4.4 - 0.5 * k) * grow,
    turn: k * 2.1,
    x: (k - (BANANAS.plants - 1) / 2) * 1.4 * big,
    z: (k % 2) * 0.8 * big,
  }));
  const bananas = new THREE.Group();
  bananas.add(
    bananaClump({
      dry: 0xb0_9a_5a,
      leaf: 0x5a_a8_3a,
      plants,
      rand: random,
      stem: 0x8a_a8_4a,
    }).group,
  );
  bananas.position.set(BANANAS.x * half, size.floor - 0.1, BANANAS.z * half);
  folding.add(bananas);
  const woodsLoose = new THREE.Group();
  for (const tree of treeSprays(setting)) {
    const wood = crownWood({
      colour: 0x6e_5a_44,
      limbGap: 1.8 * grow,
      radius: 0.45 * grow * tree.big,
      rand: createRandom(seed + tree.seed + 9),
      rings: 1,
      sprays: tree.sprays,
    });
    wood.group.position.set(tree.x, size.floor - 0.1, tree.z);
    woodsLoose.add(wood.group);
  }
  const woods = mergeByMaterial(woodsLoose);
  group.add(woods);

  return {
    frame(time: number) {
      water.frame(time);
      palms.frame(time);
      if (motion) {
        const u = Math.max(
          -1,
          Math.min(1, 1.3 * Math.sin((time * Math.PI * 2) / 30 + phase)),
        );
        tram.position.x = run * u;
        ducks.rotation.y = -time * 0.06;
      }
    },
    group,
    paint(id: WestBengalId) {
      const chosen = LOOKS[id];
      trimMaterial.color.setHex(chosen.trim);
      let map = alpanaMaps.get(id);
      if (!map) {
        map = alpanaTexture(chosen.band);
        alpanaMaps.set(id, map);
      }
      alpana.material.map = map;
      alpana.material.needsUpdate = true;
    },
    tallest: size.palm * 1.12 + 1.5 * grow,
    turn(k: number, t: number) {
      foldBody(folding, k);
      palms.turn(k);
      shrinkAway(woods, k);
      shrinkAway(bananas, k);
      ground.turn(t);
      alpana.turn(t);
      water.turn(t);
      const left = 1 - Math.min(1, t / 0.45);
      bankMaterial.opacity = left;
      bank.visible = left > 0.01;
    },
  };
}

function treeSprays(setting: FestiveSetting) {
  const { big, grow, half, seed } = setting;
  return TREES.map((tree) => ({
    big: tree.big,
    seed: tree.seed,
    sprays: crownSprays(
      {
        axis: -Math.PI / 4,
        base: 3 * grow * tree.big,
        open: 0.6,
        reach: [4.2 * big * tree.big, 3.6 * big * tree.big],
        tiers: 3,
        top: 8.5 * grow * tree.big,
      },
      createRandom(seed + tree.seed),
    ),
    x: tree.x * half,
    z: tree.z * half,
  }));
}

/** Whether a point (x, z) is on the round floor. */
function onCourt(setting: FestiveSetting, x: number, z: number, pad = 0) {
  const { court, courtRadius } = sizes(setting);
  return Math.hypot(x - court[0], z - court[1]) < courtRadius + pad;
}

const build = festiveScene<WestBengalId, WestBengalLook>({
  body: westBengalBody,
  canopy: (setting) => (cell) => onCourt(setting, cell.cx, cell.cz),
  ids: WEST_BENGAL_IDS,
  looks: LOOKS,
  marks: { kind: (i) => (i % 2 === 0 ? "round" : "blossom") },
  margin: 0.4,
  pieces(setting, _look, kit) {
    const { big, grid, grow, state } = setting;
    const size = sizes(setting);
    const { random } = kit;
    const outline = pondOutline(setting);
    const [px, pz] = size.pond;
    const inPond = (cell: Module, pad = 0) =>
      insideOutline(outline, cell.cx, cell.cz) &&
      Math.hypot(cell.cx - px, cell.cz - pz) < size.pondRadius * 0.9 - pad;
    // Lotus pads and flowers on the pond
    const pond = grid.darks.filter((cell) => !cell.eye && inPond(cell, 0.4));
    const padCells = spacedDarks(pond, 1.8 * big, random, Math.round(14 * big));
    const padSet = kit.solid(
      padCells.map((cell, i) =>
        kit.pose(
          cell,
          size.floor + 0.06,
          (1.3 + 0.2 * (i % 3)) * big,
          1,
          0x4e_8e_2e,
          {
            jitter: 0.25,
            tip: 0.04,
          },
        ),
      ),
      padGeometry(),
      pieceMaterial(state, { roughness: 0.55, vertexColors: true }),
    );
    if (padSet) padSet.mesh.castShadow = false;
    const flowerCells = spacedDarks(
      pond.filter((cell) => !padCells.includes(cell)),
      3 * big,
      random,
      Math.round(5 * big),
    );
    const lotusSet = kit.solid(
      flowerCells.map((cell, i) =>
        kit.pose(
          cell,
          size.floor + 0.08,
          1.1 * big,
          1.1 * grow,
          i % 3 === 2 ? 0xf6_f0_f4 : 0xf0_7a_b0,
          {
            jitter: 0.2,
            tip: 0.1,
          },
        ),
      ),
      lotusGeometry(),
      pieceMaterial(state, { roughness: 0.6, vertexColors: true }),
    );
    if (lotusSet) lotusSet.mesh.castShadow = false;
    // The lanes: off the floor, the pond, the hut, the track and the trees
    const lanes = grid.darks.filter(
      (cell) =>
        !cell.eye &&
        !onCourt(setting, cell.cx, cell.cz, 0.9) &&
        !(
          insideOutline(outline, cell.cx, cell.cz) ||
          Math.hypot(cell.cx - px, cell.cz - pz) < size.pondRadius + 0.6
        ) &&
        !underHut(setting, cell.cx, cell.cz) &&
        cell.cz < size.track - 2 * big,
    );
    // Hibiscus bushes round the floor and by the hut
    const bushCells = spacedDarks(
      lanes.filter((cell) => onCourt(setting, cell.cx, cell.cz, 4 * big)),
      3.2 * big,
      random,
      Math.round(9 * big),
    );
    const bush = mergeParts([
      { geometry: new THREE.IcosahedronGeometry(0.5, 1).scale(1, 0.8, 1) },
      {
        geometry: new THREE.IcosahedronGeometry(0.36, 1).scale(1, 0.85, 1),
        matrix: placed(0.32, 0.08, 0.18),
      },
    ]);
    bush.translate(0, 0.26, 0);
    kit.solid(
      bushCells.map((cell, i) =>
        kit.pose(
          cell,
          size.floor,
          (1.2 + 0.3 * (i % 3)) * big,
          1.1 * grow,
          [0x3e_7a_2e, 0x4a_86_34, 0x36_6e_28][i % 3] as number,
          {
            jitter: 0.25,
            tip: 0.05,
          },
        ),
      ),
      bush,
      pieceMaterial(state, { flatShading: true, roughness: 0.85 }),
    );
    // Their red flowers
    const blooms = mergeParts(
      [
        [0.3, 0.72, 0.2],
        [-0.28, 0.6, 0.26],
        [0.05, 0.8, -0.3],
        [0.5, 0.5, 0.35],
      ].map(([x, y, z]) => ({
        geometry: new THREE.IcosahedronGeometry(0.11, 0),
        matrix: placed(x as number, y as number, z as number),
      })),
    );
    kit.solid(
      bushCells.map((cell, i) =>
        kit.pose(
          cell,
          size.floor,
          (1.2 + 0.3 * (i % 3)) * big,
          1.1 * grow,
          0xe0_24_2a,
          {
            jitter: 0.25,
            tip: 0.05,
          },
        ),
      ),
      blooms,
      pieceMaterial(state, { roughness: 0.7 }),
    );
    // Grass in the lanes
    const blades = foliageMaterial(bladeAtlas(), state, "blade", 0.7);
    const tufts = grassHedge({
      blades,
      cells: lanes.filter((cell) => !bushCells.includes(cell)),
      colours: [0x6a_9a_3a, 0x5e_8e_32, 0x7e_aa_46, 0x52_82_2e],
      grow: grow * 0.4,
      inner: 0.22,
      rand: random,
    });
    if (tufts) {
      liftTufts(tufts, () => size.floor);
      kit.group.add(tufts);
      kit.turn((k) => {
        tufts.visible = k < 0.985;
        tufts.scale.y = Math.max(0.001, 1 - Math.min(1, k / 0.6));
      });
    }
    // The tree's leaves
    const leaves = foliageMaterial(leafCardAtlas(LEAF), state, "card");
    const cards: CardPose[] = [];
    for (const tree of treeSprays(setting)) {
      cards.push(
        ...placeCards(
          sprayCrown({
            grid: shiftedGrid(grid, tree.x, tree.z),
            leaf: 1.1 * grow,
            rand: random,
            sprays: tree.sprays,
            sun: setting.side.sun,
            tileOf: kit.tileOf,
            tones: { lit: LEAVES, mix: 0.35, shade: 0x36_56_22 },
            view: setting.side.toward,
          }),
          tree.x,
          size.floor - 0.1,
          tree.z,
        ),
      );
    }
    kit.cards(cards, leaves);
  },
});

/** The scene: warm calm light and one soft shadow, the tram rolling, the ducks paddling, the water rippling and the palm swaying with motion on, a quick soft turn. */
export const westBengal: SceneDefinition = {
  id: "west-bengal",
  limits: { maxW: 1, maxH: 1 },
  angled: ORGANIC_VIEW,
  ...ORGANIC_LIGHT,
  hero: ORGANIC_HERO,
  build,
};
