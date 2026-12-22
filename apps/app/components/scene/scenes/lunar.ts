import * as THREE from "three";
import {
  type ColouredPart,
  type FestiveLook,
  type FestiveSetting,
  festiveScene,
  fixedPieceMaterial,
  groupsOf,
  joinColoured,
  paperLanternGeometry,
  swag,
} from "./organic-festive-kit";
import { circlePoints, ringHomes } from "./organic-food-kit";
import {
  airBox,
  createDrift,
  createTwinkle,
  foliageMaterial,
  type LeafPaint,
  leafCardAtlas,
  type Module,
  ORGANIC_HERO,
  ORGANIC_LIGHT,
  ORGANIC_VIEW,
} from "./organic-kit";
import { bentTube, shrinkAway } from "./organic-plants-kit";
import {
  bodyMaterial,
  fadeBody,
  foldBody,
  latheBody,
  lyingCards,
  pieceMaterial,
  shadowed,
  spacedDarks,
  woodTexture,
} from "./organic-solids";
import { CLOSE_FRAMING, framedClose } from "./organic-view";
import { paintTexture } from "./parts";
import type { SceneDefinition } from "./types";

/**
 * The Lunar New Year in the organic look. Seen from straight above it is
 * a plain code: the dark modules under the table in the look's deep
 * colour, the rest a shade apart, the finder eyes their own. At an angle
 * the tiles pale to stone and a low round table in red lacquer stands on
 * them with a bamboo steamer of dumplings, a plate of mandarin oranges and
 * red envelopes; two plum trees in blossom stand in the side finder eyes
 * with a string of round red paper lanterns hung between them behind the
 * table, a bowl of oranges sits in the back eye, small lanterns glow on
 * the floor at the front, and envelopes, oranges and blossom petals lie
 * about. With motion on the lanterns glow and sway a little and petals
 * drift down. As it turns the trees and the string shrink away, the table
 * folds into the slab and every dumpling, orange, envelope and petal
 * comes down onto its module. No figures, no writing.
 */

export const LUNAR_IDS = ["crimson", "amber", "jade"] as const;
type LunarId = (typeof LUNAR_IDS)[number];

const LOOKS: Record<LunarId, FestiveLook> = {
  // Lantern red on a dark wood floor
  crimson: {
    canopy: [0x70_10_16, 0x64_0e_14, 0x7a_14_1a, 0x5c_0c_12],
    ground: [0x3a_1e_1a, 0x42_22_1c, 0x34_1a_18, 0x4a_26_1e],
    eye: 0x6a_4a_08,
    flecks: [0xf2_b8_2a],
    stone: [0xd8_cc_bc, 0xca_bc_aa],
  },
  // Gold and amber
  amber: {
    canopy: [0x76_48_08, 0x6a_40_06, 0x80_4e_0c, 0x62_3a_04],
    ground: [0x3a_24_16, 0x42_28_18, 0x34_20_14, 0x48_2c_1a],
    eye: 0x7a_10_16,
    flecks: [0xe8_3a_2a],
    stone: [0xda_d0_bc, 0xcc_c0_aa],
  },
  // Jade green
  jade: {
    canopy: [0x0e_4a_36, 0x0c_42_30, 0x12_52_3c, 0x0a_3c_2c],
    ground: [0x1e_2c_28, 0x22_32_2c, 0x1a_28_24, 0x26_36_30],
    eye: 0x7a_10_16,
    flecks: [0xf2_b8_2a],
    stone: [0xd2_d0_c4, 0xc4_c2_b6],
  },
};

/** Lantern red, the oranges, the envelopes */
const RED = 0xd8_1e_1e;
const ORANGES = [0xff_8a_14, 0xf6_7a_0e, 0xff_9a_22] as const;
const ENVELOPE = 0xc8_14_1a;
/** Plum blossom, pink and white */
const BLOSSOM = [0xf6_a6_c0, 0xff_d6_e2, 0xf0_8a_ae] as const;
/** A blossom petal, tinted by its tone */
const PETAL: LeafPaint = { heart: "#ffe8ef", shape: "oval", tip: "#ffffff" };

/** Sizes every part shares, for a code `half` wide. */
function sizes({ big, grow, half }: FestiveSetting) {
  const tree = 10 * grow;
  const spread = (big / grow) ** 0.8;
  return {
    /** The hanging lanterns' scale (about 1.24 tall at 1) */
    lantern: 3 * big ** 0.5,
    /** Where the table's top is */
    legs: 2 * grow ** 0.6,
    /** The rug's radius */
    rug: 0.62 * half,
    /** The things on the table */
    ware: big ** 0.7,
    /** The table top's radius */
    table: 4.8 * big ** 0.85,
    tallest: tree * spread + 2 * grow,
    /** The trees' height before `spread` */
    tree,
    /** How much bigger the trees are drawn on a long link */
    spread,
  };
}

