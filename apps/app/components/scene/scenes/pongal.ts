import * as THREE from "three";
import {
  bodyWick,
  type ColouredPart,
  type FestiveLook,
  type FestiveSetting,
  festiveScene,
  joinColoured,
  kolamTexture,
  leafBlade,
  marigoldHead,
  type Wick,
} from "./organic-festive-kit";
import { circlePoints, ringHomes } from "./organic-food-kit";
import {
  foliageMaterial,
  type LeafPaint,
  leafCardAtlas,
  type Module,
  ORGANIC_HERO,
  ORGANIC_LIGHT,
  ORGANIC_VIEW,
} from "./organic-kit";
import { bananaLeafTexture, shrinkAway } from "./organic-plants-kit";
import {
  bodyMaterial,
  dollopGeometry,
  fadeBody,
  foldBody,
  latheBody,
  lyingCards,
  pieceMaterial,
  risingAir,
  shadowed,
  smoothLathe,
  spacedDarks,
} from "./organic-solids";
import { CLOSE_FRAMING, framedClose } from "./organic-view";
import { paintTexture } from "./parts";
import type { SceneDefinition } from "./types";

/**
 * Pongal in the organic look. Seen from straight above it is a plain
 * code: the dark modules round the pot in the look's deep colour, the rest
 * a shade apart, the finder eyes their own. At an angle the tiles pale to
 * stone with a kolam drawn on them in rice flour on a round patch of
 * washed earth, and in its middle a clay pot stands on three hearth
 * stones over a wood fire, boiling over: a dome of froth on its mouth and
 * runs of froth down its shoulders, turmeric leaves tied round its neck.
 * Bundles of purple sugarcane stand in the side finder eyes, marigolds
 * ring the kolam, and at the front a banana leaf holds sweet and plain
 * pongal, with coconuts beside it and pieces of cane and petals on the
 * floor. With motion on the fire flickers and steam rises off the pot. As
 * it turns the kolam fades, the cane shrinks away, the pot, the stones and
 * the leaf fold down into the slab and every flower, sweet and coconut
 * comes down onto its module.
 */

export const PONGAL_IDS = ["terracotta", "turmeric", "leaf"] as const;
type PongalId = (typeof PONGAL_IDS)[number];

interface PongalLook extends FestiveLook {
  /** The kolam's ground, its flour and the colours in its petals (CSS) */
  kolam: { earth: string; fill: readonly string[]; line: string };
}

const LOOKS: Record<PongalId, PongalLook> = {
  // Terracotta red earth
  terracotta: {
    canopy: [0x6e_26_10, 0x62_22_0e, 0x78_2c_14, 0x5a_1e_0c],
    ground: [0x3e_24_16, 0x46_28_18, 0x36_20_14, 0x4e_2c_1a],
    eye: 0x1e_4a_22,
    flecks: [0xf0_9a_1e],
    kolam: {
      earth: "#a8482c",
      fill: ["#ffb81e", "#e8336a", "#2aa84a", "#ff7a14"],
      line: "#fff8ec",
    },
    stone: [0xd8_cc_b8, 0xca_bc_a6],
  },
  // Turmeric yellow on a brown floor
  turmeric: {
    canopy: [0x7a_4c_06, 0x6e_44_06, 0x84_52_0a, 0x66_3e_04],
    ground: [0x3a_26_14, 0x42_2a_16, 0x34_22_12, 0x48_2e_18],
    eye: 0x7a_16_1e,
    flecks: [0xd0_2a_2a],
    kolam: {
      earth: "#b87a1c",
      fill: ["#e8336a", "#ff7a14", "#2aa84a", "#d02a2a"],
      line: "#fffaf0",
    },
    stone: [0xda_d0_bc, 0xcc_c0_aa],
  },
  // Banana-leaf green
  leaf: {
    canopy: [0x1e_4a_1c, 0x1a_42_18, 0x22_52_20, 0x16_3c_16],
    ground: [0x2c_2c_1c, 0x32_32_20, 0x28_28_1a, 0x36_36_24],
    eye: 0x6a_22_10,
    flecks: [0xf0_9a_1e],
    kolam: {
      earth: "#4e6e34",
      fill: ["#ffb81e", "#e8336a", "#ff7a14", "#f4f0e0"],
      line: "#fffaf0",
    },
    stone: [0xd2_d0_c0, 0xc4_c2_b2],
  },
};

