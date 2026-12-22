import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  bodyWick,
  type ColouredPart,
  DIYA_WICK,
  diyaGeometry,
  type FestiveLook,
  type FestiveSetting,
  festiveScene,
  fixedPieceMaterial,
  garland,
  groupsOf,
  joinColoured,
  leafBlade,
  marigoldHead,
  swag,
  type Wick,
} from "./organic-festive-kit";
import { circlePoints, metalTexture, ringHomes } from "./organic-food-kit";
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
import { shrinkAway } from "./organic-plants-kit";
import {
  bodyMaterial,
  fadeBody,
  foldBody,
  latheBody,
  lyingCards,
  pieceMaterial,
  shadowed,
  spacedDarks,
} from "./organic-solids";
import { CLOSE_FRAMING, framedClose } from "./organic-view";
import { paintTexture } from "./parts";
import type { SceneDefinition } from "./types";

/**
 * A wedding in the organic look. Seen from straight above it is a plain
 * code: the dark modules under the canopy in the look's deep colour, the
 * rest a shade apart, the finder eyes their own. At an angle the tiles
 * pale to stone with a carpet on them, and a mandap stands there: a cloth
 * tent on four brass posts wound with marigolds, marigold strings down its
 * ridges, a scalloped band hung with mango leaves round its edge, swags of
 * marigold and jasmine along its sides with strings of them hanging down
 * and a young banana plant tied to each post; two cushioned seats under it
 * and a brass plate with two garlands in front of them. A tall brass lamp burns in one side finder eye, gift
 * boxes stand in the other, a brass platter heaped with marigolds sits in
 * the back one; small brass lamps ring the mandap and rose petals and
 * loose marigolds lie about. With motion on the flames flicker and rose
 * petals drift down. As it turns the carpet fades, the mandap and the lamp
 * shrink away, the seats fold into the slab and every petal, flower, lamp
 * and box comes down onto its module. No people, no writing.
 */

export const WEDDING_IDS = ["rose", "marigold", "ivory"] as const;
type WeddingId = (typeof WEDDING_IDS)[number];

interface WeddingLook extends FestiveLook {
  /** The canopy's cloth */
  cloth: number;
  /** The scalloped band hanging round the cloth's edge */
  valance: number;
  /** The carpet: its field, border and pattern (CSS) */
  carpet: { border: string; field: string; pattern: string };
}

const LOOKS: Record<WeddingId, WeddingLook> = {
  // Rose and gold
  rose: {
    canopy: [0x7a_14_34, 0x6e_10_2e, 0x84_18_3a, 0x66_0e_2a],
    carpet: { border: "#e8b84a", field: "#a81c3c", pattern: "#f6d27a" },
    cloth: 0xd0_2a_5a,
    valance: 0xf0_c0_4a,
    eye: 0x6a_4a_08,
    flecks: [0xff_de_72],
    ground: [0x3a_1e_24, 0x42_22_2a, 0x34_1a_20, 0x4a_26_2e],
    stone: [0xd8_cc_c4, 0xca_bc_b4],
  },
  // Marigold saffron
  marigold: {
    canopy: [0x7a_3a_08, 0x6e_34_06, 0x84_40_0a, 0x66_30_06],
    carpet: { border: "#f2c24a", field: "#c8501a", pattern: "#ffe08a" },
    cloth: 0xf2_8a_1c,
    valance: 0xb8_1a_3a,
    eye: 0x7a_10_30,
    flecks: [0xf0_8a_1c],
    ground: [0x3a_24_16, 0x42_28_18, 0x34_20_14, 0x48_2c_1a],
    stone: [0xda_d0_bc, 0xcc_c0_aa],
  },
  // Ivory and gold
  ivory: {
    canopy: [0x6a_50_14, 0x60_48_10, 0x74_58_18, 0x58_42_0e],
    carpet: { border: "#c8983e", field: "#f0e4c8", pattern: "#b02a40" },
    cloth: 0xf6_ee_dc,
    valance: 0xd8_a8_3a,
    eye: 0x7a_10_30,
    flecks: [0xe8_c8_70],
    ground: [0x36_2c_1e, 0x3c_32_22, 0x30_28_1a, 0x42_36_26],
    stone: [0xd8_d2_c6, 0xca_c4_b8],
  },
};