/** Where the table's things stand: the steamer at its back, the plate at its front, the teapot and a closed steamer to the sides. */
function tableSpots(setting: FestiveSetting) {
  const { back, side } = setting;
  const { table } = sizes(setting);
  const toBack = new THREE.Vector3(back.x, 0, back.z).normalize();
  const toward = new THREE.Vector3(side.toward.x, 0, side.toward.z).normalize();
  const across = new THREE.Vector3(toward.z, 0, -toward.x);
  return {
    plate: toward.clone().multiplyScalar(0.42 * table),
    stack: across
      .clone()
      .multiplyScalar(-0.62 * table)
      .addScaledVector(toward, 0.12 * table),
    steamer: toBack.clone().multiplyScalar(0.3 * table),
    teapot: across
      .clone()
      .multiplyScalar(0.62 * table)
      .addScaledVector(toward, 0.12 * table),
  };
}

/** A plum tree in blossom, about `tall` high: a bent trunk, six spreading branches with a twig each, pink and white flowers thick along them. */
function plumTree(
  tall: number,
  seed: number,
): {
  blossom: THREE.BufferGeometry;
  branches: THREE.CatmullRomCurve3[];
  tips: THREE.Vector3[];
  wood: THREE.BufferGeometry;
} {
  let s = seed;
  const rand = () => {
    s = (s * 16_807) % 2_147_483_647;
    return (s - 1) / 2_147_483_646;
  };
  const woods: THREE.BufferGeometry[] = [];
  const flowers: ColouredPart[] = [];
  const tips: THREE.Vector3[] = [];
  const branches: THREE.CatmullRomCurve3[] = [];
  const trunkTop = new THREE.Vector3(0.45, tall * 0.5, -0.2);
  woods.push(
    bentTube(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(-0.4, tall * 0.22, 0.25),
        trunkTop,
      ]),
      (u) => 0.6 - 0.28 * u,
      10,
      8,
    ),
  );
  const flower = blossomGeometry();
  const colour = new THREE.Color();
  const bloom = (
    curve: THREE.Curve<THREE.Vector3>,
    count: number,
    from: number,
  ) => {
    for (let f = 0; f < count; f++) {
      const u = from + (1 - from) * (f / (count - 1)) ** 0.7;
      const at = curve
        .getPointAt(u)
        .add(
          new THREE.Vector3(
            (rand() - 0.5) * 1.2,
            (rand() - 0.3) * 0.9,
            (rand() - 0.5) * 1.2,
          ),
        );
      colour.setHex(BLOSSOM[f % 3] as number);
      const size = 0.9 + rand() * 0.5;
      flowers.push({
        colour: colour.clone(),
        geometry: flower,
        matrix: new THREE.Matrix4().compose(
          at,
          new THREE.Quaternion().setFromEuler(
            new THREE.Euler(
              rand() * 1.4 - 0.7,
              rand() * 6.3,
              rand() * 1.4 - 0.7,
            ),
          ),
          new THREE.Vector3(size, size, size),
        ),
      });
    }
  };
  for (let b = 0; b < 6; b++) {
    const a = (b / 6) * Math.PI * 2 + rand() * 0.5;
    const reach = tall * (0.24 + 0.1 * rand());
    const tip = trunkTop
      .clone()
      .add(
        new THREE.Vector3(
          Math.cos(a) * reach,
          tall * (0.16 + 0.22 * rand()),
          Math.sin(a) * reach,
        ),
      );
    const bend = trunkTop
      .clone()
      .lerp(tip, 0.5)
      .add(new THREE.Vector3(0, -0.3 - rand() * 0.4, 0));
    const curve = new THREE.CatmullRomCurve3([trunkTop, bend, tip]);
    woods.push(bentTube(curve, (u) => 0.3 - 0.22 * u, 8, 6));
    branches.push(curve);
    tips.push(tip);
    bloom(curve, 24, 0.25);
    // A twig off its middle, up and to one side
    const from = curve.getPointAt(0.55);
    const twigTip = from
      .clone()
      .add(
        new THREE.Vector3(
          Math.cos(a + 1.2) * reach * 0.35,
          tall * 0.14,
          Math.sin(a + 1.2) * reach * 0.35,
        ),
      );
    const twig = new THREE.CatmullRomCurve3([
      from,
      from
        .clone()
        .lerp(twigTip, 0.5)
        .add(new THREE.Vector3(0, -0.15, 0)),
      twigTip,
    ]);
    woods.push(bentTube(twig, (u) => 0.13 - 0.09 * u, 5, 5));
    bloom(twig, 8, 0.2);
  }
  const wood = joinColoured(
    woods.map((geometry) => ({
      colour: new THREE.Color(0x4a_30_24),
      geometry,
      matrix: new THREE.Matrix4(),
    })),
  );
  return { blossom: joinColoured(flowers), branches, tips, wood };
}