/** Marigold heads by turns: orange, yellow, deep orange */
const MARIGOLDS = [0xf2_8a_12, 0xff_ba_1c, 0xe0_66_0c] as const;
/** A marigold petal, tinted by its tone */
const PETAL: LeafPaint = { heart: "#ffe2b8", shape: "oval", tip: "#fff8ee" };
/** Purple sugarcane, its leaves, the turmeric's leaves */
const CANE = 0x6a_2a_4e;
const CANE_LEAF = 0x5a_9a_3a;
const TURMERIC_LEAF = 0x3e_8a_2e;

/** The clay pot's profile at scale 1: 2.65 round at its belly, its mouth 1.95 at 4.12 */
const POT: readonly [number, number][] = [
  [0, 0],
  [0.9, 0.02],
  [1.6, 0.25],
  [2.2, 0.7],
  [2.55, 1.3],
  [2.65, 1.9],
  [2.5, 2.6],
  [2.1, 3.2],
  [1.65, 3.6],
  [1.6, 3.78],
  [1.85, 4.0],
  [1.95, 4.12],
  [1.8, 4.16],
  [1.55, 3.95],
  [0, 3.95],
];

/** The pot's outer radius at height `y` (scale 1), up to its rim. */
function potRadius(y: number): number {
  for (let i = 1; i <= 11; i++) {
    const [r0, y0] = POT[i - 1] as [number, number];
    const [r1, y1] = POT[i] as [number, number];
    if (y <= y1) return r0 + ((r1 - r0) * (y - y0)) / Math.max(1e-6, y1 - y0);
  }
  return 1.95;
}

/** The banana leaf's middle: in the front corner, past the kolam's marigolds. */
const leafPlace = ({ half, side }: FestiveSetting) =>
  new THREE.Vector3(side.toward.x, 0, side.toward.z)
    .normalize()
    .multiplyScalar(0.76 * half * Math.SQRT2);

/** Sizes every part shares, for a code `half` wide. */
function sizes({ big, grow, half }: FestiveSetting) {
  const pot = 1.3 * big ** 0.85;
  const hearth = 1.7 * grow ** 0.5;
  const cane = 8 * grow;
  return {
    /** The cane's height */
    cane,
    /** The pot's foot, on its stones */
    hearth,
    /** The banana leaf's scale (8 long at 1) */
    leaf: big ** 0.8,
    /** The kolam's radius */
    kolam: 0.72 * half,
    pot,
    reach: 0.6 * half,
    tallest: Math.max(cane + 1.5 * grow, hearth + 5 * pot),
  };
}

/** The pot's clay: a band of rice-flour lines and red dots round its belly. */
function potTexture(): THREE.CanvasTexture {
  return paintTexture(256, 256, (context) => {
    context.fillStyle = "#b8542c";
    context.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 500; k++) {
      context.fillStyle =
        k % 2 ? "rgba(255,220,180,0.06)" : "rgba(60,20,8,0.06)";
      context.fillRect((k * 97) % 256, (k * 53) % 256, 3, 3);
    }
    // v runs up the profile: the belly's band at about 0.42
    const band = (y: number, wave: number) => {
      context.beginPath();
      for (let x = 0; x <= 256; x += 4) {
        context.lineTo(x, y + Math.sin((x / 256) * Math.PI * 16) * wave);
      }
      context.stroke();
    };
    context.strokeStyle = "#fff6e6";
    context.lineWidth = 4;
    band(256 - 0.36 * 256, 0);
    band(256 - 0.48 * 256, 0);
    context.lineWidth = 3;
    band(256 - 0.42 * 256, 6);
    context.fillStyle = "#d0222a";
    for (let x = 8; x < 256; x += 16) {
      context.beginPath();
      context.arc(x, 256 - 0.42 * 256, 3.2, 0, Math.PI * 2);
      context.fill();
    }
    // A turmeric-yellow band at the neck
    context.fillStyle = "#f0b020";
    context.fillRect(0, 256 - 0.86 * 256, 256, 8);
  });
}

