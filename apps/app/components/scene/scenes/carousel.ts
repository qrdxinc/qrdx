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
} from "./organic-kit";
import { flowerAtlas, roundCards, turnGrass } from "./organic-plants-kit";
import {
  canopyGeometry,
  joinedMaterial,
  joinedMesh,
  moundBody,
  part,
  placed,
  stripeTexture,
} from "./organic-showpiece-kit";
import { foldBody, latheBody, shadowed } from "./organic-solids";
import type { SceneDefinition } from "./types";

/**
 * A carousel in the organic look. Seen from straight above it is a plain
 * code: the dark modules under the carousel in the look's deep colour,
 * the lawn's in deep greens, the finder eyes in a third colour. At an
 * angle the tiles pale to stone under a soft lawn edged with tall grass
 * and flowers, and a carousel stands on a round painted platform: a
 * striped canopy with a scalloped valance and a ring of lights round its
 * rim, on a turned centre post and a panelled drum, with six painted
 * horses on twisted poles; a clipped round bush stands in each finder
 * eye. With motion on the carousel turns slowly, the horses rise and fall
 * and the lights chase round. As the code turns to face you the carousel
 * folds down into the slab and every leaf and flower comes down onto its
 * module. The colour choice is the canopy's, the saddles' and the
 * platform's.
 */

export const CAROUSEL_IDS = ["ruby", "lagoon", "plum"] as const;
type CarouselId = (typeof CAROUSEL_IDS)[number];

interface CarouselLook extends FestiveLook {
  /** The canopy's gores by turns */
  gores: readonly [string, string];
  /** The valance's colour and its dots */
  valance: readonly [string, string];
  /** The saddles and the platform's paint */
  saddle: number;
  floor: number;
}

const LOOKS: Record<CarouselId, CarouselLook> = {
  // Red and cream with gold
  ruby: {
    canopy: [0x5e_12_1a, 0x66_14_1e, 0x56_10_18, 0x6e_18_22],
    ground: [0x1e_3c_1e, 0x22_42_22, 0x1a_36_1a, 0x26_46_24],
    eye: 0x3e_16_2a,
    flecks: [0xff_c0_3a, 0xf0_6a_7a],
    stone: [0xda_d4_cc, 0xcc_c6_be],
    gores: ["#d8302e", "#fbf2e2"],
    valance: ["#d8302e", "#f0c040"],
    saddle: 0xc8_2a_34,
    floor: 0xb8_3a_3a,
  },
  // Teal and cream with gold
  lagoon: {
    canopy: [0x0e_3a_44, 0x10_40_4a, 0x0c_34_3e, 0x14_46_50],
    ground: [0x1e_3a_22, 0x22_40_26, 0x1a_34_1e, 0x26_44_2a],
    eye: 0x16_2a_4a,
    flecks: [0x3a_c8_c0, 0xff_c8_3a],
    stone: [0xd6_d6_d0, 0xc8_c8_c2],
    gores: ["#1c9a98", "#f8f4e8"],
    valance: ["#1c7a8a", "#f0c040"],
    saddle: 0x1c_7a_8a,
    floor: 0x2a_8a_86,
  },
  // Purple and gold
  plum: {
    canopy: [0x3a_14_4e, 0x40_16_56, 0x34_12_46, 0x46_1a_5e],
    ground: [0x20_3a_1e, 0x24_40_22, 0x1c_34_1a, 0x28_44_26],
    eye: 0x4e_12_2e,
    flecks: [0xc0_7a_e8, 0xff_c8_3a],
    stone: [0xd8_d2_d0, 0xca_c4_c2],
    gores: ["#7a3aa8", "#f6e6b8"],
    valance: ["#6a2a96", "#f0c040"],
    saddle: 0x7a_3a_a8,
    floor: 0x6a_3a_8a,
  },
};

const GOLD = 0xe2_ae_3c;
const CREAM = 0xfa_f2_e2;
const COATS = [0xfa_f6_ee, 0xf0_e0_c4, 0xe2_e0_de] as const;
const MANES = [0xc8_9a_4a, 0x8a_5a_36, 0x5a_4a_44] as const;
const HOOF = 0x5a_4a_40;