/** A plum flower: five round petals round a darker heart, flat, about 0.7 across. */
function blossomGeometry(): THREE.BufferGeometry {
  const rim = 10;
  const positions = [0, 0.04, 0];
  const shades = [0.7, 0.7, 0.7];
  const index: number[] = [];
  for (let i = 0; i <= rim; i++) {
    const a = (i / rim) * Math.PI * 2;
    const r = 0.35 * (0.55 + 0.45 * Math.abs(Math.cos((a * 5) / 2)) ** 0.6);
    positions.push(Math.cos(a) * r, 0, Math.sin(a) * r);
    shades.push(1, 1, 1);
    if (i > 0) index.push(0, i + 1, i);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(shades, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** A string of red firecrackers `length` long hanging down from y = 0: a cord, a knot, crackers sticking out round it, gold-capped, a tassel at the foot. */
function firecrackerGeometry(length: number): THREE.BufferGeometry {
  const red = new THREE.Color(0xd8_1a_1a);
  const gold = new THREE.Color(0xe8_b8_3a);
  const parts: ColouredPart[] = [
    {
      colour: new THREE.Color(0x9a_14_14),
      geometry: new THREE.CylinderGeometry(0.04, 0.04, length, 4),
      matrix: new THREE.Matrix4().makeTranslation(0, -length / 2, 0),
    },
    {
      colour: red,
      geometry: new THREE.SphereGeometry(0.18, 8, 5),
      matrix: new THREE.Matrix4().makeTranslation(0, -0.12, 0),
    },
    {
      colour: gold,
      geometry: new THREE.ConeGeometry(0.14, 0.5, 6),
      matrix: new THREE.Matrix4().makeTranslation(0, -length - 0.1, 0),
    },
  ];
  const cracker = new THREE.CylinderGeometry(0.1, 0.1, 0.5, 6);
  const cap = new THREE.CylinderGeometry(0.106, 0.106, 0.09, 6);
  const count = 14;
  const up = new THREE.Vector3(0, 1, 0);
  for (let k = 0; k < count; k++) {
    const y = -0.4 - (k / (count - 1)) * (length - 0.6);
    const a = k * 2.4;
    const tilt = 1.2;
    const out = new THREE.Vector3(
      Math.cos(a) * Math.sin(tilt),
      -Math.cos(tilt),
      Math.sin(a) * Math.sin(tilt),
    );
    const q = new THREE.Quaternion().setFromUnitVectors(up, out);
    const base = new THREE.Vector3(0, y, 0);
    parts.push(
      {
        colour: red,
        geometry: cracker,
        matrix: new THREE.Matrix4().compose(
          base.clone().addScaledVector(out, 0.3),
          q,
          new THREE.Vector3(1, 1, 1),
        ),
      },
      {
        colour: gold,
        geometry: cap,
        matrix: new THREE.Matrix4().compose(
          base.clone().addScaledVector(out, 0.56),
          q,
          new THREE.Vector3(1, 1, 1),
        ),
      },
    );
  }
  return joinColoured(parts);
}

/** A dumpling, about 1 long: a pleated crest along a soft crescent, standing on y = 0. */
function dumplingGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.SphereGeometry(0.5, 12, 7);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    let y = position.getY(i);
    let z = position.getZ(i) * 0.62;
    y = y < 0 ? y * 0.45 : y * 0.8 + 0.05 * Math.sin(x * 28) * (y / 0.5);
    // Its crest pinched thin, the whole bent into a crescent
    if (y > 0.2) z *= 1 - (y - 0.2) * 1.4;
    z += 0.22 * (x / 0.5) ** 2;
    position.setXYZ(i, x, y + 0.23, z - 0.1);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A mandarin orange, about 1 across, a leaf at its top. Groups: 0 the fruit, 1 the leaf. */
function orangeGeometry(): THREE.BufferGeometry {
  const fruit = new THREE.SphereGeometry(0.5, 10, 7);
  fruit.scale(1, 0.86, 1).translate(0, 0.43, 0);
  const leaf = new THREE.SphereGeometry(0.2, 6, 3);
  leaf.scale(1.4, 0.2, 0.6).translate(0.18, 0.88, 0);
  return groupsOf([fruit, leaf]);
}

/** A red envelope lying flat, 1 by 0.7, a small gold square on it (no writing). Groups: 0 the paper, 1 the gold. */
function envelopeGeometry(): THREE.BufferGeometry {
  const paper = new THREE.BoxGeometry(1, 0.1, 0.7).translate(0, 0.05, 0);
  const gold = new THREE.PlaneGeometry(0.3, 0.3)
    .rotateX(-Math.PI / 2)
    .rotateY(Math.PI / 4)
    .translate(0, 0.104, 0);
  return groupsOf([paper, gold]);
}

/** A gold ingot, about 1 long: a boat with turned-up ends and a round hump in its middle, standing on y = 0. Two groups, both gold. */
function ingotGeometry(): THREE.BufferGeometry {
  const boat = new THREE.SphereGeometry(0.5, 12, 6);
  const position = boat.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i) * 0.62;
    const lifted =
      y > 0 ? y * 0.4 + 0.26 * (x / 0.5) ** 2 * (y / 0.5) : y * 0.5;
    position.setXYZ(i, x, lifted + 0.25, z);
  }
  boat.computeVertexNormals();
  const hump = new THREE.SphereGeometry(0.22, 8, 5);
  hump.scale(1, 0.9, 1).translate(0, 0.36, 0);
  return groupsOf([boat, hump]);
}

/** A round porcelain teapot about 2 wide and 1.4 tall: a red band, a spout, a handle and a knob on its lid. */
function teapotGeometry(): THREE.BufferGeometry {
  const white = new THREE.Color(0xf4_f0_e6);
  const body = latheBody(
    [
      [0, 0],
      [0.55, 0],
      [0.85, 0.25],
      [0.95, 0.6],
      [0.85, 0.95],
      [0.55, 1.12],
      [0.45, 1.16],
      [0.4, 1.24],
      [0, 1.27],
    ],
    20,
  );
  const spout = bentTube(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.75, 0.45, 0),
      new THREE.Vector3(1.15, 0.7, 0),
      new THREE.Vector3(1.32, 1.05, 0),
    ]),
    (u) => 0.15 - 0.06 * u,
    6,
    6,
  );
  const handle = new THREE.TorusGeometry(0.32, 0.06, 5, 10, Math.PI).rotateZ(
    Math.PI / 2,
  );
  return joinColoured([
    { colour: white, geometry: body, matrix: new THREE.Matrix4() },
    { colour: white, geometry: spout, matrix: new THREE.Matrix4() },
    {
      colour: white,
      geometry: handle,
      matrix: new THREE.Matrix4().makeTranslation(-0.86, 0.62, 0),
    },
    {
      colour: new THREE.Color(0xc8_1e_1e),
      geometry: new THREE.TorusGeometry(0.955, 0.05, 4, 24).rotateX(
        Math.PI / 2,
      ),
      matrix: new THREE.Matrix4().makeTranslation(0, 0.6, 0),
    },
    {
      colour: new THREE.Color(0xc8_1e_1e),
      geometry: new THREE.SphereGeometry(0.13, 8, 5),
      matrix: new THREE.Matrix4().makeTranslation(0, 1.33, 0),
    },
  ]);
}

