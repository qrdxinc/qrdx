import * as THREE from "three";
import {
  bananaLeafTexture,
  chilliGeometry,
  type FoodLook,
  type FoodSetting,
  fillDisc,
  foodScene,
  leafPlateGeometry,
  liquidTexture,
  metalTexture,
  metalTopTexture,
  pastryTexture,
  ringGeometry,
  trayBody,
  vesselProfile,
} from "./organic-food-kit";
import {
  foliageMaterial,
  type LeafPaint,
  leafCardAtlas,
  ORGANIC_HERO,
  ORGANIC_LIGHT,
  ORGANIC_VIEW,
} from "./organic-kit";
import {
  bodyMaterial,
  latheBody,
  lyingCards,
  pieceMaterial,
  risingAir,
  shadowed,
  spacedDarks,
} from "./organic-solids";
import type { SceneDefinition } from "./types";

/**
 * A tray of samosas in the organic look. Seen from straight above it is a
 * plain code: the dark modules under the samosas in a deep golden brown,
 * the rest in the tray's tone, the finder eyes in the chutneys'. At an
 * angle the tiles pale to stone and a metal tray stands on them: four
 * golden, crimped, blistered samosas in the middle (two broken open at the
 * top to show the potato and peas), a bowl of green chutney and one of
 * tamarind in two finder eyes, sliced onion rings, green chillies and
 * coriander about them, a little steam. As it turns the tray and the
 * samosas fold down into the slab and every ring, chilli and leaf comes
 * down onto its module. The colour choice is the tray and the code's tone.
 */

export const SAMOSA_IDS = ["brass", "chutney", "tamarind"] as const;
type SamosaId = (typeof SAMOSA_IDS)[number];

interface SamosaLook extends FoodLook {
  /** The tray's metal: base, light, deep (CSS) */
  metal: readonly [string, string, string];
}

const LOOKS: Record<SamosaId, SamosaLook> = {
  // A brass tray
  brass: {
    canopy: [0x4a_26_0a, 0x4e_28_0c, 0x46_24_0a, 0x50_2a_0c],
    ground: [0x3e_2c_0e, 0x40_2e_0e, 0x3c_2a_0e, 0x42_2e_10],
    eye: 0x1f_4a_1c,
    flecks: [0xc8_8a_2a],
    metal: ["#d2a84e", "#f6dc94", "#8a6420"],
    stone: [0xd6_cc_bc, 0xc8_bd_aa],
  },
  // A steel tray, the code in chutney greens
  chutney: {
    canopy: [0x2a_34_0e, 0x30_3a_10, 0x26_30_0c, 0x34_40_12],
    ground: [0x16_30_18, 0x1a_36_1c, 0x14_2c_16, 0x1e_3a_1e],
    eye: 0x5a_1c_10,
    flecks: [0x7a_b0_3a],
    metal: ["#c4c8ce", "#f2f4f6", "#7a8088"],
    stone: [0xd2_cc_c0, 0xc4_bd_b0],
  },
  // A copper tray, the code in tamarind's red brown
  tamarind: {
    canopy: [0x5a_26_10, 0x62_2c_12, 0x50_22_0e, 0x68_30_14],
    ground: [0x52_18_16, 0x5c_1e_1a, 0x4a_16_14, 0x62_22_1c],
    eye: 0x1f_4a_1c,
    flecks: [0xc0_6a_2a],
    metal: ["#c8784a", "#f0b088", "#7a3a1e"],
    stone: [0xd6_c8_bc, 0xc8_b8_aa],
  },
};

const CORIANDER: LeafPaint = {
  heart: "#4a8a2e",
  shape: "oak",
  tip: "#b6e08a",
  vein: "#d8f4b0",
};

/** A rounded triangle's radius at angle `a` (corners at 0, 120 and 240 degrees), `inner` its inradius. */
const triangle = (a: number, inner: number) => {
  const sector = (Math.PI * 2) / 3;
  const phi = (((a % sector) + sector) % sector) - sector / 2;
  return inner / (Math.cos(phi) * 0.74 + 0.26);
};

/**
 * One samosa standing on its base, about `inner` in inradius and `tall`
 * high: a puffed three-sided pyramid with a crimped seam up one corner
 * and blisters. With `broken` its tip is broken off along a slanting cut,
 * and the cut's middle and radius are returned for the filling.
 */
