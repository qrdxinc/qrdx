import * as THREE from "three";
import {
  type FestiveLook,
  type FestiveSetting,
  festiveScene,
} from "./organic-festive-kit";
import { weaveTexture } from "./organic-food-kit";
import {
  bladeAtlas,
  foliageMaterial,
  grassHedge,
  type Module,
  ORGANIC_HERO,
  ORGANIC_LIGHT,
  ORGANIC_VIEW,
} from "./organic-kit";
import {
  foldBody,
  pieceMaterial,
  shadowed,
  spacedDarks,
} from "./organic-solids";
import {
  box,
  clipOutline,
  foamTexture,
  hipRoofGeometry,
  hullGeometry,
  insideOutline,
  landBody,
  liftTufts,
  mergeParts,
  type Outline,
  type Part,
  type PropPart,
  Props,
  palmParts,
  placed,
  post,
  ribbonGeometry,
  rockGeometry,
  thatchTexture,
  turnTo,
  viewAxes,
  waterSheet,
} from "./organic-states-kit";
import type { SceneDefinition } from "./types";

/**
 * A Goa beach in the organic look. Seen from straight above it is a plain
 * code: the dark modules under the sea in its family, the beach's in deep
 * sand, the finder eyes darker. At an angle the tiles pale to stone; a low
 * beach of pale sand lies across the back and the sea across the front,
 * a curving white surf line and paler shallows between them. A wooden
 * fishing boat with its outrigger float lies in the shallows along the
 * shore, a small canoe floats further out and dark rocks stand off the
 * right; coconut palms lean out towards the sea, a thatched shack stands
 * at the back with striped umbrellas and two loungers on the sand in front
 * of it, shells, stones and beach grass about. With motion on the surf
 * washes in and out and a wave rolls in to it, and the palms sway. As it
 * turns the palms and umbrellas shrink into their feet, the beach, shack,
 * boats and rocks fold down, the sea and surf fade and every shell, stone
 * and blade comes down onto its module. The colour choice is the sea's
 * and the umbrellas' stripes.
 */

export const GOA_IDS = ["sea", "lagoon", "palm"] as const;
type GoaId = (typeof GOA_IDS)[number];

interface GoaLook extends FestiveLook {
  /** The sea at an angle */
  water: number;
  /** The umbrellas' coloured stripes */
  umbrella: number;
}

const SAND = [0x6e_4a_22, 0x76_50_2a, 0x66_44_20, 0x7a_54_2c] as const;

const LOOKS: Record<GoaId, GoaLook> = {
  sea: {
    canopy: [0x1a_52_90, 0x1c_58_96, 0x18_4c_88, 0x1e_5c_9c],
    ground: SAND,
    eye: 0x3e_2a_16,
    flecks: [0xff_e4_62, 0xf0_7a_5a],
    stone: [0xee_e0_c4, 0xe0_d2_b4],
    water: 0x2e_9c_cc,
    umbrella: 0xe0_3a_2a,
  },
  lagoon: {
    canopy: [0x10_5a_66, 0x12_60_70, 0x0e_52_5e, 0x14_66_76],
    ground: SAND,
    eye: 0x3e_2a_16,
    flecks: [0xff_9a_6a, 0xff_e4_62],
    stone: [0xee_e0_c4, 0xe0_d2_b4],
    water: 0x2e_b0_b0,
    umbrella: 0xf0_7a_2a,
  },
  palm: {
    canopy: [0x14_5a_3c, 0x16_62_42, 0x12_52_36, 0x18_66_46],
    ground: SAND,
    eye: 0x3e_2a_16,
    flecks: [0xff_e4_62, 0xf0_7a_5a],
    stone: [0xee_e0_c4, 0xe0_d2_b4],
    water: 0x3a_a0_84,
    umbrella: 0xf2_c0_2a,
  },
};

const PALM_LOOK = {
  frond: 0x5a_9a_34,
  nut: 0x8a_7a_2a,
  ring: 0x6a_5a_48,
  trunk: 0xa8_98_80,
  young: 0x9a_c8_4a,
};

