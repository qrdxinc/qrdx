import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { createRandom } from "../random";
import {
  type ColouredPart,
  type FestiveLook,
  type FestiveSetting,
  festiveScene,
  joinColoured,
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
import {
  flowerAtlas,
  roundCards,
  shrinkAway,
  turnGrass,
} from "./organic-plants-kit";
import {
  envelopeGeometry,
  joinedMesh,
  part,
  placed,
  type StripeBand,
  stripeTexture,
} from "./organic-showpiece-kit";
import {
  foldBody,
  pieceMaterial,
  shadowed,
  spacedDarks,
} from "./organic-solids";
import { paintTexture } from "./parts";
import type { SceneDefinition } from "./types";

/**
 * Hot-air balloons in the organic look. Seen from straight above it is a
 * plain code: the dark modules under the balloons in the look's deep
 * colour, the fields' in deep greens, the finder eyes in a third colour.
 * At an angle the code is a soft rolling patchwork of fields (meadow,
 * pasture, wheat, ploughed earth, crop rows and lavender) parted by
 * hedges, with round trees at the field corners, sheep in the pastures,
 * hay bales on the stubble and in the side finder eyes, tall grass and
 * flowers round the edge; over it float three patterned balloons, each
 * with a wicker basket on its ropes. With motion on the balloons rise
 * and drift a little and their burners flicker. As the code turns to face
 * you the balloons shrink away, the fields fold down into the slab and
 * every leaf, sheep and bale comes down onto its module. The colour
 * choice is the balloons'.
 */

export const HOT_AIR_BALLOONS_IDS = ["sky", "dawn", "harvest"] as const;
type HotAirBalloonsId = (typeof HOT_AIR_BALLOONS_IDS)[number];

/** One balloon's pattern: its gores by turns, the taper's colour, an optional band round its widest ring. */
interface EnvelopePaint {
  band?: { colour: string; trim?: string };
  gores: readonly string[];
  low: string;
}

interface HotAirBalloonsLook extends FestiveLook {
  balloons: readonly [EnvelopePaint, EnvelopePaint, EnvelopePaint];
}

const LOOKS: Record<HotAirBalloonsId, HotAirBalloonsLook> = {
  // Blue and white, yellow and red, teal
  sky: {
    canopy: [0x14_30_5e, 0x16_36_66, 0x12_2c_56, 0x1a_3a_6e],
    ground: [0x1e_3c_1e, 0x22_42_22, 0x1a_36_1a, 0x26_46_24],
    eye: 0x4a_16_22,
    flecks: [0xff_c8_2e, 0x4a_9a_f0],
    stone: [0xd6_d8_d6, 0xc8_ca_c8],
    balloons: [
      {
        band: { colour: "#ffc82e", trim: "#2a6ad8" },
        gores: ["#2a6ad8", "#f6f2e8"],
        low: "#1e4aa8",
      },
      { gores: ["#ffc82e", "#e8402e"], low: "#e8402e" },
      {
        band: { colour: "#f6f2e8", trim: "#1c8a94" },
        gores: ["#3ac0c8", "#f6f2e8"],
        low: "#1c8a94",
      },
    ],
  },
  // Rose, apricot and violet
  dawn: {
    canopy: [0x5a_14_30, 0x62_16_36, 0x52_12_2c, 0x68_1a_3a],
    ground: [0x1e_3c_1e, 0x22_42_22, 0x1a_36_1a, 0x26_46_24],
    eye: 0x2a_1e_4e,
    flecks: [0xf0_7a_aa, 0xff_b8_4a],
    stone: [0xda_d4_cc, 0xcc_c6_be],
    balloons: [
      {
        band: { colour: "#ffd84a", trim: "#c83a62" },
        gores: ["#f2648a", "#ffe2c0"],
        low: "#c83a62",
      },
      { gores: ["#ff9a3a", "#fff0d8"], low: "#e86a2a" },
      {
        band: { colour: "#ffd84a", trim: "#6a3aa8" },
        gores: ["#9a5ad0", "#ffd6e4"],
        low: "#6a3aa8",
      },
    ],
  },
  // Orange, gold and red with green
  harvest: {
    canopy: [0x5a_30_08, 0x62_36_0a, 0x52_2c_06, 0x6a_3a_0c],
    ground: [0x22_3e_16, 0x26_44_18, 0x1e_38_14, 0x2a_48_1a],
    eye: 0x1c_2a_4a,
    flecks: [0xff_b8_2a, 0xa8_e0_3a],
    stone: [0xdc_d6_c8, 0xce_c8_ba],
    balloons: [
      {
        band: { colour: "#3a8a4a", trim: "#ffe0a0" },
        gores: ["#e8782a", "#ffe0a0"],
        low: "#b84a1a",
      },
      { gores: ["#e8b030", "#8a3a1a"], low: "#8a3a1a" },
      {
        band: { colour: "#e8b030", trim: "#8a2a20" },
        gores: ["#c8382a", "#f6e8c8"],
        low: "#8a2a20",
      },
    ],
  },
};

/** Where each balloon floats: its middle on the floor and its basket's foot, and its width, in units of `s`. */
const FLIGHTS = [
  { base: 9, phase: 0, width: 8, x: -2.5, z: -3 },
  { base: 6.2, phase: 2.1, width: 6.2, x: 6, z: -4 },
  { base: 4.6, phase: 4.2, width: 5.2, x: -4.5, z: 6 },
] as const;

/** The sizes every part shares, for a code `half` wide. */
function sizes({ big, grow, half }: FestiveSetting) {
  const s = half / 14.5;
  const width = 2 * half * 0.985;
  return {
    /** The fields' height over a floor point: soft rolling hills, falling to the slab at the edge */
    ground(x: number, z: number) {
      const edge = Math.max(Math.abs(x), Math.abs(z)) / (width / 2);
      const roll =
        0.5 +
        0.5 *
          Math.sin((x / half) * 2.2 + 0.6) *
          Math.cos((z / half) * 1.8 - 0.3);
      return s * (0.2 + 2.4 * roll) * (1 - smoothStep(0.7, 0.98, edge));
    },
    s,
    spread: (big / grow) ** 0.8,
    tallest: 23 * s,
    /** The fields' sheet, edge to edge */
    width,
  };
}

// ---- The patchwork

type FieldKind =
  | "lavender"
  | "meadow"
  | "pasture"
  | "ploughed"
  | "rows"
  | "wheat";

const FIELD_PAINT: Record<
  FieldKind,
  { base: string; line?: string; slope?: number }
> = {
  lavender: { base: "#a48ad0", line: "#7e62b0", slope: 0.15 },
  meadow: { base: "#8cc04c" },
  pasture: { base: "#7ab044" },
  ploughed: { base: "#a8784a", line: "#86583a", slope: -0.4 },
  rows: { base: "#a6cc5a", line: "#74a23c", slope: 1.3 },
  wheat: { base: "#e4c466", line: "#cca44a", slope: 0.6 },
};

/** The fields: a jittered grid of quads over the unit square, a kind for each, and which edges carry hedges. */
function patchwork(seed: number) {
  const n = 4;
  const random = createRandom(seed);
  const points: THREE.Vector2[][] = [];
  for (let i = 0; i <= n; i++) {
    const row: THREE.Vector2[] = [];
    for (let j = 0; j <= n; j++) {
      const inner = (k: number) => k > 0 && k < n;
      const jx = inner(i) ? (random() - 0.5) * 0.2 : 0;
      const jy = inner(j) ? (random() - 0.5) * 0.2 : 0;
      row.push(new THREE.Vector2(i / n + jx, j / n + jy));
    }
    points.push(row);
  }
  const kinds: FieldKind[] = [
    "meadow",
    "wheat",
    "pasture",
    "ploughed",
    "lavender",
    "rows",
    "pasture",
    "wheat",
    "rows",
    "meadow",
    "ploughed",
    "pasture",
    "wheat",
    "lavender",
    "meadow",
    "rows",
  ];
  const fields: { corners: THREE.Vector2[]; kind: FieldKind }[] = [];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const at = (a: number, b: number) => points[a]?.[b] as THREE.Vector2;
      fields.push({
        corners: [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)],
        kind: kinds[(i * n + j) % kinds.length] as FieldKind,
      });
    }
  }
  // Hedges on most inner edges between fields
  const hedges: [THREE.Vector2, THREE.Vector2][] = [];
  for (let i = 1; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (random() < 0.55) {
        hedges.push([
          points[i]?.[j] as THREE.Vector2,
          points[i]?.[j + 1] as THREE.Vector2,
        ]);
      }
      if (random() < 0.55) {
        hedges.push([
          points[j]?.[i] as THREE.Vector2,
          points[j + 1]?.[i] as THREE.Vector2,
        ]);
      }
    }
  }
  const corners: THREE.Vector2[] = [];
  for (let i = 1; i < n; i++) {
    for (let j = 1; j < n; j++) corners.push(points[i]?.[j] as THREE.Vector2);
  }
  return { corners, fields, hedges };
}