const MARIGOLDS = [0xff_9a_12, 0xff_c2_1e, 0xf6_7a_0e] as const;
const ROSES = [0xd8_1e_3a, 0xe8_3a_5a, 0xb0_14_2e] as const;
const GIFTS = [0xe8_4a_7a, 0x2a_9a_8a, 0xe8_b8_3a, 0xf6_ee_dc] as const;
const BRASS = 0xd8_a8_3a;
const LEAVES = [0x3a_8a_2a, 0x2e_7a_24, 0x4c_9c_32] as const;
/** A rose petal card, tinted by its tone */
const PETAL: LeafPaint = { heart: "#ffd6de", shape: "oval", tip: "#fff0f2" };

/** Sizes every part shares, for a code `half` wide. */
function sizes({ big, grow, half }: FestiveSetting) {
  const posts = 8.5 * big ** 0.6;
  return {
    /** How much bigger the side props (lamp, gifts) draw on long links */
    spread: (big / grow) ** 0.8,
    /** The carpet's half width, square to the code */
    carpet: 0.62 * half,
    /** The tall lamp's height */
    lamp: 4.4 * grow ** 0.6,
    /** Where the posts stand from the middle, along both axes */
    mandap: 5.4 * big ** 0.85,
    /** The posts' height */
    posts,
    /** How high the cloth's peak rises over the posts */
    rise: 3.2 * big ** 0.5,
    /** The seats' scale */
    seat: 1.15 * big ** 0.6,
    tallest: posts + 3.2 * big ** 0.5 + 0.7,
  };
}

/** The carpet: a field with small flowers in a lattice, a border, a round medallion of petals in the middle. */
function carpetTexture(carpet: WeddingLook["carpet"]): THREE.CanvasTexture {
  return paintTexture(512, 512, (context) => {
    context.fillStyle = carpet.border;
    context.fillRect(0, 0, 512, 512);
    context.fillStyle = carpet.field;
    context.fillRect(26, 26, 460, 460);
    context.strokeStyle = carpet.pattern;
    context.lineWidth = 4;
    context.strokeRect(40, 40, 432, 432);
    context.fillStyle = carpet.pattern;
    const flower = (x: number, y: number, r: number) => {
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        context.beginPath();
        context.arc(
          x + Math.cos(a) * r,
          y + Math.sin(a) * r,
          r * 0.7,
          0,
          Math.PI * 2,
        );
        context.fill();
      }
    };
    context.globalAlpha = 0.5;
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        flower(76 + col * 52 + (row % 2) * 26, 76 + row * 52, 5);
      }
    }
    context.globalAlpha = 1;
    context.translate(256, 256);
    for (let k = 0; k < 16; k++) {
      context.save();
      context.rotate((k / 16) * Math.PI * 2);
      context.beginPath();
      context.ellipse(0, -92, 18, 44, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    context.fillStyle = carpet.border;
    context.beginPath();
    context.arc(0, 0, 52, 0, Math.PI * 2);
    context.fill();
  });
}

/** A round cushioned seat about 2.2 across and 0.9 tall, a gold band at its foot. */
function seatGeometry(): THREE.BufferGeometry {
  return joinColoured([
    {
      colour: new THREE.Color(0x9a_14_2a),
      geometry: latheBody(
        [
          [0, 0],
          [0.92, 0],
          [1.06, 0.16],
          [1.1, 0.5],
          [1.0, 0.76],
          [0.6, 0.88],
          [0, 0.9],
        ],
        28,
      ),
      matrix: new THREE.Matrix4(),
    },
    {
      colour: new THREE.Color(BRASS),
      geometry: new THREE.TorusGeometry(1.0, 0.07, 5, 28).rotateX(Math.PI / 2),
      matrix: new THREE.Matrix4().makeTranslation(0, 0.14, 0),
    },
    {
      colour: new THREE.Color(BRASS),
      geometry: new THREE.TorusGeometry(1.06, 0.05, 5, 28).rotateX(Math.PI / 2),
      matrix: new THREE.Matrix4().makeTranslation(0, 0.62, 0),
    },
  ]);
}