/** The round rug under the table: deep red, a gold border, a ring of gold coins and a ring of cloud scallops (no writing), its edge soft. */
function rugTexture(): THREE.CanvasTexture {
  const texture = paintTexture(512, 512, (context) => {
    context.clearRect(0, 0, 512, 512);
    const field = context.createRadialGradient(256, 256, 120, 256, 256, 254);
    field.addColorStop(0, "#a8141c");
    field.addColorStop(0.9, "#940f18");
    field.addColorStop(0.97, "#940f18");
    field.addColorStop(1, "#940f1800");
    context.fillStyle = field;
    context.beginPath();
    context.arc(256, 256, 254, 0, Math.PI * 2);
    context.fill();
    const gold = "#e8b84a";
    context.strokeStyle = gold;
    context.fillStyle = gold;
    const ring = (r: number, width: number) => {
      context.lineWidth = width;
      context.beginPath();
      context.arc(256, 256, r, 0, Math.PI * 2);
      context.stroke();
    };
    ring(232, 10);
    ring(216, 3);
    // Coins with square holes
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * Math.PI * 2;
      const x = 256 + Math.cos(a) * 188;
      const y = 256 + Math.sin(a) * 188;
      context.beginPath();
      context.arc(x, y, 17, 0, Math.PI * 2);
      context.fill();
      context.save();
      context.translate(x, y);
      context.rotate(a);
      context.fillStyle = "#940f18";
      context.fillRect(-5, -5, 10, 10);
      context.restore();
    }
    // Cloud scallops
    context.lineWidth = 5;
    for (let k = 0; k < 28; k++) {
      const a = (k / 28) * Math.PI * 2;
      context.beginPath();
      context.arc(
        256 + Math.cos(a) * 150,
        256 + Math.sin(a) * 150,
        14,
        a - Math.PI / 2,
        a + Math.PI / 2,
      );
      context.stroke();
    }
    ring(134, 3);
  });
  return texture;
}

