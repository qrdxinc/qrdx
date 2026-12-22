import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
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
import { flowerAtlas, roundCards, turnGrass } from "./organic-plants-kit";
import {
  flyers,
  joinedMaterial,
  joinedMesh,
  moundBody,
  moundHeight,
  onMound,
  part,
  placed,
  rocks,
  type Stone,
  shoreColour,
  unevenShore,
  waterSheet,
} from "./organic-showpiece-kit";
import {
  foldBody,
  type HouseLook,
  pieceMaterial,
  shadowed,
  softHouse,
  spacedDarks,
} from "./organic-solids";
import type { SceneDefinition } from "./types";

/**
 * A lighthouse on a rocky islet in the organic look. Seen from straight
 * above it is a plain code: the dark modules under the islet in its rock
 * and moss family, the sea's in deep blues, the finder eyes in a third
 * colour. At an angle the tiles pale to stone under a sea that moves
 * gently, and a made-up striped lighthouse stands on a grassy islet with
 * rocks and tide pools round its shore, a keeper's cottage beside it, a
 * wooden jetty with a small sailing boat moored at its end, sea thrift in
 * the grass, buoys bobbing on the water and one in each side eye. With
 * motion on its light turns slowly, gulls circle and the boat rocks. As
 * the code turns to face you the sea fades, the islet folds down into the
 * slab and every buoy and flower comes down onto its own module. The
 * colour choice is the tower's stripes and the sea's.
 */

export const LIGHTHOUSE_IDS = ["classic", "teal", "sunset"] as const;
type LighthouseId = (typeof LIGHTHOUSE_IDS)[number];

interface LighthouseLook extends FestiveLook {
  /** The tower's bands by turns, its cap, the sea from the shore out */
  tower: { band: number; cap: number; light: number };
  sea: { deep: number; foam: number; shallow: number };
}

const LOOKS: Record<LighthouseId, LighthouseLook> = {
  // Red and white bands over a blue sea
  classic: {
    canopy: [0x34_40_2c, 0x3c_46_30, 0x2e_3a_28, 0x42_4a_34],
    ground: [0x16_32_58, 0x1a_38_60, 0x14_2e_52, 0x1e_3c_66],
    eye: 0x1a_22_3e,
    flecks: [0xc8_4a_7a, 0xe0_a0_2a],
    stone: [0xd6_d4_ce, 0xc8_c6_c0],
    sea: { deep: 0x2c_6c_a4, foam: 0xf6_fb_fb, shallow: 0x62_c6_cc },
    tower: { band: 0xd0_34_30, cap: 0x2a_36_48, light: 0xf6_f0_e4 },
  },
  // Teal bands over a green-blue sea
  teal: {
    canopy: [0x36_3e_2a, 0x3e_44_2e, 0x30_38_26, 0x44_48_32],
    ground: [0x10_3a_44, 0x14_40_4a, 0x0e_36_40, 0x18_44_4e],
    eye: 0x1e_2a_2a,
    flecks: [0xd8_5a_86, 0xe8_b0_3a],
    stone: [0xd4_d6_d0, 0xc6_c8_c2],
    sea: { deep: 0x22_7a_86, foam: 0xf4_fb_f8, shallow: 0x74_d6_c0 },
    tower: { band: 0x1c_86_84, cap: 0x1a_44_4a, light: 0xf8_f2_e2 },
  },
  // Coral bands over an evening sea
  sunset: {
    canopy: [0x40_38_2c, 0x48_3e_30, 0x3a_32_28, 0x4c_42_34],
    ground: [0x26_26_58, 0x2a_2a_60, 0x22_22_50, 0x2e_2e_66],
    eye: 0x3a_1e_36,
    flecks: [0xe0_6a_6a, 0xf0_b0_3a],
    stone: [0xda_d2_cc, 0xcc_c4_be],
    sea: { deep: 0x3a_58_a6, foam: 0xfb_f6_f2, shallow: 0x8a_b8_e0 },
    tower: { band: 0xe4_68_3c, cap: 0x6e_26_36, light: 0xfa_f0_e2 },
  },
};

