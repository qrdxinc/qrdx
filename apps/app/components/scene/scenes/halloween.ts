import * as THREE from "three";
import {
  type ColouredPart,
  candleGeometry,
  type FestiveLook,
  type FestiveSetting,
  festiveScene,
  fixedPieceMaterial,
  joinColoured,
  leafBlade,
  pumpkinGeometry,
} from "./organic-festive-kit";
import { circlePoints, ringHomes } from "./organic-food-kit";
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
import { bentTube, shrinkAway } from "./organic-plants-kit";
import {
  bodyMaterial,
  fadeBody,
  foldBody,
  latheBody,
  lyingCards,
  pieceMaterial,
  risingAir,
  roundedBlock,
  shadowed,
  spacedDarks,
} from "./organic-solids";
import { CLOSE_FRAMING, framedClose } from "./organic-view";
import { paintTexture } from "./parts";
import type { SceneDefinition } from "./types";

/**
 * Halloween in the organic look. Seen from straight above it is a plain
 * code: the dark modules under the patch in the look's deep colour, the
 * rest a shade apart, the finder eyes their own. At an angle the tiles
 * pale to stone with a patch of dark earth and straw on them, and a
 * pumpkin patch grows there: one great pumpkin in the middle, round
 * pumpkins of every size and colour round it (orange, deep orange, cream,
 * green), no faces, curling vines between them and broad leaves. A shock
 * of dried corn stands in one side finder eye, a hay bale with candles
 * and small pumpkins in the other, a black cauldron of green brew in the
 * back one;
 * candles burn among the pumpkins and autumn leaves lie about. With motion
 * on the flames flicker, a few bats circle over the patch and leaves
 * drift down. As it turns the earth fades, the corn shrinks away, the
 * great pumpkin, the vines and the bale fold into the slab and every
 * pumpkin, candle and leaf comes down onto its module. No faces, no
 * skulls.
 */

export const HALLOWEEN_IDS = ["pumpkin", "midnight", "moss"] as const;
type HalloweenId = (typeof HALLOWEEN_IDS)[number];

const LOOKS: Record<HalloweenId, FestiveLook> = {
  // Pumpkin orange on dark earth
  pumpkin: {
    canopy: [0x7a_34_08, 0x6e_2e_06, 0x84_3a_0a, 0x66_2a_06],
    ground: [0x2e_22_1a, 0x34_26_1c, 0x2a_1e_16, 0x3a_2a_1e],
    eye: 0x3a_1e_4a,
    flecks: [0xf6_a2_1e],
    stone: [0xd6_cc_bc, 0xc8_bc_aa],
  },
  // Midnight blue
  midnight: {
    canopy: [0x1a_22_4a, 0x16_1e_42, 0x1e_26_54, 0x14_1a_3c],
    ground: [0x22_20_2a, 0x26_24_30, 0x1e_1c_26, 0x2a_28_34],
    eye: 0x6a_2e_06,
    flecks: [0xf0_7a_14],
    stone: [0xd2_d0_ca, 0xc4_c2_bc],
  },
  // Moss green
  moss: {
    canopy: [0x2a_42_16, 0x24_3a_12, 0x30_4a_1a, 0x20_34_10],
    ground: [0x2a_26_1a, 0x30_2a_1e, 0x26_22_18, 0x34_2e_20],
    eye: 0x6a_2e_06,
    flecks: [0xf0_7a_14],
    stone: [0xd4_d0_c0, 0xc6_c2_b2],
  },
};

/** Pumpkins: orange, deep orange, cream, green, yellow */
const PUMPKINS = [
  0xf0_7a_14, 0xd8_5a_0c, 0xf0_e2_c0, 0x5e_7a_3a, 0xf6_a2_1e,
] as const;
const AUTUMN = [0xd8_5a_14, 0xc0_3a_12, 0xe8_9a_1e, 0x9a_4a_1a] as const;
const VINE = 0x4a_7a_2a;
/** Candles in Halloween's colours: purple, near black, orange, cream */
const CANDLES = [0x6a_3a_8a, 0x3a_32_40, 0xe8_7a_2a, 0xf6_ee_dc] as const;
/** A leaf card, tinted by its tone */
const LEAF: LeafPaint = { heart: "#f4e2c4", shape: "maple", tip: "#fff6e8" };
const PUMPKIN_LEAF: LeafPaint = {
  heart: "#d8eac0",
  shape: "maple",
  tip: "#f2f8e8",
};