function lunarBody(setting: FestiveSetting) {
  const { back, big, grow, half, motion, sides, side } = setting;
  const size = sizes(setting);
  const spots = tableSpots(setting);
  const group = new THREE.Group();
  const folding = new THREE.Group();
  group.add(folding);

  // ---- The rug under the table (it fades as the code turns)
  const rugMaterial = new THREE.MeshStandardMaterial({
    depthWrite: false,
    map: rugTexture(),
    polygonOffset: true,
    polygonOffsetFactor: -2,
    roughness: 0.95,
    transparent: true,
  });
  const rug = new THREE.Mesh(
    new THREE.CircleGeometry(size.rug, 48).rotateX(-Math.PI / 2),
    rugMaterial,
  );
  rug.position.y = 0.02;
  rug.receiveShadow = true;
  group.add(rug);

  // ---- The round table in red lacquer: a thick top with a gold rim, an apron, four legs
  const lacquer = new THREE.MeshStandardMaterial({
    color: 0x9a_14_18,
    roughness: 0.32,
  });
  const gold = new THREE.MeshStandardMaterial({
    color: 0xd8_a8_3a,
    metalness: 0.6,
    roughness: 0.3,
  });
  const top = new THREE.Mesh(
    latheBody(
      [
        [0, size.legs - 0.45],
        [size.table - 0.25, size.legs - 0.45],
        [size.table, size.legs - 0.25],
        [size.table, size.legs],
        [0, size.legs],
      ],
      56,
    ),
    lacquer,
  );
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(size.table, 0.08, 6, 56).rotateX(Math.PI / 2),
    gold,
  );
  rim.position.y = size.legs - 0.03;
  const apron = new THREE.Mesh(
    new THREE.CylinderGeometry(
      size.table * 0.86,
      size.table * 0.86,
      0.5,
      48,
      1,
      true,
    ),
    lacquer,
  );
  apron.position.y = size.legs - 0.7;
  const apronTrim = new THREE.Mesh(
    new THREE.TorusGeometry(size.table * 0.86, 0.06, 5, 48).rotateX(
      Math.PI / 2,
    ),
    gold,
  );
  apronTrim.position.y = size.legs - 0.95;
  folding.add(shadowed(top), shadowed(rim), shadowed(apron), apronTrim);
  for (let l = 0; l < 4; l++) {
    const a = (l / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = new THREE.Mesh(
      latheBody(
        [
          [0, 0],
          [0.34, 0],
          [0.22, 0.3],
          [0.28, size.legs - 0.8],
          [0, size.legs - 0.7],
        ],
        10,
      ),
      lacquer,
    );
    leg.position.set(
      Math.cos(a) * size.table * 0.76,
      0,
      Math.sin(a) * size.table * 0.76,
    );
    folding.add(shadowed(leg));
  }

  // ---- On the table: an open steamer at the back, a plate at the front,
  // a teapot and a closed steamer to the sides
  const bamboo = bodyMaterial(
    0xff_ff_ff,
    woodTexture("#c8a066", "#a67c44"),
    0.7,
  );
  const steamer = new THREE.Mesh(
    latheBody(
      [
        [0, 0],
        [2.4, 0],
        [2.5, 0.1],
        [2.5, 0.9],
        [2.3, 0.92],
        [2.3, 0.2],
        [0, 0.2],
      ],
      36,
    ),
    bamboo,
  );
  steamer.scale.setScalar(size.ware);
  steamer.position.set(spots.steamer.x, size.legs, spots.steamer.z);
  const plate = new THREE.Mesh(
    latheBody(
      [
        [0, 0],
        [1.6, 0],
        [2.1, 0.2],
        [2.2, 0.3],
        [2.05, 0.3],
        [1.6, 0.14],
        [0, 0.12],
      ],
      36,
    ),
    new THREE.MeshStandardMaterial({ color: 0xf4_f0_e6, roughness: 0.35 }),
  );
  plate.scale.setScalar(size.ware);
  plate.position.set(spots.plate.x, size.legs, spots.plate.z);
  const stack = new THREE.Mesh(
    latheBody(
      [
        [0, 0],
        [1.35, 0],
        [1.4, 0.06],
        [1.4, 0.66],
        [1.32, 0.72],
        [1.4, 0.78],
        [1.4, 1.38],
        [1.32, 1.44],
        [1.38, 1.5],
        [1.2, 1.72],
        [0.8, 1.9],
        [0.3, 1.98],
        [0, 2],
      ],
      30,
    ),
    bamboo,
  );
  stack.scale.setScalar(size.ware);
  stack.position.set(spots.stack.x, size.legs, spots.stack.z);
  const teapot = new THREE.Mesh(
    teapotGeometry(),
    new THREE.MeshStandardMaterial({ roughness: 0.3, vertexColors: true }),
  );
  teapot.scale.setScalar(1.3 * size.ware);
  teapot.position.set(spots.teapot.x, size.legs, spots.teapot.z);
  teapot.rotation.y = Math.atan2(side.toward.x, side.toward.z) + 0.6;
  folding.add(
    shadowed(steamer),
    shadowed(plate),
    shadowed(stack),
    shadowed(teapot),
  );

  // ---- A bowl in the back eye (oranges and ingots in it are pieces)
  const bowl = new THREE.Mesh(
    latheBody(
      [
        [0, 0],
        [1.2, 0],
        [2.2, 0.5],
        [2.7, 1.1],
        [2.75, 1.2],
        [2.6, 1.2],
        [2.1, 0.7],
        [0, 0.55],
      ],
      36,
    ),
    lacquer,
  );
  bowl.position.set(back.x, 0, back.z);
  folding.add(shadowed(bowl));

  // ---- Plum trees in blossom in the side eyes, each with a string of
  // firecrackers; big paper lanterns strung between them behind the table
  const living = new THREE.Group();
  const woodMaterial = new THREE.MeshStandardMaterial({
    roughness: 0.85,
    vertexColors: true,
  });
  const blossomMaterial = new THREE.MeshStandardMaterial({
    roughness: 0.6,
    side: THREE.DoubleSide,
    vertexColors: true,
  });
  const crackerMaterial = new THREE.MeshStandardMaterial({
    roughness: 0.45,
    vertexColors: true,
  });
  const crackers = firecrackerGeometry(3 * grow ** 0.5);
  const ends: THREE.Vector3[] = [];
  // Each tree shrinks away into its own foot
  const trees: THREE.Group[] = [];
  for (const [i, eye] of sides.entries()) {
    const tree = plumTree(size.tree, 7 + i * 11);
    const at = new THREE.Vector3(eye.x, 0, eye.z);
    const one = new THREE.Group();
    one.position.copy(at);
    const drawn = new THREE.Group();
    drawn.scale.setScalar(size.spread);
    one.add(drawn);
    // The flowers take shadows but cast none (they are many and thin)
    const flowers = new THREE.Mesh(tree.blossom, blossomMaterial);
    flowers.receiveShadow = true;
    drawn.add(shadowed(new THREE.Mesh(tree.wood, woodMaterial)), flowers);
    // The firecrackers hang from the branch that reaches most towards the middle
    const inward = new THREE.Vector3(-eye.x, 0, -eye.z).normalize();
    const branch = [...tree.branches].sort(
      (a, b) =>
        b.getPointAt(1).clone().setY(0).dot(inward) -
        a.getPointAt(1).clone().setY(0).dot(inward),
    )[0];
    if (branch) {
      const string = new THREE.Mesh(crackers, crackerMaterial);
      string.position.copy(branch.getPointAt(0.75));
      drawn.add(string);
    }
    trees.push(one);
    group.add(one);
    // The lanterns' string ties to the branch tip nearest the back
    const tip = tree.tips
      .map((t) => t.clone().multiplyScalar(size.spread).add(at))
      .sort(
        (a, b) =>
          a.distanceTo(new THREE.Vector3(back.x, a.y, back.z)) -
          b.distanceTo(new THREE.Vector3(back.x, b.y, back.z)),
      )[0] as THREE.Vector3;
    ends.push(tip);
  }
  const middle = new THREE.Vector3(back.x, 0, back.z)
    .multiplyScalar(0.45)
    .setY(Math.min(ends[0]?.y ?? 6, ends[1]?.y ?? 6) - 0.4);
  const halves = [
    swag(ends[0] as THREE.Vector3, middle, 0.5),
    swag(middle, ends[1] as THREE.Vector3, 0.5),
  ];
  const cord = new THREE.MeshStandardMaterial({
    color: 0x8a_1a_14,
    roughness: 0.6,
  });
  for (const curve of halves) {
    living.add(
      new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.06, 4), cord),
    );
  }
  // The lanterns hang along the string on cords of two lengths
  const hangs: THREE.Vector3[] = [];
  const perHalf = Math.max(2, Math.round(2 * big ** 0.5));
  for (const curve of halves) {
    for (let k = 1; k <= perHalf; k++) {
      hangs.push(curve.getPointAt(k / (perHalf + 1)));
    }
  }
  hangs.push(middle.clone());
  const drops = hangs.map((_, i) => 0.4 + 1.24 * size.lantern + (i % 2) * 0.8);
  const paper = new THREE.MeshStandardMaterial({
    color: RED,
    emissive: RED,
    emissiveIntensity: 0.35,
    roughness: 0.55,
  });
  const lanterns = new THREE.InstancedMesh(
    paperLanternGeometry(8, 0.86),
    [paper, gold],
    hangs.length,
  );
  const matrix = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const scale = new THREE.Vector3(1, 1, 1).multiplyScalar(size.lantern);
  const placeLanterns = (time: number) => {
    for (const [i, at] of hangs.entries()) {
      e.set(
        0.05 * Math.sin(time * 1.3 + i),
        0,
        0.05 * Math.sin(time * 1.1 + i * 2),
      );
      q.setFromEuler(e);
      const offset = new THREE.Vector3(0, -(drops[i] ?? 0), 0).applyQuaternion(
        q,
      );
      matrix.compose(at.clone().add(offset), q, scale);
      lanterns.setMatrixAt(i, matrix);
    }
    lanterns.instanceMatrix.needsUpdate = true;
  };
  placeLanterns(0);
  living.add(shadowed(lanterns));
  // Their cords
  for (const [i, at] of hangs.entries()) {
    const length = (drops[i] ?? 0) - 1.2 * size.lantern;
    const string = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, length, 4).translate(
        0,
        -length / 2,
        0,
      ),
      cord,
    );
    string.position.copy(at);
    living.add(string);
  }
  group.add(living);

  // ---- The air: lantern glow and falling blossom (built only with motion on)
  const effects = [];
  if (motion) {
    effects.push(
      createTwinkle(
        hangs.map((at, i) =>
          at
            .clone()
            .add(
              new THREE.Vector3(0, -(drops[i] ?? 0) + 0.71 * size.lantern, 0),
            ),
        ),
        [0xff_6a_3a, 0xff_8a_4a],
        2 * size.lantern,
        "soft",
      ),
      createDrift({
        ...airBox(half, size.tallest),
        colours: BLOSSOM,
        count: Math.round(22 * big ** 0.75),
        fall: [0.9, 1.8],
        shape: "petal",
        size: 0.8 * grow,
        sway: 1.4,
      }),
    );
  }

  return {
    effects,
    frame: (time: number) => placeLanterns(time),
    group,
    tallest: size.tallest,
    turn(k: number, t: number) {
      foldBody(folding, k);
      shrinkAway(living, k, 0.4);
      for (const tree of trees) shrinkAway(tree, k);
      fadeBody(rug, [rugMaterial], t, 0.1, 0.5);
    },
  };
}

