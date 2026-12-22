import * as THREE from "three";
import {
  type FestiveLook,
  type FestiveSetting,
  festiveScene,
  fixedPieceMaterial,
  marigoldHead,
  powderBowlGeometry,
  powderHeapGeometry,
  splashTexture,
} from "./organic-festive-kit";
import {
  circlePoints,
  metalTexture,
  ringHomes,
  vesselProfile,
} from "./organic-food-kit";
import {
  airBox,
  createDrift,
  foliageMaterial,
  type LeafPaint,
  leafCardAtlas,
  type Module,
  ORGANIC_HERO,
  ORGANIC_LIGHT,
  ORGANIC_VIEW,
} from "./organic-kit";
import {
  bodyMaterial,
  clayTexture,
  fadeBody,
  foldBody,
  latheBody,
  lyingCards,
  pieceMaterial,
  shadowed,
  spacedDarks,
} from "./organic-solids";
import { CLOSE_FRAMING, framedClose } from "./organic-view";
import type { SceneDefinition } from "./types";

/**
 * Holi colours in the organic look. Seen from straight above it is a
 * plain code: the dark modules under the brass plate in the look's deep
 * colour, the rest a shade apart, the finder eyes their own. At an angle
 * the tiles pale to stone splashed with thrown colour, and a wide brass
 * plate stands on them heaped with powders (pink, yellow, green, blue,
 * orange, violet) with marigolds on its rim, small brass bowls of powder
 * round it, a clay bowl of powder in the back finder eye and one side eye,
 * a brass bucket of coloured water with a water gun (a pichkari) standing
 * in it in the other, a second water gun, water balloons and petals on
 * the floor. With motion on, soft puffs of colour rise off the heaps and
 * drift over the stage. As it turns the splashes fade, the plate, bowls,
 * bucket and guns fold down into the slab and every heap, bowl, balloon
 * and petal comes down onto its module. No people.
 */

export const HOLI_IDS = ["gulal", "sunshine", "teal"] as const;
type HoliId = (typeof HOLI_IDS)[number];

interface HoliLook extends FestiveLook {
  /** The big heap in the middle of the plate */
  powder: number;
  /** The coloured water in the bucket */
  water: number;
}

const LOOKS: Record<HoliId, HoliLook> = {
  // Magenta gulal on a plum floor
  gulal: {
    canopy: [0x6e_10_3e, 0x62_0e_38, 0x78_14_44, 0x5a_0c_34],
    ground: [0x3a_1a_36, 0x42_1e_3c, 0x34_16_32, 0x48_20_40],
    eye: 0x1a_3a_6a,
    flecks: [0xf8_c0_20],
    powder: 0xe8_2a_7a,
    water: 0xd8_2a_6a,
    stone: [0xda_ce_c8, 0xcc_bf_ba],
  },
  // Saffron and turmeric on a brown floor
  sunshine: {
    canopy: [0x7a_40_06, 0x6e_3a_06, 0x84_46_0a, 0x66_34_04],
    ground: [0x3a_24_14, 0x42_28_16, 0x34_20_12, 0x48_2c_18],
    eye: 0x6a_12_3a,
    flecks: [0xe0_30_7a],
    powder: 0xff_c8_1a,
    water: 0xf0_9a_1a,
    stone: [0xda_d0_bc, 0xcc_c0_aa],
  },
  // Teal on a slate floor
  teal: {
    canopy: [0x0c_4a_4c, 0x0a_42_44, 0x0e_52_54, 0x08_3c_3e],
    ground: [0x1e_2c_3a, 0x22_32_40, 0x1a_28_34, 0x26_36_46],
    eye: 0x5a_14_44,
    flecks: [0xf8_c0_20],
    powder: 0x1a_b0_a0,
    water: 0x1a_9a_9a,
    stone: [0xd0_cc_c4, 0xc2_bd_b4],
  },
};

/** The powders: pink, yellow, green, blue, orange, violet */
const POWDERS = [
  0xe8_2a_7a, 0xff_c8_1a, 0x3a_b0_3a, 0x2a_6a_e8, 0xff_7a_14, 0x8a_3a_d8,
] as const;
/** The same powders in CSS, for the splashes */
const SPLASHES = [
  "#e8307a",
  "#ffc81a",
  "#3ab03a",
  "#2a6ae8",
  "#ff7a14",
  "#8a3ad8",
] as const;
/** Marigold heads by turns: orange, yellow */
const MARIGOLDS = [0xf2_8a_12, 0xff_ba_1c] as const;
/** A heap's height for its width */
const HEAP_TALL = 0.85;
/** How far the water gun in the bucket leans */
const LEAN = 0.5;
/** A rose petal, tinted by its tone */
const PETAL: LeafPaint = { heart: "#ffd0dc", shape: "oval", tip: "#fff4f6" };