function samosaGeometry(
  inner: number,
  tall: number,
  broken: boolean,
  seed: number,
): {
  cut: { at: THREE.Vector3; normal: THREE.Vector3; radius: number } | null;
  geometry: THREE.BufferGeometry;
} {
  const around = 72;
  const rows = 22;
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= rows; j++) {
    const v = j / rows;
    const shrink = (1 - v) ** 0.72 * (1 + 0.22 * Math.sin(Math.PI * v));
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI * 2;
      let r = triangle(a, inner) * shrink;
      // The crimped seam up the corner at angle 0
      const off = Math.atan2(Math.sin(a), Math.cos(a));
      const seam = Math.exp(-((off / 0.13) ** 2)) * (1 - v * 0.6);
      r += seam * inner * 0.24 * (0.6 + 0.4 * Math.abs(Math.sin(v * 38)));
      // Blisters
      r *=
        1 +
        0.025 * Math.sin(a * 9 + seed) * Math.sin(v * 17 + seed * 2) * (1 - v);
      const y = tall * (v + 0.03 * Math.sin(Math.PI * v) * Math.cos(a * 3));
      positions.push(Math.cos(a) * r, y, Math.sin(a) * r);
      uvs.push((i / around) * 2, v);
    }
  }
  const per = around + 1;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < around; i++) {
      const a = j * per + i;
      const b = a + per;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  // The base: a flat cap
  const middle = positions.length / 3;
  positions.push(0, 0, 0);
  uvs.push(0.5, 0);
  for (let i = 0; i < around; i++) index.push(middle, i, i + 1);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  let cut: {
    at: THREE.Vector3;
    normal: THREE.Vector3;
    radius: number;
  } | null = null;
  if (broken) {
    // The tip broken off along a plane leaning towards the corner at 120 degrees
    const lean = (Math.PI * 2) / 3;
    const normal = new THREE.Vector3(
      Math.cos(lean) * 0.55,
      0.84,
      Math.sin(lean) * 0.55,
    ).normalize();
    const d = tall * 0.6;
    const position = geometry.attributes.position as THREE.BufferAttribute;
    const p = new THREE.Vector3();
    const sum = new THREE.Vector3();
    let count = 0;
    let radius = 0;
    const flat: THREE.Vector3[] = [];
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i);
      const over = p.dot(normal) - d;
      if (over > 0) {
        // A torn edge: the break is not quite flat
        const a = Math.atan2(p.z, p.x);
        const jag =
          tall * 0.035 * (Math.sin(a * 7 + seed) + 0.6 * Math.sin(a * 13));
        p.addScaledVector(normal, -over + Math.min(over, Math.max(0, jag)));
        position.setXYZ(i, p.x, p.y, p.z);
        sum.add(p);
        flat.push(p.clone());
        count++;
      }
    }
    const at = sum.multiplyScalar(1 / Math.max(1, count));
    for (const q of flat) radius = Math.max(radius, q.distanceTo(at));
    cut = { at, normal, radius };
  }
  geometry.computeVertexNormals();
  return { cut, geometry };
}

/** The filling showing through a broken samosa: mashed potato with peas, a soft lump coloured per vertex, lying in its plane (+y out). */
function fillingGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.SphereGeometry(
    1,
    24,
    10,
    0,
    Math.PI * 2,
    0,
    Math.PI / 2,
  );
  geometry.scale(0.8, 0.36, 0.8);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const colour = new Float32Array(position.count * 3);
  const potato = new THREE.Color(0xe0_b0_4a);
  const deep = new THREE.Color(0xb8_7a_2a);
  const pea = new THREE.Color(0x4a_9a_26);
  const c = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const lump =
      0.1 * Math.sin(x * 9) * Math.cos(z * 8) +
      0.05 * Math.sin(x * 21 + z * 17);
    position.setY(i, position.getY(i) + lump);
    const peaHere = Math.sin(x * 13 + 1) * Math.sin(z * 11 + 2) > 0.62;
    c.copy(potato).lerp(deep, 0.5 + 0.5 * Math.sin(x * 5 + z * 4));
    if (peaHere) c.copy(pea);
    else if (Math.sin(x * 31) * Math.sin(z * 29) > 0.9) c.setHex(0x8a_4a_18);
    colour.set([c.r, c.g, c.b], i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colour, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** A slice of onion lying flat: a ring, white inside and purple at its skin, coloured per vertex (give it a white tone). */
function onionRingGeometry(): THREE.BufferGeometry {
  const geometry = ringGeometry(0.15);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const colour = new Float32Array(position.count * 3);
  const inner = new THREE.Color(0xf6_e6_ee);
  const skin = new THREE.Color(0x9a_3a_6e);
  const c = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const r = Math.hypot(position.getX(i), position.getZ(i));
    c.copy(inner).lerp(skin, Math.min(1, Math.max(0, (r - 0.4) / 0.1)));
    colour.set([c.r, c.g, c.b], i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colour, 3));
  return geometry;
}

/** The banana leaf's size and height, as shares of the code's half width (`leafPlateGeometry`'s curl in modules). */
const LEAF = { curl: 1, length: 1.72, width: 1.1 };