/** A tall brass lamp `tall` high: a stepped foot, a turned stem and a wide bowl with five wicks on its rim. */
function lampGeometry(tall: number): THREE.BufferGeometry {
  const s = tall / 4.2;
  return latheBody(
    (
      [
        [0, 0],
        [1.0, 0],
        [1.05, 0.15],
        [0.7, 0.35],
        [0.3, 0.6],
        [0.2, 1.4],
        [0.36, 1.6],
        [0.2, 1.8],
        [0.16, 3.3],
        [0.32, 3.5],
        [0.16, 3.7],
        [0.85, 3.95],
        [1.0, 4.15],
        [0.9, 4.2],
        [0, 4.0],
      ] as const
    ).map(([r, y]) => [r * s, y * s] as [number, number]),
    20,
  );
}

/** A wrapped gift box about 1 across and 0.8 tall: the box (group 0, its tone) and a gold ribbon round it with a bow (group 1). */
function giftGeometry(): THREE.BufferGeometry {
  const box = new RoundedBoxGeometry(1, 0.8, 1, 1, 0.06).translate(0, 0.4, 0);
  const ribbon = groupsOf([
    new THREE.BoxGeometry(1.02, 0.81, 0.16).translate(0, 0.4, 0),
    new THREE.BoxGeometry(0.16, 0.81, 1.02).translate(0, 0.4, 0),
    new THREE.TorusGeometry(0.15, 0.055, 4, 8)
      .rotateY(Math.PI / 4)
      .translate(0.12, 0.9, 0.12),
    new THREE.TorusGeometry(0.15, 0.055, 4, 8)
      .rotateY(Math.PI / 4)
      .translate(-0.12, 0.9, -0.12),
  ]);
  ribbon.clearGroups();
  return groupsOf([box, ribbon]);
}

