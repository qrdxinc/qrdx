import * as THREE from "three";
import {
  type FestiveLook,
  type FestiveSetting,
  festiveScene,
  fixedPieceMaterial,
  groupsOf,
  joinColoured,
  lanternPanelTexture,
  metalLanternGeometry,
  swag,
} from "./organic-festive-kit";
import { circlePoints, metalTexture, ringHomes } from "./organic-food-kit";
import {
  airBox,
  createDrift,
  createTwinkle,
  type Module,
  ORGANIC_HERO,
  ORGANIC_LIGHT,
  ORGANIC_VIEW,
} from "./organic-kit";
import { shrinkAway } from "./organic-plants-kit";
import {
  bodyMaterial,
  fadeBody,
  foldBody,
  latheBody,
  pieceMaterial,
  shadowed,
  spacedDarks,
} from "./organic-solids";
import { CLOSE_FRAMING, framedClose } from "./organic-view";
import { paintTexture } from "./parts";
import type { SceneDefinition } from "./types";

/**
 * Eid in the organic look. Seen from straight above it is a plain code:
 * the dark modules under the table in the look's deep colour, the rest a
 * shade apart, the finder eyes their own. At an angle the tiles pale to
 * stone with a patterned rug on them, and a low table with a brass tray
 * top stands on the rug set for the day: a plate of dates, bowls of sheer
 * khurma, a coffee pot and small cups. Tall metal lanterns stand in the
 * side finder eyes and small ones round the rug, their glass glowing,
 * crescents and stars cut in their panels; floor cushions sit at the
 * table, a pot of coffee and cups on a tray in the back eye. With motion
 * on the lanterns glow and flicker softly. As it turns the rug fades, the
 * tall lanterns shrink away, the table and cushions fold into the slab and
 * every date, bowl, cup and small lantern comes down onto its module. No
 * buildings, no figures, no writing.
 */

export const EID_IDS = ["sapphire", "turquoise", "amethyst"] as const;
type EidId = (typeof EID_IDS)[number];

interface EidLook extends FestiveLook {
  /** The rug: its field, border and pattern (CSS) */
  rug: { border: string; field: string; pattern: string };
  /** The lanterns' glass (CSS) */
  glass: string;
}

const LOOKS: Record<EidId, EidLook> = {
  // Deep blue with gold
  sapphire: {
    canopy: [0x16_2c_6e, 0x12_26_62, 0x1a_32_78, 0x10_22_5a],
    ground: [0x1e_22_36, 0x22_26_3c, 0x1a_1e_30, 0x26_2a_42],
    eye: 0x6a_4a_08,
    flecks: [0xf2_c0_3a],
    glass: "#ffb84a",
    rug: { border: "#1e3a8a", field: "#9a1e2a", pattern: "#f2c86a" },
    stone: [0xd6_d0_c4, 0xc8_c2_b6],
  },
  // Turquoise
  turquoise: {
    canopy: [0x0c_4a_50, 0x0a_42_48, 0x0e_52_58, 0x08_3c_42],
    ground: [0x1c_2c_30, 0x20_32_36, 0x18_28_2c, 0x24_36_3a],
    eye: 0x7a_2a_10,
    flecks: [0xf2_c0_3a],
    glass: "#ffc45a",
    rug: { border: "#0e6a70", field: "#f2e6c8", pattern: "#c0402a" },
    stone: [0xd4_d0_c6, 0xc6_c2_b8],
  },
  // Amethyst
  amethyst: {
    canopy: [0x4a_1e_6a, 0x42_1a_60, 0x52_22_74, 0x3c_18_56],
    ground: [0x2a_20_32, 0x30_24_38, 0x26_1c_2e, 0x34_28_3e],
    eye: 0x0e_4a_40,
    flecks: [0xf2_c0_3a],
    glass: "#ffb0d0",
    rug: { border: "#4a1e6a", field: "#e8d8b8", pattern: "#2a7a6a" },
    stone: [0xd8_d0_cc, 0xca_c2_be],
  },
};

const DATES = [0x5a_26_12, 0x6e_32_16, 0x4a_1e_0e] as const;
const KHURMA = 0xf6_e6_c4;
const CUSHIONS = [0xb0_2a_3a, 0x2a_6a_8a] as const;
const GOLD = 0xe8_b8_3a;