/** How high the leaf lies over a floor point (its edges curl up), or null off the leaf. */
function leafHeight(x: number, z: number, half: number, grow: number) {
  const along = (x - z) * Math.SQRT1_2;
  const across = (x + z) * Math.SQRT1_2;
  const u = (2 * along) / (LEAF.length * half);
  if (Math.abs(u) >= 0.96) return null;
  const outline = (1 - Math.abs(u) ** 5) ** 0.5;
  const w = (2 * across) / (LEAF.width * half * outline);
  if (Math.abs(w) >= 0.92) return null;
  return LEAF.curl * grow * w * w + 0.08;
}

/** Where the samosas stand, as shares of the code's half width, with their turn, size and whether they are broken open. */
const SAMOSAS = [
  { x: -0.27, z: -0.27, turn: -0.75, scale: 1.04, broken: false },
  { x: 0.36, z: -0.05, turn: 1.18, scale: 0.98, broken: true },
  { x: -0.05, z: 0.36, turn: 1.45, scale: 0.94, broken: true },
  { x: 0.27, z: 0.28, turn: -0.8, scale: 0.88, broken: false },
] as const;

function samosaBody(setting: FoodSetting) {
  const { back, big, grow, half, sides } = setting;
  const group = new THREE.Group();
  // ---- The tray, the size of the code, with a low lip
  const trayHeight = 0.55 * grow;
  const metals = new Map<SamosaId, THREE.CanvasTexture>();
  const trayMaterial = bodyMaterial(0xff_ff_ff, undefined, 0.42);
  trayMaterial.metalness = 0.55;
  const tray = trayBody({
    corner: 2.6 * big,
    half: half + 0.25,
    height: trayHeight,
    material: trayMaterial,
    rim: { height: 0.5 * grow, width: 0.7 },
  });
  group.add(tray.group);
  const top = tray.top;
  // ---- A piece of banana leaf under the samosas, along the view's left to right
  const leafMap = bananaLeafTexture("#6aa448", "#2f6a28");
  const leaf = new THREE.Mesh(
    leafPlateGeometry({
      curl: LEAF.curl * grow,
      length: half * LEAF.length,
      width: half * LEAF.width,
    }),
    bodyMaterial(0xff_ff_ff, leafMap, 0.62),
  );
  leaf.rotation.y = Math.PI / 4;
  leaf.position.y = top;
  group.add(leaf);
  const leafTop = top + 0.1;

  // ---- The samosas
  const pastry = pastryTexture("#c8822e");
  pastry.repeat.set(1, 1);
  const crust = bodyMaterial(0xff_ff_ff, pastry, 0.5);
  const filling = new THREE.MeshStandardMaterial({
    roughness: 0.85,
    vertexColors: true,
  });
  const fillingShape = fillingGeometry();
  const inner = 2.7 * big;
  const tall = 5.9 * grow;
  for (const [i, spot] of SAMOSAS.entries()) {
    const { cut, geometry } = samosaGeometry(
      inner * spot.scale,
      tall * spot.scale,
      spot.broken,
      i + 1,
    );
    const one = new THREE.Group();
    one.add(new THREE.Mesh(geometry, crust));
    if (cut) {
      const lump = new THREE.Mesh(fillingShape, filling);
      lump.scale.setScalar(cut.radius * 0.62);
      lump.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        cut.normal,
      );
      lump.position.copy(cut.at).addScaledVector(cut.normal, -0.04);
      one.add(lump);
    }
    one.position.set(spot.x * half, leafTop, spot.z * half);
    one.rotation.y = spot.turn;
    group.add(one);
  }

  // ---- Two bowls of chutney in the side eyes
  const bowl = vesselProfile({
    depth: 1.3 * grow,
    foot: 1.3,
    radius: 2.55,
    ring: 0.12,
    round: 0.85,
    wall: 0.18,
  });
  const steel = bodyMaterial(
    0xff_ff_ff,
    metalTexture("#c4c8ce", "#f2f4f6", "#7a8088"),
    0.3,
  );
  steel.metalness = 0.6;
  const chutneys = [
    liquidTexture({
      base: "#4e9a2e",
      deep: "#2a6a1a",
      specks: "#1e4a12",
      sheen: "#e8ffd0",
    }),
    liquidTexture({
      base: "#6a2a12",
      deep: "#3e140a",
      drops: "#c86a3a",
      sheen: "#ffd8b8",
    }),
  ];
  for (const [i, eye] of sides.entries()) {
    const vessel = new THREE.Mesh(latheBody(bowl.profile, 48), steel);
    vessel.position.set(eye.x, top, eye.z);
    group.add(vessel);
    const level = bowl.inside(0.78);
    const fill = fillDisc(
      level.r,
      top + level.y,
      bodyMaterial(0xff_ff_ff, chutneys[i % 2], 0.3),
    );
    fill.position.x = eye.x;
    fill.position.z = eye.z;
    group.add(fill);
  }
  // A smaller bowl of sliced onion in the back eye: only its rim shows behind the samosas
  const katori = new THREE.Mesh(
    latheBody(
      vesselProfile({
        depth: 0.9 * grow,
        foot: 1,
        radius: 2,
        ring: 0.1,
        round: 0.8,
        wall: 0.16,
      }).profile,
      40,
    ),
    steel,
  );
  katori.position.set(back.x, top, back.z);
  group.add(katori);
  shadowed(group);

  const paint = (id: SamosaId) => {
    let map = metals.get(id);
    if (!map) {
      map = metalTopTexture(...LOOKS[id].metal);
      map.repeat.set(1 / (2 * half + 1), 1 / (2 * half + 1));
      map.offset.set(0.5, 0.5);
      metals.set(id, map);
    }
    trayMaterial.map = map;
    trayMaterial.color.setHex(0xff_ff_ff);
    trayMaterial.needsUpdate = true;
  };
  const steam = risingAir({
    at: new THREE.Vector3(0, top + tall * 0.75, 0),
    count: Math.round(10 * (setting.size / 29) ** 0.6),
    height: 8 * grow,
    opacity: 0.26,
    size: 3.2 * grow,
    speed: 0.8,
    width: half * 0.7,
  });
  return {
    effects: setting.motion ? [steam] : [],
    group,
    paint,
    tallest: top + tall + 1.2 * grow,
    top,
  };
}