function weddingBody(setting: FestiveSetting) {
  const { back, big, grow, half, motion, side, sides } = setting;
  const size = sizes(setting);
  const toward = new THREE.Vector3(side.toward.x, 0, side.toward.z).normalize();
  const across = new THREE.Vector3(toward.z, 0, -toward.x);
  const group = new THREE.Group();
  const folding = new THREE.Group();
  group.add(folding);
  const wicks: Wick[] = [];
  const brass = bodyMaterial(
    0xff_ff_ff,
    metalTexture("#c8983e", "#f2d488", "#7a5418"),
    0.32,
  );
  brass.metalness = 0.6;
  const flowers = new THREE.MeshStandardMaterial({
    roughness: 0.7,
    vertexColors: true,
  });
  // Hundreds of heads on the mandap: a lighter flower
  const head = marigoldHead(4, 8);

  // ---- The carpet (it fades as the code turns)
  const carpetMaterial = new THREE.MeshStandardMaterial({
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    roughness: 0.95,
    transparent: true,
  });
  const carpet = new THREE.Mesh(
    new THREE.PlaneGeometry(2 * size.carpet, 2 * size.carpet).rotateX(
      -Math.PI / 2,
    ),
    carpetMaterial,
  );
  carpet.position.y = 0.02;
  carpet.receiveShadow = true;
  group.add(carpet);

  // ---- The mandap: four brass posts wound with marigolds, a domed cloth,
  // swags along its sides and strings hanging from them (it shrinks away)
  const mandap = new THREE.Group();
  const m = size.mandap;
  const corners = [
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ].map(([x, z]) => new THREE.Vector3((x as number) * m, 0, (z as number) * m));
  const h = size.posts;
  const post = latheBody(
    [
      [0, 0],
      [0.7, 0],
      [0.7, 0.3],
      [0.5, 0.45],
      [0.36, 0.7],
      [0.3, h * 0.48],
      [0.42, h * 0.5],
      [0.3, h * 0.53],
      [0.28, h - 0.6],
      [0.5, h - 0.4],
      [0.55, h - 0.2],
      [0, h],
    ],
    14,
  );
  const garlands: THREE.BufferGeometry[] = [];
  for (const [i, at] of corners.entries()) {
    const one = new THREE.Mesh(post, brass);
    one.position.copy(at);
    mandap.add(shadowed(one));
    // A marigold rope wound round it
    const turns = 2.2;
    const helix = new THREE.CatmullRomCurve3(
      Array.from({ length: 25 }, (_, k) => {
        const f = k / 24;
        const a = f * turns * Math.PI * 2 + i;
        return new THREE.Vector3(
          at.x + Math.cos(a) * 0.48,
          0.9 + f * (h - 2),
          at.z + Math.sin(a) * 0.48,
        );
      }),
    );
    garlands.push(
      garland({
        colours: MARIGOLDS,
        curve: helix,
        head,
        jasmine: 3,
        size: 0.72,
        step: 0.72,
      }),
    );
  }
  // The beams along the top and the swags under them
  const tops = corners.map((at) => at.clone().setY(h - 0.15));
  const beams: THREE.BufferGeometry[] = [];
  for (const [i, from] of tops.entries()) {
    const to = tops[(i + 1) % 4] as THREE.Vector3;
    beams.push(
      new THREE.TubeGeometry(new THREE.LineCurve3(from, to), 1, 0.16, 6),
    );
    garlands.push(
      garland({
        colours: MARIGOLDS,
        curve: swag(
          from.clone().setY(h - 0.4),
          to.clone().setY(h - 0.4),
          1.3 * grow ** 0.5,
        ),
        head,
        jasmine: 2,
        size: 0.7,
        step: 0.7,
      }),
    );
    // Two strings of flowers hanging from the beam
    for (const f of [0.33, 0.67]) {
      const top = from
        .clone()
        .lerp(to, f)
        .setY(h - 0.3);
      const length = 2.6 * grow ** 0.6;
      garlands.push(
        garland({
          colours: [MARIGOLDS[0], MARIGOLDS[1]],
          curve: new THREE.LineCurve3(top, top.clone().setY(top.y - length)),
          head,
          jasmine: 2,
          size: 0.55,
          step: 0.45,
        }),
      );
    }
  }
  mandap.add(shadowed(new THREE.Mesh(joinPlainAll(beams), brass)));
  // The cloth: a tent over the posts, its four sides sagging a little
  // between the ridges, a marigold string down each ridge and a gold ball
  // at its top
  const reach = m + 0.4;
  const edge = [
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ].map(
    ([x, z]) =>
      new THREE.Vector3((x as number) * reach, h, (z as number) * reach),
  );
  const rows = 6;
  const clothAt = (t: number) => h + size.rise * (1 - t) ** 1.4;
  const tent: number[] = [];
  const tentIndex: number[] = [];
  for (const [i, from] of edge.entries()) {
    const to = edge[(i + 1) % 4] as THREE.Vector3;
    let up = tent.length / 3;
    tent.push(0, clothAt(0), 0);
    for (let r = 1; r <= rows; r++) {
      const here = tent.length / 3;
      for (let c = 0; c <= r; c++) {
        const p = from
          .clone()
          .lerp(to, c / r)
          .multiplyScalar(r / rows);
        tent.push(p.x, clothAt(r / rows), p.z);
      }
      for (let c = 0; c < r; c++) {
        tentIndex.push(here + c, here + c + 1, up + c);
        if (c < r - 1) {
          tentIndex.push(up + c, here + c + 1, up + c + 1);
        }
      }
      up = here;
    }
    garlands.push(
      garland({
        colours: MARIGOLDS,
        curve: new THREE.CatmullRomCurve3(
          Array.from({ length: 7 }, (_, k) => {
            const t = k / 6;
            return from
              .clone()
              .multiplyScalar(t)
              .setY(clothAt(t) + 0.2);
          }),
        ),
        head,
        jasmine: 2,
        size: 0.6,
        step: 0.62,
      }),
    );
  }
  const clothShape = new THREE.BufferGeometry();
  clothShape.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(tent, 3),
  );
  clothShape.setIndex(tentIndex);
  clothShape.computeVertexNormals();
  const clothMaterial = new THREE.MeshStandardMaterial({
    roughness: 0.75,
    side: THREE.DoubleSide,
  });
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 7), brass);
  finial.position.y = h + size.rise + 0.3;
  mandap.add(shadowed(new THREE.Mesh(clothShape, clothMaterial)), finial);
  // A scalloped band round the cloth's edge, a mango leaf hanging from
  // each scallop
  const drop = 1.0 * big ** 0.3;
  const scallops = Math.max(4, Math.round((2 * reach) / 2.2));
  const steps = scallops * 4;
  const band: number[] = [];
  const bandIndex: number[] = [];
  const hanging: ColouredPart[] = [];
  const mango = leafBlade({
    droop: 1.25,
    length: 1.3 * big ** 0.3,
    rise: -1.5,
    segments: 4,
    width: 0.5 * big ** 0.3,
  });
  for (const [i, from] of edge.entries()) {
    const to = edge[(i + 1) % 4] as THREE.Vector3;
    const out = from.clone().add(to).setY(0).normalize();
    const along = to.clone().sub(from).normalize();
    // The leaf's length leans out, its face along the edge
    let turn = Math.atan2(along.x, along.z);
    if (Math.cos(turn) * out.x - Math.sin(turn) * out.z < 0) {
      turn += Math.PI;
    }
    const first = band.length / 3;
    for (let j = 0; j <= steps; j++) {
      const u = j / steps;
      const at = from.clone().lerp(to, u);
      const f = (u * scallops) % 1;
      const low = h - drop * (0.45 + 0.55 * Math.sin(Math.PI * f));
      band.push(at.x, h + 0.05, at.z, at.x, low, at.z);
      if (j > 0) {
        const a = first + (j - 1) * 2;
        bandIndex.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
      }
      if (j % 4 === 2) {
        hanging.push({
          colour: new THREE.Color(LEAVES[(i + j) % 3] as number),
          geometry: mango,
          matrix: new THREE.Matrix4().compose(
            at
              .clone()
              .setY(low + 0.1)
              .addScaledVector(out, 0.05),
            new THREE.Quaternion().setFromAxisAngle(
              new THREE.Vector3(0, 1, 0),
              turn,
            ),
            new THREE.Vector3(1, 1, 1),
          ),
        });
      }
    }
  }
  const bandShape = new THREE.BufferGeometry();
  bandShape.setAttribute("position", new THREE.Float32BufferAttribute(band, 3));
  bandShape.setIndex(bandIndex);
  bandShape.computeVertexNormals();
  const valanceMaterial = new THREE.MeshStandardMaterial({
    roughness: 0.7,
    side: THREE.DoubleSide,
  });
  const leafMaterial = new THREE.MeshStandardMaterial({
    roughness: 0.75,
    side: THREE.DoubleSide,
    vertexColors: true,
  });
  const leaves = new THREE.Mesh(joinColoured(hanging), leafMaterial);
  leaves.receiveShadow = true;
  mandap.add(shadowed(new THREE.Mesh(bandShape, valanceMaterial)), leaves);
  // A young banana plant tied to each post: a green stem and broad
  // leaves arching out
  const plants: ColouredPart[] = [];
  const stemTall = 0.6 * h;
  const stem = new THREE.CylinderGeometry(0.2, 0.3, stemTall, 7).translate(
    0,
    stemTall / 2,
    0,
  );
  const banana = leafBlade({
    droop: 1.3,
    fold: 0.18,
    length: 3.0 * big ** 0.35,
    rise: 1.0,
    segments: 6,
    width: 1.0 * big ** 0.35,
  });
  for (const [i, at] of corners.entries()) {
    const out = at.clone().normalize();
    const foot = at.clone().addScaledVector(out, 0.75);
    plants.push({
      colour: new THREE.Color(0x7a_a8_3a),
      geometry: stem,
      matrix: new THREE.Matrix4().makeTranslation(foot.x, 0, foot.z),
    });
    const facing = Math.atan2(-out.z, out.x);
    for (const [k, a] of [-1.2, -0.4, 0.4, 1.2].entries()) {
      plants.push({
        colour: new THREE.Color(LEAVES[(i + k) % 3] as number),
        geometry: banana,
        matrix: new THREE.Matrix4().compose(
          foot.clone().setY(stemTall * (0.82 + 0.06 * (k % 2))),
          new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(0, 1, 0),
            facing + a,
          ),
          new THREE.Vector3(1, 1, 1),
        ),
      });
    }
  }
  mandap.add(shadowed(new THREE.Mesh(joinColoured(plants), leafMaterial)));
  // The garlands take shadows but cast none (they are many)
  const strung = new THREE.Mesh(joinColouredAll(garlands), flowers);
  strung.receiveShadow = true;
  mandap.add(strung);
  group.add(mandap);

  // ---- Under it: two seats, and a brass plate with two garlands in front
  const seat = seatGeometry();
  const seatMaterial = new THREE.MeshStandardMaterial({
    roughness: 0.6,
    vertexColors: true,
  });
  for (const f of [-1, 1]) {
    const one = new THREE.Mesh(seat, seatMaterial);
    one.scale.setScalar(size.seat);
    one.position
      .copy(across)
      .multiplyScalar(f * 1.35 * size.seat)
      .addScaledVector(toward, -0.6 * size.seat);
    folding.add(shadowed(one));
  }
  const plateAt = toward.clone().multiplyScalar(1.9 * size.seat);
  const plate = new THREE.Mesh(
    latheBody(
      [
        [0, 0],
        [1.3, 0],
        [1.7, 0.16],
        [1.8, 0.24],
        [1.66, 0.24],
        [1.3, 0.1],
        [0, 0.08],
      ],
      28,
    ),
    brass,
  );
  plate.scale.setScalar(big ** 0.6);
  plate.position.copy(plateAt);
  folding.add(shadowed(plate));
  const loops = [-1, 1].map((f) => {
    const centre = plateAt
      .clone()
      .addScaledVector(across, f * 0.62 * big ** 0.6)
      .setY(0.3 * big ** 0.6);
    return garland({
      colours: [0xff_9a_12, 0xd8_1e_3a],
      curve: new THREE.CatmullRomCurve3(
        circlePoints(0.55 * big ** 0.6, 12, centre.y, 0, centre.x, centre.z),
        true,
      ),
      jasmine: 3,
      size: 0.42 * big ** 0.6,
      step: 0.32 * big ** 0.6,
    });
  });
  folding.add(shadowed(new THREE.Mesh(joinColouredAll(loops), flowers)));

  // ---- A tall brass lamp in one side eye, five flames on its bowl
  const lampEye = sides[0] as THREE.Vector3;
  const lampTall = size.lamp * size.spread;
  const lamp = new THREE.Mesh(lampGeometry(lampTall), brass);
  lamp.position.set(lampEye.x, 0, lampEye.z);
  folding.add(shadowed(lamp));
  const rim = (lampTall / 4.2) * 0.92;
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 0.3;
    wicks.push(
      bodyWick(
        folding,
        new THREE.Vector3(
          lampEye.x + Math.cos(a) * rim,
          lampTall * 1.005,
          lampEye.z + Math.sin(a) * rim,
        ),
        0.55 * grow ** 0.5 * size.spread ** 0.7,
      ),
    );
  }

  // ---- A brass platter in the back eye (the marigolds heaped on it are pieces)
  const platter = new THREE.Mesh(
    latheBody(
      [
        [0, 0],
        [2.3, 0],
        [2.7, 0.24],
        [2.8, 0.34],
        [2.62, 0.34],
        [2.2, 0.14],
        [0, 0.12],
      ],
      32,
    ),
    brass,
  );
  platter.position.set(back.x, 0, back.z);
  folding.add(shadowed(platter));

  // ---- Rose petals drifting down (built only with motion on)
  const effects = motion
    ? [
        createDrift({
          ...airBox(half, size.tallest),
          colours: ROSES,
          count: Math.round(22 * big ** 0.75),
          fall: [0.9, 1.7],
          shape: "petal",
          size: 0.85 * grow,
          sway: 1.4,
        }),
      ]
    : [];

  return {
    effects,
    group,
    paint(id: WeddingId) {
      const look = LOOKS[id];
      carpetMaterial.map?.dispose();
      carpetMaterial.map = carpetTexture(look.carpet);
      carpetMaterial.needsUpdate = true;
      clothMaterial.color.setHex(look.cloth);
      valanceMaterial.color.setHex(look.valance);
    },
    tallest: size.tallest,
    turn(k: number, t: number) {
      foldBody(folding, k);
      shrinkAway(mandap, k, 0.5);
      fadeBody(carpet, [carpetMaterial], t, 0.1, 0.5);
    },
    wicks,
  };
}

