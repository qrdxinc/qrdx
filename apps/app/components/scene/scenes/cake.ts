import * as THREE from "three";
import {
  ballGeometry,
  beadRingGeometry,
  circlePoints,
  clothTexture,
  type FoodLook,
  type FoodSetting,
  foodScene,
  macaronGeometry,
  ringHomes,
  rosetteGeometry,
  standGeometry,
  strawberryGeometry,
  tierProfile,
  tierTexture,
  trayBody,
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
  shadowed,
  spacedDarks,
} from "./organic-solids";
import type { SceneDefinition } from "./types";

/**
 * A celebration cake in the organic look. Seen from straight above it is a
 * plain code: the dark modules under the cake in the icing's deep family,
 * the rest a shade apart, the finder eyes in a berry or leaf tone. At an
 * angle the tiles pale to stone and a cloth lies on them with a white cake
 * stand in the middle: three round tiers, each narrower, iced and (in two
 * looks) glazed with drips, a piped bead border round each tier's foot,
 * rosettes of cream round each top edge, berries heaped on the top, a
 * cupcake in each finder eye and macarons, berries and mint about the
 * stand. As it turns the cloth, the stand and the tiers fold down into the
 * slab and every rosette, berry and macaron comes down onto its module.
 */

export const CAKE_IDS = ["chocolate", "berry", "pistachio"] as const;
type CakeId = (typeof CAKE_IDS)[number];

interface CakeLook extends FoodLook {
  /** The tablecloth's two colours (CSS) */
  cloth: readonly [string, string];
  /** The cupcakes' paper cases */
  cup: number;
  /** The icing: base, light and the glaze (if any), CSS */
  icing: { base: string; drip?: string; light: string };
  /** The macarons' colours */
  macarons: readonly number[];
  /** The piped cream */
  piping: number;
}

const LOOKS: Record<CakeId, CakeLook> = {
  // Chocolate icing under a dark glaze, cream piping, strawberries
  chocolate: {
    canopy: [0x40_1e_10, 0x44_20_12, 0x3c_1c_0e, 0x48_22_12],
    ground: [0x34_1c_16, 0x38_1e_18, 0x32_1a_14, 0x3a_20_18],
    eye: 0x5a_10_22,
    flecks: [0xd8_3a_4a],
    cloth: ["#f6efe4", "#e4d2bc"],
    cup: 0x8a_52_30,
    icing: { base: "#86563a", drip: "#3a1a0c", light: "#b07a54" },
    macarons: [0xf4_b8_c4, 0xc8_e0_a8, 0xf6_d8_a0],
    piping: 0xff_f4_e2,
    stone: [0xd6_cc_bc, 0xc8_bd_aa],
  },
  // Pink icing under a berry glaze, white piping, raspberries
  berry: {
    canopy: [0x5a_14_2a, 0x60_16_2e, 0x54_12_28, 0x64_18_30],
    ground: [0x46_14_2e, 0x4a_16_32, 0x42_12_2c, 0x4e_18_34],
    eye: 0x1f_3a_24,
    flecks: [0xf2_a0_b8],
    cloth: ["#fbf4f4", "#f0d4dc"],
    cup: 0xe8_8a_a8,
    icing: { base: "#f2b0c2", drip: "#a8183a", light: "#fcdbe4" },
    macarons: [0xf6_c4_d0, 0xf8_f0_e8, 0xd8_c8_f0],
    piping: 0xff_ff_ff,
    stone: [0xd8_cc_c4, 0xca_bc_b4],
  },
  // Pale pistachio icing, white glaze, cream piping
  pistachio: {
    canopy: [0x2c_3c_12, 0x30_40_14, 0x28_38_10, 0x34_44_16],
    ground: [0x1c_34_1c, 0x20_38_20, 0x1a_30_1a, 0x22_3a_22],
    eye: 0x5a_14_22,
    flecks: [0xa8_d0_6a],
    cloth: ["#f6f4ea", "#dce6c8"],
    cup: 0x9a_c0_6a,
    icing: { base: "#c6dca0", drip: "#fff6e4", light: "#e8f2d0" },
    macarons: [0xf6_c4_d0, 0xc8_e0_a8, 0xf8_f0_e0],
    piping: 0xff_fa_ee,
    stone: [0xd4_ce_be, 0xc6_c0_ae],
  },
};

const MINT: LeafPaint = {
  heart: "#3e8a3a",
  shape: "oval",
  tip: "#a6dc8a",
  vein: "#d4f2c0",
};

/** The tiers as shares of the code's half width, their heights in modules (times `big`). */
const TIERS = [
  { radius: 0.5, height: 4.6 },
  { radius: 0.355, height: 4.2 },
  { radius: 0.215, height: 3.8 },
] as const;

/** Where every tier's top stands, its radius and the stand's plate radius, for the pieces. */
interface CakePlan {
  clothTop: number;
  plate: number;
  tiers: { radius: number; top: number }[];
}