const ROCK = [
  0x9a_90_80, 0x86_7e_72, 0xa8_9e_8c, 0x7a_74_6a, 0x8e_86_7a,
] as const;
const COTTAGE: HouseLook = {
  door: 0x2e_5a_8a,
  roof: ["#3e5a7a", "#24384e", "#6a8aa8"],
  trim: 0xfa_f6_ee,
  wall: "#f4ecdc",
};

/** The sizes every part shares, for a code `half` wide. */
function sizes({ half }: FestiveSetting) {
  const s = half / 14.5;
  const islet = { r: 10.4 * s, h: 3.1 * s, x: -1.1 * s, z: -1.1 * s };
  const tower = 15 * s;
  return {
    islet,
    s,
    tower,
    /** The lantern's middle, over the islet's middle */
    lantern: new THREE.Vector3(islet.x, islet.h + tower + 1.4 * s, islet.z),
    tallest: islet.h + tower + 4.2 * s,
  };
}

/** The tower: bands from its foot to the gallery, the lantern room and its cap. */
function tower(setting: FestiveSetting, look: LighthouseLook) {
  const { s, tower: high } = sizes(setting);
  const group = new THREE.Group();
  const bands = 6;
  const foot = 2.15 * s;
  const neck = 1.45 * s;
  const radius = (y: number) => foot + (neck - foot) * (y / high);
  const coloured = new THREE.MeshStandardMaterial({
    color: look.tower.band,
    roughness: 0.5,
  });
  const plain = new THREE.MeshStandardMaterial({
    color: look.tower.light,
    roughness: 0.55,
  });
  const capMaterial = new THREE.MeshStandardMaterial({
    color: look.tower.cap,
    roughness: 0.4,
    metalness: 0.2,
  });
  const even: THREE.BufferGeometry[] = [];
  const odd: THREE.BufferGeometry[] = [];
  for (let i = 0; i < bands; i++) {
    const y0 = (i / bands) * high;
    const y1 = ((i + 1) / bands) * high;
    const band = new THREE.CylinderGeometry(
      radius(y1),
      radius(y0),
      y1 - y0,
      36,
      1,
      true,
    );
    band.translate(0, (y0 + y1) / 2, 0);
    (i % 2 === 0 ? even : odd).push(band);
  }
  group.add(
    shadowed(new THREE.Mesh(mergeGeometries(even), plain)),
    shadowed(new THREE.Mesh(mergeGeometries(odd), coloured)),
  );
  // A plinth of stone at the foot, the gallery and its rail, the lantern room, the cap
  const trim = [
    part(
      new THREE.CylinderGeometry(foot * 1.12, foot * 1.2, 0.9 * s, 40),
      0xb8_b2_a6,
      placed(0, 0.45 * s, 0),
    ),
    part(
      new THREE.CylinderGeometry(neck * 1.55, neck * 1.3, 0.42 * s, 40),
      0x3a_40_48,
      placed(0, high + 0.21 * s, 0),
    ),
    part(
      new THREE.TorusGeometry(neck * 1.5, 0.07 * s, 6, 40).rotateX(Math.PI / 2),
      0x2a_30_38,
      placed(0, high + 1.05 * s, 0),
    ),
    part(
      new THREE.CylinderGeometry(neck * 0.95, neck * 0.95, 0.2 * s, 32),
      0x3a_40_48,
      placed(0, high + 0.5 * s, 0),
    ),
    part(
      new THREE.CylinderGeometry(neck * 1.0, neck * 1.0, 0.18 * s, 32),
      0x3a_40_48,
      placed(0, high + 2.15 * s, 0),
    ),
  ];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    trim.push(
      part(
        new THREE.CylinderGeometry(0.05 * s, 0.05 * s, 0.65 * s, 4),
        0x2a_30_38,
        placed(
          Math.cos(a) * neck * 1.5,
          high + 0.74 * s,
          Math.sin(a) * neck * 1.5,
        ),
      ),
    );
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    trim.push(
      part(
        new THREE.CylinderGeometry(0.07 * s, 0.07 * s, 1.6 * s, 4),
        0x2a_30_38,
        placed(
          Math.cos(a) * neck * 0.95,
          high + 1.38 * s,
          Math.sin(a) * neck * 0.95,
        ),
      ),
    );
  }
  // A door and two small windows facing the view
  const face = Math.PI / 4;
  for (const [y, w, h, door] of [
    [1.75 * s, 0.95, 1.7, true],
    [high * 0.42, 0.6, 0.85, false],
    [high * 0.72, 0.55, 0.8, false],
  ] as const) {
    const r = radius(y) + 0.02;
    const at = new THREE.Vector3(Math.cos(face) * r, y, Math.sin(face) * r);
    trim.push(
      part(
        new THREE.CapsuleGeometry(w * 0.5 * s, h * s - w * s, 4, 8).scale(
          1,
          1,
          0.35,
        ),
        door ? 0x2e_4a_6a : 0x24_30_3e,
        new THREE.Matrix4().compose(
          at,
          new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(0, 1, 0),
            -face + Math.PI / 2,
          ),
          new THREE.Vector3(1, 1, 1),
        ),
      ),
    );
  }
  group.add(joinedMesh(trim, { roughness: 0.6 }));
  // The lantern's glass, lit from inside
  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(neck * 0.9, neck * 0.9, 1.5 * s, 24),
    new THREE.MeshStandardMaterial({
      color: 0xff_f0_b8,
      emissive: 0xff_d8_6a,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    }),
  );
  glass.position.y = high + 1.35 * s;
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(
      neck * 1.1,
      28,
      12,
      0,
      Math.PI * 2,
      0,
      Math.PI / 2,
    ).scale(1, 0.8, 1),
    capMaterial,
  );
  cap.position.y = high + 2.2 * s;
  const finial = new THREE.Mesh(
    new THREE.SphereGeometry(0.28 * s, 12, 8),
    capMaterial,
  );
  finial.position.y = high + 2.2 * s + neck * 0.9;
  group.add(glass, shadowed(cap), shadowed(finial));
  return {
    group,
    paint(next: LighthouseLook) {
      coloured.color.setHex(next.tower.band);
      plain.color.setHex(next.tower.light);
      capMaterial.color.setHex(next.tower.cap);
    },
  };
}