/** Whether a point of the unit square is inside a quad. */
function insideQuad(corners: readonly THREE.Vector2[], x: number, y: number) {
  let inside = false;
  for (let i = 0, j = corners.length - 1; i < corners.length; j = i++) {
    const a = corners[i] as THREE.Vector2;
    const b = corners[j] as THREE.Vector2;
    if (
      a.y > y !== b.y > y &&
      x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x
    ) {
      inside = !inside;
    }
  }
  return inside;
}

/** The patchwork painted: each field in its colour with its furrows or rows, the hedge lines darker. */
function fieldsTexture(plan: ReturnType<typeof patchwork>) {
  const size = 1024;
  return paintTexture(size, size, (context) => {
    const random = createRandom(17);
    for (const { corners, kind } of plan.fields) {
      const paint = FIELD_PAINT[kind];
      context.save();
      context.beginPath();
      for (const [k, c] of corners.entries()) {
        if (k === 0) context.moveTo(c.x * size, c.y * size);
        else context.lineTo(c.x * size, c.y * size);
      }
      context.closePath();
      context.fillStyle = paint.base;
      context.fill();
      context.clip();
      // Soft mottling, then furrows or rows across the field
      for (let i = 0; i < 160; i++) {
        const c = corners[0] as THREE.Vector2;
        context.fillStyle =
          random() < 0.5 ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.06)";
        context.beginPath();
        context.arc(
          (c.x + random() * 0.3) * size,
          (c.y + random() * 0.3) * size,
          6 + random() * 18,
          0,
          Math.PI * 2,
        );
        context.fill();
      }
      if (paint.line) {
        context.strokeStyle = paint.line;
        context.lineWidth = 5;
        const slope = paint.slope ?? 0;
        for (let k = -size; k < size * 2; k += 14) {
          context.beginPath();
          context.moveTo(0, k);
          context.lineTo(size, k + slope * size);
          context.stroke();
        }
      }
      context.restore();
    }
    // The field edges: a soft darker green strip under the hedges
    context.strokeStyle = "#5e8c38";
    context.lineWidth = 9;
    context.lineCap = "round";
    for (const { corners } of plan.fields) {
      context.beginPath();
      for (const [k, c] of corners.entries()) {
        if (k === 0) context.moveTo(c.x * size, c.y * size);
        else context.lineTo(c.x * size, c.y * size);
      }
      context.closePath();
      context.stroke();
    }
  });
}