function plan({ big, grow, half }: FoodSetting): CakePlan {
  const clothTop = 0.3 * grow;
  let y = clothTop + 3.4 * big;
  const tiers = TIERS.map((tier) => {
    y += tier.height * big;
    return { radius: tier.radius * half, top: y };
  });
  return { clothTop, plate: 0.6 * half, tiers };
}

/** A cupcake about 1 across at its top, standing on y = 0: a ridged paper case, a swirl of icing and a berry. */
export function cupcake(
  size: number,
  cup: THREE.Material,
  icing: THREE.Material,
  berry: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  const case_ = latheBody(
    [
      [0, 0],
      [0.36, 0],
      [0.48, 0.5],
      [0.5, 0.52],
      [0, 0.52],
    ],
    48,
  );
  const position = case_.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const ridge = 1 + 0.05 * Math.cos(Math.atan2(z, x) * 24);
    position.setXYZ(i, x * ridge, position.getY(i), z * ridge);
  }
  case_.computeVertexNormals();
  group.add(new THREE.Mesh(case_, cup));
  const swirl = new THREE.Mesh(rosetteGeometry(9), icing);
  swirl.scale.set(1.08, 0.95, 1.08);
  swirl.position.y = 0.5;
  group.add(swirl);
  const top = new THREE.Mesh(ballGeometry("berry"), berry);
  top.scale.setScalar(0.24);
  top.position.y = 1.32;
  group.add(top);
  group.scale.setScalar(size);
  return group;
}

function cakeBody(setting: FoodSetting) {
  const { back, big, grow, half, sides } = setting;
  const where = plan(setting);
  const group = new THREE.Group();

  // ---- A tablecloth over the code
  const clothMaterial = bodyMaterial(0xff_ff_ff, undefined, 0.9);
  const cloth = trayBody({
    corner: 1.4 * big,
    half: half + 0.25,
    height: where.clothTop,
    material: clothMaterial,
  });
  group.add(cloth.group);

  // ---- The cake stand: white porcelain
  const porcelain = bodyMaterial(0xf8_f4_ee, undefined, 0.32);
  const standHeight = 3.4 * big;
  const stand = new THREE.Mesh(
    standGeometry(where.plate, standHeight, 0.26 * half),
    porcelain,
  );
  stand.position.y = where.clothTop;
  group.add(stand);

  // ---- The tiers, iced; a bead border round each tier's foot
  const icing = bodyMaterial(0xff_ff_ff, undefined, 0.55);
  const cream = bodyMaterial(0xff_ff_ff, undefined, 0.6);
  let foot = where.clothTop + standHeight;
  for (const [i, tier] of TIERS.entries()) {
    const radius = tier.radius * half;
    const height = tier.height * big;
    const body = new THREE.Mesh(
      latheBody(tierProfile(radius, height, 0.75 * big), 96),
      icing,
    );
    body.position.y = foot;
    group.add(body);
    const beads = new THREE.Mesh(
      beadRingGeometry({
        bead: 0.34 * big,
        count: Math.round((Math.PI * 2 * radius) / (0.72 * big)),
        radius: radius + 0.08,
      }),
      cream,
    );
    beads.position.y = foot;
    beads.rotation.y = i * 0.3;
    group.add(beads);
    foot += height;
  }

  // ---- A cupcake in each finder eye
  const cupMaterial = bodyMaterial(0xff_ff_ff, undefined, 0.7);
  const berry = bodyMaterial(0xc8_1c_30, undefined, 0.35);
  for (const eye of [...sides, back]) {
    const one = cupcake(3.4 * grow, cupMaterial, cream, berry);
    one.position.set(eye.x, where.clothTop, eye.z);
    group.add(one);
  }
  shadowed(group);

  const maps = new Map<
    CakeId,
    { cloth: THREE.Texture; icing: THREE.Texture }
  >();
  const paint = (id: CakeId) => {
    const look = LOOKS[id];
    let made = maps.get(id);
    if (!made) {
      const clothMap = clothTexture(look.cloth[0], look.cloth[1], 6);
      clothMap.repeat.set(1 / 14, 1 / 14);
      made = { cloth: clothMap, icing: tierTexture(look.icing) };
      maps.set(id, made);
    }
    clothMaterial.map = made.cloth;
    clothMaterial.needsUpdate = true;
    icing.map = made.icing;
    icing.needsUpdate = true;
    cream.color.setHex(look.piping);
    cupMaterial.color.setHex(look.cup);
  };
  return {
    group,
    paint,
    tallest: (where.tiers.at(-1)?.top ?? 0) + 1.6 * big,
  };
}