/** A small sailing boat about 4.4 long along +x, its keel at y = 0. */
function boat(s: number) {
  const hull = new THREE.SphereGeometry(
    1,
    18,
    8,
    0,
    Math.PI * 2,
    Math.PI / 2,
    Math.PI / 2,
  ).scale(2.2 * s, 0.75 * s, 0.85 * s);
  hull.translate(0, 0.75 * s, 0);
  const sail = new THREE.BufferGeometry();
  sail.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [0.1 * s, 1.0 * s, 0, 0.1 * s, 4.6 * s, 0, 1.9 * s, 1.1 * s, 0],
      3,
    ),
  );
  sail.computeVertexNormals();
  const jib = new THREE.BufferGeometry();
  jib.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [-0.1 * s, 4.2 * s, 0, -0.1 * s, 1.1 * s, 0, -1.9 * s, 1.0 * s, 0],
      3,
    ),
  );
  jib.computeVertexNormals();
  const parts = [
    part(hull, 0xf4_f0_e6),
    part(
      new THREE.TorusGeometry(1, 0.08, 6, 24)
        .scale(2.2 * s, 0.85 * s, 1)
        .rotateX(Math.PI / 2),
      0xc0_3a_32,
      placed(0, 0.78 * s, 0),
    ),
    part(
      new THREE.BoxGeometry(1.2 * s, 0.12 * s, 1.4 * s),
      0xa8_7a_4a,
      placed(0.4 * s, 0.62 * s, 0),
    ),
    part(
      new THREE.CylinderGeometry(0.07 * s, 0.07 * s, 4.2 * s, 5),
      0x8a_6a_46,
      placed(0.05 * s, 2.7 * s, 0),
    ),
    part(sail, 0xfa_f6_ec),
    part(jib, 0xf0_e8_d8),
  ];
  const mesh = shadowed(
    new THREE.Mesh(
      joinColoured(parts),
      joinedMaterial({ side: THREE.DoubleSide }),
    ),
  );
  return mesh;
}