/** Sizes every part shares, for a code `half` wide. */
function sizes({ big, grow, half }: FestiveSetting) {
  const tall = 3.6 * big ** 0.75;
  return {
    legs: 1.4 * grow ** 0.6,
    /** The rug's half length (along z) and half width (along x), square to the code */
    rug: { long: 0.74 * half, short: 0.6 * half },
    /** The brass tray top's radius */
    table: 5.4 * big ** 0.85,
    /** The tall lanterns' scale (1.94 tall at 1) */
    tall,
    tallest: 1.94 * tall + 0.6,
    /** The things on the table */
    ware: big ** 0.7,
  };
}

/** The view's two directions on the floor: towards the camera and across it. */
function axes({ side }: FestiveSetting) {
  const toward = new THREE.Vector3(side.toward.x, 0, side.toward.z).normalize();
  return { across: new THREE.Vector3(toward.z, 0, -toward.x), toward };
}

/**
 * The rug, longer than deep: a border of running diamonds between guard
 * stripes, a field of small rosettes and a lobed medallion, fringes at its
 * two ends. Painted 384 by 512 (its length up the picture).
 */
function rugTexture(rug: EidLook["rug"]): THREE.CanvasTexture {
  return paintTexture(384, 512, (context) => {
    context.clearRect(0, 0, 384, 512);
    // The fringes at the two ends
    context.strokeStyle = "#efe4cc";
    context.lineWidth = 3;
    for (let x = 12; x < 372; x += 8) {
      for (const [y0, y1] of [
        [0, 22],
        [490, 512],
      ] as const) {
        context.beginPath();
        context.moveTo(x, y0);
        context.lineTo(x + (y0 === 0 ? -1 : 1), y1);
        context.stroke();
      }
    }
    context.fillStyle = rug.border;
    context.fillRect(8, 20, 368, 472);
    // Guard stripes and the running diamonds
    context.strokeStyle = rug.pattern;
    context.lineWidth = 3;
    context.strokeRect(16, 28, 352, 456);
    context.strokeRect(46, 58, 292, 396);
    context.fillStyle = rug.pattern;
    const diamond = (x: number, y: number, r: number) => {
      context.beginPath();
      context.moveTo(x, y - r);
      context.lineTo(x + r, y);
      context.lineTo(x, y + r);
      context.lineTo(x - r, y);
      context.fill();
    };
    for (let x = 31; x <= 353; x += 23) {
      diamond(x, 43, 8);
      diamond(x, 469, 8);
    }
    for (let y = 66; y <= 446; y += 23) {
      diamond(31, y, 8);
      diamond(353, y, 8);
    }
    // The field with small rosettes in a lattice
    context.fillStyle = rug.field;
    context.fillRect(50, 62, 284, 388);
    context.fillStyle = rug.pattern;
    for (let row = 0; row < 9; row++) {
      for (let col = 0; col < 7; col++) {
        const x = 66 + col * 42 + (row % 2) * 21;
        const y = 80 + row * 44;
        if (x > 322) continue;
        context.globalAlpha = 0.55;
        diamond(x, y, 6);
        context.globalAlpha = 1;
      }
    }
    // The medallion: a lobed round with a star of eight points in it
    context.save();
    context.translate(192, 256);
    context.fillStyle = rug.border;
    context.beginPath();
    for (let k = 0; k <= 96; k++) {
      const a = (k / 96) * Math.PI * 2;
      const r = 92 + 10 * Math.cos(a * 12);
      context.lineTo(Math.cos(a) * r, Math.sin(a) * r * 1.25);
    }
    context.fill();
    context.fillStyle = rug.pattern;
    for (const turn of [0, Math.PI / 4]) {
      context.save();
      context.rotate(turn);
      context.fillRect(-46, -46, 92, 92);
      context.restore();
    }
    context.fillStyle = rug.field;
    context.beginPath();
    context.arc(0, 0, 30, 0, Math.PI * 2);
    context.fill();
    context.restore();
    // Corner pieces
    context.fillStyle = rug.border;
    for (const [x, y, sx, sy] of [
      [50, 62, 1, 1],
      [334, 62, -1, 1],
      [50, 450, 1, -1],
      [334, 450, -1, -1],
    ] as const) {
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x + sx * 70, y);
      context.lineTo(x, y + sy * 70);
      context.fill();
    }
  });
}