/** Sizes every part shares, for a code `half` wide. */
function sizes({ big, grow, half }: FestiveSetting) {
  const patch = 0.62 * half;
  const hero = 6.2 * big ** 0.8;
  const corn = 8 * grow;
  return {
    /** The cauldron's scale (about 1.8 tall at 1) */
    cauldron: 1.7 * big ** 0.6,
    corn,
    /** The great pumpkin's width */
    hero,
    /** The patch of earth's radius */
    patch,
    tallest: Math.max(corn * (big / grow) ** 0.8 + 1, 0.95 * hero),
  };
}

/** A black cauldron about 2.2 across and 1.8 tall on three short legs, green brew in it with a few bubbles. */
function cauldron(): THREE.Group {
  const black = new THREE.Color(0x2a_26_2c);
  const iron = joinColoured([
    {
      colour: black,
      geometry: latheBody(
        [
          [0, 0.35],
          [0.55, 0.36],
          [0.95, 0.62],
          [1.12, 1.0],
          [1.08, 1.38],
          [0.92, 1.6],
          [0.98, 1.66],
          [1.0, 1.74],
          [0.9, 1.76],
          [0.84, 1.64],
          [0, 1.6],
        ],
        24,
      ),
      matrix: new THREE.Matrix4(),
    },
    ...[0, 1, 2].map((k) => {
      const a = (k / 3) * Math.PI * 2;
      return {
        colour: black,
        geometry: new THREE.CylinderGeometry(0.12, 0.08, 0.5, 6),
        matrix: new THREE.Matrix4().makeTranslation(
          Math.cos(a) * 0.6,
          0.25,
          Math.sin(a) * 0.6,
        ),
      };
    }),
  ]);
  const green = new THREE.Color(0x6a_d0_3a);
  const brew = joinColoured([
    {
      colour: green,
      geometry: new THREE.CircleGeometry(0.86, 20).rotateX(-Math.PI / 2),
      matrix: new THREE.Matrix4().makeTranslation(0, 1.63, 0),
    },
    ...[
      [0.3, 0.1, 0.16],
      [-0.25, 0.3, 0.12],
      [0.05, -0.4, 0.14],
      [-0.4, -0.15, 0.09],
    ].map(([x, z, r]) => ({
      colour: green,
      geometry: new THREE.SphereGeometry(r as number, 8, 5),
      matrix: new THREE.Matrix4().makeTranslation(
        x as number,
        1.64,
        z as number,
      ),
    })),
  ]);
  const group = new THREE.Group();
  group.add(
    shadowed(
      new THREE.Mesh(
        iron,
        new THREE.MeshStandardMaterial({
          metalness: 0.4,
          roughness: 0.45,
          vertexColors: true,
        }),
      ),
    ),
    new THREE.Mesh(
      brew,
      new THREE.MeshStandardMaterial({
        emissive: 0x4a_c0_2a,
        emissiveIntensity: 0.45,
        roughness: 0.3,
        vertexColors: true,
      }),
    ),
  );
  return group;
}