/** The sizes every part shares, for a code `half` wide. */
function sizes({ big, grow, half }: FestiveSetting) {
  const s = half / 14.5;
  const lawn = 0.6 * s;
  const deck = lawn + 1.1 * s;
  const rim = deck + 8.8 * s;
  const rise = 3.4 * s;
  return {
    canopy: 9.6 * s,
    deck,
    drum: 2.5 * s,
    lawn,
    platform: 9.2 * s,
    rim,
    rise,
    s,
    spread: (big / grow) ** 0.8,
    tallest: rim + rise * 1.12 + 2 * s,
  };
}

/**
 * A painted horse about 3.2 long and 3.1 tall facing +x, standing on
 * y = 0 at its hooves, its pole through the middle of its back at x = 0:
 * a round body, an arched neck and head, a mane and tail, a saddle and
 * gold studs, front legs reaching forward.
 */
function horseGeometry(
  coat: number,
  mane: number,
  saddle: number,
): THREE.BufferGeometry {
  const capsule = (r: number, l: number) =>
    new THREE.CapsuleGeometry(r, l, 3, 8);
  const tilt = (a: number) => new THREE.Euler(0, 0, a);
  const parts: ColouredPart[] = [
    part(
      new THREE.SphereGeometry(1, 14, 10).scale(1.25, 0.62, 0.55),
      coat,
      placed(0, 1.75, 0),
    ),
    part(capsule(0.34, 0.85), coat, placed(1.05, 2.35, 0, 1, 0, tilt(-0.7))),
    part(capsule(0.27, 0.6), coat, placed(1.62, 2.72, 0, 1, 0, tilt(-1.95))),
    part(new THREE.ConeGeometry(0.09, 0.28, 5), coat, placed(1.3, 3.1, 0.1)),
    part(new THREE.ConeGeometry(0.09, 0.28, 5), coat, placed(1.3, 3.1, -0.1)),
    part(
      capsule(0.12, 1.0).scale(1, 1, 1.6),
      mane,
      placed(0.88, 2.62, 0, 1, 0, tilt(-0.75)),
    ),
    // The tail: wide at the rump, trailing down and back
    part(
      new THREE.ConeGeometry(0.22, 1.1, 6),
      mane,
      placed(-1.53, 1.46, 0, 1, 0, tilt(2.5)),
    ),
    part(
      new THREE.CylinderGeometry(0.62, 0.6, 0.16, 14).scale(1.15, 1, 0.95),
      saddle,
      placed(-0.05, 2.32, 0),
    ),
    part(new THREE.SphereGeometry(0.12, 8, 6), GOLD, placed(1.82, 2.45, 0.14)),
    part(new THREE.SphereGeometry(0.12, 8, 6), GOLD, placed(1.82, 2.45, -0.14)),
  ];
  // Legs: the front pair reaching forward, the back pair down
  for (const [x, a, side] of [
    [0.75, 0.95, 1],
    [0.8, 0.6, -1],
    [-0.75, -0.15, 1],
    [-0.7, 0.05, -1],
  ] as const) {
    const dx = Math.sin(a);
    const dy = -Math.cos(a);
    parts.push(
      part(
        capsule(0.13, 0.95),
        coat,
        placed(x + 0.6 * dx, 1.3 + 0.6 * dy, side * 0.28, 1, 0, tilt(a)),
      ),
      part(
        new THREE.SphereGeometry(0.15, 6, 4),
        HOOF,
        placed(x + 1.2 * dx, 1.3 + 1.2 * dy, side * 0.28),
      ),
    );
  }
  return joinColoured(parts);
}

/** A twisted pole: short gold and cream bands round a rod, `height` tall from y = 0, placed by `matrix`. */
function poleParts(
  height: number,
  radius: number,
  matrix: THREE.Matrix4,
): ColouredPart[] {
  const bands = Math.max(6, Math.round(height / (radius * 3.2)));
  const h = height / bands;
  const out: ColouredPart[] = [];
  for (let i = 0; i < bands; i++) {
    const r = radius * (i % 2 ? 0.88 : 1.06);
    const band = part(
      new THREE.CylinderGeometry(r, r, h, 6),
      i % 2 === 0 ? GOLD : CREAM,
      placed(0, h * (i + 0.5), 0, 1, i * 0.5),
    );
    band.matrix.premultiply(matrix);
    out.push(band);
  }
  return out;
}