/** Woven wicker for the baskets. */
function wickerTexture() {
  return paintTexture(128, 128, (context) => {
    context.fillStyle = "#7a5228";
    context.fillRect(0, 0, 128, 128);
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        context.fillStyle = (row + col) % 2 ? "#c8945a" : "#b07c44";
        const x = col * 16 + (row % 2) * 8;
        context.beginPath();
        context.ellipse(x, row * 16 + 8, 7.5, 6, 0, 0, Math.PI * 2);
        context.fill();
      }
    }
  });
}

/** A sheep about 1 long (along +x) and 0.75 tall standing on y = 0: a woolly body, a dark face and legs. */
function sheepGeometry(): THREE.BufferGeometry {
  const wool = 0xf4_f0_e6;
  const face = 0x3a_32_30;
  const parts: ColouredPart[] = [
    part(
      new THREE.IcosahedronGeometry(0.42, 1).scale(1.2, 0.85, 0.9),
      wool,
      placed(-0.04, 0.46, 0),
    ),
    part(
      new THREE.SphereGeometry(0.17, 10, 8).scale(1.2, 1, 0.9),
      face,
      placed(0.5, 0.56, 0),
    ),
    part(new THREE.SphereGeometry(0.15, 8, 6), wool, placed(0.4, 0.66, 0)),
  ];
  for (const [x, z] of [
    [0.24, 0.16],
    [0.24, -0.16],
    [-0.28, 0.16],
    [-0.28, -0.16],
  ] as const) {
    parts.push(
      part(
        new THREE.CylinderGeometry(0.05, 0.05, 0.3, 6),
        face,
        placed(x, 0.15, z),
      ),
    );
  }
  return joinColoured(parts);
}