/** The patch's earth: dark soil, a few stones and straw, its edge soft. */
function earthTexture(): THREE.CanvasTexture {
  return paintTexture(512, 512, (context) => {
    context.clearRect(0, 0, 512, 512);
    const soil = context.createRadialGradient(256, 256, 170, 256, 256, 254);
    soil.addColorStop(0, "#4a3220");
    soil.addColorStop(0.85, "#4a3220");
    soil.addColorStop(1, "rgba(74,50,32,0)");
    context.fillStyle = soil;
    context.beginPath();
    context.arc(256, 256, 254, 0, Math.PI * 2);
    context.fill();
    let s = 9;
    const rand = () => {
      s = (s * 16_807) % 2_147_483_647;
      return (s - 1) / 2_147_483_646;
    };
    for (let k = 0; k < 900; k++) {
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * 220;
      context.fillStyle =
        k % 3 === 0 ? "rgba(30,18,10,0.5)" : "rgba(110,80,52,0.4)";
      context.fillRect(256 + Math.cos(a) * d, 256 + Math.sin(a) * d, 3, 3);
    }
    context.strokeStyle = "rgba(226,196,120,0.85)";
    context.lineWidth = 2;
    for (let k = 0; k < 160; k++) {
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * 225;
      const x = 256 + Math.cos(a) * d;
      const y = 256 + Math.sin(a) * d;
      const t = rand() * Math.PI;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x + Math.cos(t) * 14, y + Math.sin(t) * 14);
      context.stroke();
    }
  });
}

/** Straw for the bale: pale gold with fine strands. */
function strawTexture(): THREE.CanvasTexture {
  return paintTexture(128, 128, (context) => {
    context.fillStyle = "#d8b25a";
    context.fillRect(0, 0, 128, 128);
    let s = 5;
    const rand = () => {
      s = (s * 16_807) % 2_147_483_647;
      return (s - 1) / 2_147_483_646;
    };
    for (let k = 0; k < 260; k++) {
      context.strokeStyle =
        k % 2 ? "rgba(150,110,40,0.5)" : "rgba(250,226,150,0.6)";
      context.lineWidth = 1.2;
      const x = rand() * 128;
      const y = rand() * 128;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x + 10 + rand() * 10, y + (rand() - 0.5) * 4);
      context.stroke();
    }
  });
}

/** Curling vines from the middle out between the pumpkins, a few tendrils, one geometry. */
function vines(
  reach: number,
  count: number,
  seed: number,
): THREE.BufferGeometry {
  let s = seed;
  const rand = () => {
    s = (s * 16_807) % 2_147_483_647;
    return (s - 1) / 2_147_483_646;
  };
  const parts: ColouredPart[] = [];
  const green = new THREE.Color(VINE);
  for (let v = 0; v < count; v++) {
    const a0 = (v / count) * Math.PI * 2 + rand() * 0.4;
    const points: THREE.Vector3[] = [];
    for (let k = 0; k <= 6; k++) {
      const f = k / 6;
      const a = a0 + Math.sin(f * 5 + v) * 0.35;
      const d = reach * (0.18 + 0.82 * f);
      points.push(
        new THREE.Vector3(
          Math.cos(a) * d,
          0.16 + 0.1 * Math.sin(f * 9),
          Math.sin(a) * d,
        ),
      );
    }
    const curve = new THREE.CatmullRomCurve3(points);
    parts.push({
      colour: green,
      geometry: bentTube(curve, () => 0.13, 24, 5),
      matrix: new THREE.Matrix4(),
    });
    // Tendrils: small curls off the vine
    for (let t = 0; t < 3; t++) {
      const at = curve.getPointAt(0.3 + 0.25 * t);
      const curl: THREE.Vector3[] = [];
      for (let k = 0; k <= 10; k++) {
        const f = k / 10;
        const b = f * Math.PI * 3.2 + t;
        const r = 0.55 * (1 - 0.7 * f);
        curl.push(
          at
            .clone()
            .add(
              new THREE.Vector3(
                Math.cos(b) * r,
                0.25 * f + 0.05,
                Math.sin(b) * r,
              ),
            ),
        );
      }
      parts.push({
        colour: green,
        geometry: bentTube(new THREE.CatmullRomCurve3(curl), () => 0.05, 14, 4),
        matrix: new THREE.Matrix4(),
      });
    }
  }
  return joinColoured(parts);
}