/** The shore: how far towards the view it runs at each point along it (a curving bay). */
const shoreAt = (half: number) => (along: number) =>
  half * (0.24 + 0.13 * Math.sin((along / half) * 1.5 + 0.6));

/** Keeps a ribbon on the slab: every corner pulled inside the square `reach` wide. */
function clampRibbon(
  geometry: THREE.BufferGeometry,
  reach: number,
): THREE.BufferGeometry {
  const position = geometry.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    position.setX(i, THREE.MathUtils.clamp(position.getX(i), -reach, reach));
    position.setZ(i, THREE.MathUtils.clamp(position.getZ(i), -reach, reach));
  }
  return geometry;
}

/** Fades a ribbon out over its first and last `ends` of its length (white, alpha only). */
function fadeEnds(
  geometry: THREE.BufferGeometry,
  ends: number,
): THREE.BufferGeometry {
  const pairs = geometry.getAttribute("position").count / 2;
  const colours: number[] = [];
  for (let i = 0; i < pairs; i++) {
    const u = i / Math.max(1, pairs - 1);
    const a = Math.min(1, u / ends, (1 - u) / ends);
    colours.push(1, 1, 1, a, 1, 1, 1, a);
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colours, 4));
  return geometry;
}

/** Fades a ribbon across its width: clear on its right side (the sea side here), solid on its left. */
function fadeAcross(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const pairs = geometry.getAttribute("position").count / 2;
  const colours: number[] = [];
  for (let i = 0; i < pairs; i++) colours.push(1, 1, 1, 1, 1, 1, 1, 0);
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colours, 4));
  return geometry;
}

/** The sizes every part shares, for a code `half` wide. */
function sizes({ grow, half }: FestiveSetting) {
  const reach = half + 0.25;
  const shore = shoreAt(half);
  const span = half * 1.6;
  const line: [number, number][] = [];
  for (let i = 0; i <= 48; i++) {
    const along = -span + (i / 48) * span * 2;
    line.push(viewAxes.at(along, shore(along)));
  }
  const sea: Outline = clipOutline(
    [...line, viewAxes.at(span, span * 1.6), viewAxes.at(-span, span * 1.6)],
    reach,
  );
  const beach: Outline = clipOutline(
    [
      ...line,
      viewAxes.at(span, -span * 1.6),
      viewAxes.at(-span, -span * 1.6),
    ].reverse(),
    reach,
  );
  // The surf's line: just off the sand, the part over the code
  const surf = line.filter(
    ([x, z]) => Math.abs(x) < reach + 1 && Math.abs(z) < reach + 1,
  );
  return {
    beach,
    beachHigh: 0.6 * grow,
    palm: 12 * grow,
    sea,
    shore,
    surf,
    surface: 0.34 * grow,
  };
}

/** Palms on the beach, leaning out towards the sea: where along and towards, how tall. */
const PALMS = [
  { along: -0.86, toward: -0.12, tall: 1.05, side: 0.4 },
  { along: -0.56, toward: -0.6, tall: 1.15, side: -0.3 },
  { along: -0.16, toward: -0.86, tall: 0.95, side: 0.2 },
  { along: 0.86, toward: -0.2, tall: 1, side: -0.6 },
  { along: 0.3, toward: -0.98, tall: 0.88, side: 0.5 },
  // Out over the water from near the shore
  { along: 0.6, toward: 0.18, tall: 0.92, side: 0.1 },
] as const;

/** The umbrellas on the sand: where, and how they turn */
const UMBRELLAS = [
  { along: -0.06, toward: -0.3, turn: 0.2 },
  { along: 0.26, toward: -0.42, turn: 1.1 },
  { along: 0.5, toward: -0.16, turn: 2.3 },
] as const;