/** A round hay bale about 1 across lying on its side on y = 0. */
function baleGeometry(): THREE.BufferGeometry {
  const roll = new THREE.Euler(Math.PI / 2, 0, 0);
  return joinColoured([
    part(
      new THREE.CylinderGeometry(0.42, 0.42, 0.72, 16),
      0xd8_b0_52,
      placed(0, 0.42, 0, 1, 0, roll),
    ),
    part(
      new THREE.CylinderGeometry(0.36, 0.36, 0.74, 16),
      0xe8_cc_7a,
      placed(0, 0.42, 0, 1, 0, roll),
    ),
  ]);
}

/** One balloon: its envelope, basket and ropes, standing at its basket's foot; its envelope's material for painting. */
function balloon(width: number) {
  const group = new THREE.Group();
  const basket = width * 0.2;
  const basketTall = basket * 0.78;
  const mouth = basketTall + width * 0.3;
  const material = new THREE.MeshStandardMaterial({
    roughness: 0.5,
    side: THREE.DoubleSide,
  });
  const envelope = shadowed(new THREE.Mesh(envelopeGeometry(40), material));
  envelope.scale.setScalar(width);
  envelope.position.y = mouth;
  group.add(envelope);
  // Ropes from the basket's corners to the mouth's rim, a burner frame between
  const rim = 0.13 * width;
  const ropes: ColouredPart[] = [];
  const top = new THREE.Vector3();
  const end = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    top.set(
      Math.cos(a) * basket * 0.62,
      basketTall,
      Math.sin(a) * basket * 0.62,
    );
    end.set(Math.cos(a) * rim, mouth + 0.01 * width, Math.sin(a) * rim);
    const along = end.clone().sub(top);
    const length = along.length();
    const rope = part(
      new THREE.CylinderGeometry(0.012 * width, 0.012 * width, length, 4),
      0x5a_44_30,
    );
    rope.matrix.compose(
      top.clone().addScaledVector(along, 0.5),
      new THREE.Quaternion().setFromUnitVectors(up, along.normalize()),
      new THREE.Vector3(1, 1, 1),
    );
    ropes.push(rope);
  }
  ropes.push(
    part(
      new THREE.CylinderGeometry(0.06 * width, 0.05 * width, 0.08 * width, 10),
      0x4a_4a_50,
      placed(0, mouth - 0.1 * width, 0),
    ),
    part(
      new THREE.TorusGeometry(basket * 0.5, 0.025 * width, 5, 4).rotateX(
        Math.PI / 2,
      ),
      0x6a_44_22,
      placed(0, basketTall, 0, new THREE.Vector3(1.24, 1, 1.24), Math.PI / 4),
    ),
  );
  group.add(joinedMesh(ropes, { roughness: 0.8 }));
  // The flame in the burner (shown with motion on)
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.05 * width, 0.22 * width, 8).translate(
      0,
      0.11 * width,
      0,
    ),
    new THREE.MeshStandardMaterial({
      color: 0xff_c0_4a,
      emissive: 0xff_8a_1a,
      emissiveIntensity: 1.6,
      transparent: true,
      opacity: 0.9,
    }),
  );
  flame.position.y = mouth - 0.08 * width;
  flame.visible = false;
  group.add(flame);
  const basketGeometry = new RoundedBoxGeometry(
    basket,
    basketTall,
    basket,
    2,
    basket * 0.08,
  ).translate(0, basketTall / 2, 0);
  return { basketGeometry, flame, group, material };
}