/**
 * The froth: a bubbly dome over the pot's mouth and runs down its
 * shoulders, at scale 1 (the pot's own), one geometry shaded per vertex.
 */
function frothGeometry(): THREE.BufferGeometry {
  const parts: ColouredPart[] = [];
  const white = new THREE.Color(0xff_f8_ea);
  const dome = latheBody(
    [
      [1.9, 3.84],
      [2.06, 3.96],
      [2.04, 4.12],
      [1.7, 4.38],
      [1.2, 4.7],
      [0.6, 4.9],
      [0, 4.95],
    ],
    28,
  );
  const position = dome.attributes.position as THREE.BufferAttribute;
  const shade = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const y = position.getY(i);
    const a = Math.atan2(z, x);
    const bump = 0.08 * Math.sin(a * 7 + y * 5) * Math.sin(y * 3.1);
    position.setY(i, y + bump);
    const s = 0.86 + 0.14 * Math.min(1, (y - 3.8) / 1.1);
    shade.set([s, s, s], i * 3);
  }
  dome.setAttribute("color", new THREE.BufferAttribute(shade, 3));
  smoothLathe(dome);
  parts.push({ colour: white, geometry: dome, matrix: new THREE.Matrix4() });
  // Runs of froth down the shoulders, hugging the pot, a drop at each end
  const runs = [
    { a: 0.3, long: 1.7 },
    { a: 1.25, long: 1.0 },
    { a: 2.1, long: 2.1 },
    { a: 3.2, long: 1.2 },
    { a: 4.1, long: 1.8 },
    { a: 5.2, long: 1.1 },
  ];
  const drop = new THREE.SphereGeometry(0.27, 8, 6);
  for (const run of runs) {
    const points: THREE.Vector3[] = [];
    for (let k = 0; k <= 6; k++) {
      const y = 4.02 - (k / 6) * run.long;
      const r = potRadius(y) + 0.13;
      points.push(
        new THREE.Vector3(Math.cos(run.a) * r, y, -Math.sin(run.a) * r),
      );
    }
    const tube = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(points),
      10,
      0.2,
      6,
      false,
    );
    parts.push({ colour: white, geometry: tube, matrix: new THREE.Matrix4() });
    parts.push({
      colour: white,
      geometry: drop,
      matrix: new THREE.Matrix4().makeTranslation(points[6] as THREE.Vector3),
    });
  }
  return joinColoured(parts);
}

/**
 * A bundle of sugarcane, at scale 1 about `tall` high: three jointed
 * stalks leaning together, tied with a cord, long leaves arching from
 * their tops. One geometry coloured per vertex.
 */