/** A buoy about 1 across and 1.2 tall standing on y = 0: a round float, red over a white band, a short mast and a light. */
function buoyGeometry(): THREE.BufferGeometry {
  return joinColoured([
    part(
      new THREE.SphereGeometry(0.5, 14, 10).scale(1, 0.72, 1),
      0xd2_36_30,
      placed(0, 0.36, 0),
    ),
    part(
      new THREE.CylinderGeometry(0.505, 0.505, 0.14, 16),
      0xf6_f2_ea,
      placed(0, 0.36, 0),
    ),
    part(
      new THREE.CylinderGeometry(0.05, 0.07, 0.5, 6),
      0x3a_3a_40,
      placed(0, 0.86, 0),
    ),
    part(new THREE.SphereGeometry(0.1, 8, 6), 0xff_e0_8a, placed(0, 1.14, 0)),
  ]);
}

function lighthouseBody(setting: FestiveSetting) {
  const { back, grow, half, motion, side } = setting;
  const size = sizes(setting);
  const { islet, s } = size;
  const group = new THREE.Group();
  const folding = new THREE.Group();
  group.add(folding);

  // ---- The islet: rock at the shore, grass on its top
  const shore = unevenShore(11, 0.16);
  const land = moundBody({
    bands: [
      { at: 0, colour: 0x6a_66_5e },
      { at: 0.12, colour: 0x8a_84_78 },
      { at: 0.42, colour: 0x7e_9a_4a },
      { at: 0.7, colour: 0x8c_b0_52 },
    ],
    flat: 0.55,
    height: islet.h,
    lump: 0.35,
    outline: shore,
    radius: islet.r,
    seed: 3,
    x: islet.x,
    z: islet.z,
  });
  folding.add(land.mesh);

  // ---- Rocks round its shore, a few out in the sea, two tide pools among them
  const stones: Stone[] = [];
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2 + Math.sin(i * 7.3) * 0.12;
    // Leave the jetty's foot clear, and a sandy gap here and there
    if (
      Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.22 ||
      Math.sin(i * 1.7) > 0.8
    )
      continue;
    const big1 = Math.abs(Math.sin(i * 2.3)) ** 2;
    const r = islet.r * shore(a) * (0.9 + 0.16 * Math.sin(i * 3.1));
    stones.push({
      flat: 0.45 + 0.35 * Math.abs(Math.cos(i * 1.9)),
      size: (0.55 + 1.7 * big1) * s,
      x: islet.x + Math.cos(a) * r,
      z: islet.z + Math.sin(a) * r,
    });
  }
  for (const [dx, dz, r] of [
    [11.5, -3.5, 1.3],
    [-3, 11.4, 1.1],
    [12, 6.5, 0.8],
  ] as const) {
    stones.push({ size: r * s, x: islet.x + dx * s, z: islet.z + dz * s });
  }
  // The back eye: a little rock outcrop
  stones.push(
    { size: 1.4 * s, x: back.x, z: back.z },
    { size: 0.9 * s, x: back.x + 1.4 * s, z: back.z + 0.6 * s },
  );
  folding.add(
    shadowed(
      new THREE.Mesh(
        rocks(stones, ROCK, 7),
        joinedMaterial({ roughness: 0.92 }),
      ),
    ),
  );
  const pools = new THREE.Group();
  for (const [a, f] of [
    [0.55, 0.8],
    [1.05, 0.78],
  ] as const) {
    const x = islet.x + Math.cos(a) * islet.r * shore(a) * f;
    const z = islet.z + Math.sin(a) * islet.r * shore(a) * f;
    const pool = new THREE.Mesh(
      new THREE.CircleGeometry(1.1 * s, 20)
        .rotateX(-Math.PI / 2)
        .scale(1.3, 1, 1),
      new THREE.MeshStandardMaterial({
        color: 0x5a_b8_c4,
        metalness: 0.1,
        roughness: 0.15,
      }),
    );
    pool.position.set(x, land.heightAt(x, z) + 0.06, z);
    pool.rotation.y = a;
    pools.add(pool);
  }
  folding.add(pools);

  // ---- The tower on the islet's top, the keeper's cottage beside it
  const top = land.heightAt(islet.x, islet.z);
  const light = tower(setting, LOOKS.classic);
  light.group.position.set(islet.x, top - 0.1, islet.z);
  folding.add(light.group);
  const cottage = softHouse({
    chimney: true,
    depth: 2.6 * s,
    height: 2 * s,
    look: COTTAGE,
    rise: 1.4 * s,
    width: 3.4 * s,
  });
  const home = new THREE.Vector3(islet.x - 4.6 * s, 0, islet.z + 3 * s);
  cottage.group.position.set(
    home.x,
    land.heightAt(home.x, home.z) - 0.15,
    home.z,
  );
  cottage.group.rotation.y = side.front - Math.PI / 2 + 0.35;
  folding.add(cottage.group);

  // ---- A wooden jetty out from the shore, the boat moored at its end
  const jettyFrom = islet.r * shore(0) * 0.86;
  const jettyLength = 7.2 * s;
  const planks = [];
  const deck = 0.75 * s;
  for (let i = 0; i < 14; i++) {
    const x = islet.x + jettyFrom + (i + 0.5) * (jettyLength / 14);
    planks.push(
      part(
        new THREE.BoxGeometry(jettyLength / 14 - 0.06 * s, 0.14 * s, 1.5 * s),
        i % 3 === 0 ? 0xa0_74_48 : 0xb4_86_56,
        placed(x, deck, islet.z + 0.2 * s),
      ),
    );
  }
  for (let i = 0; i <= 3; i++) {
    for (const dz of [-0.72, 0.72]) {
      const x = islet.x + jettyFrom + (i / 3) * jettyLength;
      planks.push(
        part(
          new THREE.CylinderGeometry(0.14 * s, 0.16 * s, deck + 0.4 * s, 6),
          0x7a_58_38,
          placed(x, (deck + 0.4 * s) / 2 - 0.1, islet.z + 0.2 * s + dz * s),
        ),
      );
    }
  }
  folding.add(joinedMesh(planks, { roughness: 0.85 }));
  const sailboat = boat(s);
  const mooring = new THREE.Vector3(
    islet.x + jettyFrom + jettyLength - 1.2 * s,
    0,
    islet.z + 2.1 * s,
  );
  sailboat.position.copy(mooring);
  sailboat.rotation.y = 0.12;
  folding.add(sailboat);

  // ---- The sea: gentle waves, foam round the islet and the rocks
  const colourAt =
    (look: LighthouseLook) => (x: number, z: number, out: THREE.Color) => {
      const dx = x - islet.x;
      const dz = z - islet.z;
      const d = Math.hypot(dx, dz) - islet.r * shore(Math.atan2(dz, dx));
      let near = d;
      for (const stone of stones)
        near = Math.min(
          near,
          Math.hypot(x - stone.x, z - stone.z) - stone.size * 1.1 + 0.4,
        );
      return shoreColour(look.sea, near, out, { fade: 5 * s, foam: 0.8 * s });
    };
  const sea = waterSheet({
    colourAt: colourAt(LOOKS.classic),
    depth: 2 * half + 1.2,
    motion,
    segments: 48,
    wave: 0.07 * s,
    width: 2 * half + 1.2,
  });
  group.add(sea.mesh);

  // ---- With motion on: the light's beam turning, gulls round the tower
  const beam = motion
    ? new THREE.Mesh(
        new THREE.ConeGeometry(3.2 * s, 16 * s, 24, 1, true)
          .translate(0, -8 * s, 0)
          .rotateZ(Math.PI / 2),
        new THREE.MeshBasicMaterial({
          blending: THREE.AdditiveBlending,
          color: 0xff_e6_a0,
          depthWrite: false,
          opacity: 0.16,
          side: THREE.DoubleSide,
          transparent: true,
        }),
      )
    : null;
  if (beam) {
    beam.position.copy(size.lantern);
    group.add(beam);
  }
  const gulls = motion
    ? flyers({
        centre: new THREE.Vector3(islet.x, 0, islet.z),
        count: 3,
        high: size.tallest * 0.95,
        kind: "gull",
        low: size.tallest * 0.7,
        reach: islet.r * 0.9,
        size: 1.25 * grow,
      })
    : null;
  if (gulls) group.add(gulls.group);

  return {
    frame(time: number) {
      sea.frame(time);
      if (beam) beam.rotation.y = time * 0.45;
      gulls?.frame(time);
      sailboat.position.y = mooring.y + 0.12 * s * Math.sin(time * 0.9);
      sailboat.rotation.z = 0.04 * Math.sin(time * 0.8 + 1);
      sailboat.rotation.x = 0.03 * Math.sin(time * 0.7);
    },
    group,
    paint(id: LighthouseId) {
      light.paint(LOOKS[id]);
      sea.paint(colourAt(LOOKS[id]));
    },
    tallest: size.tallest,
    turn(k: number, t: number) {
      foldBody(folding, k);
      sea.fade(t);
      if (beam) {
        beam.visible = t < 0.3;
        beam.scale.setScalar(Math.max(0.001, 1 - smoothStep(0, 0.3, t)));
      }
      if (gulls) {
        gulls.group.visible = t < 0.5;
        gulls.group.scale.setScalar(Math.max(0.001, 1 - t));
      }
    },
  };
}