/** A shock of dried corn: stalks leaning in to a tie, dry leaves hanging, about `tall` high. One geometry. */
function cornShock(tall: number): THREE.BufferGeometry {
  const parts: ColouredPart[] = [];
  const stalk = new THREE.Color(0xc8_a2_5a);
  const leaf = new THREE.Color(0xd8_b8_6a);
  const up = new THREE.Vector3(0, 1, 0);
  const tie = new THREE.Vector3(0, tall * 0.6, 0);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const foot = new THREE.Vector3(Math.cos(a) * 1.3, 0, Math.sin(a) * 1.3);
    const head = tie
      .clone()
      .add(
        new THREE.Vector3(
          -Math.cos(a) * 0.5,
          tall * (0.38 + 0.04 * (i % 3)),
          -Math.sin(a) * 0.5,
        ),
      )
      .add(new THREE.Vector3(-Math.cos(a) * 0.2, 0, -Math.sin(a) * 0.2));
    // From the foot in to the tie, then out to the head
    const curve = new THREE.CatmullRomCurve3([
      foot,
      foot
        .clone()
        .lerp(tie, 0.5)
        .add(new THREE.Vector3(0, 0, 0)),
      tie
        .clone()
        .add(new THREE.Vector3(Math.cos(a) * 0.15, 0, Math.sin(a) * 0.15)),
      tie
        .clone()
        .lerp(head, 0.5)
        .add(new THREE.Vector3(Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6)),
      head
        .clone()
        .add(new THREE.Vector3(Math.cos(a) * 1.1, 0, Math.sin(a) * 1.1)),
    ]);
    parts.push({
      colour: stalk,
      geometry: bentTube(curve, (u) => 0.13 - 0.06 * u, 14, 5),
      matrix: new THREE.Matrix4(),
    });
    for (let l = 0; l < 3; l++) {
      const at = curve.getPointAt(0.25 + 0.22 * l);
      const turn = a + (l - 1) * 0.8;
      parts.push({
        colour: leaf,
        geometry: leafBlade({ droop: 1.5, length: 2.6, rise: 0.5, width: 0.4 }),
        matrix: new THREE.Matrix4().compose(
          at,
          new THREE.Quaternion().setFromAxisAngle(up, -turn),
          new THREE.Vector3(1, 1, 1),
        ),
      });
    }
  }
  parts.push({
    colour: new THREE.Color(0x8a_5a_2a),
    geometry: new THREE.TorusGeometry(0.62, 0.1, 6, 16).rotateX(Math.PI / 2),
    matrix: new THREE.Matrix4().makeTranslation(0, tall * 0.6, 0),
  });
  return joinColoured(parts);
}

/** Bats for the air, built only with motion on: a few dark wings circling over the patch. */
function bats(reach: number, height: number, grow: number) {
  const group = new THREE.Group();
  group.userData.keep = true;
  const wing = new THREE.Shape();
  wing.moveTo(0, 0.12);
  wing.quadraticCurveTo(0.5, 0.42, 1.2, 0.3);
  wing.quadraticCurveTo(1.05, 0.05, 1.12, -0.12);
  wing.quadraticCurveTo(0.9, -0.02, 0.8, -0.2);
  wing.quadraticCurveTo(0.6, -0.08, 0.45, -0.22);
  wing.quadraticCurveTo(0.3, -0.05, 0, -0.12);
  wing.closePath();
  const geometry = new THREE.ShapeGeometry(wing, 4).rotateX(-Math.PI / 2);
  const material = new THREE.MeshStandardMaterial({
    color: 0x2a_22_30,
    roughness: 0.8,
    side: THREE.DoubleSide,
  });
  const bodyShape = new THREE.SphereGeometry(0.16, 8, 6).scale(1, 0.8, 1.7);
  const flyers = [0, 1, 2, 3].map((i) => {
    const body = new THREE.Group();
    body.add(new THREE.Mesh(bodyShape, material));
    const wings = [1, -1].map((side) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.scale.set(side * 1.1 * grow, 1, 1.1 * grow);
      mesh.castShadow = true;
      body.add(mesh);
      return { mesh, side };
    });
    group.add(body);
    return { body, i, wings };
  });
  const frame = (time: number) => {
    for (const { body, i, wings } of flyers) {
      const a = time * (0.35 + i * 0.05) + i * 1.6;
      const r = reach * (0.7 + 0.25 * Math.sin(time * 0.4 + i * 1.3));
      body.position.set(
        Math.cos(a) * r,
        height * (0.75 + 0.1 * i) + Math.sin(time * 1.3 + i * 2) * 0.8,
        Math.sin(a) * r,
      );
      // Facing along the circle
      body.rotation.y = -a + Math.PI;
      const beat = 0.6 * Math.sin(time * 11 + i * 1.7);
      for (const { mesh, side } of wings) mesh.rotation.z = side * beat;
    }
  };
  frame(0);
  return { frame, group };
}