function hotAirBalloonsBody(setting: FestiveSetting) {
  const { motion } = setting;
  const { ground, s, width } = sizes(setting);
  const group = new THREE.Group();
  const folding = new THREE.Group();
  group.add(folding);

  // ---- The fields: a soft rolling sheet painted as a patchwork
  const plan = patchwork(9);
  const sheet = new THREE.PlaneGeometry(width, width, 44, 44);
  sheet.rotateX(-Math.PI / 2);
  const position = sheet.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    position.setY(i, ground(position.getX(i), position.getZ(i)));
  }
  sheet.computeVertexNormals();
  const fields = new THREE.Mesh(
    sheet,
    new THREE.MeshStandardMaterial({
      map: fieldsTexture(plan),
      roughness: 0.9,
    }),
  );
  fields.receiveShadow = true;
  folding.add(fields);

  // ---- Tree trunks at some field corners (their crowns are leaf cards)
  const trees = plan.corners
    .filter((_, i) => i % 2 === 0)
    .map((c) => ({ x: (c.x - 0.5) * width, z: (c.y - 0.5) * width }));
  const trunks = trees.map(({ x, z }) =>
    part(
      new THREE.CylinderGeometry(0.16 * s, 0.24 * s, 1.6 * s, 7),
      0x6a_4a_30,
      placed(x, ground(x, z) + 0.8 * s, z),
    ),
  );
  folding.add(joinedMesh(trunks, { roughness: 0.9 }));

  // ---- The balloons
  const flights = FLIGHTS.map((flight) => {
    const made = balloon(flight.width * s);
    made.group.position.set(flight.x * s, flight.base * s, flight.z * s);
    group.add(made.group);
    return { ...flight, ...made };
  });
  // Each basket rides with its balloon, all in one woven material
  const wicker = new THREE.MeshStandardMaterial({
    map: wickerTexture(),
    roughness: 0.85,
  });
  for (const f of flights) {
    f.group.add(shadowed(new THREE.Mesh(f.basketGeometry, wicker)));
  }
  const paint = (look: HotAirBalloonsLook) => {
    for (const [i, f] of flights.entries()) {
      const pattern = look.balloons[i] as EnvelopePaint;
      const bands: StripeBand[] = [{ colour: pattern.low, from: 0, to: 0.27 }];
      if (pattern.band) {
        bands.push({ ...pattern.band, from: 0.44, to: 0.54 });
      }
      f.material.map?.dispose();
      f.material.map = stripeTexture({
        band: bands,
        colours: pattern.gores,
        count: 14,
      });
      f.material.needsUpdate = true;
    }
  };
  paint(LOOKS.sky);

  return {
    frame(time: number) {
      if (!motion) return;
      for (const f of flights) {
        f.group.position.set(
          (f.x + 0.35 * Math.sin(time * 0.23 + f.phase)) * s,
          (f.base + 0.6 * Math.sin(time * 0.4 + f.phase)) * s,
          (f.z + 0.25 * Math.cos(time * 0.19 + f.phase)) * s,
        );
        const burn = Math.sin(time * 0.9 + f.phase * 2) > 0.2;
        f.flame.visible = burn;
        f.flame.scale.setScalar(
          0.8 + 0.3 * Math.abs(Math.sin(time * 17 + f.phase)),
        );
      }
    },
    group,
    paint(id: HotAirBalloonsId) {
      paint(LOOKS[id]);
    },
    tallest: sizes(setting).tallest,
    turn(k: number) {
      foldBody(folding, k);
      for (const f of flights) shrinkAway(f.group, k, 0.45);
    },
  };
}