function caneBundle(tall: number, seed: number): THREE.BufferGeometry {
  const parts: ColouredPart[] = [];
  const cane = new THREE.Color(CANE);
  const leaf = new THREE.Color(CANE_LEAF);
  const up = new THREE.Vector3(0, 1, 0);
  for (let s = 0; s < 5; s++) {
    const a = (s / 5) * Math.PI * 2 + seed;
    const foot = new THREE.Vector3(Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9);
    const head = new THREE.Vector3(
      -Math.cos(a) * 0.35,
      tall * (0.9 + 0.035 * s),
      -Math.sin(a) * 0.35,
    );
    const length = foot.distanceTo(head);
    const nodes = Math.round(length / 0.9);
    const stalk = new THREE.CylinderGeometry(0.25, 0.29, length, 8, nodes * 2);
    const position = stalk.attributes.position as THREE.BufferAttribute;
    const shade = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i) + length / 2;
      const f = (y / (length / nodes)) % 1;
      const node = f < 0.08 || f > 0.92;
      const r = node ? 1.12 : 1;
      position.setX(i, position.getX(i) * r);
      position.setZ(i, position.getZ(i) * r);
      const v = node ? 0.62 : 0.88 + 0.12 * Math.sin(f * Math.PI);
      shade.set([v, v, v], i * 3);
    }
    stalk.setAttribute("color", new THREE.BufferAttribute(shade, 3));
    stalk.computeVertexNormals();
    const direction = head.clone().sub(foot).normalize();
    parts.push({
      colour: cane,
      geometry: stalk,
      matrix: new THREE.Matrix4().compose(
        foot.clone().add(head).multiplyScalar(0.5),
        new THREE.Quaternion().setFromUnitVectors(up, direction),
        new THREE.Vector3(1, 1, 1),
      ),
    });
    // Its leaves, arching out from the top
    for (let l = 0; l < 5; l++) {
      const turn = a + (l - 2) * 0.75;
      parts.push({
        colour: leaf,
        geometry: leafBlade({
          droop: 1.2 + 0.25 * l,
          length: 3.6 + 0.5 * ((l + s) % 3),
          rise: 1.15,
          width: 0.46,
        }),
        matrix: new THREE.Matrix4().compose(
          head.clone().add(new THREE.Vector3(0, -0.2 * l, 0)),
          new THREE.Quaternion().setFromAxisAngle(up, -turn),
          new THREE.Vector3(1, 1, 1),
        ),
      });
    }
  }
  // The cord round the bundle
  const cord = new THREE.TorusGeometry(0.62, 0.09, 6, 16).rotateX(Math.PI / 2);
  parts.push({
    colour: new THREE.Color(0xe8_d8_a0),
    geometry: cord,
    matrix: new THREE.Matrix4().makeTranslation(0, tall * 0.55, 0),
  });
  return joinColoured(parts);
}

/** Turmeric leaves tied round the pot's neck (scale 1), arching out. */
function turmericLeaves(): THREE.BufferGeometry {
  const parts: ColouredPart[] = [];
  const green = new THREE.Color(TURMERIC_LEAF);
  const up = new THREE.Vector3(0, 1, 0);
  for (let l = 0; l < 7; l++) {
    const a = (l / 7) * Math.PI * 2 + 0.4;
    parts.push({
      colour: green,
      geometry: leafBlade({
        droop: 1.1 + 0.25 * (l % 3),
        length: 2.6 + 0.35 * (l % 2),
        rise: 1.0,
        width: 0.8,
      }),
      matrix: new THREE.Matrix4().compose(
        new THREE.Vector3(Math.cos(a) * 1.62, 3.66, Math.sin(a) * 1.62),
        new THREE.Quaternion().setFromAxisAngle(up, -a),
        new THREE.Vector3(1, 1, 1),
      ),
    });
  }
  // The cord that ties them
  parts.push({
    colour: new THREE.Color(0xf0_c0_30),
    geometry: new THREE.TorusGeometry(1.64, 0.09, 6, 32).rotateX(Math.PI / 2),
    matrix: new THREE.Matrix4().makeTranslation(0, 3.68, 0),
  });
  return joinColoured(parts);
}