function halloweenBody(setting: FestiveSetting) {
  const { back, big, grow, half, motion, sides } = setting;
  const size = sizes(setting);
  const group = new THREE.Group();
  const folding = new THREE.Group();
  group.add(folding);

  // ---- The patch of earth (it fades as the code turns)
  const earthMaterial = new THREE.MeshStandardMaterial({
    depthWrite: false,
    map: earthTexture(),
    polygonOffset: true,
    polygonOffsetFactor: -2,
    roughness: 1,
    transparent: true,
  });
  const earth = new THREE.Mesh(
    new THREE.CircleGeometry(size.patch, 48).rotateX(-Math.PI / 2),
    earthMaterial,
  );
  earth.position.y = 0.02;
  earth.receiveShadow = true;
  group.add(earth);

  // ---- The great pumpkin in the middle
  const pumpkin = new THREE.Mesh(pumpkinGeometry(12), [
    new THREE.MeshStandardMaterial({
      color: 0xf0_7a_14,
      roughness: 0.55,
      vertexColors: true,
    }),
    new THREE.MeshStandardMaterial({
      color: 0x6a_6a_2a,
      roughness: 0.8,
      vertexColors: true,
    }),
  ]);
  pumpkin.scale.set(size.hero, size.hero * 0.95, size.hero);
  pumpkin.rotation.y = 0.6;
  folding.add(shadowed(pumpkin));

  // ---- Vines curling out between the pumpkins
  folding.add(
    shadowed(
      new THREE.Mesh(
        vines(size.patch * 0.95, 7, 3),
        new THREE.MeshStandardMaterial({ roughness: 0.7, vertexColors: true }),
      ),
    ),
  );

  // ---- A hay bale in one side eye
  const bale = new THREE.Mesh(
    roundedBlock(4.6, 2.2, 3, 0.35),
    bodyMaterial(0xff_ff_ff, strawTexture(), 0.95),
  );
  const baleEye = sides[1] as THREE.Vector3;
  bale.scale.set(big ** 0.6, Math.min(grow, 1.3), big ** 0.6);
  bale.position.set(baleEye.x, 0, baleEye.z);
  bale.rotation.y = Math.PI / 4;
  folding.add(shadowed(bale));

  // ---- A black cauldron of green brew in the back eye
  const pot = cauldron();
  pot.scale.setScalar(size.cauldron);
  pot.position.set(back.x, 0, back.z);
  folding.add(pot);

  // ---- A shock of dried corn in the other side eye (it shrinks away)
  const cornEye = sides[0] as THREE.Vector3;
  const corn = new THREE.Group();
  corn.position.set(cornEye.x, 0, cornEye.z);
  // Drawn bigger on a long link, inside the group that shrinks away
  const sheaf = new THREE.Group();
  sheaf.scale.setScalar((big / grow) ** 0.8);
  corn.add(sheaf);
  sheaf.add(
    shadowed(
      new THREE.Mesh(
        cornShock(size.corn),
        new THREE.MeshStandardMaterial({
          roughness: 0.8,
          side: THREE.DoubleSide,
          vertexColors: true,
        }),
      ),
    ),
  );
  group.add(corn);

  // ---- The air: bats and falling leaves (built only with motion on)
  const flock = motion ? bats(size.patch, size.tallest, grow) : null;
  if (flock) group.add(flock.group);
  const effects = motion
    ? [
        createDrift({
          ...airBox(half, size.tallest),
          colours: AUTUMN,
          count: Math.round(14 * big ** 0.75),
          fall: [1.2, 2.2],
          shape: "leaf",
          size: 1 * grow,
          sway: 1.6,
        }),
        risingAir({
          at: new THREE.Vector3(back.x, 1.7 * size.cauldron, back.z),
          colour: 0x9a_f0_6a,
          count: 10,
          height: 3 * grow,
          opacity: 0.5,
          size: 1.2 * grow,
          speed: 0.6,
          width: 1.4 * size.cauldron,
        }),
      ]
    : [];

  return {
    effects,
    frame: (time: number) => flock?.frame(time),
    group,
    tallest: size.tallest,
    turn(k: number, t: number) {
      foldBody(folding, k);
      shrinkAway(corn, k);
      fadeBody(earth, [earthMaterial], t, 0.1, 0.5);
      if (flock) {
        flock.group.visible = t < 0.5;
        flock.group.scale.setScalar(1 - t);
      }
    },
  };
}