const build = festiveScene<HotAirBalloonsId, HotAirBalloonsLook>({
  body: hotAirBalloonsBody,
  canopy: (setting) => {
    const { s } = sizes(setting);
    return (cell) =>
      FLIGHTS.some(
        (f) =>
          Math.hypot(cell.cx - f.x * s, cell.cz - f.z * s) < f.width * s * 0.5,
      );
  },
  ids: HOT_AIR_BALLOONS_IDS,
  looks: LOOKS,
  marks: { kind: (i) => (i % 2 === 0 ? "round" : "dot") },
  margin: 0.3,
  pieces(setting, _look, kit) {
    const { big, grid, grow, inEye, back, sides, state } = setting;
    const { ground, s, spread, width } = sizes(setting);
    const { random } = kit;
    const plan = patchwork(9);
    const kindOf = (cell: Module): FieldKind | null => {
      const u = cell.cx / width + 0.5;
      const v = cell.cz / width + 0.5;
      return (
        plan.fields.find((field) => insideQuad(field.corners, u, v))?.kind ??
        null
      );
    };
    const rim = (cell: Module) => cell.edge > 0.8 && !cell.eye;

    // ---- Tall grass and flowers round the edge
    const tufts = grassHedge({
      blades: foliageMaterial(bladeAtlas(), state, "blade", 0.7),
      cells: grid.darks.filter(rim),
      colours: [0x8e_c4_4e, 0x76_ac_3e, 0xa6_cc_5a],
      grow: grow * 0.7,
      inner: 0.12,
      rand: random,
    });
    if (tufts) {
      const m = new THREE.Matrix4();
      const p = new THREE.Vector3();
      for (let i = 0; i < tufts.count; i++) {
        tufts.getMatrixAt(i, m);
        p.setFromMatrixPosition(m);
        m.setPosition(p.x, p.y + ground(p.x, p.z) - 0.05 * s, p.z);
        tufts.setMatrixAt(i, m);
      }
      tufts.instanceMatrix.needsUpdate = true;
      kit.group.add(tufts);
      kit.turn((k) => turnGrass(tufts, k));
    }
    const flowers = grassFlowers({
      cells: grid.darks.filter(rim),
      colours: [0xff_ff_ff, 0xff_c8_d8, 0xff_d8_5a],
      grow: grow * 1.1,
      rand: random,
      tileOf: kit.tileOf,
    });
    for (const pose of flowers) {
      pose.position.y += ground(pose.position.x, pose.position.z);
    }
    kit.cards(flowers, foliageMaterial(flowerAtlas(), state, "card", 0.5));

    // ---- Hedges along the field edges, round trees at some corners, a bush in the back eye
    const leaves: CardPose[] = [];
    const tones = [0x8a_c0_4e, 0x6e_a8_42, 0x52_8a_38, 0x2a_52_34];
    const bush = (
      x: number,
      z: number,
      r: number,
      count: number,
      { leaf = 1.5, lift = 0 } = {},
    ) => {
      leaves.push(
        ...roundCards({
          centre: new THREE.Vector3(x, ground(x, z) + lift + r * 0.7, z),
          count,
          grid,
          high: r * 0.85,
          leaf: leaf * big,
          pull: true,
          radius: r,
          rand: random,
          tileOf: kit.tileOf,
          tones,
        }),
      );
    };
    const step = 1.05 * s;
    for (const [a, b] of plan.hedges) {
      const ax = (a.x - 0.5) * width;
      const az = (a.y - 0.5) * width;
      const bx = (b.x - 0.5) * width;
      const bz = (b.y - 0.5) * width;
      const length = Math.hypot(bx - ax, bz - az);
      const count = Math.max(2, Math.round(length / step));
      for (let i = 0; i <= count; i++) {
        const f = i / count;
        bush(
          ax + (bx - ax) * f,
          az + (bz - az) * f,
          0.55 * s,
          Math.round(9 * spread),
          {
            leaf: 1.05,
          },
        );
      }
    }
    for (const [i, c] of plan.corners.entries()) {
      if (i % 2) continue;
      const x = (c.x - 0.5) * width;
      const z = (c.y - 0.5) * width;
      bush(x, z, 1.6 * s, Math.round(95 * spread), {
        leaf: 1.8,
        lift: 1.3 * s,
      });
    }
    bush(back.x, back.z, 2.2 * s * spread, Math.round(90 * spread * spread));
    kit.cards(
      leaves,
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

    // ---- Sheep in the pastures
    const pasture = grid.darks.filter(
      (cell) => !cell.eye && !rim(cell) && kindOf(cell) === "pasture",
    );
    const sheep = spacedDarks(
      pasture,
      2.4 * big,
      random,
      Math.round(8 * big),
    ).map((cell) =>
      kit.pose(
        cell,
        ground(cell.cx, cell.cz) - 0.02,
        1.3 * big,
        1.3 * big,
        0xff_ff_ff,
        {
          jitter: 0.25,
          tip: 0.05,
        },
      ),
    );
    kit.solid(
      sheep,
      sheepGeometry(),
      pieceMaterial(state, { roughness: 0.85, vertexColors: true }),
    );

    // ---- Hay bales on the stubble and one in each side eye
    const stubble = grid.darks.filter(
      (cell) => !cell.eye && !rim(cell) && kindOf(cell) === "wheat",
    );
    const bales = spacedDarks(
      stubble,
      2.2 * big,
      random,
      Math.round(7 * big),
    ).map((cell) =>
      kit.pose(
        cell,
        ground(cell.cx, cell.cz) - 0.02,
        0.9 * big,
        0.9 * big,
        0xff_ff_ff,
        {
          jitter: 0.25,
          tip: 0.04,
        },
      ),
    );
    for (const eye of sides) {
      const middle = grid.darks.find(
        (cell) =>
          cell.eyeCore &&
          inEye(cell, eye) &&
          Math.hypot(cell.cx - eye.x, cell.cz - eye.z) < 0.8,
      );
      if (middle) {
        bales.push(
          kit.pose(
            middle,
            ground(middle.cx, middle.cz) - 0.02,
            1.9 * big,
            1.9 * big,
            0xff_ff_ff,
            {
              jitter: 0,
              tip: 0.04,
            },
          ),
        );
      }
    }
    kit.solid(
      bales,
      baleGeometry(),
      pieceMaterial(state, { roughness: 0.9, vertexColors: true }),
    );
  },
});

/** The scene: calm light, a patchwork of fields and three balloons that rise and drift with motion on, a quick soft turn. */
export const hotAirBalloons: SceneDefinition = {
  id: "hot-air-balloons",
  limits: { maxW: 1, maxH: 1 },
  angled: ORGANIC_VIEW,
  ...ORGANIC_LIGHT,
  hero: ORGANIC_HERO,
  build,
};