const build = festiveScene<LunarId, FestiveLook>({
  body: lunarBody,
  canopy: (setting) => {
    const { table } = sizes(setting);
    return (cell) => cell.r < table + 0.3;
  },
  ids: LUNAR_IDS,
  looks: LOOKS,
  marks: { kind: (i) => (i % 2 === 0 ? "round" : "dot") },
  pieces(setting, _look, kit) {
    const { back, big, grid, inEye, side, sides, state } = setting;
    const size = sizes(setting);
    const spots = tableSpots(setting);
    const { random } = kit;
    const taken = new Set<number>();
    const free = (cell: Module) => !cell.eye && !taken.has(cell.index);
    const scale = size.ware;
    const goldPiece = fixedPieceMaterial(state, {
      color: 0xe8_b8_3a,
      metalness: 0.55,
      roughness: 0.3,
    });

    // ---- Dumplings in the open steamer
    const inSteamer = ringHomes(
      grid,
      [
        spots.steamer.clone(),
        ...circlePoints(
          1.3 * scale,
          5,
          0,
          0.3,
          spots.steamer.x,
          spots.steamer.z,
        ),
      ],
      free,
    ).map(({ at, cell }, i) => {
      taken.add(cell.index);
      const pose = kit.pose(
        cell,
        size.legs + 0.2 * scale,
        1.3 * scale,
        1.3 * scale,
        0xf6_ee_dc,
        {
          jitter: 0,
          tip: 0,
        },
      );
      pose.position.set(at.x, size.legs + 0.2 * scale, at.z);
      pose.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 1.3);
      return pose;
    });
    kit.solid(
      inSteamer,
      dumplingGeometry(),
      pieceMaterial(state, { roughness: 0.5 }),
    );

    // ---- Oranges: a heap on the plate, a bowlful in the back eye, some on the floor
    const fruit = pieceMaterial(state, { roughness: 0.55 });
    const leaf = fixedPieceMaterial(state, {
      color: 0x2e_7a_2a,
      roughness: 0.6,
    });
    const oranges = ringHomes(
      grid,
      [
        spots.plate.clone(),
        ...circlePoints(1.05 * scale, 4, 0, 0.5, spots.plate.x, spots.plate.z),
      ],
      free,
    ).map(({ at, cell }, i) => {
      taken.add(cell.index);
      const y = size.legs + 0.15 * scale + (i === 0 ? 0.75 * scale : 0);
      const pose = kit.pose(
        cell,
        y,
        1.15 * scale,
        1.15 * scale,
        ORANGES[i % 3] as number,
        {
          jitter: 0,
          tip: 0.2,
        },
      );
      pose.position.set(at.x, y, at.z);
      return pose;
    });
    const ingots: ReturnType<typeof kit.pose>[] = [];
    const bowlCells = grid.darks.filter(
      (cell) => cell.eye && inEye(cell, back),
    );
    for (const [i, cell] of spacedDarks(bowlCells, 1.4, random, 7).entries()) {
      if (i >= 5) {
        ingots.push(
          kit.pose(cell, 0.75, 1.4 * big ** 0.6, 1.4 * big ** 0.6, 0xe8_b8_3a, {
            jitter: 0.1,
            tip: 0.15,
          }),
        );
        continue;
      }
      oranges.push(
        kit.pose(
          cell,
          0.6 + (i === 0 ? 0.5 : 0),
          1.25 * big ** 0.6,
          1.25 * big ** 0.6,
          ORANGES[i % 3] as number,
          {
            jitter: 0.1,
            tip: 0.2,
          },
        ),
      );
    }
    const eyes = [back, ...sides];
    const floor = grid.darks.filter(
      (cell) =>
        free(cell) &&
        cell.r > size.table + 1.2 &&
        cell.edge < 0.95 &&
        eyes.every((eye) => Math.hypot(cell.cx - eye.x, cell.cz - eye.z) > 5.5),
    );
    for (const cell of spacedDarks(
      floor,
      3 * big,
      random,
      Math.round(5 * big),
    )) {
      taken.add(cell.index);
      oranges.push(
        kit.pose(cell, 0, 1.2 * big, 1.2 * big, ORANGES[1], { tip: 0.3 }),
      );
    }
    kit.solid(oranges, orangeGeometry(), [fruit, leaf]);

    // ---- Small paper lanterns standing on the floor at the front, lit
    const front = floor.filter(
      (cell) =>
        !taken.has(cell.index) &&
        cell.cx * side.toward.x + cell.cz * side.toward.z > size.table + 2.5,
    );
    const standing = spacedDarks(
      front,
      3.4 * big,
      random,
      Math.round(3 * big ** 0.6),
    );
    for (const cell of standing) taken.add(cell.index);
    kit.solid(
      standing.map((cell) =>
        kit.pose(cell, 0, 2.1 * big ** 0.8, 2.1 * big ** 0.8, RED, {
          jitter: 0.1,
          tip: 0,
        }),
      ),
      paperLanternGeometry(6, 0.86),
      [pieceMaterial(state, { roughness: 0.55 }, 0.4), goldPiece],
    );

    // ---- Gold ingots on the floor
    for (const cell of spacedDarks(
      floor.filter((c) => !taken.has(c.index)),
      2.8 * big,
      random,
      Math.round(4 * big),
    )) {
      taken.add(cell.index);
      ingots.push(
        kit.pose(cell, 0, 1.4 * big, 1.4 * big, 0xe8_b8_3a, { tip: 0.1 }),
      );
    }
    kit.solid(ingots, ingotGeometry(), [goldPiece, goldPiece]);

    // ---- Red envelopes on the table and the floor
    const onTable = grid.darks.filter(
      (cell) =>
        free(cell) &&
        cell.r < size.table - 1 &&
        Math.hypot(cell.cx - spots.plate.x, cell.cz - spots.plate.z) >
          2.8 * scale &&
        Math.hypot(cell.cx - spots.steamer.x, cell.cz - spots.steamer.z) >
          2.9 * scale &&
        Math.hypot(cell.cx - spots.teapot.x, cell.cz - spots.teapot.z) >
          2 * scale &&
        Math.hypot(cell.cx - spots.stack.x, cell.cz - spots.stack.z) >
          2 * scale,
    );
    const envelopes = spacedDarks(onTable, 1.8 * big, random, 3).map((cell) => {
      taken.add(cell.index);
      return kit.pose(cell, size.legs, 1.6 * big, 1.6 * big, ENVELOPE, {
        tip: 0,
      });
    });
    for (const cell of spacedDarks(
      floor.filter((c) => !taken.has(c.index)),
      2.4 * big,
      random,
      Math.round(8 * big),
    )) {
      taken.add(cell.index);
      envelopes.push(
        kit.pose(cell, 0, 1.6 * big, 1.6 * big, ENVELOPE, { tip: 0 }),
      );
    }
    kit.solid(envelopes, envelopeGeometry(), [
      pieceMaterial(state, { roughness: 0.5 }),
      goldPiece,
    ]);

    // ---- Blossom petals on the floor
    kit.cards(
      lyingCards({
        cells: spacedDarks(
          grid.darks.filter(
            (cell) =>
              !taken.has(cell.index) && !cell.eye && cell.r > size.table + 0.6,
          ),
          1.7 * big,
          random,
          Math.round(34 * big),
        ),
        lift: 0.2,
        rand: random,
        size: 0.8 * big,
        tileOf: kit.tileOf,
        tones: BLOSSOM,
        view: side.toward,
        y: 0.04,
      }),
      foliageMaterial(leafCardAtlas(PETAL), state, "card"),
    );
  },
});

/** The scene: calm light and one soft shadow, glowing lanterns and falling blossom, a quick soft turn, seen closer and from higher than the other organic scenes (organic-view.ts). */
export const lunar: SceneDefinition = framedClose(
  {
    id: "lunar",
    limits: { maxW: 1, maxH: 1 },
    angled: ORGANIC_VIEW,
    ...ORGANIC_LIGHT,
    hero: ORGANIC_HERO,
    build,
  },
  CLOSE_FRAMING,
);