/** A date: a glossy wrinkled oval, about 1 long, lying on y = 0. */
function dateGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.SphereGeometry(0.5, 10, 6);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const wrinkle = 1 + 0.05 * Math.sin(x * 22 + z * 9);
    position.setXYZ(i, x, (y * 0.42 + 0.21) * wrinkle, z * 0.45 * wrinkle);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A small bowl of sheer khurma, 1 across: the bowl (group 0, fixed) and the milk (group 1, its tone) with vermicelli and nuts on it (group 2). */
function khurmaGeometry(): THREE.BufferGeometry {
  const bowl = latheBody(
    [
      [0, 0],
      [0.26, 0],
      [0.3, 0.05],
      [0.46, 0.3],
      [0.5, 0.42],
      [0.47, 0.43],
      [0.42, 0.32],
      [0, 0.26],
    ],
    18,
  );
  const milk = new THREE.CircleGeometry(0.44, 18)
    .rotateX(-Math.PI / 2)
    .translate(0, 0.37, 0);
  const nuts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 7; k++) {
    const a = k * 2.3;
    const r = 0.08 + 0.26 * ((k * 0.37) % 1);
    nuts.push(
      new THREE.BoxGeometry(0.16, 0.05, 0.06)
        .rotateY(a * 1.7)
        .translate(Math.cos(a) * r, 0.39, Math.sin(a) * r),
    );
  }
  return groupsOf([bowl, milk, mergeAll(nuts)]);
}

/** Geometries joined as one (positions and normals only). */
function mergeAll(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const joined = groupsOf(parts);
  joined.clearGroups();
  return joined;
}

/** A small cup, 1 across. */
function cupGeometry(): THREE.BufferGeometry {
  return latheBody(
    [
      [0, 0],
      [0.3, 0],
      [0.34, 0.08],
      [0.5, 0.7],
      [0.46, 0.72],
      [0.3, 0.2],
      [0, 0.18],
    ],
    14,
  );
}

/** A small round sweet dusted with sugar, about 1 across, a domed top on y = 0. */
function sweetGeometry(): THREE.BufferGeometry {
  const geometry = latheBody(
    [
      [0, 0],
      [0.46, 0],
      [0.5, 0.12],
      [0.42, 0.34],
      [0.22, 0.46],
      [0, 0.5],
    ],
    14,
  );
  const position = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const ridge = 1 + 0.06 * Math.cos(Math.atan2(z, x) * 8);
    position.setX(i, x * ridge);
    position.setZ(i, z * ridge);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A plump floor cushion about 3 across: square with soft round corners, a gold tassel at each. */
function cushionGeometry(colour: number): THREE.BufferGeometry {
  const pillow = new THREE.SphereGeometry(1, 20, 12);
  const position = pillow.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const sx = Math.sign(x) * Math.abs(x) ** 0.35;
    const sz = Math.sign(z) * Math.abs(z) ** 0.35;
    const sy = y * 0.36 * (1 - 0.35 * sx * sx * sz * sz);
    position.setXYZ(i, sx * 1.5, sy + 0.36, sz * 1.5);
  }
  pillow.computeVertexNormals();
  const tassel = new THREE.SphereGeometry(0.16, 6, 4);
  return joinColoured([
    {
      colour: new THREE.Color(colour),
      geometry: pillow,
      matrix: new THREE.Matrix4(),
    },
    ...[
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ].map(([x, z]) => ({
      colour: new THREE.Color(GOLD),
      geometry: tassel,
      matrix: new THREE.Matrix4().makeTranslation(
        (x as number) * 1.48,
        0.36,
        (z as number) * 1.48,
      ),
    })),
  ]);
}