function pongalBody(setting: FestiveSetting) {
  const { big, grow, motion, side, sides } = setting;
  const size = sizes(setting);
  const group = new THREE.Group();
  const folding = new THREE.Group();
  group.add(folding);

  // ---- The kolam on its patch of washed earth (it fades as the code turns)
  const kolamMaterial = new THREE.MeshStandardMaterial({
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    roughness: 0.95,
    transparent: true,
  });
  const kolam = new THREE.Mesh(
    new THREE.CircleGeometry(size.kolam, 48).rotateX(-Math.PI / 2),
    kolamMaterial,
  );
  kolam.position.y = 0.02;
  kolam.receiveShadow = true;
  group.add(kolam);

  // ---- The hearth: three stones, the wood, the fire
  const stoneMaterial = new THREE.MeshStandardMaterial({
    color: 0x8a_7a_6a,
    roughness: 0.9,
  });
  // A stone 1.5 across and 1.8 tall at scale 1
  const stone = new THREE.DodecahedronGeometry(0.75, 1);
  stone.scale(1, 1.2, 1).translate(0, 0.9, 0);
  const wicks: Wick[] = [];
  const front = Math.atan2(side.toward.z, side.toward.x);
  for (let s = 0; s < 3; s++) {
    const a = front + Math.PI / 3 + (s / 3) * Math.PI * 2;
    const one = new THREE.Mesh(stone, stoneMaterial);
    one.position.set(
      Math.cos(a) * 1.55 * size.pot,
      0,
      Math.sin(a) * 1.55 * size.pot,
    );
    one.scale.set(size.pot, (1.05 * size.hearth) / 1.8, size.pot);
    folding.add(shadowed(one));
  }
  const wood = new THREE.MeshStandardMaterial({
    color: 0x6a_42_24,
    roughness: 0.85,
  });
  for (let s = 0; s < 3; s++) {
    const a = front + (s - 1) * 0.45;
    const log = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.2, 3.4, 7).rotateZ(Math.PI / 2 - 0.12),
      wood,
    );
    log.scale.setScalar(size.pot);
    log.rotation.y = -a;
    log.position.set(
      Math.cos(a) * 1.9 * size.pot,
      0.3 * size.pot,
      Math.sin(a) * 1.9 * size.pot,
    );
    folding.add(shadowed(log));
  }
  // The fire in the hearth's open front, under the pot's belly
  for (const [i, out] of [0, 0.55, -0.5, 0.2, -0.15].entries()) {
    const r = (i < 3 ? 1.9 : 1.2) * size.pot;
    wicks.push(
      bodyWick(
        group,
        new THREE.Vector3(
          Math.cos(front + out) * r,
          0.2,
          Math.sin(front + out) * r,
        ),
        (i === 0 ? 1.0 : 0.75) * size.pot,
      ),
    );
  }

  // ---- The pot, boiling over, turmeric leaves round its neck
  const pot = new THREE.Group();
  pot.add(
    shadowed(
      new THREE.Mesh(
        latheBody(POT, 40),
        bodyMaterial(0xff_ff_ff, potTexture()),
      ),
    ),
    shadowed(
      new THREE.Mesh(
        frothGeometry(),
        new THREE.MeshStandardMaterial({ roughness: 0.55, vertexColors: true }),
      ),
    ),
    shadowed(
      new THREE.Mesh(
        turmericLeaves(),
        new THREE.MeshStandardMaterial({
          roughness: 0.6,
          side: THREE.DoubleSide,
          vertexColors: true,
        }),
      ),
    ),
  );
  pot.scale.setScalar(size.pot);
  pot.position.y = size.hearth;
  folding.add(pot);

  // ---- A banana leaf in the front corner, across the view (the sweets on it are pieces)
  const leafMap = bananaLeafTexture(7);
  const leafGeometry = new THREE.PlaneGeometry(3.2, 8, 4, 8);
  const lp = leafGeometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < lp.count; i++) {
    const x = lp.getX(i);
    lp.setZ(i, 0.18 * (x / 1.6) ** 2);
  }
  leafGeometry.computeVertexNormals();
  leafGeometry.rotateX(-Math.PI / 2);
  const bananaLeaf = new THREE.Mesh(
    leafGeometry,
    new THREE.MeshStandardMaterial({
      alphaTest: 0.5,
      color: 0x4a_9a_32,
      map: leafMap,
      roughness: 0.55,
      side: THREE.DoubleSide,
    }),
  );
  bananaLeaf.scale.setScalar(size.leaf);
  // Its length across the view
  bananaLeaf.rotation.y = Math.atan2(side.toward.z, -side.toward.x);
  bananaLeaf.receiveShadow = true;
  // Flat, so it shrinks away rather than folds
  const leafGroup = new THREE.Group();
  const leafAt = leafPlace(setting);
  leafGroup.position.set(leafAt.x, 0.06, leafAt.z);
  leafGroup.add(bananaLeaf);
  group.add(leafGroup);

  // ---- Bundles of sugarcane in the side eyes (they shrink away)
  // Each bundle stands in its own group at its foot, so it shrinks into the
  // floor where it stands rather than sliding towards the middle.
  const canes: THREE.Group[] = [];
  const caneMaterial = new THREE.MeshStandardMaterial({
    roughness: 0.5,
    side: THREE.DoubleSide,
    vertexColors: true,
  });
  for (const [i, eye] of sides.entries()) {
    const bundle = new THREE.Mesh(caneBundle(size.cane, i * 1.3), caneMaterial);
    bundle.scale.set(big ** 0.5, 1, big ** 0.5);
    const foot = new THREE.Group();
    foot.position.set(eye.x, 0, eye.z);
    foot.add(shadowed(bundle));
    group.add(foot);
    canes.push(foot);
  }

  // ---- Steam off the pot (built only with motion on)
  const effects = motion
    ? [
        risingAir({
          at: new THREE.Vector3(0, size.hearth + 5 * size.pot, 0),
          count: Math.round(10 * big ** 0.6),
          height: 9 * grow,
          opacity: 0.4,
          size: 3.2 * grow,
          speed: 0.8,
          width: 2 * size.pot,
        }),
      ]
    : [];

  return {
    effects,
    group,
    paint(id: PongalId) {
      const { earth, fill, line } = LOOKS[id].kolam;
      kolamMaterial.map?.dispose();
      kolamMaterial.map = kolamTexture(earth, line, fill);
      kolamMaterial.needsUpdate = true;
    },
    tallest: size.tallest,
    turn(k: number, t: number) {
      foldBody(folding, k);
      for (const foot of canes) {
        shrinkAway(foot, k);
      }
      shrinkAway(leafGroup, k, 0.45);
      fadeBody(kolam, [kolamMaterial], t, 0.1, 0.5);
    },
    wicks,
  };
}

