import * as THREE from "three";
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
import { flowerAtlas, roundCards, turnGrass } from "./organic-plants-kit";
import {
  joinedMesh,
  moundBody,
  part,
  placed,
  stripeTexture,
} from "./organic-showpiece-kit";
import {
  foldBody,
  latheBody,
  pieceMaterial,
  shadowed,
  smoothLathe,
} from "./organic-solids";
import type { SceneDefinition } from "./types";

/**
 * A stubby rocket on its launch pad in the organic look. Seen from
 * straight above it is a plain code: the dark modules under the pad in
 * the look's deep colour, the meadow's in deep greens, the finder eyes in
 * a third colour. At an angle a round rocket stands on its fins on a
 * round concrete pad in a soft meadow: a cream body with a coloured nose,
 * fins and band, two round windows in gold rims and a dark nozzle, beside
 * a lattice gantry with two arms reaching to it and a light on its top;
 * soft clouds of steam curl round its foot. Round fuel tanks stand in the
 * side finder eyes, a bush in the back one, tall grass and flowers edge
 * the meadow. No names, logos or flags. With motion on the steam swells
 * and drifts, the gantry's light blinks and a few stars and planets on
 * sticks stand up round the meadow and sway. As the code turns to face
 * you the stars and planets go, the rocket, gantry and pad fold down into
 * the slab and every leaf, flower and tank comes down onto its module.
 * The colour choice is the rocket's.
 */

export const ROCKET_IDS = ["night", "mars", "nebula"] as const;
type RocketId = (typeof ROCKET_IDS)[number];

interface RocketLook extends FestiveLook {
  /** The nose and fins, the band round the body, CSS */
  nose: string;
  band: string;
  /** The gantry's arms */
  arms: number;
}

const LOOKS: Record<RocketId, RocketLook> = {
  // Red nose and fins, navy band
  night: {
    canopy: [0x14_2a_5e, 0x16_30_66, 0x12_26_56, 0x1a_34_6e],
    ground: [0x1e_3c_1e, 0x22_42_22, 0x1a_36_1a, 0x26_46_24],
    eye: 0x4a_16_22,
    flecks: [0xff_d2_3a, 0xdc_32_28],
    stone: [0xd6_d8_d6, 0xc8_ca_c8],
    nose: "#d8382c",
    band: "#24408a",
    arms: 0xd8_38_2c,
  },
  // Blue nose and fins, rust band
  mars: {
    canopy: [0x5a_30_08, 0x62_36_0a, 0x52_2c_06, 0x6a_3a_0c],
    ground: [0x22_3e_16, 0x26_44_18, 0x1e_38_14, 0x2a_48_1a],
    eye: 0x16_26_52,
    flecks: [0x4a_7a_e8, 0xff_b8_3a],
    stone: [0xdc_d6_c8, 0xce_c8_ba],
    nose: "#3262d8",
    band: "#b8561a",
    arms: 0x32_62_d8,
  },
  // Orange nose and fins, violet band
  nebula: {
    canopy: [0x3a_14_4e, 0x40_16_56, 0x34_12_46, 0x46_1a_5e],
    ground: [0x20_3a_1e, 0x24_40_22, 0x1c_34_1a, 0x28_44_26],
    eye: 0x52_22_0e,
    flecks: [0xf2_7a_1e, 0xc0_7a_e8],
    stone: [0xd8_d2_d0, 0xca_c4_c2],
    nose: "#f27a1e",
    band: "#7a308e",
    arms: 0xf2_7a_1e,
  },
};

const CREAM = "#f6f0e2";

/** Where the meadow's round trees stand, in units of `s`. */
const TREES = [
  [-9.6, 1.6],
  [1.6, -9.6],
  [10.6, 2.2],
  [2.2, 10.6],
] as const;
const GANTRY = 0xc8_cc_d4;