/** Plain geometries joined as one (positions and normals). */
function joinPlainAll(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const joined = groupsOf(parts);
  joined.clearGroups();
  return joined;
}

/** Vertex-coloured geometries (garlands) joined as one. */
function joinColouredAll(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const joined = groupsOf(parts, true);
  joined.clearGroups();
  return joined;
}

const build = festiveScene<WeddingId, WeddingLook>({
  body: weddingBody,
  canopy: (setting) => {
    const { mandap } = sizes(setting);
    return (cell) =>
      Math.abs(cell.cx) < mandap + 0.6 && Math.abs(cell.cz) < mandap + 0.6;
  },
  flameColours: [0xff_b0_4a, 0xff_8a_2a],
  ids: WEDDING_IDS,
  looks: LOOKS,
  marks: { kind: (i) => (i % 2 === 0 ? "round" : "dot") },
  pieces(setting, _look, kit) {
    const { back, big, grid, inEye, side, sides, state } = setting;
    const size = sizes(setting);
    const { random } = kit;
    const taken = new Set<number>();
    const free = (cell: Module) => !cell.eye && !taken.has(cell.index);
    const eyeCells = (eye: THREE.Vector3) =>
      grid.darks.filter((cell) => cell.eye && inEye(cell, eye));
    const flowerMaterial = pieceMaterial(state, {
      roughness: 0.7,
      vertexColors: true,
    });

    // ---- Marigolds heaped on the back eye's platter, and loose ones about
    const marigolds = spacedDarks(eyeCells(back), 1.1, random, 9).map(
      (cell, i) =>
        kit.pose(
          cell,
          0.2 + (i < 3 ? 0.35 : 0),
          1.15 * big ** 0.6,
          1.0 * big ** 0.6,
          MARIGOLDS[i % 3] as number,
          {
            jitter: 0.15,
            tip: 0.25,
          },
        ),
    );
    const eyes = [back, ...sides];
    const floor = grid.darks.filter(
      (cell) =>
        free(cell) &&
        cell.edge < 0.95 &&
        eyes.every((eye) => Math.hypot(cell.cx - eye.x, cell.cz - eye.z) > 5),
    );
    const outside = floor.filter(
      (cell) =>
        Math.abs(cell.cx) > size.mandap + 1.2 ||
        Math.abs(cell.cz) > size.mandap + 1.2,
    );
    for (const [i, cell] of spacedDarks(
      outside,
      3 * big,
      random,
      Math.round(6 * big),
    ).entries()) {
      taken.add(cell.index);
      marigolds.push(
        kit.pose(cell, 0, 1.1 * big, 0.95 * big, MARIGOLDS[i % 3] as number, {
          tip: 0.3,
        }),
      );
    }
    kit.solid(marigolds, marigoldHead(), flowerMaterial);

    // ---- Small brass lamps round the mandap, lit
    const ring = circlePoints(
      (size.mandap + 1.8) * Math.SQRT2 * 0.92,
      Math.max(8, Math.round(10 * big ** 0.6)),
      0,
      Math.PI / 10,
    );
    const lamps = ringHomes(
      grid,
      ring,
      (cell) =>
        free(cell) &&
        eyes.every((eye) => Math.hypot(cell.cx - eye.x, cell.cz - eye.z) > 5),
    ).map(({ at, cell }, i) => {
      taken.add(cell.index);
      const pose = kit.pose(
        cell,
        0,
        1.3 * big ** 0.7,
        1.2 * big ** 0.7,
        BRASS,
        { jitter: 0, tip: 0 },
      );
      pose.position.set(at.x, 0, at.z);
      pose.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 1.7);
      return pose;
    });
    const lit = kit.solid(
      lamps,
      diyaGeometry(),
      pieceMaterial(state, {
        metalness: 0.5,
        roughness: 0.35,
        vertexColors: true,
      }),
    );
    kit.flamesOn(lit, DIYA_WICK, (pose) => 0.62 * pose.scale.x ** 0.8);

    // ---- Gift boxes in the other side eye
    const giftEye = sides[1] as THREE.Vector3;
    const giftCells = spacedDarks(
      eyeCells(giftEye),
      1.9 * size.spread,
      random,
      4,
    );
    const gifts = giftCells.map((cell, i) => {
      const w = (i === 0 ? 2.2 : 1.6 - 0.2 * i) * big ** 0.6 * size.spread;
      return kit.pose(cell, 0, w, w, GIFTS[i % 4] as number, {
        jitter: 0.1,
        tip: 0,
      });
    });
    // A small one on top of the biggest
    const first = giftCells[0];
    if (first) {
      const under = gifts[0]?.scale.y ?? 0;
      const small = 1.1 * big ** 0.6 * size.spread;
      gifts.push(
        kit.pose(first, 0.8 * under, small, small, GIFTS[2], {
          jitter: 0.05,
          tip: 0,
        }),
      );
    }
    kit.solid(gifts, giftGeometry(), [
      pieceMaterial(state, { roughness: 0.5 }),
      fixedPieceMaterial(state, {
        color: 0xe8_c0_4a,
        metalness: 0.4,
        roughness: 0.35,
      }),
    ]);

    // ---- Rose petals on the carpet and the paving
    kit.cards(
      lyingCards({
        cells: spacedDarks(
          grid.darks.filter((cell) => !taken.has(cell.index) && !cell.eye),
          1.5 * big,
          random,
          Math.round(46 * big),
        ),
        lift: 0.25,
        rand: random,
        size: 0.85 * big,
        tileOf: kit.tileOf,
        tones: ROSES,
        view: side.toward,
        y: 0.04,
      }),
      foliageMaterial(leafCardAtlas(PETAL), state, "card"),
    );
  },
});

/** The scene: calm light and one soft shadow, lamp flames and falling rose petals, a quick soft turn, seen closer and from higher than the other organic scenes (organic-view.ts). */
export const wedding: SceneDefinition = framedClose(
  {
    id: "wedding",
    limits: { maxW: 1, maxH: 1 },
    angled: ORGANIC_VIEW,
    ...ORGANIC_LIGHT,
    hero: ORGANIC_HERO,
    build,
  },
  CLOSE_FRAMING,
);