/** A five-pointed star light about 1 across, upright in the xy plane, a little thick. */
function starLightGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let k = 0; k < 10; k++) {
    const a = Math.PI / 2 + (k / 10) * Math.PI * 2;
    const r = k % 2 === 0 ? 0.5 : 0.22;
    if (k === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    bevelEnabled: true,
    bevelSegments: 1,
    bevelSize: 0.04,
    bevelThickness: 0.04,
    depth: 0.1,
  });
  geometry.translate(0, 0, -0.05);
  return geometry;
}

/** A coffee pot with a long beak and a tall lid, about 2.6 tall at scale 1. */
function coffeePot(metal: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    latheBody(
      [
        [0, 0],
        [0.7, 0],
        [0.78, 0.15],
        [0.82, 0.6],
        [0.6, 1.1],
        [0.42, 1.35],
        [0.5, 1.5],
        [0.54, 1.62],
        [0.36, 1.8],
        [0.3, 2.1],
        [0.12, 2.35],
        [0.16, 2.45],
        [0, 2.6],
      ],
      24,
    ),
    metal,
  );
  const beak = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.6, 0.7, 0),
        new THREE.Vector3(1.0, 1.2, 0),
        new THREE.Vector3(1.15, 1.9, 0),
        new THREE.Vector3(1.45, 2.15, 0),
      ]),
      10,
      0.1,
      6,
    ),
    metal,
  );
  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.06, 6, 12, Math.PI),
    metal,
  );
  handle.rotation.z = Math.PI / 2;
  handle.position.set(-0.62, 1.1, 0);
  group.add(body, beak, handle);
  return shadowed(group);
}