/** The sizes every part shares, for a code `half` wide. */
function sizes({ big, grow, half }: FestiveSetting) {
  const s = half / 14.5;
  const lawn = 0.6 * s;
  const padTop = lawn + 0.7 * s;
  const tall = 10.5 * s;
  return {
    /** The gantry's foot: back and to the right of the rocket */
    gantry: new THREE.Vector3(1.4 * s, 0, -3.6 * s),
    lawn,
    pad: 4.8 * s,
    padTop,
    s,
    spread: (big / grow) ** 0.8,
    tall,
    tallest: padTop + tall * 1.05 + 0.6 * s,
  };
}

/** The rocket's body, 1 tall standing on y = 0 (the nozzle's top): a rounded foot, a stubby barrel and a round nose; `v` is its height. */
function rocketBodyGeometry(): THREE.BufferGeometry {
  const profile: [number, number][] = [
    [0, 0.05],
    [0.12, 0.05],
    [0.17, 0.09],
    [0.2, 0.17],
    [0.215, 0.3],
    [0.215, 0.46],
    [0.205, 0.58],
    [0.18, 0.69],
    [0.14, 0.8],
    [0.09, 0.89],
    [0.04, 0.95],
    [0, 0.97],
  ];
  const curve = new THREE.SplineCurve(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
  );
  const points = curve.getPoints(40);
  const first = points[0] as THREE.Vector2;
  const last = points.at(-1) as THREE.Vector2;
  first.x = 0;
  last.x = 0;
  const geometry = smoothLathe(new THREE.LatheGeometry(points, 40));
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const uv = geometry.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setY(i, position.getY(i));
  return geometry;
}

/** A rounded fin for a rocket 1 tall: flat, swept down and out from the body at x = 0, standing in the xy plane. */
function finGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.42);
  shape.quadraticCurveTo(0.12, 0.3, 0.2, 0.12);
  shape.quadraticCurveTo(0.24, 0.0, 0.2, -0.04);
  shape.lineTo(0.06, -0.04);
  shape.quadraticCurveTo(0.0, 0.0, 0, 0.1);
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.012,
    bevelThickness: 0.012,
    curveSegments: 8,
    depth: 0.03,
  }).translate(0, 0, -0.015);
}

/** A lattice tower `height` tall and `width` square standing on y = 0: four posts, rings and crossed braces. */
function trussParts(
  width: number,
  height: number,
  matrix: THREE.Matrix4,
  colour: number,
): ColouredPart[] {
  const parts: ColouredPart[] = [];
  const bar = width * 0.09;
  const h = width;
  const levels = Math.round(height / h);
  const half = width / 2;
  for (const [x, z] of [
    [-half, -half],
    [half, -half],
    [half, half],
    [-half, half],
  ] as const) {
    parts.push(
      part(
        new THREE.BoxGeometry(bar, height, bar),
        colour,
        placed(x, height / 2, z),
      ),
    );
  }
  for (let level = 0; level <= levels; level++) {
    const y = (level / levels) * height;
    for (let side = 0; side < 4; side++) {
      const a = (side * Math.PI) / 2;
      parts.push(
        part(
          new THREE.BoxGeometry(width, bar * 0.8, bar * 0.8),
          colour,
          placed(Math.sin(a) * half, y, Math.cos(a) * half, 1, a),
        ),
      );
      if (level < levels) {
        // A diagonal brace across this face
        const rise = height / levels;
        const length = Math.hypot(width, rise);
        parts.push(
          part(
            new THREE.BoxGeometry(length, bar * 0.6, bar * 0.6),
            colour,
            placed(
              Math.sin(a) * half,
              y + rise / 2,
              Math.cos(a) * half,
              1,
              a,
              new THREE.Euler(
                0,
                0,
                (level % 2 ? 1 : -1) * Math.atan2(rise, width),
              ),
            ),
          ),
        );
      }
    }
  }
  for (const p of parts) p.matrix.premultiply(matrix);
  return parts;
}