/** Sizes every part shares, for a code `half` wide. */
function sizes({ big, grow, half }: FestiveSetting) {
  const plate = half * 0.6;
  const floor = 0.42 * grow;
  const heap = 0.42 * plate;
  const gun = 1.25 * big ** 0.85;
  return {
    /** A clay bowl in a side eye, and where its powder stands */
    bowl: vesselProfile({
      depth: 1.4 * grow,
      foot: 1.3,
      radius: 2.5,
      ring: 0.12,
      round: 0.9,
      wall: 0.2,
    }),
    /** The bucket's height */
    bucket: Math.min(grow, 1.4),
    /** The plate's floor, where the heaps stand */
    floor,
    /** A water gun's scale */
    gun,
    /** A heap's width on the plate */
    heap,
    plate,
    tallest: Math.max(floor + 1.15 * heap * HEAP_TALL, 6.4 * gun),
  };
}

/** A wide brass plate with a raised rim, `radius` across, 0.6 tall; its floor at 0.42. */
const plateProfile = (radius: number): [number, number][] => [
  [0, 0],
  [radius - 0.9, 0],
  [radius - 0.4, 0.16],
  [radius, 0.5],
  [radius + 0.1, 0.62],
  [radius - 0.1, 0.62],
  [radius - 0.45, 0.42],
  [0, 0.42],
];

/** A brass bucket, 4.3 across at its rim and 2.6 tall; the water stands at 2.1 */
const BUCKET: readonly [number, number][] = [
  [0, 0],
  [1.55, 0],
  [1.62, 0.1],
  [2.0, 2.4],
  [2.16, 2.52],
  [2.18, 2.6],
  [2.04, 2.58],
  [1.9, 2.42],
  [1.52, 0.3],
  [0, 0.3],
];

/**
 * A water gun (a pichkari) along +x, about 5.75 long with its middle at
 * the origin: a coloured barrel banded in brass, a slim nozzle at +x, a
 * plunger with a ring to pull it by at -x.
 */
function pichkari(barrel: THREE.Material, metal: THREE.Material) {
  const group = new THREE.Group();
  const along = (geometry: THREE.BufferGeometry) =>
    geometry.rotateZ(-Math.PI / 2);
  const body = new THREE.Mesh(
    along(
      latheBody(
        [
          [0, 0],
          [0.42, 0],
          [0.48, 0.1],
          [0.48, 2.6],
          [0.4, 2.8],
          [0.16, 3.1],
          [0.08, 4.1],
          [0, 4.15],
        ],
        20,
      ),
    ),
    barrel,
  );
  const bands = [0.3, 1.4, 2.5].map((x) => {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.5, 0.07, 6, 20).rotateY(Math.PI / 2),
      metal,
    );
    band.position.x = x;
    return band;
  });
  const rod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 1.4, 8).rotateZ(Math.PI / 2),
    metal,
  );
  rod.position.x = -0.65;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.08, 8, 20).rotateY(Math.PI / 2),
    metal,
  );
  ring.position.x = -1.6;
  group.add(body, ...bands, rod, ring);
  for (const part of group.children) part.position.x -= 1.2;
  return shadowed(group);
}