const build = foodScene<CakeId, CakeLook>({
  body: cakeBody,
  canopy:
    ({ half }) =>
    (cell) =>
      cell.r < half * 0.62,
  ids: CAKE_IDS,
  looks: LOOKS,
  pieces(setting, look, kit) {
    const { big, grid, half, side, state } = setting;
    const where = plan(setting);
    const { random } = kit;
    const free = (cell: { eye: boolean }) => !cell.eye;

    // ---- Rosettes of cream round each tier's top edge
    const rosettes: ReturnType<typeof kit.pose>[] = [];
    const taken = new Set<number>();
    for (const [i, tier] of where.tiers.entries()) {
      const ring = tier.radius - 0.8 * big;
      const count = Math.max(
        6,
        Math.round((Math.PI * 2 * ring) / (1.45 * big)),
      );
      const homes = ringHomes(
        grid,
        circlePoints(ring, count, tier.top, i * 0.4),
        (cell) => free(cell) && !taken.has(cell.index),
      );
      for (const { at, cell } of homes) {
        taken.add(cell.index);
        const pose = kit.pose(
          cell,
          at.y - 0.05,
          1.35 * big,
          1.25 * big,
          look.piping,
          {
            jitter: 0,
            tip: 0.04,
          },
        );
        pose.position.x = at.x;
        pose.position.z = at.z;
        rosettes.push(pose);
      }
    }
    kit.solid(
      rosettes,
      rosetteGeometry(8),
      pieceMaterial(state, { roughness: 0.6 }),
    );

    // ---- Berries heaped on the top tier
    const crown = where.tiers.at(-1) as { radius: number; top: number };
    const heap = grid.darks.filter(
      (cell) => cell.r < crown.radius - 1.6 * big && !taken.has(cell.index),
    );
    const strawberries: ReturnType<typeof kit.pose>[] = [];
    const drupes: ReturnType<typeof kit.pose>[] = [];
    const blues: ReturnType<typeof kit.pose>[] = [];
    for (const [i, cell] of spacedDarks(heap, 1.1 * big, random, 9).entries()) {
      const y = crown.top + (i % 3) * 0.25 * big;
      if (i % 3 === 0) {
        strawberries.push(
          kit.pose(cell, y, 1.6 * big, 1.6 * big, 0xff_ff_ff, { tip: 0.5 }),
        );
      } else if (i % 3 === 1) {
        drupes.push(
          kit.pose(cell, y, 1.15 * big, 1.15 * big, 0xc8_1c_3a, { tip: 0.4 }),
        );
      } else {
        blues.push(
          kit.pose(cell, y, 0.95 * big, 0.95 * big, 0x3a_3a_7a, { tip: 0.4 }),
        );
      }
    }

    // ---- Macarons, berries and mint on the cloth round the stand
    const round = grid.darks.filter(
      (cell) =>
        !cell.eye &&
        cell.r > where.plate + 1.1 * big &&
        cell.r < half * 0.97 &&
        cell.edge < 0.95,
    );
    const macarons: ReturnType<typeof kit.pose>[] = [];
    const mint: typeof round = [];
    for (const [i, cell] of spacedDarks(
      round,
      2.3 * big,
      random,
      30,
    ).entries()) {
      const y = where.clothTop;
      const kind = i % 5;
      if (kind === 0 || kind === 3) {
        const tone = look.macarons[i % look.macarons.length] as number;
        macarons.push(
          kit.pose(cell, y, 1.7 * big, 1.5 * big, tone, { tip: 0.1 }),
        );
      } else if (kind === 1) {
        strawberries.push(
          kit.pose(cell, y, 1.6 * big, 1.6 * big, 0xff_ff_ff, { tip: 0.1 }),
        );
      } else if (kind === 2) {
        (i % 2 === 0 ? drupes : blues).push(
          kit.pose(
            cell,
            y,
            1.1 * big,
            1.1 * big,
            i % 2 === 0 ? 0xc8_1c_3a : 0x3a_3a_7a,
            {
              tip: 0.2,
            },
          ),
        );
      } else {
        mint.push(cell);
      }
    }
    kit.solid(
      macarons,
      macaronGeometry(),
      pieceMaterial(state, { roughness: 0.7, vertexColors: true }),
    );
    kit.solid(
      strawberries,
      strawberryGeometry(),
      pieceMaterial(state, { roughness: 0.4, vertexColors: true }),
    );
    kit.solid(
      drupes,
      ballGeometry("drupe"),
      pieceMaterial(state, { roughness: 0.55 }),
    );
    kit.solid(
      blues,
      ballGeometry("berry"),
      pieceMaterial(state, { roughness: 0.4 }),
    );
    kit.cards(
      lyingCards({
        cells: mint,
        lift: 0.25,
        rand: random,
        size: 2.2 * big,
        tileOf: kit.tileOf,
        tones: [0x4a_9a_40, 0x3e_8a_36, 0x5a_aa_4a],
        view: side.toward,
        y: where.clothTop + 0.1,
      }),
      foliageMaterial(leafCardAtlas(MINT), state, "card"),
    );
  },
});

/** The scene: calm light and one soft shadow, a quick soft turn. */
export const cake: SceneDefinition = {
  id: "cake",
  limits: { maxW: 1, maxH: 1 },
  angled: ORGANIC_VIEW,
  ...ORGANIC_LIGHT,
  hero: ORGANIC_HERO,
  build,
};