/** One set of bulbs: an instanced mesh at `at`, and its material so it can be lit up or dimmed. */
function bulbSet(at: readonly THREE.Vector3[], radius: number) {
  const material = new THREE.MeshStandardMaterial({
    color: 0xff_f4_d0,
    emissive: 0xff_d0_6a,
    emissiveIntensity: 1.1,
    roughness: 0.3,
  });
  const mesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(radius, 8, 6),
    material,
    at.length,
  );
  for (const [i, p] of at.entries()) {
    mesh.setMatrixAt(i, new THREE.Matrix4().setPosition(p));
  }
  mesh.frustumCulled = false;
  return { material, mesh };
}

function carouselBody(setting: FestiveSetting) {
  const { motion } = setting;
  const size = sizes(setting);
  const { deck, rim, s } = size;
  const group = new THREE.Group();
  const folding = new THREE.Group();
  group.add(folding);

  // ---- A soft lawn over the code
  const lawn = moundBody({
    bands: [
      { at: 0, colour: 0x7a_ac_42 },
      { at: 0.5, colour: 0x8c_c0_4c },
    ],
    flat: 0.85,
    height: size.lawn,
    radius: setting.half * 0.96,
    seed: 7,
  });
  folding.add(lawn.mesh);

  // ---- The platform: a painted round deck on a step, gilded at its edges
  const floorMaterial = new THREE.MeshStandardMaterial({
    color: LOOKS.ruby.floor,
    roughness: 0.55,
  });
  const edge = size.platform + 0.7 * s;
  const step = size.lawn + (deck - size.lawn) * 0.45;
  folding.add(
    shadowed(
      new THREE.Mesh(
        latheBody(
          [
            [0, size.lawn * 0.5],
            [edge, size.lawn * 0.5],
            [edge, step],
            [size.platform, step + 0.05 * s],
            [size.platform, deck],
            [0, deck],
          ],
          64,
        ),
        floorMaterial,
      ),
    ),
  );
  const boards = new THREE.MeshStandardMaterial({
    map: stripeTexture({
      colours: ["#d8b07a", "#c89a62", "#e0bc88"],
      count: 36,
    }),
    roughness: 0.7,
    side: THREE.DoubleSide,
  });
  folding.add(
    shadowed(
      new THREE.Mesh(
        latheBody(
          [
            [size.platform * 0.98, deck + 0.02 * s],
            [0, deck + 0.02 * s],
          ],
          72,
        ),
        boards,
      ),
    ),
  );
  folding.add(
    joinedMesh(
      [
        part(
          new THREE.TorusGeometry(size.platform, 0.12 * s, 6, 64).rotateX(
            Math.PI / 2,
          ),
          GOLD,
          placed(0, deck, 0),
        ),
        part(
          new THREE.TorusGeometry(edge, 0.1 * s, 6, 64).rotateX(Math.PI / 2),
          GOLD,
          placed(0, step, 0),
        ),
      ],
      { metalness: 0.3, roughness: 0.4 },
    ),
  );

  // ---- What turns: the post, the drum, the canopy, its lights, the horses on their poles
  const spinning = new THREE.Group();
  folding.add(spinning);
  const fixed: ColouredPart[] = [];
  // The turned centre post
  const post = latheBody(
    (
      [
        [0, 0],
        [0.9, 0],
        [0.9, 0.3],
        [0.55, 0.6],
        [0.5, 2.4],
        [0.75, 2.8],
        [0.5, 3.2],
        [0.45, 5.6],
        [0.7, 6.0],
        [0.45, 6.4],
        [0.45, 7.5],
        [0, 7.5],
      ] as const
    ).map(
      ([r, y]) => [r * 1.3 * s, ((y * (rim - deck)) / 7.5) as number] as const,
    ),
    20,
  );
  fixed.push(part(post, GOLD, placed(0, deck, 0)));
  // The drum: panels round the post's top, cream and pale blue by turns, gold rings above and below
  const panels = 12;
  const panelWidth = 2 * size.drum * Math.sin(Math.PI / panels) * 0.98;
  for (let i = 0; i < panels; i++) {
    const a = (i / panels) * Math.PI * 2;
    fixed.push(
      part(
        new THREE.BoxGeometry(0.18 * s, 2.8 * s, panelWidth),
        i % 2 === 0 ? 0xf6_ee_dc : 0xd8_e8_f0,
        placed(
          Math.cos(a) * size.drum,
          rim - 1.6 * s,
          Math.sin(a) * size.drum,
          1,
          -a,
        ),
      ),
    );
  }
  const ringAt = (r: number, h: number, y: number) =>
    part(new THREE.CylinderGeometry(r, r, h, 24), GOLD, placed(0, y, 0));
  fixed.push(
    ringAt(size.drum + 0.3 * s, 0.3 * s, rim - 0.15 * s),
    ringAt(size.drum + 0.2 * s, 0.25 * s, rim - 3.0 * s),
  );
  // A gold ball and spire on the peak
  const peak = rim + size.rise * 1.12;
  fixed.push(
    part(
      new THREE.SphereGeometry(0.55 * s, 14, 10),
      GOLD,
      placed(0, peak + 0.3 * s, 0),
    ),
    part(
      new THREE.ConeGeometry(0.28 * s, 1.2 * s, 10),
      GOLD,
      placed(0, peak + 1.3 * s, 0),
    ),
  );
  // Six horses on twisted poles, each pole from the deck to the canopy
  const ring = size.platform * 0.66;
  const horses: { mesh: THREE.Mesh; y: number }[] = [];
  const horseMaterial = joinedMaterial({ roughness: 0.45 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const x = Math.cos(a) * ring;
    const z = Math.sin(a) * ring;
    fixed.push(...poleParts(rim - deck, 0.16 * s, placed(x, deck, z)));
    const horse = shadowed(
      new THREE.Mesh(new THREE.BufferGeometry(), horseMaterial),
    );
    horse.scale.setScalar(1.4 * s);
    const y = deck + 1.3 * s;
    horse.position.set(x, y, z);
    // Facing along the ring, the way it turns (towards growing angles)
    horse.rotation.y = -a - Math.PI / 2;
    spinning.add(horse);
    horses.push({ mesh: horse, y });
  }
  spinning.add(joinedMesh(fixed, { metalness: 0.15, roughness: 0.5 }));
  // The canopy: striped gores, a scalloped valance in its own colour with dots
  const drop = 1.2 * s;
  const canopyMaterial = new THREE.MeshStandardMaterial({
    roughness: 0.6,
    side: THREE.DoubleSide,
  });
  const canopy = shadowed(
    new THREE.Mesh(
      canopyGeometry({
        drop,
        radius: size.canopy,
        rise: size.rise,
        scallops: 16,
      }),
      canopyMaterial,
    ),
  );
  canopy.position.y = rim;
  spinning.add(canopy);
  // Lights round the canopy's rim and round the drum, in two sets that chase with motion on
  const even: THREE.Vector3[] = [];
  const odd: THREE.Vector3[] = [];
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    const r = size.canopy * 1.03;
    (i % 2 ? odd : even).push(
      new THREE.Vector3(Math.cos(a) * r, rim + 0.05 * s, Math.sin(a) * r),
    );
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.26;
    const r = size.drum + 0.38 * s;
    (i % 2 ? odd : even).push(
      new THREE.Vector3(Math.cos(a) * r, rim - 0.15 * s, Math.sin(a) * r),
    );
  }
  const bulbs = [bulbSet(even, 0.22 * s), bulbSet(odd, 0.22 * s)];
  for (const bulb of bulbs) spinning.add(bulb.mesh);

  const paint = (look: CarouselLook) => {
    canopyMaterial.map?.dispose();
    canopyMaterial.map = stripeTexture({
      band: {
        colour: look.valance[0],
        from: 0,
        to: drop / (size.rise + drop),
        trim: look.valance[1],
      },
      colours: look.gores,
      count: 16,
    });
    canopyMaterial.needsUpdate = true;
    floorMaterial.color.setHex(look.floor);
    const shapes = COATS.map((coat, i) =>
      horseGeometry(coat, MANES[i] as number, look.saddle),
    );
    const old = new Set(horses.map((horse) => horse.mesh.geometry));
    for (const [i, horse] of horses.entries()) {
      horse.mesh.geometry = shapes[i % shapes.length] as THREE.BufferGeometry;
    }
    for (const geometry of old) geometry.dispose();
  };
  paint(LOOKS.ruby);

  return {
    frame(time: number) {
      if (!motion) return;
      spinning.rotation.y = -time * 0.22;
      for (const [i, horse] of horses.entries()) {
        const rise = 0.5 + 0.5 * Math.sin(time * 1.5 + (i * Math.PI) / 3);
        horse.mesh.position.y = horse.y + 0.7 * s * rise;
      }
      const on = Math.floor(time * 2.5) % 2;
      for (const [i, bulb] of bulbs.entries()) {
        bulb.material.emissiveIntensity = i === on ? 1.4 : 0.55;
      }
    },
    group,
    paint(id: CarouselId) {
      paint(LOOKS[id]);
    },
    tallest: size.tallest,
    turn(k: number) {
      foldBody(folding, k);
    },
  };
}