/** A beach umbrella about 3 tall: a pole and a striped cone, standing on y = 0. */
function umbrellaParts(stripe: THREE.Material): PropPart[] {
  const cone = new THREE.ConeGeometry(1.7, 0.75, 10, 1, true).toNonIndexed();
  cone.translate(0, 2.9, 0);
  const position = cone.attributes.position as THREE.BufferAttribute;
  // Its faces in two sets, every other stripe: coloured and white
  const sets: [number[], number[]] = [[], []];
  for (let face = 0; face < position.count / 3; face++) {
    const x = (position.getX(face * 3) + position.getX(face * 3 + 1)) / 2;
    const z = (position.getZ(face * 3) + position.getZ(face * 3 + 1)) / 2;
    const k = Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * 10);
    for (let v = 0; v < 3; v++) {
      const i = face * 3 + v;
      sets[k % 2]?.push(position.getX(i), position.getY(i), position.getZ(i));
    }
  }
  const [coloured, white] = sets.map((points) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(points, 3),
    );
    geometry.computeVertexNormals();
    return geometry;
  }) as [THREE.BufferGeometry, THREE.BufferGeometry];
  return [
    {
      geometry: mergeParts([
        { colour: 0xf0_ea_dc, geometry: post(0.06, 3.3, 6) },
        {
          colour: 0xf0_ea_dc,
          geometry: new THREE.SphereGeometry(0.1, 6, 4),
          matrix: placed(0, 3.3, 0),
        },
      ]),
      material: new THREE.MeshStandardMaterial({
        roughness: 0.6,
        vertexColors: true,
      }),
    },
    { geometry: coloured, material: stripe },
    {
      geometry: white,
      material: new THREE.MeshStandardMaterial({
        color: 0xf6_f0_e4,
        roughness: 0.75,
        side: THREE.DoubleSide,
      }),
    },
  ];
}

/** The fishing boat: a painted hull along x with an outrigger float on its +z side, its keel's middle at the origin. */
function fishingBoat(big: number, grow: number): THREE.Group {
  const group = new THREE.Group();
  const length = 9.4 * big;
  const beam = 1.9 * big;
  const depth = 0.85 * grow;
  const hull = new THREE.Mesh(
    hullGeometry({
      beam,
      depth,
      length,
      look: { band: 0xd8_40_2a, hull: 0x2a_5a_a0, inside: 0xd8_b0_70 },
      sheer: 0.8 * grow,
    }),
    new THREE.MeshStandardMaterial({
      roughness: 0.6,
      side: THREE.DoubleSide,
      vertexColors: true,
    }),
  );
  const wood: Part[] = [
    // The float: a long slim log out on one side
    {
      colour: 0xc8_a0_68,
      geometry: new THREE.CapsuleGeometry(
        0.2 * big,
        length * 0.55,
        3,
        8,
      ).rotateZ(Math.PI / 2),
      matrix: placed(0, 0.25 * grow, 2.3 * big),
    },
  ];
  // Two bent booms from the gunwale out to the float
  for (const x of [-length * 0.2, length * 0.2]) {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(x, depth + 0.05, beam * 0.3),
      new THREE.Vector3(x, depth + 0.55 * grow, 1.3 * big),
      new THREE.Vector3(x, 0.4 * grow, 2.3 * big),
    );
    wood.push({
      colour: 0x8a_5a_30,
      geometry: new THREE.TubeGeometry(curve, 8, 0.07, 5, false),
    });
  }
  // A thwart across the middle
  wood.push({
    colour: 0x8a_5a_30,
    geometry: box(0.24, 0.08, beam * 0.8),
    matrix: placed(0, depth - 0.18, 0),
  });
  const frame = new THREE.Mesh(
    mergeParts(wood),
    new THREE.MeshStandardMaterial({ roughness: 0.7, vertexColors: true }),
  );
  group.add(hull, frame);
  return shadowed(group);
}