function eidBody(setting: FestiveSetting) {
  const { back, big, grow, half, motion, sides } = setting;
  const size = sizes(setting);
  const { across, toward } = axes(setting);
  const group = new THREE.Group();
  const folding = new THREE.Group();
  group.add(folding);

  // ---- The rug, square to the code (it fades as the code turns)
  const rugMaterial = new THREE.MeshStandardMaterial({
    alphaTest: 0.05,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    roughness: 0.95,
    transparent: true,
  });
  const rug = new THREE.Mesh(
    new THREE.PlaneGeometry(2 * size.rug.short, 2 * size.rug.long).rotateX(
      -Math.PI / 2,
    ),
    rugMaterial,
  );
  rug.position.y = 0.02;
  rug.receiveShadow = true;
  group.add(rug);

  // ---- The low table: a wooden stand, a brass tray top
  const brass = bodyMaterial(
    0xff_ff_ff,
    metalTexture("#c8983e", "#f2d488", "#7a5418"),
    0.32,
  );
  brass.metalness = 0.6;
  const top = new THREE.Mesh(
    latheBody(
      [
        [0, size.legs - 0.12],
        [size.table, size.legs - 0.12],
        [size.table + 0.1, size.legs + 0.12],
        [size.table - 0.1, size.legs + 0.1],
        [size.table - 0.25, size.legs],
        [0, size.legs],
      ],
      64,
    ),
    brass,
  );
  const wood = new THREE.MeshStandardMaterial({
    color: 0x5a_32_1a,
    roughness: 0.7,
  });
  folding.add(shadowed(top));
  // Six turned legs, one mesh
  const legs = mergeAll(
    Array.from({ length: 6 }, (_, l) => {
      const a = (l / 6) * Math.PI * 2;
      return latheBody(
        [
          [0, 0],
          [0.24, 0],
          [0.16, 0.3],
          [0.2, size.legs - 0.3],
          [0.26, size.legs - 0.12],
          [0, size.legs - 0.1],
        ],
        8,
      ).translate(
        Math.cos(a) * size.table * 0.78,
        0,
        Math.sin(a) * size.table * 0.78,
      );
    }),
  );
  folding.add(shadowed(new THREE.Mesh(legs, wood)));
  // A plate for the dates at the tray's front, one for sweets at its side
  const plateShape = latheBody(
    [
      [0, 0],
      [1.4, 0],
      [1.9, 0.18],
      [2.0, 0.26],
      [1.86, 0.26],
      [1.4, 0.12],
      [0, 0.1],
    ],
    32,
  );
  const china = new THREE.MeshStandardMaterial({
    color: 0xf4_f0_e6,
    roughness: 0.35,
  });
  for (const at of [datesAt(setting), sweetsAt(setting)]) {
    const plate = new THREE.Mesh(plateShape, china);
    plate.scale.setScalar(size.ware);
    plate.position.set(at.x, size.legs, at.z);
    folding.add(shadowed(plate));
  }
  // A coffee pot at the tray's back
  const pot = coffeePot(brass);
  pot.scale.setScalar(1.2 * big ** 0.6);
  const potAt = toward.clone().multiplyScalar(-size.table * 0.5);
  pot.position.set(potAt.x, size.legs, potAt.z);
  pot.rotation.y = Math.atan2(toward.z, -toward.x) + Math.PI;
  folding.add(pot);

  // ---- Floor cushions at the table's sides
  for (const [i, turn] of [-1, 1].entries()) {
    const a = Math.atan2(toward.z, toward.x) + turn * 0.85;
    const one = new THREE.Mesh(
      cushionGeometry(CUSHIONS[i] as number),
      new THREE.MeshStandardMaterial({ roughness: 0.8, vertexColors: true }),
    );
    one.scale.set(1.25 * big ** 0.6, 1.2 * grow ** 0.5, 1.25 * big ** 0.6);
    one.rotation.y = -a + Math.PI / 4;
    const out = size.table + 2.9 * big ** 0.6;
    one.position.set(Math.cos(a) * out, 0, Math.sin(a) * out);
    folding.add(shadowed(one));
  }

  // ---- A tray in the back eye (the cups on it are pieces)
  const tray = new THREE.Mesh(
    latheBody(
      [
        [0, 0],
        [2.6, 0],
        [2.8, 0.2],
        [2.65, 0.22],
        [0, 0.1],
      ],
      36,
    ),
    brass,
  );
  tray.position.set(back.x, 0, back.z);
  folding.add(shadowed(tray));

  // ---- Tall metal lanterns in the side eyes, each with two smaller ones
  // at its foot, glowing (they shrink away into their eyes)
  const lanternShape = metalLanternGeometry(6);
  const metal = new THREE.MeshStandardMaterial({
    color: 0xb8_8a_3a,
    metalness: 0.65,
    roughness: 0.32,
  });
  const panel = new THREE.MeshStandardMaterial({
    emissive: 0xff_ff_ff,
    emissiveIntensity: 0.55,
    roughness: 0.4,
    side: THREE.DoubleSide,
  });
  const starPanel = panel.clone();
  const clusters: THREE.Group[] = [];
  const glows: THREE.Vector3[] = [];
  const tops: THREE.Vector3[] = [];
  for (const [i, eye] of sides.entries()) {
    const one = new THREE.Group();
    one.position.set(eye.x, 0, eye.z);
    const main = new THREE.Mesh(lanternShape, [metal, panel]);
    main.scale.setScalar(size.tall);
    main.rotation.y = 0.3;
    one.add(shadowed(main));
    glows.push(new THREE.Vector3(eye.x, 0.78 * size.tall, eye.z));
    tops.push(new THREE.Vector3(eye.x, 1.94 * size.tall + 0.1, eye.z));
    // Two smaller ones in front of it, to the side away from the middle
    const outward = new THREE.Vector3(eye.x, 0, eye.z).normalize();
    for (const [k, f] of [0.55, 0.4].entries()) {
      const at = toward
        .clone()
        .multiplyScalar(0.5 * size.tall + 0.6)
        .addScaledVector(outward, (k === 0 ? 0.2 : 0.75) * size.tall)
        .addScaledVector(
          across,
          (i === 0 ? 1 : -1) * (k === 0 ? 0.35 : -0.2) * size.tall,
        );
      const small = new THREE.Mesh(lanternShape, [metal, starPanel]);
      small.scale.setScalar(f * size.tall);
      small.position.copy(at);
      small.rotation.y = k * 0.7;
      one.add(shadowed(small));
      glows.push(
        new THREE.Vector3(eye.x + at.x, 0.78 * f * size.tall, eye.z + at.z),
      );
    }
    clusters.push(one);
    group.add(one);
  }

  // ---- A cord between the tall lanterns' tops, small lanterns and star
  // lights hanging from it behind the table
  const living = new THREE.Group();
  const middle = new THREE.Vector3(back.x, 0, back.z)
    .multiplyScalar(0.4)
    .setY(Math.min(tops[0]?.y ?? 6, tops[1]?.y ?? 6) - 0.3);
  const halves = [
    swag(tops[0] as THREE.Vector3, middle, 0.6),
    swag(middle, tops[1] as THREE.Vector3, 0.6),
  ];
  const cord = new THREE.MeshStandardMaterial({
    color: 0x5a_3c_14,
    roughness: 0.6,
  });
  // The cord and every short string off it, one mesh
  const cords: THREE.BufferGeometry[] = halves.map(
    (curve) => new THREE.TubeGeometry(curve, 24, 0.05, 4),
  );
  const hangs: THREE.Vector3[] = [];
  const perHalf = Math.max(3, Math.round(3 * big ** 0.5));
  for (const curve of halves) {
    for (let k = 1; k <= perHalf; k++) {
      hangs.push(curve.getPointAt(k / (perHalf + 1)));
    }
  }
  hangs.push(middle.clone());
  const hanging = 0.9 * big ** 0.4;
  const stars = hangs.filter((_, i) => i % 2 === 1);
  const smalls = hangs.filter((_, i) => i % 2 === 0);
  const starMaterial = new THREE.MeshStandardMaterial({
    color: 0xff_d0_60,
    emissive: 0xff_b8_3a,
    emissiveIntensity: 0.6,
    metalness: 0.3,
    roughness: 0.35,
  });
  const starMesh = new THREE.InstancedMesh(
    starLightGeometry(),
    starMaterial,
    stars.length,
  );
  const smallMesh = new THREE.InstancedMesh(
    lanternShape,
    [metal, starPanel],
    smalls.length,
  );
  const starDrop = (i: number) => 0.8 + (i % 2) * 0.7;
  const smallDrop = (i: number) => 0.4 + 1.94 * hanging + (i % 2) * 0.6;
  const facing = Math.atan2(toward.x, toward.z);
  const matrix = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const place = (time: number) => {
    for (const [i, at] of stars.entries()) {
      e.set(
        0,
        facing + 0.25 * Math.sin(time * 0.9 + i),
        0.08 * Math.sin(time * 1.3 + i),
      );
      q.setFromEuler(e);
      matrix.compose(
        at.clone().add(new THREE.Vector3(0, -starDrop(i), 0)),
        q,
        new THREE.Vector3(1, 1, 1).multiplyScalar(1.1 * hanging),
      );
      starMesh.setMatrixAt(i, matrix);
    }
    starMesh.instanceMatrix.needsUpdate = true;
    for (const [i, at] of smalls.entries()) {
      e.set(
        0.05 * Math.sin(time * 1.2 + i),
        i * 0.8,
        0.05 * Math.sin(time * 1.0 + i * 2),
      );
      q.setFromEuler(e);
      matrix.compose(
        at.clone().add(new THREE.Vector3(0, -smallDrop(i), 0)),
        q,
        new THREE.Vector3(1, 1, 1).multiplyScalar(hanging),
      );
      smallMesh.setMatrixAt(i, matrix);
    }
    smallMesh.instanceMatrix.needsUpdate = true;
  };
  place(0);
  living.add(shadowed(starMesh), shadowed(smallMesh));
  const string = (at: THREE.Vector3, length: number) =>
    new THREE.CylinderGeometry(0.025, 0.025, length, 4).translate(
      at.x,
      at.y - length / 2,
      at.z,
    );
  for (const [i, at] of stars.entries()) {
    cords.push(string(at, starDrop(i) - 0.5 * 1.1 * hanging));
  }
  for (const [i, at] of smalls.entries()) {
    cords.push(string(at, smallDrop(i) - 1.94 * hanging));
  }
  living.add(new THREE.Mesh(mergeAll(cords), cord));
  group.add(living);

  // ---- The glow and warm motes in the air (built only with motion on)
  const effects = motion
    ? [
        createTwinkle(glows, [0xff_c0_5a, 0xff_a8_4a], 1.3 * size.tall, "soft"),
        createTwinkle(
          [
            ...stars.map((at, i) =>
              at.clone().add(new THREE.Vector3(0, -starDrop(i), 0)),
            ),
            ...smalls.map((at, i) =>
              at
                .clone()
                .add(new THREE.Vector3(0, -smallDrop(i) + 0.78 * hanging, 0)),
            ),
          ],
          [0xff_d0_6a, 0xff_b8_4a],
          1.8 * hanging,
          "soft",
        ),
        createDrift({
          ...airBox(half, size.tallest),
          blink: 1,
          colours: [0xff_d0_6a, 0xff_e8_a0],
          count: Math.round(16 * big ** 0.75),
          fall: [-0.35, -0.15],
          opacity: 0.8,
          shape: "glow",
          size: 0.7 * grow,
          spin: 0,
          sway: 0.8,
        }),
      ]
    : [];

  return {
    effects,
    frame: (time: number) => place(time),
    group,
    paint(id: EidId) {
      const look = LOOKS[id];
      rugMaterial.map?.dispose();
      rugMaterial.map = rugTexture(look.rug);
      rugMaterial.needsUpdate = true;
      panel.map?.dispose();
      panel.map = lanternPanelTexture(look.glass, "#5a3c14", "crescent");
      panel.emissiveMap = panel.map;
      panel.needsUpdate = true;
      starPanel.map?.dispose();
      starPanel.map = lanternPanelTexture(look.glass, "#5a3c14", "star");
      starPanel.emissiveMap = starPanel.map;
      starPanel.needsUpdate = true;
    },
    tallest: size.tallest,
    turn(k: number, t: number) {
      foldBody(folding, k);
      for (const one of clusters) shrinkAway(one, k);
      shrinkAway(living, k, 0.4);
      fadeBody(rug, [rugMaterial], t, 0.1, 0.5);
    },
  };
}