const build = festiveScene<CarouselId, CarouselLook>({
  body: carouselBody,
  canopy: (setting) => {
    const { platform, s } = sizes(setting);
    return (cell) => Math.hypot(cell.cx, cell.cz) < platform + 0.7 * s;
  },
  ids: CAROUSEL_IDS,
  looks: LOOKS,
  marks: { kind: (i) => (i % 2 === 0 ? "round" : "dot") },
  margin: 0.3,
  pieces(setting, _look, kit) {
    const { back, big, grid, grow, inEye, sides, state } = setting;
    const { lawn, platform, s, spread } = sizes(setting);
    const { random } = kit;
    const underDeck = (cell: Module) =>
      Math.hypot(cell.cx, cell.cz) < platform + 1.2 * s;

    // ---- Tall grass round the edge
    const tufts = grassHedge({
      blades: foliageMaterial(bladeAtlas(), state, "blade", 0.7),
      cells: grid.darks.filter((cell) => !underDeck(cell)),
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

    // ---- Flowers in the grass
    const flowers = grassFlowers({
      cells: grid.darks.filter((cell) => !underDeck(cell) && !cell.eye),
      colours: [0xff_ff_ff, 0xff_c8_d8, 0xff_d8_5a, 0xd8_a0_f0],
      grow: grow * 1.2,
      rand: random,
      tileOf: kit.tileOf,
    });
    for (const pose of flowers) pose.position.y += lawn;
    kit.cards(flowers, foliageMaterial(flowerAtlas(), state, "card", 0.5));

    // ---- A clipped round bush in each finder eye
    const bushes: CardPose[] = [];
    for (const eye of [back, ...sides]) {
      const r = 2.3 * s * spread;
      bushes.push(
        ...roundCards({
          accept: (cell) => inEye(cell, eye),
          centre: new THREE.Vector3(eye.x, lawn + r * 0.95, eye.z),
          count: Math.round(120 * spread * spread),
          grid,
          high: r * 0.95,
          leaf: 2 * big,
          pull: true,
          radius: r,
          rand: random,
          tileOf: kit.tileOf,
          tones: [0x9a_cc_5a, 0x7a_b4_48, 0x5e_98_3e, 0x2e_5a_3e],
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
  },
});

/** The scene: calm light, a lawn and a carousel that turns slowly with motion on, a quick soft turn. */
export const carousel: SceneDefinition = {
  id: "carousel",
  limits: { maxW: 1, maxH: 1 },
  angled: ORGANIC_VIEW,
  ...ORGANIC_LIGHT,
  hero: ORGANIC_HERO,
  build,
};