/** The shack: an open hut on posts under a thatched hipped roof, a woven back wall and a counter, its middle on y = 0. */
function shack(big: number, grow: number): THREE.Group {
  const group = new THREE.Group();
  const width = 4.6 * big;
  const depth = 3.6 * big;
  const high = 2.3 * grow;
  const frame: Part[] = [
    // A raised plank floor
    { colour: 0xb8_8a_58, geometry: box(width, 0.3, depth) },
    // The counter along the front
    {
      colour: 0x9a_6a_3a,
      geometry: box(width * 0.7, 1.05 * grow, 0.4),
      matrix: placed(0, 0.3, depth / 2 - 0.4),
    },
    {
      colour: 0xd8_b0_78,
      geometry: box(width * 0.74, 0.1, 0.6),
      matrix: placed(0, 0.3 + 1.05 * grow, depth / 2 - 0.4),
    },
  ];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      frame.push({
        colour: 0x7a_4e_2a,
        geometry: post(0.12, high, 6),
        matrix: placed(
          (sx * width) / 2 - sx * 0.15,
          0.3,
          (sz * depth) / 2 - sz * 0.15,
        ),
      });
    }
  }
  const posts = new THREE.Mesh(
    mergeParts(frame),
    new THREE.MeshStandardMaterial({ roughness: 0.8, vertexColors: true }),
  );
  const weave = weaveTexture("#d8b878", "#9a7440", 9);
  weave.wrapS = THREE.RepeatWrapping;
  weave.wrapT = THREE.RepeatWrapping;
  weave.repeat.set(3, 2);
  const back = new THREE.Mesh(
    box(width - 0.3, high, 0.12),
    new THREE.MeshStandardMaterial({ map: weave, roughness: 0.9 }),
  );
  back.position.set(0, 0.3, -depth / 2 + 0.2);
  const thatch = thatchTexture("#c8a060", "#7a5a2a", "#e8c888");
  const roof = new THREE.Mesh(
    hipRoofGeometry({
      depth,
      overhang: 0.7 * big,
      repeat: 1.6,
      ridge: width * 0.4,
      rise: 1.7 * grow,
      width,
    }),
    new THREE.MeshStandardMaterial({
      map: thatch,
      roughness: 0.95,
      side: THREE.DoubleSide,
    }),
  );
  roof.position.y = 0.3 + high;
  group.add(posts, back, roof);
  return shadowed(group);
}