const build = festiveScene<PongalId, PongalLook>({
  body: pongalBody,
  canopy: (setting) => {
    const { reach } = sizes(setting);
    return (cell) => cell.r < reach - 0.3;
  },
  flameColours: [0xff_9a_2a, 0xff_c8_4a],
  ids: PONGAL_IDS,
  looks: LOOKS,
  marks: { kind: (i) => (i % 2 === 0 ? "round" : "dot") },
  pieces(setting, _look, kit) {
    const { back, big, grid, side, sides, state } = setting;
    const size = sizes(setting);
    const { random } = kit;
    const taken = new Set<number>();
    const free = (cell: Module) => !cell.eye && !taken.has(cell.index);

    // ---- Marigolds round the kolam's edge
    const ringCount = Math.round((2 * Math.PI * size.kolam) / (2.1 * big));
    const flowers = ringHomes(
      grid,
      circlePoints(size.kolam + 0.2, ringCount, 0, 0.1),
      free,
    ).map(({ at, cell }, i) => {
      taken.add(cell.index);
      const pose = kit.pose(
        cell,
        0,
        1.45 * big,
        1.3,
        MARIGOLDS[i % 3] as number,
        {
          jitter: 0,
          tip: 0.15,
        },
      );
      pose.position.set(at.x, 0, at.z);
      return pose;
    });
    kit.solid(
      flowers,
      marigoldHead(),
      pieceMaterial(state, { roughness: 0.8, vertexColors: true }),
    );

    // ---- Sweet pongal on the banana leaf in the front corner
    const leafAt = leafPlace(setting);
    const across = new THREE.Vector3(
      side.toward.z,
      0,
      -side.toward.x,
    ).normalize();
    const onLeaf = grid.darks.filter((cell) => {
      const dx = cell.cx - leafAt.x;
      const dz = cell.cz - leafAt.z;
      const along = dx * across.x + dz * across.z;
      return (
        free(cell) &&
        Math.abs(along) < 2.8 * size.leaf &&
        Math.hypot(dx - along * across.x, dz - along * across.z) <
          0.7 * size.leaf
      );
    });
    const mounds = spacedDarks(onLeaf, 2.3 * size.leaf, random, 3).map(
      (cell, i) => {
        taken.add(cell.index);
        return kit.pose(
          cell,
          0.1,
          2.1 * size.leaf,
          3 * size.leaf,
          i === 1 ? 0xf2_e6_c8 : 0xd2_8a_2a,
          { jitter: 0.1, tip: 0 },
        );
      },
    );
    kit.solid(
      mounds,
      dollopGeometry(),
      pieceMaterial(state, { roughness: 0.45 }),
    );

    // ---- Coconuts by the banana leaf
    const coconut = new THREE.IcosahedronGeometry(0.5, 2);
    coconut.scale(1, 0.9, 1).translate(0, 0.45, 0);
    const byLeaf = grid.darks.filter((cell) => {
      const d = Math.hypot(cell.cx - leafAt.x, cell.cz - leafAt.z);
      return (
        free(cell) &&
        d > 2.3 * size.leaf &&
        d < 4.6 * size.leaf &&
        cell.edge < 0.95
      );
    });
    const nuts = spacedDarks(byLeaf, 2.2 * big, random, 3);
    for (const cell of nuts) taken.add(cell.index);
    kit.solid(
      nuts.map((cell, i) =>
        kit.pose(
          cell,
          0,
          1.8 * big,
          1.8 * big,
          i % 2 ? 0x8a_5a_32 : 0x7a_4c_2a,
          {
            tip: 0.25,
          },
        ),
      ),
      coconut,
      pieceMaterial(state, { roughness: 0.85 }),
    );

    // ---- Pieces of cane on the floor
    const eyes = [back, ...sides];
    const floor = grid.darks.filter(
      (cell) =>
        free(cell) &&
        cell.r > size.kolam + 1.2 &&
        cell.edge < 0.95 &&
        Math.hypot(cell.cx - leafAt.x, cell.cz - leafAt.z) > 4.6 * size.leaf &&
        eyes.every((eye) => Math.hypot(cell.cx - eye.x, cell.cz - eye.z) > 5.5),
    );
    const caneCells = spacedDarks(floor, 3 * big, random, 6);
    for (const cell of caneCells) taken.add(cell.index);
    // A piece of cane 1 long lying along x; its width scales it across too, so it is drawn thin that way
    const piece = new THREE.CylinderGeometry(0.5, 0.5, 1, 8, 1);
    piece
      .rotateZ(Math.PI / 2)
      .scale(1, 1, 0.2)
      .translate(0, 0.5, 0);
    kit.solid(
      caneCells.map((cell) =>
        kit.pose(cell, 0, 2.2 * big, 0.5 * big, CANE, { tip: 0 }),
      ),
      piece,
      pieceMaterial(state, { roughness: 0.5 }),
    );

    // ---- Marigold petals between them
    kit.cards(
      lyingCards({
        cells: spacedDarks(
          grid.darks.filter((cell) => free(cell) && cell.r > size.reach + 0.6),
          1.8 * big,
          random,
          Math.round(30 * big),
        ),
        lift: 0.2,
        rand: random,
        size: 0.95 * big,
        tileOf: kit.tileOf,
        tones: MARIGOLDS,
        view: side.toward,
        y: 0.04,
      }),
      foliageMaterial(leafCardAtlas(PETAL), state, "card"),
    );
  },
});

/** The scene: calm light and one soft shadow, a fire and steam, a quick soft turn, seen closer and from higher than the other organic scenes (organic-view.ts). */
export const pongal: SceneDefinition = framedClose(
  {
    id: "pongal",
    limits: { maxW: 1, maxH: 1 },
    angled: ORGANIC_VIEW,
    ...ORGANIC_LIGHT,
    hero: ORGANIC_HERO,
    build,
  },
  CLOSE_FRAMING,
);