/** Where the dates' plate stands: at the tray's front. */
function datesAt(setting: FestiveSetting) {
  return axes(setting).toward.multiplyScalar(sizes(setting).table * 0.4);
}

/** Where the sweets' plate stands: at the tray's side, a little to the back. */
function sweetsAt(setting: FestiveSetting) {
  const { across, toward } = axes(setting);
  const { table } = sizes(setting);
  return across
    .multiplyScalar(0.52 * table)
    .addScaledVector(toward, -0.18 * table);
}

const build = festiveScene<EidId, EidLook>({
  body: eidBody,
  canopy: (setting) => {
    const { table } = sizes(setting);
    return (cell) => cell.r < table + 0.3;
  },
  ids: EID_IDS,
  looks: LOOKS,
  marks: { kind: (i) => (i % 2 === 0 ? "round" : "dot") },
  pieces(setting, look, kit) {
    const { back, big, grid, inEye, sides, state } = setting;
    const size = sizes(setting);
    const { across, toward } = axes(setting);
    const { random } = kit;
    const taken = new Set<number>();
    const free = (cell: Module) => !cell.eye && !taken.has(cell.index);
    const scale = size.ware;
    const onTray = (
      points: THREE.Vector3[],
      width: number,
      tone: (i: number) => number,
      lift = 0,
    ) =>
      ringHomes(grid, points, free).map(({ at, cell }, i) => {
        taken.add(cell.index);
        const y = size.legs + lift;
        const pose = kit.pose(cell, y, width, width, tone(i), {
          jitter: 0,
          tip: 0.05,
        });
        pose.position.set(at.x, y, at.z);
        pose.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 1.1);
        return pose;
      });

    // ---- Dates on their plate, sweets on theirs
    const dates = datesAt(setting);
    const sweets = sweetsAt(setting);
    kit.solid(
      onTray(
        [
          dates.clone(),
          ...circlePoints(0.95 * scale, 6, 0, 0.2, dates.x, dates.z),
        ],
        1.05 * scale,
        (i) => DATES[i % 3] as number,
        0.12 * scale,
      ),
      dateGeometry(),
      pieceMaterial(state, { roughness: 0.25 }),
    );
    kit.solid(
      onTray(
        [
          sweets.clone(),
          ...circlePoints(0.85 * scale, 5, 0, 0.4, sweets.x, sweets.z),
        ],
        0.95 * scale,
        () => 0xf2_e6_d0,
        0.12 * scale,
      ),
      sweetGeometry(),
      pieceMaterial(state, { roughness: 0.8 }),
    );

    // ---- Bowls of sheer khurma round the tray
    const at = (a: number, t: number) =>
      across
        .clone()
        .multiplyScalar(a * size.table)
        .addScaledVector(toward, t * size.table);
    kit.solid(
      onTray(
        [at(-0.55, 0.12), at(-0.4, -0.36), at(0.48, 0.3)],
        1.7 * scale,
        () => KHURMA,
      ),
      khurmaGeometry(),
      [
        fixedPieceMaterial(state, { color: 0xf6_f2_ea, roughness: 0.3 }),
        pieceMaterial(state, { roughness: 0.4 }),
        fixedPieceMaterial(state, { color: 0xc8_8a_3a, roughness: 0.6 }),
      ],
    );

    // ---- Small cups on the back eye's tray
    const trayCells = grid.darks.filter(
      (cell) => cell.eye && inEye(cell, back),
    );
    const cups = spacedDarks(trayCells, 1.5, random, 4).map((cell) =>
      kit.pose(cell, 0.12, 1.1 * big ** 0.6, 1.1 * big ** 0.6, 0xf2_ec_e0, {
        jitter: 0.1,
        tip: 0,
      }),
    );
    kit.solid(cups, cupGeometry(), pieceMaterial(state, { roughness: 0.3 }));

    // ---- Small lanterns round the rug, glowing
    const eyes = [back, ...sides];
    const count = Math.max(8, Math.round(9 * big ** 0.6));
    const ring = Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2 + 0.2;
      return new THREE.Vector3(
        Math.cos(a) * (size.rug.short + 1.4),
        0,
        Math.sin(a) * (size.rug.long + 1.4),
      );
    });
    const small = ringHomes(
      grid,
      ring,
      (cell) =>
        free(cell) &&
        cell.edge < 0.95 &&
        eyes.every((eye) => Math.hypot(cell.cx - eye.x, cell.cz - eye.z) > 5.5),
    ).map(({ at: point, cell }) => {
      taken.add(cell.index);
      const pose = kit.pose(
        cell,
        0,
        1.5 * big ** 0.75,
        1.5 * big ** 0.75,
        0xff_ff_ff,
        {
          jitter: 0,
          tip: 0,
        },
      );
      pose.position.set(point.x, 0, point.z);
      return pose;
    });
    const glassMap = lanternPanelTexture(look.glass, "#5a3c14", "star");
    const smallGlass = pieceMaterial(
      state,
      { map: glassMap, side: THREE.DoubleSide },
      0.6,
    );
    kit.solid(small, metalLanternGeometry(6), [
      fixedPieceMaterial(state, {
        color: 0xb8_8a_3a,
        metalness: 0.6,
        roughness: 0.32,
      }),
      smallGlass,
    ]);
    if (setting.motion) {
      kit.effect(
        createTwinkle(
          small.map((pose) => pose.position.clone().setY(0.78 * pose.scale.y)),
          [0xff_c0_5a],
          2.2 * big ** 0.75,
          "soft",
        ),
      );
    }

    // ---- A few dates on the rug by the table
    const floor = grid.darks.filter(
      (cell) =>
        free(cell) &&
        cell.r > size.table + 1.2 &&
        eyes.every((eye) => Math.hypot(cell.cx - eye.x, cell.cz - eye.z) > 5.5),
    );
    kit.solid(
      spacedDarks(floor, 3 * big, random, Math.round(6 * big)).map((cell, i) =>
        kit.pose(cell, 0, 1.1 * big, 1.1 * big, DATES[i % 3] as number, {
          tip: 0.05,
        }),
      ),
      dateGeometry(),
      pieceMaterial(state, { roughness: 0.25 }),
    );
  },
});

/** The scene: calm light and one soft shadow, glowing lanterns, a quick soft turn, seen closer and from higher than the other organic scenes (organic-view.ts). */
export const eid: SceneDefinition = framedClose(
  {
    id: "eid",
    limits: { maxW: 1, maxH: 1 },
    angled: ORGANIC_VIEW,
    ...ORGANIC_LIGHT,
    hero: ORGANIC_HERO,
    build,
  },
  CLOSE_FRAMING,
);