function holiBody(setting: FestiveSetting) {
  const { big, grow, half, motion, sides } = setting;
  const size = sizes(setting);
  const group = new THREE.Group();
  const folding = new THREE.Group();
  group.add(folding);

  // ---- Splashes of thrown colour on the paving (they fade as it turns)
  const splashMaterial = new THREE.MeshStandardMaterial({
    depthWrite: false,
    map: splashTexture(SPLASHES, 5),
    polygonOffset: true,
    polygonOffsetFactor: -2,
    roughness: 0.95,
    transparent: true,
  });
  const splashes = new THREE.Mesh(
    new THREE.PlaneGeometry(2 * half + 1, 2 * half + 1).rotateX(-Math.PI / 2),
    splashMaterial,
  );
  splashes.position.y = 0.02;
  splashes.receiveShadow = true;
  group.add(splashes);

  // ---- The brass plate
  const metal = bodyMaterial(
    0xff_ff_ff,
    metalTexture("#d2a84e", "#f6dc94", "#8a6420"),
    0.3,
  );
  metal.metalness = 0.6;
  const plate = new THREE.Mesh(latheBody(plateProfile(size.plate), 72), metal);
  plate.scale.y = grow;
  folding.add(shadowed(plate));

  // ---- A brass bucket of coloured water in one side eye, a water gun standing in it
  const bucketEye = sides[0] as THREE.Vector3;
  const bucket = new THREE.Mesh(latheBody(BUCKET, 40), metal);
  bucket.scale.set(1, size.bucket, 1);
  bucket.position.set(bucketEye.x, 0, bucketEye.z);
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(1.98, 32).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xd8_2a_6a, roughness: 0.15 }),
  );
  water.position.set(bucketEye.x, 2.1 * size.bucket, bucketEye.z);
  water.receiveShadow = true;
  const standing = pichkari(
    new THREE.MeshStandardMaterial({ color: 0x2a_9a_d8, roughness: 0.35 }),
    metal,
  );
  standing.scale.setScalar(size.gun);
  // Nozzle down in the water, leaning across the view
  standing.rotation.set(0, Math.atan2(-1, -1), -Math.PI / 2 + LEAN);
  standing.position.set(
    bucketEye.x,
    0.5 + 2.6 * size.gun * Math.cos(LEAN),
    bucketEye.z,
  );
  folding.add(shadowed(bucket), water, standing);

  // ---- A clay bowl of powder in the other side eye and the back one
  const clay = bodyMaterial(0xff_ff_ff, clayTexture("#b8643a"), 0.85);
  for (const eye of [setting.back, sides[1] as THREE.Vector3]) {
    const one = new THREE.Mesh(latheBody(size.bowl.profile, 36), clay);
    one.position.set(eye.x, 0, eye.z);
    folding.add(shadowed(one));
  }

  // ---- A second water gun lying on the floor at the front, across the view
  const lying = pichkari(
    new THREE.MeshStandardMaterial({ color: 0xf0_5a_1a, roughness: 0.35 }),
    metal,
  );
  lying.scale.setScalar(size.gun);
  lying.rotation.y = Math.PI / 4;
  lying.position.set(0.68 * half, 0.48 * size.gun, 0.68 * half);
  folding.add(lying);

  // ---- Colour in the air: puffs off the heaps, and a few drifting over the stage
  const effects = [];
  if (motion) {
    const rising = createDrift({
      colours: POWDERS,
      count: Math.round(24 * big ** 0.6),
      fall: [-1.6, -0.8],
      height: 8 * grow,
      opacity: 0.8,
      seed: 23,
      shape: "soft",
      size: 3.4 * grow,
      spin: 0.2,
      sway: 2.6,
      width: size.plate * 1.4,
    });
    rising.object.position.y = size.floor + 0.6;
    const drifting = createDrift({
      ...airBox(half, size.tallest),
      colours: POWDERS,
      count: Math.round(12 * big ** 0.6),
      fall: [0.25, 0.6],
      opacity: 0.45,
      seed: 29,
      shape: "soft",
      size: 4 * grow,
      spin: 0.1,
      sway: 3,
    });
    effects.push(rising, drifting);
  }
  return {
    effects,
    group,
    paint(id: HoliId) {
      (water.material as THREE.MeshStandardMaterial).color.setHex(
        LOOKS[id].water,
      );
    },
    tallest: size.tallest,
    turn(k: number, t: number) {
      foldBody(folding, k);
      fadeBody(splashes, [splashMaterial], t, 0.1, 0.5);
    },
  };
}