/** A five-pointed star `outer` across its points, `depth` thick with soft bevelled edges, standing in the xy plane. */
function starGeometry(outer: number, depth: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? outer * 0.45 : outer;
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: depth * 0.35,
    bevelThickness: depth * 0.4,
    depth,
  }).translate(0, 0, -depth / 2);
}

function rocketBody(setting: FestiveSetting) {
  const { half, motion } = setting;
  const size = sizes(setting);
  const { lawn, padTop, s, tall } = size;
  const group = new THREE.Group();
  const folding = new THREE.Group();
  group.add(folding);

  // ---- A soft meadow over the code
  const meadow = moundBody({
    bands: [
      { at: 0, colour: 0x7a_ac_42 },
      { at: 0.5, colour: 0x8c_c0_4c },
    ],
    flat: 0.85,
    height: lawn,
    radius: half * 0.96,
    seed: 3,
  });
  folding.add(meadow.mesh);

  // ---- A service road from the pad to the front corner, and tree trunks round the meadow
  const road = new THREE.PlaneGeometry(2.2 * s, 9 * s)
    .rotateX(-Math.PI / 2)
    .translate(0, 0, 4.5 * s);
  road
    .rotateY(Math.PI / 4)
    .translate(Math.SQRT1_2 * size.pad, 0, Math.SQRT1_2 * size.pad);
  const roadMesh = new THREE.Mesh(
    road,
    new THREE.MeshStandardMaterial({ color: 0xc8_c6_c0, roughness: 0.9 }),
  );
  roadMesh.position.y = lawn + 0.03 * s;
  roadMesh.receiveShadow = true;
  folding.add(roadMesh);
  folding.add(
    joinedMesh(
      TREES.map(([x, z]) =>
        part(
          new THREE.CylinderGeometry(0.18 * s, 0.26 * s, 1.8 * s, 7),
          0x6a_4a_30,
          placed(x * s, lawn + 0.9 * s, z * s),
        ),
      ),
      { roughness: 0.9 },
    ),
  );

  // ---- The pad: a round concrete slab with a painted ring and clamps
  const padParts: ColouredPart[] = [
    part(
      latheBody(
        [
          [0, lawn * 0.5],
          [size.pad + 0.4 * s, lawn * 0.5],
          [size.pad + 0.4 * s, padTop - 0.25 * s],
          [size.pad, padTop],
          [0, padTop],
        ],
        56,
      ),
      0xd2_d0_ca,
    ),
    part(
      new THREE.RingGeometry(size.pad * 0.62, size.pad * 0.72, 56).rotateX(
        -Math.PI / 2,
      ),
      0xf0_c0_3a,
      placed(0, padTop + 0.01 * s, 0),
    ),
    part(
      new THREE.CylinderGeometry(1.6 * s, 1.9 * s, 0.25 * s, 28),
      0x8a_8a_90,
      placed(0, padTop + 0.12 * s, 0),
    ),
  ];
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    padParts.push(
      part(
        new THREE.BoxGeometry(0.7 * s, 1 * s, 0.5 * s),
        0x9a_9c_a4,
        placed(
          Math.cos(a) * 2.4 * s,
          padTop + 0.5 * s,
          Math.sin(a) * 2.4 * s,
          1,
          -a,
        ),
      ),
    );
  }
  folding.add(joinedMesh(padParts, { roughness: 0.85 }));

  // ---- The rocket on its fins
  const rocket = new THREE.Group();
  rocket.position.y = padTop + 0.35 * s;
  folding.add(rocket);
  const skin = new THREE.MeshStandardMaterial({ roughness: 0.45 });
  const body = shadowed(new THREE.Mesh(rocketBodyGeometry(), skin));
  body.scale.setScalar(tall);
  body.position.y = 0.04 * tall;
  rocket.add(body);
  const finMaterial = new THREE.MeshStandardMaterial({ roughness: 0.45 });
  const fins = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const fin = shadowed(new THREE.Mesh(finGeometry(), finMaterial));
    fin.scale.setScalar(tall);
    fin.position.set(0, 0.04 * tall, 0);
    // Square to the view, so two fins show their sweep either side
    fin.rotation.y = (i * Math.PI) / 2;
    // Out from the body's skin
    fin.translateX(0.17 * tall);
    fins.add(fin);
  }
  rocket.add(fins);
  // Windows facing you, a nozzle under it
  const toward = Math.PI / 4;
  const trims: ColouredPart[] = [];
  for (const [y, r] of [
    [0.6, 0.055],
    [0.42, 0.04],
  ] as const) {
    const radius = tall * (0.205 - (y > 0.5 ? 0.012 : 0));
    const at = new THREE.Vector3(
      Math.cos(toward) * radius,
      (y + 0.04) * tall,
      Math.sin(toward) * radius,
    );
    const face = new THREE.Euler(0, -toward + Math.PI / 2, 0);
    trims.push(
      part(
        new THREE.TorusGeometry(r * tall, 0.012 * tall, 8, 24),
        0xe8_b8_4a,
        placed(at.x, at.y, at.z, 1, 0, face),
      ),
      part(
        new THREE.SphereGeometry(r * tall * 0.92, 16, 10).scale(1, 1, 0.35),
        0x4a_9a_d8,
        placed(at.x, at.y, at.z, 1, 0, face),
      ),
      part(
        new THREE.SphereGeometry(r * tall * 0.3, 8, 6).scale(1, 1, 0.3),
        0xd8_f0_ff,
        placed(at.x - 0.012 * tall, at.y + r * tall * 0.35, at.z, 1, 0, face),
      ),
    );
  }
  trims.push(
    part(
      latheBody(
        [
          [0.09, 0],
          [0.07, 0.03],
          [0.05, 0.06],
          [0, 0.06],
        ].map(
          ([r, y]) => [(r as number) * tall, (y as number) * tall] as const,
        ),
        24,
      ),
      0x4a_4a_52,
      placed(0, 0, 0),
    ),
  );
  rocket.add(joinedMesh(trims, { metalness: 0.2, roughness: 0.35 }));

  // ---- The gantry beside it, two arms reaching across, a light on top
  const gantryTall = tall * 0.92;
  const width = 2.2 * s;
  const foot = size.gantry;
  const gantry = new THREE.Group();
  gantry.position.set(foot.x, padTop, foot.z);
  folding.add(gantry);
  const toRocket = new THREE.Vector3(-foot.x, 0, -foot.z).normalize();
  const turnTo = Math.atan2(-toRocket.z, toRocket.x);
  gantry.add(
    joinedMesh(trussParts(width, gantryTall, new THREE.Matrix4(), GANTRY), {
      metalness: 0.3,
      roughness: 0.5,
    }),
  );
  const armMaterial = new THREE.MeshStandardMaterial({ roughness: 0.5 });
  const reach = Math.hypot(foot.x, foot.z) - 0.2 * tall - width / 2;
  const armShape = joinColoured(
    [0.48, 0.72].flatMap((f) =>
      trussParts(
        0.7 * s,
        reach,
        new THREE.Matrix4()
          .makeRotationZ(-Math.PI / 2)
          .setPosition(width / 2, gantryTall * f, 0),
        0xff_ff_ff,
      ),
    ),
  );
  const arms = shadowed(new THREE.Mesh(armShape, armMaterial));
  armMaterial.vertexColors = true;
  arms.rotation.y = turnTo;
  gantry.add(arms);
  const lamp = new THREE.MeshStandardMaterial({
    color: 0xff_6a_4a,
    emissive: 0xff_3a_2a,
    emissiveIntensity: 1.2,
  });
  const cabin = joinedMesh(
    [
      part(
        new THREE.BoxGeometry(width * 1.15, 0.9 * s, width * 1.15),
        0xe8_e8_ec,
        placed(0, gantryTall + 0.45 * s, 0),
      ),
      part(
        new THREE.CylinderGeometry(0.05 * s, 0.05 * s, 1.4 * s, 5),
        0x8a_8a_90,
        placed(0, gantryTall + 1.6 * s, 0),
      ),
    ],
    { roughness: 0.6 },
  );
  gantry.add(cabin);
  const light = new THREE.Mesh(new THREE.SphereGeometry(0.2 * s, 10, 8), lamp);
  light.position.y = gantryTall + 2.35 * s;
  gantry.add(light);

  // ---- Steam round the rocket's foot: soft puffs that swell and drift with motion on
  const puffs: { at: THREE.Vector3; phase: number; size: number }[] = [];
  for (let i = 0; i < 24; i++) {
    const a = i * 2.399;
    // Fewer and smaller in front of the rocket so it shows
    const front = Math.cos(a - Math.PI / 4);
    const d = (2 + (i % 5) * 0.4 + (front > 0.4 ? 0.9 : 0)) * s;
    puffs.push({
      at: new THREE.Vector3(
        Math.cos(a) * d,
        padTop + (0.35 + (i % 3) * 0.3) * s,
        Math.sin(a) * d,
      ),
      phase: i * 1.7,
      size: (front > 0.4 ? 0.6 + (i % 2) * 0.2 : 0.9 + (i % 4) * 0.22) * s,
    });
  }
  const steam = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 3),
    new THREE.MeshStandardMaterial({
      color: 0xf2_f2_f0,
      emissive: 0x3a_3a_3c,
      roughness: 1,
    }),
    puffs.length,
  );
  steam.castShadow = true;
  steam.receiveShadow = true;
  steam.frustumCulled = false;
  folding.add(steam);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const p = new THREE.Vector3();
  const placePuffs = (time: number) => {
    for (const [i, puff] of puffs.entries()) {
      const swell = motion ? 1 + 0.12 * Math.sin(time * 0.8 + puff.phase) : 1;
      const drift = motion ? (time * 0.15 + puff.phase * 0.1) % 1 : 0;
      p.copy(puff.at).multiplyScalar(1 + drift * 0.15);
      p.y = puff.at.y + drift * 0.8 * s;
      scale.set(1, 0.72, 1).multiplyScalar(puff.size * swell);
      m.compose(p, q, scale);
      steam.setMatrixAt(i, m);
    }
    steam.instanceMatrix.needsUpdate = true;
  };
  placePuffs(0);

  // ---- Stars and planets on sticks round the meadow (motion on only)
  const props = new THREE.Group();
  const swaying: { group: THREE.Group; phase: number; spin?: THREE.Mesh }[] =
    [];
  if (motion) {
    const stick = (
      x: number,
      z: number,
      height: number,
      top: THREE.Mesh,
      phase: number,
      spin = false,
    ) => {
      const holder = new THREE.Group();
      holder.position.set(x, lawn, z);
      holder.add(
        shadowed(
          new THREE.Mesh(
            new THREE.CylinderGeometry(0.06 * s, 0.07 * s, height, 6).translate(
              0,
              height / 2,
              0,
            ),
            new THREE.MeshStandardMaterial({
              color: 0xe8_e2_d4,
              roughness: 0.6,
            }),
          ),
        ),
      );
      top.position.y = height;
      holder.add(shadowed(top));
      props.add(holder);
      swaying.push({ group: holder, phase, spin: spin ? top : undefined });
    };
    const gold = new THREE.MeshStandardMaterial({
      color: 0xff_d2_3a,
      emissive: 0x6a_4a_00,
      roughness: 0.35,
    });
    stick(
      -7.2 * s,
      5 * s,
      4.5 * s,
      new THREE.Mesh(starGeometry(0.95 * s, 0.25 * s), gold),
      0,
      true,
    );
    stick(
      7.5 * s,
      4 * s,
      3.6 * s,
      new THREE.Mesh(starGeometry(0.7 * s, 0.2 * s), gold),
      2,
      true,
    );
    const planet = new THREE.Mesh(
      joinColoured([
        part(new THREE.SphereGeometry(0.85 * s, 20, 14), 0xf0_8a_5a),
        part(
          new THREE.TorusGeometry(1.35 * s, 0.09 * s, 6, 32).scale(1, 1, 0.35),
          0xf6_e8_c8,
          placed(0, 0, 0, 1, 0, new THREE.Euler(Math.PI / 2 - 0.4, 0, 0.3)),
        ),
      ]),
      new THREE.MeshStandardMaterial({ roughness: 0.5, vertexColors: true }),
    );
    stick(-7.5 * s, -2.5 * s, 5.4 * s, planet, 4);
    stick(
      7.6 * s,
      -1.4 * s,
      4 * s,
      new THREE.Mesh(
        new THREE.SphereGeometry(0.55 * s, 16, 12),
        new THREE.MeshStandardMaterial({ color: 0xd8_d8_e0, roughness: 0.7 }),
      ),
      5,
    );
    group.add(props);
  }

  const paint = (look: RocketLook) => {
    skin.map?.dispose();
    skin.map = stripeTexture({
      band: [
        { colour: look.nose, from: 0.7, to: 1 },
        { colour: look.band, from: 0.33, to: 0.38 },
        { colour: look.nose, from: 0, to: 0.12 },
      ],
      colours: [CREAM],
      count: 1,
    });
    skin.needsUpdate = true;
    finMaterial.color.set(look.nose);
    armMaterial.color.setHex(look.arms);
  };
  paint(LOOKS.night);

  return {
    frame(time: number) {
      placePuffs(time);
      light.visible = Math.sin(time * 3) > -0.2;
      for (const prop of swaying) {
        prop.group.rotation.z = 0.06 * Math.sin(time * 1.1 + prop.phase);
        prop.group.rotation.x = 0.04 * Math.sin(time * 0.9 + prop.phase * 1.3);
        if (prop.spin) prop.spin.rotation.y = time * 0.8 + prop.phase;
      }
    },
    group,
    paint(id: RocketId) {
      paint(LOOKS[id]);
    },
    tallest: size.tallest,
    turn(k: number, t: number) {
      foldBody(folding, k);
      props.visible = t < 0.5;
      const left = 1 - smoothStep(0, 0.45, t);
      props.scale.setScalar(Math.max(0.001, left));
    },
  };
}