const build = festiveScene<HalloweenId, FestiveLook>({
  body: halloweenBody,
  canopy: (setting) => {
    const { patch } = sizes(setting);
    return (cell) => cell.r < patch - 0.3;
  },
  flameColours: [0xff_b0_4a, 0xff_8a_2a],
  ids: HALLOWEEN_IDS,
  looks: LOOKS,
  marks: { kind: (i) => (i % 2 === 0 ? "round" : "dot") },
  pieces(setting, _look, kit) {
    const { back, big, grid, grow, inEye, side, sides, state } = setting;
    const size = sizes(setting);
    const { random } = kit;
    const taken = new Set<number>();
    const free = (cell: Module) => !cell.eye && !taken.has(cell.index);
    const pumpkinMaterials = [
      pieceMaterial(state, { roughness: 0.55, vertexColors: true }),
      fixedPieceMaterial(state, {
        color: 0x6a_6a_2a,
        roughness: 0.8,
        vertexColors: true,
      }),
    ];

    // ---- Pumpkins round the great one: a ring of big ones, smaller further out
    const pumpkins = [];
    const rings = [
      { count: 7, r: 0.42, w: 2.9 },
      { count: 11, r: 0.72, w: 2.0 },
    ];
    for (const [j, ring] of rings.entries()) {
      for (const [i, { at, cell }] of ringHomes(
        grid,
        circlePoints(ring.r * size.patch, ring.count, 0, j * 0.4 + 0.2),
        free,
      ).entries()) {
        taken.add(cell.index);
        const w = ring.w * big ** 0.8 * (0.85 + 0.3 * random());
        const pose = kit.pose(
          cell,
          0,
          w,
          w * (0.8 + 0.25 * random()),
          PUMPKINS[(i + j * 2) % 5] as number,
          {
            jitter: 0,
            tip: 0.1,
          },
        );
        pose.position.set(at.x, 0, at.z);
        pumpkins.push(pose);
      }
    }
    // ---- Small pumpkins on the bale and in the crate
    const baleEye = sides[1] as THREE.Vector3;
    const baleTop = 2.2 * Math.min(grow, 1.3);
    const eyeCells = (eye: THREE.Vector3) =>
      grid.darks.filter((cell) => cell.eye && inEye(cell, eye));
    const onBale = spacedDarks(
      eyeCells(baleEye).filter(
        (cell) => Math.hypot(cell.cx - baleEye.x, cell.cz - baleEye.z) < 1.6,
      ),
      1.6,
      random,
      4,
    );
    for (const cell of onBale.slice(0, 1)) {
      pumpkins.push(
        kit.pose(
          cell,
          baleTop,
          1.7 * big ** 0.6,
          1.5 * big ** 0.6,
          PUMPKINS[0],
          { jitter: 0.1 },
        ),
      );
    }
    const byPot = eyeCells(back).filter(
      (cell) =>
        Math.hypot(cell.cx - back.x, cell.cz - back.z) > 1.25 * size.cauldron,
    );
    for (const [i, cell] of spacedDarks(byPot, 1.5, random, 4).entries()) {
      pumpkins.push(
        kit.pose(
          cell,
          0,
          1.4 * big ** 0.6,
          1.3 * big ** 0.6,
          PUMPKINS[(i + 2) % 5] as number,
          { jitter: 0.15 },
        ),
      );
    }
    kit.solid(pumpkins, pumpkinGeometry(8, 8, 3), pumpkinMaterials);

    // ---- Candles: on the bale, and in twos and threes at the patch's front
    const candles = onBale
      .slice(1)
      .map((cell, i) =>
        kit.pose(
          cell,
          baleTop,
          0.9 * big ** 0.6,
          1.6 * big ** 0.6,
          CANDLES[i % 4] as number,
          { jitter: 0.1, tip: 0 },
        ),
      );
    const eyes = [back, ...sides];
    const floor = grid.darks.filter(
      (cell) =>
        free(cell) &&
        cell.edge < 0.95 &&
        eyes.every((eye) => Math.hypot(cell.cx - eye.x, cell.cz - eye.z) > 5),
    );
    const front = floor.filter(
      (cell) =>
        cell.r > size.patch * 0.85 &&
        cell.cx * side.toward.x + cell.cz * side.toward.z > 0,
    );
    for (const cell of spacedDarks(front, 2.2 * big, random, 7)) {
      taken.add(cell.index);
      const tall = (1.2 + random() * 1.2) * big ** 0.6;
      candles.push(
        kit.pose(
          cell,
          0,
          0.9 * big ** 0.6,
          tall,
          CANDLES[candles.length % 4] as number,
          { jitter: 0.15, tip: 0 },
        ),
      );
    }
    const lit = kit.solid(
      candles,
      candleGeometry(),
      pieceMaterial(state, { roughness: 0.6, vertexColors: true }),
    );
    kit.flamesOn(
      lit,
      new THREE.Vector3(0, 1.04, 0),
      (pose) => 0.42 * pose.scale.x ** 0.6 + 0.1,
    );

    // ---- Broad pumpkin leaves in the patch
    kit.cards(
      lyingCards({
        cells: spacedDarks(
          grid.darks.filter(
            (cell) =>
              free(cell) &&
              cell.r < size.patch - 0.5 &&
              cell.r > size.hero * 0.55,
          ),
          2 * big,
          random,
          Math.round(18 * big),
        ),
        lift: 0.5,
        rand: random,
        size: 2.2 * big,
        tileOf: kit.tileOf,
        tones: [0x4a_8a_2e, 0x3e_7a_26, 0x5a_96_34],
        view: side.toward,
        y: 0.12,
      }),
      foliageMaterial(leafCardAtlas(PUMPKIN_LEAF), state, "card"),
    );
    // ---- Autumn leaves on the paving
    kit.cards(
      lyingCards({
        cells: spacedDarks(
          grid.darks.filter((cell) => free(cell) && cell.r > size.patch + 0.4),
          1.7 * big,
          random,
          Math.round(32 * big),
        ),
        lift: 0.25,
        rand: random,
        size: 1.15 * big,
        tileOf: kit.tileOf,
        tones: AUTUMN,
        view: side.toward,
        y: 0.04,
      }),
      foliageMaterial(leafCardAtlas(LEAF), state, "card"),
    );
  },
});

/** The scene: calm light and one soft shadow, candle flames, bats and leaves in the air, a quick soft turn, seen closer and from higher than the other organic scenes (organic-view.ts). */
export const halloween: SceneDefinition = framedClose(
  {
    id: "halloween",
    limits: { maxW: 1, maxH: 1 },
    angled: ORGANIC_VIEW,
    ...ORGANIC_LIGHT,
    hero: ORGANIC_HERO,
    build,
  },
  // The corn, the hay bale and the cauldron stand out in the eyes: more room keeps the scene at about the village's size
  { ...CLOSE_FRAMING, inner: 1, room: 1.6 },
);