function goaBody(setting: FestiveSetting) {
  const { big, grow, half, motion } = setting;
  const size = sizes(setting);
  const group = new THREE.Group();
  const folding = new THREE.Group();
  group.add(folding);

  // ---- The beach: a low bank of pale sand across the back
  const beach = landBody({
    colours: [0xc8_a2_6a, 0xe2_c6_92, 0xf0_da_ac, 0xf4_e2_b8],
    height: size.beachHigh,
    outline: size.beach,
    round: 0.28 * grow,
    seed: 4,
  });
  folding.add(beach.mesh);
  const groundAt = (x: number, z: number) => beach.heightAt(x, z);

  // ---- The sea across the front, the surf along the sand
  const sea = waterSheet({
    colour: LOOKS.sea.water,
    outline: size.sea,
    repeat: 10,
    sky: 0.7,
    y: size.surface,
  });
  group.add(sea.mesh);
  const foam = foamTexture();
  const surfMaterial = new THREE.MeshStandardMaterial({
    depthWrite: false,
    map: foam,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    roughness: 0.5,
    side: THREE.DoubleSide,
    transparent: true,
  });
  // Lie just off the sand: shift the line a little out to sea
  const out = viewAxes.at(0, 0.55);
  const surfLine = size.surf.map(([x, z]) => [x + out[0], z + out[1]] as const);
  const surf = new THREE.Mesh(
    clampRibbon(
      ribbonGeometry(surfLine, 1.9 * big, size.surface + 0.03, 5),
      half + 0.25,
    ),
    surfMaterial,
  );
  // Drawn after the sea, whichever is nearer the camera
  surf.renderOrder = 2;
  group.add(surf);
  // Paler shallows: a clear white band out from the surf
  const shallowMaterial = new THREE.MeshBasicMaterial({
    color: 0xff_ff_ff,
    depthWrite: false,
    opacity: 0.22,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    transparent: true,
    vertexColors: true,
  });
  const shallowOut = viewAxes.at(0, 2.8 * big);
  const shallows = new THREE.Mesh(
    clampRibbon(
      fadeAcross(
        ribbonGeometry(
          size.surf.map(
            ([x, z]) => [x + shallowOut[0], z + shallowOut[1]] as const,
          ),
          5 * big,
          size.surface + 0.01,
        ),
      ),
      half + 0.25,
    ),
    shallowMaterial,
  );
  shallows.renderOrder = 1;
  group.add(shallows);
  // With motion on, a wave further out rolls in to the shore (the middle of the bay only, its ends faded)
  const waveMaterial = surfMaterial.clone();
  waveMaterial.vertexColors = true;
  const waveLine: [number, number][] = [];
  for (let i = 0; i <= 24; i++) {
    const along = (-0.62 + (i / 24) * 1.24) * half;
    const [x, z] = viewAxes.at(along, size.shore(along) + 0.55);
    waveLine.push([x, z]);
  }
  const wave = motion
    ? new THREE.Mesh(
        fadeEnds(
          ribbonGeometry(waveLine, 1.4 * big, size.surface + 0.02, 7),
          0.3,
        ),
        waveMaterial,
      )
    : null;
  if (wave) {
    wave.renderOrder = 2;
    group.add(wave);
  }
  const [tx, tz] = viewAxes.at(0, 1);
  const toSea = new THREE.Vector3(tx, 0, tz).normalize();

  // ---- The fishing boat in the shallows along the shore, its float on the beach side
  const boatAlong = -0.3 * half;
  const [bx, bz] = viewAxes.at(boatAlong, size.shore(boatAlong) + 2.6 * big);
  const boat = fishingBoat(big, grow);
  boat.position.set(bx, size.surface - 0.42 * grow, bz);
  boat.rotation.y = turnTo(...viewAxes.at(1, -0.12));
  folding.add(boat);

  // A small rowing canoe further out
  const canoe = new THREE.Mesh(
    hullGeometry({
      beam: 1.2 * big,
      depth: 0.55 * grow,
      length: 5.2 * big,
      look: { band: 0xf0_c0_3a, hull: 0x2a_8a_5a, inside: 0xd8_b0_70 },
      sheer: 0.5 * grow,
    }),
    new THREE.MeshStandardMaterial({
      roughness: 0.6,
      side: THREE.DoubleSide,
      vertexColors: true,
    }),
  );
  const [cx, cz] = viewAxes.at(-0.58 * half, 0.66 * half);
  canoe.position.set(cx, size.surface - 0.28 * grow, cz);
  canoe.rotation.y = turnTo(...viewAxes.at(1, 0.5));
  canoe.castShadow = true;
  folding.add(canoe);

  // ---- Dark rocks out in the sea at the right
  const rocks: Part[] = [];
  for (const [along, toward, k, seed] of [
    [0.74, 0.62, 2.6, 1],
    [0.88, 0.5, 1.8, 2],
    [0.66, 0.76, 1.4, 3],
    [0.8, 0.72, 1.1, 4],
  ] as const) {
    const [rx, rz] = viewAxes.at(along * half, toward * half);
    rocks.push({
      colour: 0x6a_5e_54,
      geometry: rockGeometry(seed),
      matrix: placed(rx, 0, rz, seed * 1.3, k * big),
    });
  }
  const outcrop = new THREE.Mesh(
    mergeParts(rocks),
    new THREE.MeshStandardMaterial({
      flatShading: true,
      roughness: 0.9,
      vertexColors: true,
    }),
  );
  outcrop.castShadow = true;
  outcrop.receiveShadow = true;
  folding.add(outcrop);

  // ---- The shack at the back right, facing the sea
  const [sx, sz] = viewAxes.at(0.52 * half, -0.66 * half);
  const hut = shack(big, grow);
  hut.position.set(sx, groundAt(sx, sz) - 0.05, sz);
  hut.rotation.y = Math.PI / 4;
  folding.add(hut);

  // Two loungers in front of the umbrellas
  const loungers: Part[] = [];
  for (const [along, toward] of [
    [0.02, -0.18],
    [0.32, -0.3],
  ] as const) {
    const [lx, lz] = viewAxes.at(along * half, toward * half);
    const turn = turnTo(...viewAxes.at(0, 1));
    loungers.push(
      {
        colour: 0x2a_6a_b0,
        geometry: box(2.2 * big, 0.12, 0.8 * big),
        matrix: placed(lx, 0.32, lz, turn),
      },
      {
        colour: 0x2a_6a_b0,
        geometry: box(0.7 * big, 0.12, 0.8 * big).rotateZ(0.6),
        matrix: placed(lx - 0.6, 0.6, lz + 0.6, turn),
      },
      {
        colour: 0xe8_e0_d0,
        geometry: box(2.2 * big, 0.3, 0.12),
        matrix: placed(lx, 0, lz, turn),
      },
    );
  }
  const lounge = new THREE.Mesh(
    mergeParts(loungers),
    new THREE.MeshStandardMaterial({ roughness: 0.7, vertexColors: true }),
  );
  lounge.position.y = size.beachHigh - 0.05;
  lounge.castShadow = true;
  lounge.receiveShadow = true;
  folding.add(lounge);

  // ---- Palms leaning out towards the sea, umbrellas on the sand
  const palms = new Props(
    palmParts({
      lean: 4.2 * grow,
      look: PALM_LOOK,
      reach: 5 * grow,
      seed: 3,
      tall: size.palm,
    }),
    PALMS.map((palm) => {
      const [x, z] = viewAxes.at(palm.along * half, palm.toward * half);
      return {
        scale: palm.tall,
        turn: turnTo(...viewAxes.at(palm.side, 1)),
        x,
        y: groundAt(x, z) - 0.1,
        z,
      };
    }),
  );
  const stripe = new THREE.MeshStandardMaterial({
    color: LOOKS.sea.umbrella,
    roughness: 0.75,
    side: THREE.DoubleSide,
  });
  const umbrellas = new Props(
    umbrellaParts(stripe),
    UMBRELLAS.map((u) => {
      const [x, z] = viewAxes.at(u.along * half, u.toward * half);
      return { scale: big, turn: u.turn, x, y: groundAt(x, z) - 0.05, z };
    }),
    0.45,
  );
  group.add(palms.group, umbrellas.group);

  return {
    frame(time: number) {
      sea.frame(time);
      palms.frame(time);
      // The surf washes up and back; the wave rolls in, fading at the shore
      foam.offset.set(time * 0.01, 0);
      surf.position.copy(toSea).multiplyScalar(0.25 * Math.sin(time * 0.9));
      if (wave) {
        const phase = (time * 0.18) % 1;
        wave.position.copy(toSea).multiplyScalar(4.2 * big * (1 - phase));
        waveMaterial.opacity =
          Math.sin(phase * Math.PI) * 0.9 * surfMaterial.opacity;
      }
    },
    group,
    paint(id: GoaId) {
      sea.paint(LOOKS[id].water);
      stripe.color.setHex(LOOKS[id].umbrella);
    },
    tallest: size.palm * 1.15 + 1.5 * grow,
    turn(k: number, t: number) {
      foldBody(folding, k);
      palms.turn(k);
      umbrellas.turn(k);
      sea.turn(t);
      surfMaterial.opacity = sea.material.opacity;
      surf.visible = sea.mesh.visible;
      shallowMaterial.opacity = 0.22 * sea.material.opacity;
      shallows.visible = sea.mesh.visible;
      if (wave) {
        waveMaterial.opacity = Math.min(
          waveMaterial.opacity,
          sea.material.opacity,
        );
        wave.visible = sea.mesh.visible;
      }
    },
  };
}