const build = festiveScene<LighthouseId, LighthouseLook>({
  body: lighthouseBody,
  canopy: (setting) => {
    const { islet } = sizes(setting);
    const shape = {
      outline: unevenShore(11, 0.16),
      radius: islet.r,
      x: islet.x,
      z: islet.z,
      height: islet.h,
    };
    return (cell) => onMound(shape, cell.cx, cell.cz, 0.92);
  },
  ids: LIGHTHOUSE_IDS,
  looks: LOOKS,
  marks: { kind: (i) => (i % 2 === 0 ? "blossom" : "dot") },
  margin: 0.3,
  pieces(setting, _look, kit) {
    const { big, grid, grow, inEye, sides, state } = setting;
    const { islet, s } = sizes(setting);
    const { random } = kit;
    const shore = unevenShore(11, 0.16);
    const shape = {
      flat: 0.55,
      height: islet.h,
      outline: shore,
      radius: islet.r,
      x: islet.x,
      z: islet.z,
    };
    const ground = moundHeight(shape);
    const onIslet = (cell: Module) => onMound(shape, cell.cx, cell.cz, 0.8);
    const towerFoot = (cell: Module) =>
      Math.hypot(cell.cx - islet.x, cell.cz - islet.z) < 2.9 * s;
    const cottage = (cell: Module) =>
      Math.hypot(cell.cx - (islet.x - 4.6 * s), cell.cz - (islet.z + 3 * s)) <
      2.4 * s;

    // ---- Grass on the islet's top
    const blades = foliageMaterial(bladeAtlas(), state, "blade", 0.7);
    const tufts = grassHedge({
      blades,
      cells: grid.darks.filter(
        (cell) => onIslet(cell) && !towerFoot(cell) && !cottage(cell),
      ),
      colours: [0x8e_c0_4e, 0x76_a8_3e, 0xa4_c8_5a],
      grow: grow * 0.55,
      inner: 1,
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

    // ---- Leafy bushes on the islet's top
    const leaves = foliageMaterial(
      leafCardAtlas({
        heart: "#5e8a3a",
        shape: "oval",
        tip: "#c8e08a",
        vein: "#4a6e2e",
      }),
      state,
      "card",
    );
    const bushes: CardPose[] = [];
    for (const [dx, dz, r] of [
      [-6.4, -2.6, 2.6],
      [-2.4, -6.8, 2.4],
      [3.4, -6.2, 2.2],
      [-7.4, 2.4, 1.9],
      [6.6, -1.2, 2.0],
      [1.6, 6.4, 1.8],
      [-3.4, 6.6, 1.5],
      [5.4, 4.0, 1.4],
    ] as const) {
      const x = islet.x + dx * s;
      const z = islet.z + dz * s;
      const r1 = r * s;
      bushes.push(
        ...roundCards({
          accept: (cell) => onIslet(cell),
          centre: new THREE.Vector3(x, ground(x, z) + r1 * 0.35, z),
          count: Math.round(11 * r * r),
          grid,
          high: r1 * 0.9,
          leaf: 1.9 * big,
          pull: true,
          radius: r1,
          rand: random,
          tileOf: kit.tileOf,
          tones: [0xa8_d0_5a, 0x86_b8_48, 0x6a_9e_3c, 0x3e_6a_4a],
        }),
      );
    }
    kit.cards(bushes, leaves);

    // ---- Sea thrift in the grass: pink flower cards
    const flowers = grassFlowers({
      cells: grid.darks.filter(
        (cell) => onIslet(cell) && !towerFoot(cell) && !cottage(cell),
      ),
      colours: [0xf2_8a_b8, 0xf8_b4_d0, 0xff_ff_ff],
      grow: grow * 1.3,
      rand: random,
      tileOf: kit.tileOf,
    });
    for (const pose of flowers)
      pose.position.y += ground(pose.position.x, pose.position.z) - 0.1;
    kit.cards(flowers, foliageMaterial(flowerAtlas(), state, "card", 0.5));

    // ---- Buoys on the sea, a bigger one in each side eye
    const sea = grid.darks.filter(
      (cell) =>
        !cell.eye &&
        cell.edge < 0.95 &&
        Math.hypot(cell.cx - islet.x, cell.cz - islet.z) > islet.r * 1.25 &&
        !(
          cell.cx > islet.x + islet.r * 0.6 &&
          Math.abs(cell.cz - islet.z - 1 * s) < 3 * s
        ),
    );
    const buoys = spacedDarks(sea, 6 * big, random, Math.round(4 * big)).map(
      (cell) =>
        kit.pose(cell, 0.02, 1.05 * big, 1.05 * big, 0xff_ff_ff, {
          jitter: 0.2,
          tip: 0.12,
        }),
    );
    for (const eye of sides) {
      const middle = grid.darks.find(
        (cell) =>
          cell.eyeCore &&
          inEye(cell, eye) &&
          Math.hypot(cell.cx - eye.x, cell.cz - eye.z) < 0.8,
      );
      if (middle)
        buoys.push(
          kit.pose(middle, 0.02, 1.7 * big, 1.7 * big, 0xff_ff_ff, {
            jitter: 0,
            tip: 0.06,
          }),
        );
    }
    kit.solid(
      buoys,
      buoyGeometry(),
      pieceMaterial(state, { roughness: 0.45, vertexColors: true }),
    );
  },
});

/** The scene: calm light, a gentle sea, a turning light and gulls with motion on, a quick soft turn. */
export const lighthouse: SceneDefinition = {
  id: "lighthouse",
  limits: { maxW: 1, maxH: 1 },
  angled: ORGANIC_VIEW,
  ...ORGANIC_LIGHT,
  hero: ORGANIC_HERO,
  build,
};