const build = festiveScene<HoliId, HoliLook>({
  body: holiBody,
  canopy: (setting) => {
    const { plate } = sizes(setting);
    return (cell) => cell.r < plate + 0.3;
  },
  ids: HOLI_IDS,
  looks: LOOKS,
  marks: { kind: (i) => (i % 2 === 0 ? "round" : "dot") },
  pieces(setting, look, kit) {
    const { back, big, grid, inEye, side, sides, state } = setting;
    const size = sizes(setting);
    const { random } = kit;
    const taken = new Set<number>();
    const free = (cell: Module) => !cell.eye && !taken.has(cell.index);
    const powder = pieceMaterial(state, { roughness: 1 });

    // ---- Heaps of powder on the plate: six round one in the middle
    const ring = circlePoints(0.6 * size.plate, 6, size.floor, Math.PI / 12);
    const heaps = ringHomes(
      grid,
      [new THREE.Vector3(0, size.floor, 0), ...ring],
      free,
    ).map(({ at, cell }, i) => {
      taken.add(cell.index);
      const wide = i === 0 ? 1.2 * size.heap : size.heap;
      const pose = kit.pose(
        cell,
        at.y,
        wide,
        wide * (i === 0 ? 1.3 : 1),
        i === 0 ? look.powder : (POWDERS[i % 6] as number),
        { jitter: 0, tip: 0.02 },
      );
      pose.position.set(at.x, at.y, at.z);
      return pose;
    });
    // ---- A heap in each clay bowl
    const bowlY = size.bowl.inside(0.6).y;
    for (const [i, eye] of [back, sides[1] as THREE.Vector3].entries()) {
      const core = grid.darks
        .filter((cell) => cell.eyeCore && inEye(cell, eye))
        .sort(
          (a, b) =>
            Math.hypot(a.cx - eye.x, a.cz - eye.z) -
            Math.hypot(b.cx - eye.x, b.cz - eye.z),
        )[0];
      if (!core) continue;
      const pose = kit.pose(
        core,
        bowlY,
        4,
        4 * 0.8,
        POWDERS[i * 2 + 1] as number,
        { jitter: 0, tip: 0 },
      );
      pose.position.set(eye.x, bowlY, eye.z);
      heaps.push(pose);
    }
    kit.solid(heaps, powderHeapGeometry(HEAP_TALL), powder);

    // ---- Marigolds on the plate's rim between the heaps
    const rim = ringHomes(
      grid,
      circlePoints(
        0.88 * size.plate,
        6,
        size.floor,
        Math.PI / 12 + Math.PI / 6,
      ),
      free,
    ).map(({ at, cell }, i) => {
      taken.add(cell.index);
      const pose = kit.pose(
        cell,
        at.y,
        1.4 * big,
        1.3 * big,
        MARIGOLDS[i % 2] as number,
        { jitter: 0, tip: 0.2 },
      );
      pose.position.set(at.x, at.y, at.z);
      return pose;
    });
    kit.solid(
      rim,
      marigoldHead(),
      pieceMaterial(state, { roughness: 0.8, vertexColors: true }),
    );

    // ---- Small brass bowls of powder round the plate
    const bowls = ringHomes(
      grid,
      circlePoints(size.plate + 1.9 * big, 9, 0, 0.4),
      free,
    ).map(({ at, cell }, i) => {
      taken.add(cell.index);
      const pose = kit.pose(
        cell,
        0,
        1.9 * big,
        1.9 * big,
        POWDERS[(i * 5) % 6] as number,
        { jitter: 0, tip: 0.02 },
      );
      pose.position.set(at.x, 0, at.z);
      return pose;
    });
    kit.solid(bowls, powderBowlGeometry(), [
      fixedPieceMaterial(state, {
        color: 0xd8_a8_4a,
        metalness: 0.55,
        roughness: 0.3,
      }),
      powder,
    ]);

    // ---- Water balloons on the floor
    const eyes = [back, ...sides];
    const floor = grid.darks.filter(
      (cell) =>
        free(cell) &&
        cell.r > size.plate + 1.4 &&
        cell.edge < 0.95 &&
        eyes.every((eye) => Math.hypot(cell.cx - eye.x, cell.cz - eye.z) > 5.5),
    );
    const balloonCells = spacedDarks(floor, 3 * big, random, 12);
    for (const cell of balloonCells) taken.add(cell.index);
    kit.solid(
      balloonCells.map((cell, i) =>
        kit.pose(cell, 0, 1.5 * big, 1.5 * big, POWDERS[i % 6] as number, {
          tip: 0.5,
        }),
      ),
      balloonGeometry(),
      pieceMaterial(state, { roughness: 0.22 }),
    );

    // ---- Rose and marigold petals between them
    kit.cards(
      lyingCards({
        cells: spacedDarks(
          grid.darks.filter((cell) => free(cell) && cell.r > size.plate + 0.8),
          1.5 * big,
          random,
          Math.round(44 * big),
        ),
        lift: 0.25,
        rand: random,
        size: 1.25 * big,
        tileOf: kit.tileOf,
        tones: [0xe8_2a_5a, 0xff_6a_8a, 0xff_9a_14, 0xff_c8_1a],
        view: side.toward,
        y: 0.05,
      }),
      foliageMaterial(leafCardAtlas(PETAL), state, "card"),
    );
  },
});

/** A water balloon, about 1 across: a round body a little pointed at its tied neck. */
function balloonGeometry(): THREE.BufferGeometry {
  const profile: [number, number][] = [[0, 0]];
  for (let k = 1; k <= 7; k++) {
    const b = (k / 7) * Math.PI;
    profile.push([
      0.5 * Math.sin(b) * (1 - 0.25 * (k / 7) ** 3),
      0.45 - 0.45 * Math.cos(b),
    ]);
  }
  profile.push([0.08, 0.92], [0.1, 1.0], [0, 1.0]);
  const geometry = latheBody(profile, 12);
  // Lying on its side
  geometry
    .translate(0, -0.45, 0)
    .rotateZ(Math.PI / 2 - 0.25)
    .translate(0, 0.45, 0);
  return geometry;
}

/** The scene: calm light and one soft shadow, puffs of colour in the air, a quick soft turn, seen closer and from higher than the other organic scenes (organic-view.ts). */
export const holi: SceneDefinition = framedClose(
  {
    id: "holi",
    limits: { maxW: 1, maxH: 1 },
    angled: ORGANIC_VIEW,
    ...ORGANIC_LIGHT,
    hero: ORGANIC_HERO,
    build,
  },
  // The clay bowl and the bucket with its water gun stand out in the eyes: more room keeps the scene at about the village's size
  { ...CLOSE_FRAMING, inner: 1, room: 1.6 },
);