/** A round fuel tank about 1 across on four short legs, standing on y = 0. */
function tankGeometry(): THREE.BufferGeometry {
  const parts: ColouredPart[] = [
    part(
      new THREE.SphereGeometry(0.42, 16, 12),
      0xf2_f0_ea,
      placed(0, 0.62, 0),
    ),
    part(
      new THREE.CylinderGeometry(0.425, 0.425, 0.08, 20),
      0xc8_cc_d4,
      placed(0, 0.62, 0),
    ),
  ];
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    parts.push(
      part(
        new THREE.CylinderGeometry(0.04, 0.05, 0.42, 6),
        0x8a_8a_90,
        placed(Math.cos(a) * 0.28, 0.21, Math.sin(a) * 0.28),
      ),
    );
  }
  return joinColoured(parts);
}

const build = festiveScene<RocketId, RocketLook>({
  body: rocketBody,
  canopy: (setting) => {
    const { pad, s } = sizes(setting);
    return (cell) => Math.hypot(cell.cx, cell.cz) < pad + 0.4 * s;
  },
  ids: ROCKET_IDS,
  looks: LOOKS,
  marks: { kind: (i) => (i % 2 === 0 ? "round" : "dot") },
  margin: 0.3,
  pieces(setting, _look, kit) {
    const { back, big, grid, grow, inEye, sides, state } = setting;
    const { gantry, lawn, pad, s, spread } = sizes(setting);
    const { random } = kit;
    const onRoad = (cell: Module) =>
      Math.abs(cell.cx - cell.cz) * Math.SQRT1_2 < 1.6 * s &&
      cell.cx + cell.cz > 0;
    const clear = (cell: Module) =>
      Math.hypot(cell.cx, cell.cz) > pad + 1.2 * s &&
      Math.hypot(cell.cx - gantry.x, cell.cz - gantry.z) > 2.4 * s &&
      !onRoad(cell);

    // ---- Tall grass and flowers in the meadow
    const tufts = grassHedge({
      blades: foliageMaterial(bladeAtlas(), state, "blade", 0.7),
      cells: grid.darks.filter(clear),
      colours: [0x8e_c4_4e, 0x76_ac_3e, 0xa6_cc_5a],
      grow: grow * 0.7,
      inner: 0.12,
      rand: random,
      skip: (cell) => cell.eye,
    });
    if (tufts) {
      const m = new THREE.Matrix4();
      const p = new THREE.Vector3();
      for (let i = 0; i < tufts.count; i++) {
        tufts.getMatrixAt(i, m);
        p.setFromMatrixPosition(m);
        m.setPosition(p.x, p.y + lawn * 0.9, p.z);
        tufts.setMatrixAt(i, m);
      }
      tufts.instanceMatrix.needsUpdate = true;
      kit.group.add(tufts);
      kit.turn((k) => turnGrass(tufts, k));
    }
    const flowers = grassFlowers({
      cells: grid.darks.filter((cell) => clear(cell) && !cell.eye),
      colours: [0xff_ff_ff, 0xff_c8_d8, 0xff_d8_5a],
      grow: grow * 1.1,
      rand: random,
      tileOf: kit.tileOf,
    });
    for (const pose of flowers) pose.position.y += lawn;
    kit.cards(flowers, foliageMaterial(flowerAtlas(), state, "card", 0.5));

    // ---- A round bush in the back eye
    const radius = 2.3 * s * spread;
    const tones = [0x9a_cc_5a, 0x7a_b4_48, 0x5e_98_3e, 0x2e_5a_3e];
    const crowns: CardPose[] = TREES.flatMap(([x, z]) =>
      roundCards({
        centre: new THREE.Vector3(x * s, lawn + 3 * s, z * s),
        count: Math.round(95 * spread),
        grid,
        high: 1.6 * s,
        leaf: 1.8 * big,
        pull: true,
        radius: 1.8 * s,
        rand: random,
        tileOf: kit.tileOf,
        tones,
      }),
    );
    const leaves: CardPose[] = roundCards({
      accept: (cell) => inEye(cell, back),
      centre: new THREE.Vector3(back.x, lawn + radius * 0.95, back.z),
      count: Math.round(160 * spread * spread),
      grid,
      high: radius * 0.95,
      leaf: 2 * big,
      pull: true,
      radius,
      rand: random,
      tileOf: kit.tileOf,
      tones,
    });
    kit.cards(
      [...leaves, ...crowns],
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

    // ---- Fuel tanks: a big one in each side eye's core, small ones on the eye's ring
    const tanks = [];
    for (const eye of sides) {
      const middle = grid.darks.find(
        (cell) =>
          cell.eyeCore &&
          inEye(cell, eye) &&
          Math.hypot(cell.cx - eye.x, cell.cz - eye.z) < 0.8,
      );
      if (middle) {
        tanks.push(
          kit.pose(middle, lawn - 0.02, 2.2 * big, 2.2 * big, 0xff_ff_ff, {
            jitter: 0,
            tip: 0.03,
          }),
        );
      }
    }
    kit.solid(
      tanks,
      tankGeometry(),
      pieceMaterial(state, { roughness: 0.4, vertexColors: true }),
    );
  },
});

/** The scene: calm light, a rocket on its pad with steam at its foot, stars and planets on sticks with motion on, a quick soft turn. */
export const rocket: SceneDefinition = {
  id: "rocket",
  limits: { maxW: 1, maxH: 1 },
  angled: ORGANIC_VIEW,
  ...ORGANIC_LIGHT,
  hero: ORGANIC_HERO,
  build,
};