const build = foodScene<SamosaId, SamosaLook>({
  body: samosaBody,
  canopy:
    ({ half }) =>
    (cell) =>
      cell.r < half * 0.58,
  ids: SAMOSA_IDS,
  looks: LOOKS,
  pieces(setting, _look, kit) {
    const { back, big, grid, grow, half, inEye, side, state } = setting;
    const top = 0.55 * grow;
    const { random } = kit;
    // Sliced onion rings and green chillies round the samosas, coriander between
    const round = grid.darks.filter(
      (cell) =>
        !cell.eye &&
        cell.r > half * 0.46 &&
        cell.r < half * 0.86 &&
        cell.edge < 0.93,
    );
    const spots = spacedDarks(round, 2.1 * big, random, 30);
    const onions: ReturnType<typeof kit.pose>[] = [];
    const chillies: ReturnType<typeof kit.pose>[] = [];
    const leafCells: typeof spots = [];
    const yAt = (cell: (typeof spots)[number]) =>
      top + (leafHeight(cell.cx, cell.cz, half, grow) ?? 0);
    for (const [i, cell] of spots.entries()) {
      const kind = i % 5;
      if (kind === 0 || kind === 3) {
        onions.push(
          kit.pose(cell, yAt(cell) + 0.18, 1.9 * big, 0.9, 0xff_ff_ff, {
            tip: 0.12,
          }),
        );
      } else if (kind === 1 && chillies.length < 4) {
        chillies.push(
          kit.pose(cell, yAt(cell), 3.3 * big, 2.2, 0x3a_8a_24, { tip: 0.06 }),
        );
      } else if (leafHeight(cell.cx, cell.cz, half, grow) === null) {
        // Coriander lies on the bare tray (on the banana leaf it would hide)
        leafCells.push(cell);
      }
    }
    // A few more rings piled in the back eye's bowl
    const inBowl = grid.darks.filter(
      (cell) => cell.eyeCore && inEye(cell, back),
    );
    for (const cell of spacedDarks(inBowl, 1, random, 5)) {
      onions.push(
        kit.pose(
          cell,
          top + 0.5 * grow + random() * 0.3,
          1.5 * big,
          1.4,
          0xff_ff_ff,
          {
            jitter: 0.15,
            tip: 0.3,
          },
        ),
      );
    }
    kit.solid(
      onions,
      onionRingGeometry(),
      pieceMaterial(state, { roughness: 0.4, vertexColors: true }),
    );
    kit.solid(
      chillies,
      chilliGeometry(),
      pieceMaterial(state, { roughness: 0.35, vertexColors: true }),
    );
    kit.cards(
      lyingCards({
        cells: leafCells,
        lift: 0.3,
        rand: random,
        size: 2.7 * big,
        tileOf: kit.tileOf,
        tones: [0x5a_a8_3a, 0x4a_96_30, 0x68_b4_44],
        view: side.toward,
        y: top + 0.12,
      }),
      foliageMaterial(leafCardAtlas(CORIANDER), state, "card"),
    );
  },
});

/** The scene: calm light and one soft shadow, a little steam, a quick soft turn. */
export const samosa: SceneDefinition = {
  id: "samosa",
  limits: { maxW: 1, maxH: 1 },
  angled: ORGANIC_VIEW,
  ...ORGANIC_LIGHT,
  hero: ORGANIC_HERO,
  build,
};