const build = festiveScene<GoaId, GoaLook>({
  body: goaBody,
  canopy: (setting) => {
    const { sea } = sizes(setting);
    return (cell) => insideOutline(sea, cell.cx, cell.cz);
  },
  ids: GOA_IDS,
  looks: LOOKS,
  marks: { kind: (i) => (i % 2 === 0 ? "round" : "blossom") },
  margin: 0.3,
  pieces(setting, _look, kit) {
    const { big, grid, grow, half, state } = setting;
    const size = sizes(setting);
    const { random } = kit;
    const onBeach = (cell: Module) =>
      !cell.eye && !insideOutline(size.sea, cell.cx, cell.cz);
    const sand = grid.darks.filter(onBeach);
    // Shells near the water's edge, stones further up
    const byWater = sand.filter((cell) => {
      const along = viewAxes.along(cell.cx, cell.cz);
      return viewAxes.toward(cell.cx, cell.cz) > size.shore(along) - 4 * big;
    });
    const shellCells = spacedDarks(
      byWater,
      1.8 * big,
      random,
      Math.round(18 * big),
    );
    const shell = new THREE.SphereGeometry(
      0.5,
      8,
      3,
      0,
      Math.PI * 2,
      0,
      Math.PI / 2,
    ).scale(1, 0.45, 0.85);
    kit.solid(
      shellCells.map((cell, i) =>
        kit.pose(
          cell,
          size.beachHigh - 0.02,
          (0.55 + 0.15 * (i % 3)) * big,
          0.6 * grow,
          [0xf6_ee_e2, 0xf2_c4_b0, 0xe8_d8_b8][i % 3] as number,
          { jitter: 0.25, tip: 0.15 },
        ),
      ),
      shell,
      pieceMaterial(state, { roughness: 0.5 }),
    );
    const stoneCells = spacedDarks(
      sand.filter((cell) => !shellCells.includes(cell)),
      3.2 * big,
      random,
      Math.round(10 * big),
    );
    kit.solid(
      stoneCells.map((cell, i) =>
        kit.pose(
          cell,
          size.beachHigh - 0.05,
          (0.7 + 0.25 * (i % 3)) * big,
          0.7 * grow,
          [0x9a_8a_78, 0x7e_70_62, 0xae_9c_86][i % 3] as number,
          { jitter: 0.3, tip: 0.1 },
        ),
      ),
      rockGeometry(5),
      pieceMaterial(state, { flatShading: true, roughness: 0.95 }),
    );
    // Beach grass along the back of the sand
    const blades = foliageMaterial(bladeAtlas(), state, "blade", 0.7);
    const tufts = grassHedge({
      blades,
      cells: sand.filter(
        (cell) =>
          viewAxes.toward(cell.cx, cell.cz) <
          size.shore(viewAxes.along(cell.cx, cell.cz)) - 0.55 * half,
      ),
      colours: [0x9a_b0_4a, 0x86_a0_40, 0xb0_b8_5a, 0x7a_96_3a],
      grow: grow * 0.42,
      inner: 0.2,
      rand: random,
    });
    if (tufts) {
      liftTufts(tufts, (x, z) =>
        insideOutline(size.beach, x, z) ? size.beachHigh : 0,
      );
      kit.group.add(tufts);
      kit.turn((k) => {
        tufts.visible = k < 0.985;
        tufts.scale.y = Math.max(0.001, 1 - Math.min(1, k / 0.6));
      });
    }
  },
});

/** The scene: bright calm light and one soft shadow, surf and swaying palms with motion on, a quick soft turn. */
export const goa: SceneDefinition = {
  id: "goa",
  limits: { maxW: 1, maxH: 1 },
  angled: ORGANIC_VIEW,
  ...ORGANIC_LIGHT,
  hero: ORGANIC_HERO,
  build,
};
