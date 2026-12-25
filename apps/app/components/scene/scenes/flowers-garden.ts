import * as THREE from "three";
import type { Geo, IslandTheme, Kit } from "./island-kit";
import { ball, quadToward } from "./island-settings";
import { landSetting, puff } from "./land-settings";

/**
 * The walled garden round the flowers' code (flowers.ts): inside the rim a
 * striped lawn and a deep border along a brick wall, tall at the back and
 * low at the front, hung with climbing roses and an espaliered pear, a
 * lean-to glasshouse against the back wall and a potting shed in its
 * corner, a bench, a wheelbarrow and a watering can on the lawn; outside,
 * an orchard, a pond with reeds and lilies, the meadow and the fields of
 * the land setting, and the hills behind. Bees and butterflies fly over
 * the border and the meadow, fireflies at night: never over the code or
 * its quiet zone. Everything here is outside the code, so it is free.
 */

/** The garden's colours (the flowers' palettes override them). */
export const GARDEN_PALETTE = {
  brick: [0xa8_52_3a, 0xb0_5a_40, 0x9e_4c_36, 0xb4_62_46],
  brickLow: 0x84_40_2e,
  mortar: 0xd8_c4_a8,
  coping: [0xe6_dc_c8, 0xe0_d6_c0],
  copingSide: 0xc4_b8_a0,
  climber: [0xf0_7a_9a, 0xe0_4a_72, 0xfa_b4_c8],
  border: [
    0x5a_7a_e0, 0xe0_6a_9a, 0xfb_f4_ee, 0xa0_6a_d8, 0xf6_c0_4a, 0xe8_3a_5a,
  ],
  borderLeaf: [0x4a_82_36, 0x56_8e_3c, 0x3e_74_30],
  frame: 0xf8_f6_f0,
  frameSide: 0xe2_de_d4,
  glass: 0xdc_f0_f2,
  shedWall: 0x7a_9a_7a,
  shedWallLow: 0x62_80_62,
  shedRoof: [0x9a_76_56, 0x92_6e_50],
  shedRoofSide: 0x7e_5e_42,
  iron: 0x2e_30_34,
  terracotta: 0xc0_6a_44,
  terracottaSide: 0xa4_56_36,
  geranium: [0xe0_3a_3a, 0xf0_6a_7a],
  barrel: 0x3e_5a_3a,
  barrelSide: 0x4c_6a_46,
  teak: 0xa8_80_58,
  teakSide: 0x8a_64_42,
  metal: 0x6a_74_7a,
  apple: [0xd0_2e_2e, 0xe0_4a_32],
  pear: 0xc8_c8_5a,
  pondWater: 0x3a_6e_7a,
  pondEdge: 0x8a_86_7a,
  reed: 0x5a_7a_3a,
  duck: 0xf4_f0_e6,
  bee: 0xf2_c0_30,
  wing: [0xfb_f6_ee, 0xf6_c0_4a, 0x9a_c8_f0, 0xf0_8a_b0, 0xe8_7a_3a],
  firefly: 0xe8_ff_7a,
  lantern: 0xff_c8_70,
} as const;

/** How far out a rim cell is: 0 next to the quiet zone, rim - 1 against the wall. */
function ringOf(k: Kit, r: number, c: number) {
  const { N, Q } = k;
  return Math.max(-Q - 1 - r, r - (N + Q), -Q - 1 - c, c - (N + Q));
}

/** A border plant at (x, z): a spire, a rose, a mound of catmint or an allium. */
function borderPlant(k: Kit, x: number, z: number, g: number, tall: number) {
  const pick = k.hash(Math.round(x * 13), Math.round(z * 7));
  const leaf = {
    top: k.p("borderLeaf"),
    side: k.p("borderLeaf"),
    low: k.p("roseLeafLow"),
    sway: [g, 2] as const,
  };
  const colour = k.p("border");
  if (pick < 0.45) {
    k.leaf.cbox(x, z, 0.32, 0.32, g, g + 0.2, leaf);
    const h = tall * k.R(0.8, 1.2);
    let y = g + 0.2;
    const n = 5;
    for (let i = 0; i < n; i++) {
      const w = 0.15 * (1.1 - i / n / 1.4);
      k.leaf.cbox(x, z, w, w, y, y + (h - 0.2) / n, {
        top: colour,
        side: colour,
        sway: [g, 2],
      });
      y += (h - 0.2) / n;
    }
  } else if (pick < 0.7) {
    const r = 0.3 * Math.min(1.2, tall);
    puff(
      k.leaf,
      x,
      g,
      z,
      r,
      r * 1.5,
      { top: colour, side: k.p("borderLeaf"), low: k.p("roseLeafLow") },
      0,
      pick * 9,
    );
    for (let i = 0; i < 4; i++) {
      k.leaf.cbox(
        x + k.R(-0.2, 0.2),
        z + k.R(-0.2, 0.2),
        0.09,
        0.09,
        g + 0.3 * tall,
        g + 0.38 * tall,
        { top: colour, side: colour, sway: [g, 2] },
      );
    }
  } else if (pick < 0.85) {
    // Catmint: a low blue-grey mound
    k.leaf.prism(x, z, g, g + 0.22, 0.3, 8, k.p("lavSide"), k.p("borderLeaf"));
    k.leaf.prism(
      x,
      z,
      g + 0.22,
      g + 0.3,
      0.22,
      8,
      k.p("lavSide"),
      k.p("lavSide"),
    );
  } else {
    // Alliums: purple balls on bare stalks
    for (let i = 0; i < 3; i++) {
      const ax = x + k.R(-0.18, 0.18);
      const az = z + k.R(-0.18, 0.18);
      const h = tall * k.R(0.8, 1.1);
      k.leaf.cbox(ax, az, 0.03, 0.03, g, g + h, {
        top: k.p("borderLeaf"),
        sway: [g, 2],
      });
      const head = k.p("lavSide");
      puff(
        k.leaf,
        ax,
        g + h - 0.02,
        az,
        0.1,
        0.16,
        { top: head, side: head, low: head },
        0.06,
      );
    }
  }
}

/**
 * Low clipped box along the walk's outer edge, just outside the quiet
 * zone: variegated, its leaves tipped with cream.
 */
function boxEdging(k: Kit, r: number, c: number, g: number) {
  const { N, Q } = k;
  const x0 = k.X0(c);
  const z0 = k.Z0(r);
  const o = {
    top: k.p("boxTop"),
    side: k.p("boxSide"),
    low: k.p("roseLeafLow"),
    sway: [g, 1] as const,
  };
  const tip = { top: k.p("boxTip"), side: k.p("boxTip") };
  const h = 0.26;
  // The strips on the walk's sides of this cell: [x0, z0, x1, z1] within it
  const strips: [number, number, number, number][] = [];
  if (r === -Q - 1) strips.push([0, 0.56, 1, 0.96]);
  if (r === N + Q) strips.push([0, 0.04, 1, 0.44]);
  if (c === -Q - 1) strips.push([0.56, 0, 0.96, 1]);
  if (c === N + Q) strips.push([0.04, 0, 0.44, 1]);
  for (const [a0, b0, a1, b1] of strips) {
    k.leaf.box(x0 + a0, g, z0 + b0, x0 + a1, g + h, z0 + b1, o);
    for (let i = 0; i < 3; i++) {
      k.leaf.cbox(
        x0 + k.R(a0 + 0.08, a1 - 0.08),
        z0 + k.R(b0 + 0.08, b1 - 0.08),
        0.08,
        0.08,
        g + h - 0.01,
        g + h + 0.03,
        tip,
      );
    }
  }
}

/** A rim cell inside the wall: the striped lawn, the border along the wall. */
function apron(k: Kit, r: number, c: number, g: number, rim: number) {
  const ring = ringOf(k, r, c);
  const x0 = k.X0(c);
  const z0 = k.Z0(r);
  const { N, Q } = k;
  const northSouth = r < -Q || r >= N + Q;
  const front = r >= N + Q || c >= N + Q;
  // A flagged path from the gate to the walk, the border parted round it
  if (r >= N + Q && Math.abs(x0 + 0.5) < 1) {
    for (const [a, b] of [
      [0.05, 0.47],
      [0.53, 0.95],
    ] as const) {
      k.solid.box(x0 + 0.05, g, z0 + a, x0 + 0.95, g + 0.035, z0 + b, {
        top: k.p("flag"),
        side: k.p("paleStoneSide"),
      });
    }
    return;
  }
  const gateGap = r >= N + Q && Math.abs(x0 + 0.5) < 2.6;
  if (ring === 0) boxEdging(k, r, c, g);
  // Mown stripes, across the lawn's length
  if (ring <= rim - 3 || gateGap) {
    const stripe = northSouth ? (c & 1) === 0 : (r & 1) === 0;
    if (stripe) {
      const s = k.p("stripe");
      k.solid.quad(
        [
          [x0, g + 0.004, z0],
          [x0, g + 0.004, z0 + 1],
          [x0 + 1, g + 0.004, z0 + 1],
          [x0 + 1, g + 0.004, z0],
        ],
        [0, 1, 0],
        [s, s, s, s],
      );
    }
    return;
  }
  if (
    inGlasshouse(k, x0 + 0.5, z0 + 0.5, rim) ||
    inShed(k, x0 + 0.5, z0 + 0.5, rim)
  )
    return;
  // The border: tall against the back walls, lower in front
  const tall = front ? 0.6 : ring === rim - 1 ? 1.25 : 0.85;
  const e = edgeOf(k, rim) - 0.72;
  const spots =
    k.N > 45
      ? ([
          [0.3, 0.34],
          [0.7, 0.66],
        ] as const)
      : ([
          [0.28, 0.3],
          [0.72, 0.34],
          [0.5, 0.72],
        ] as const);
  for (const [u, v] of spots) {
    const x = Math.max(-e, Math.min(e, x0 + u));
    const z = Math.max(-e, Math.min(e, z0 + v));
    borderPlant(k, x, z, g, tall * k.R(0.85, 1.15));
  }
}

// ------------------------------------------------------------------ places inside the wall

const edgeOf = (k: Kit, rim: number) => k.HALF + rim;
function inGlasshouse(k: Kit, x: number, z: number, rim: number) {
  const e = edgeOf(k, rim);
  return z < -e + 3.05 && x > -e * 0.3 && x < e * 0.42;
}

/** The shed's middle along the west wall, between two eyes' rooms. */
const SHED_Z = -0.3;

function inShed(k: Kit, x: number, z: number, rim: number) {
  const e = edgeOf(k, rim);
  return x < -e + 3.1 && Math.abs(z - SHED_Z) < 1.8;
}

/** The ground's height under a point inside the wall (the island's own terraces). */
function groundIn(k: Kit, x: number, z: number) {
  return k.groundAt(x, z);
}

// ------------------------------------------------------------------ the wall

function wall(k: Kit, rim: number) {
  const e = edgeOf(k, rim);
  const { p, solid } = k;
  const t = 0.45;
  const brick = { top: p("coping"), side: p("brick"), low: p("brickLow") };
  const coping = { top: p("coping"), side: p("copingSide") };
  const mortar = p("mortar");
  const lantern = p("lantern", { lit: [0.35, 0.6, 3.2] });
  const iron = { top: p("iron"), side: p("iron") };
  const cells = Math.round(e * 2);
  // [side, is it a tall (back) wall]
  for (const side of ["n", "w", "s", "e"] as const) {
    const back = side === "n" || side === "w";
    const H = back ? 2.5 : 0.62;
    for (let i = 0; i < cells; i++) {
      const a0 = -e + i;
      const a1 = a0 + 1;
      // The wall's own strip, and the ground under its middle
      const [x0, z0, x1, z1] =
        side === "n"
          ? [a0, -e, a1, -e + t]
          : side === "s"
            ? [a0, e - t, a1, e]
            : side === "w"
              ? [-e, a0, -e + t, a1]
              : [e - t, a0, e, a1];
      // The gate, in the middle of the front wall
      const mid = Math.abs(a0 + 0.5) < 1.1;
      if (side === "s" && mid) continue;
      const g = groundIn(k, (x0 + x1) / 2, (z0 + z1) / 2);
      const y1 = g + H;
      solid.box(x0, g - 1.4, z0, x1, y1, z1, brick);
      solid.box(
        x0 - (side === "w" || side === "e" ? 0.06 : 0),
        y1,
        z0 - (side === "n" || side === "s" ? 0.06 : 0),
        x1 + (side === "w" || side === "e" ? 0.06 : 0),
        y1 + 0.1,
        z1 + (side === "n" || side === "s" ? 0.06 : 0),
        coping,
      );
      // Courses of mortar on the face the camera sees
      if (back) {
        for (let y = g + 0.22; y < y1 - 0.05; y += 0.22) {
          if (side === "n") {
            solid.quad(
              [
                [x0, y, z1 + 0.004],
                [x1, y, z1 + 0.004],
                [x1, y + 0.025, z1 + 0.004],
                [x0, y + 0.025, z1 + 0.004],
              ],
              [0, 0, 1],
              [mortar, mortar, mortar, mortar],
            );
          } else {
            solid.quad(
              [
                [x1 + 0.004, y, z0],
                [x1 + 0.004, y + 0.025, z0],
                [x1 + 0.004, y + 0.025, z1],
                [x1 + 0.004, y, z1],
              ],
              [1, 0, 0],
              [mortar, mortar, mortar, mortar],
            );
          }
        }
      }
      // Piers every four cells, a lantern on some
      if (i % 4 === 0 || (side === "s" && Math.abs(a0 + 0.5 - 2) < 0.6)) {
        const px = (x0 + x1) / 2;
        const pz = (z0 + z1) / 2;
        const PH = back
          ? H + 0.3
          : side === "s" && Math.abs(a0 + 0.5 - 2) < 0.6
            ? 1.3
            : H + 0.2;
        solid.cbox(px, pz, 0.66, 0.66, g - 1.4, g + PH, brick);
        solid.cbox(px, pz, 0.78, 0.78, g + PH, g + PH + 0.1, coping);
        ball(solid, px, g + PH + 0.3, pz, 0.2, coping, {
          segments: 8,
          tiers: 5,
        });
        if (back && i % 8 === 4) {
          const lx = side === "n" ? px : px + 0.42;
          const lz = side === "n" ? pz + 0.42 : pz;
          solid.cbox(lx, lz, 0.2, 0.2, g + 1.6, g + 1.64, iron);
          k.glow.cbox(lx, lz, 0.16, 0.16, g + 1.3, g + 1.6, {
            top: lantern,
            side: lantern,
          });
        }
      }
    }
  }
  // The gate's piers and a white gate, ajar
  const gz = e - t / 2;
  const g = groundIn(k, 0, e - 1);
  for (const gx of [-1.1, 1.1]) {
    solid.cbox(gx, gz, 0.6, 0.6, g - 1.4, g + 1.15, brick);
    solid.cbox(gx, gz, 0.72, 0.72, g + 1.15, g + 1.25, coping);
    ball(solid, gx, g + 1.45, gz, 0.2, coping, { segments: 8, tiers: 5 });
  }
  const white = { top: p("frame"), side: p("frame"), low: p("frameSide") };
  // One leaf shut, the other swung in
  for (let i = 0; i < 4; i++) {
    solid.cbox(
      -0.72 + i * 0.22,
      gz,
      0.07,
      0.05,
      g + 0.02,
      g + 0.9 - i * 0.03,
      white,
    );
    solid.cbox(
      0.78,
      gz - 0.12 - i * 0.22,
      0.05,
      0.07,
      g + 0.02,
      g + 0.9 - i * 0.03,
      white,
    );
  }
  for (const y of [0.22, 0.68]) {
    solid.box(-0.8, g + y, gz - 0.03, 0, g + y + 0.06, gz + 0.03, white);
    solid.box(0.75, g + y, gz - 0.85, 0.81, g + y + 0.06, gz - 0.05, white);
  }
}

/** Climbing roses fanned on the back walls' inner faces, and an espaliered pear. */
function climbers(k: Kit, rim: number) {
  const e = edgeOf(k, rim);
  const t = 0.45;
  const leaf = {
    top: k.p("borderLeaf"),
    side: k.p("borderLeaf"),
    low: k.p("roseLeafLow"),
    sway: [0, 6] as const,
  };
  for (const side of ["n", "w"] as const) {
    for (let a = -e + 1.6; a < e - 1; a += k.R(1.6, 2.4)) {
      const x = side === "n" ? a : -e + t + 0.16;
      const z = side === "n" ? -e + t + 0.16 : a;
      if (inGlasshouse(k, x, z + 0.4, rim) || inShed(k, x + 0.4, z + 0.4, rim))
        continue;
      const g = groundIn(
        k,
        side === "n" ? x : x + 0.6,
        side === "n" ? z + 0.6 : z,
      );
      // An espaliered pear now and then on the west wall
      if (side === "w" && k.rand() > 0.6) {
        k.solid.cbox(x, z, 0.08, 0.08, g, g + 2.1, { top: k.p("trunk") });
        for (const y of [0.6, 1.1, 1.6, 2.05]) {
          k.solid.box(
            x - 0.03,
            g + y,
            z - 0.75,
            x + 0.05,
            g + y + 0.06,
            z + 0.75,
            { top: k.p("trunk") },
          );
          for (let j = 0; j < 6; j++) {
            const zz = z - 0.7 + j * 0.28;
            k.leaf.cbox(
              x + 0.06,
              zz,
              0.12,
              0.2,
              g + y + 0.02,
              g + y + 0.2,
              leaf,
            );
            if (j % 2)
              k.solid.cbox(x + 0.13, zz, 0.08, 0.08, g + y - 0.1, g + y, {
                top: k.p("pear"),
              });
          }
        }
        continue;
      }
      // A fan of rose stems and leaf clumps up to the coping
      for (let j = 0; j < 9; j++) {
        const spread = (j / 8 - 0.5) * 1.3;
        const y = g + 0.3 + k.rand() * 1.9;
        const w = k.R(0.3, 0.55);
        const along = spread * ((y - g) / 2.2);
        const cx = side === "n" ? x + along : x;
        const cz = side === "n" ? z : z + along;
        k.leaf.cbox(
          cx,
          cz,
          side === "n" ? w : 0.24,
          side === "n" ? 0.24 : w,
          y,
          y + w * 0.7,
          leaf,
        );
        for (let b = 0; b < 3; b++) {
          const bx = cx + (side === "n" ? k.R(-w / 2, w / 2) : 0.13);
          const bz = cz + (side === "n" ? 0.13 : k.R(-w / 2, w / 2));
          k.leaf.cbox(
            bx,
            bz,
            0.1,
            0.1,
            y + k.R(0, w * 0.6),
            y + k.R(0, w * 0.6) + 0.09,
            {
              top: k.p("climber"),
              side: k.p("climber"),
              sway: [0, 6],
            },
          );
        }
      }
    }
  }
}

// ------------------------------------------------------------------ the glasshouse and the shed

/** A lean-to glasshouse against the back wall: a brick plinth, a white frame, glass, staging with pots inside. */
function glasshouse(k: Kit, rim: number) {
  const e = edgeOf(k, rim);
  const { p, solid } = k;
  const xa = -e * 0.3 + 0.3;
  const xb = e * 0.42 - 0.3;
  const za = -e + 0.45;
  const zb = -e + 3;
  const g = Math.max(
    groundIn(k, xa, zb - 0.5),
    groundIn(k, xb, zb - 0.5),
    groundIn(k, (xa + xb) / 2, zb - 0.5),
  );
  const hf = 1.35;
  const hb = 2.35;
  const brick = { top: p("coping"), side: p("brick"), low: p("brickLow") };
  solid.box(xa, g - 1, zb - 0.16, xb, g + 0.36, zb, brick);
  solid.box(xa, g - 1, za, xa + 0.16, g + 0.36, zb, brick);
  solid.box(xb - 0.16, g - 1, za, xb, g + 0.36, zb, brick);
  // Inside: a floor, staging along the front with pots and plants, tomatoes at the back
  solid.box(xa + 0.16, g, za, xb - 0.16, g + 0.02, zb - 0.16, {
    top: p("bedSoil"),
  });
  const teak = { top: p("teak"), side: p("teakSide") };
  solid.box(xa + 0.3, g + 0.62, zb - 0.85, xb - 0.3, g + 0.68, zb - 0.25, teak);
  for (let x = xa + 0.5; x < xb - 0.3; x += 0.42) {
    solid.prism(
      x,
      zb - 0.55,
      g + 0.68,
      g + 0.84,
      0.12,
      6,
      p("bedSoil"),
      p("terracotta"),
    );
    const flower = k.rand() > 0.4;
    ball(
      k.leaf,
      x,
      g + 0.96,
      zb - 0.55,
      0.16,
      {
        top: flower ? p("geranium") : p("borderLeaf"),
        side: p("borderLeaf"),
        low: p("roseLeafLow"),
      },
      { segments: 6, tiers: 3 },
    );
  }
  for (let x = xa + 0.6; x < xb - 0.4; x += 0.7) {
    k.leaf.cbox(x, za + 0.5, 0.3, 0.25, g, g + 1.7, {
      top: p("borderLeaf"),
      side: p("borderLeaf"),
      low: p("roseLeafLow"),
      sway: [g, 4],
    });
    for (let j = 0; j < 3; j++) {
      solid.cbox(
        x + k.R(-0.12, 0.12),
        za + 0.64,
        0.08,
        0.08,
        g + 0.5 + j * 0.4,
        g + 0.58 + j * 0.4,
        { top: p("apple") },
      );
    }
  }
  // The white frame: posts along the front and ends, the ridge, the glazing bars
  const white = { top: p("frame"), side: p("frame"), low: p("frameSide") };
  const roofY = (z: number) => g + hb + ((z - za) / (zb - za)) * (hf - hb);
  for (
    let x = xa;
    x <= xb + 1e-6;
    x += (xb - xa) / Math.round((xb - xa) / 0.8)
  ) {
    solid.cbox(x, zb - 0.08, 0.06, 0.06, g + 0.36, g + hf, white);
    // A bar down the roof's slope
    const bars = 6;
    for (let j = 0; j < bars; j++) {
      const z0 = za + ((zb - za) * j) / bars;
      const z1 = za + ((zb - za) * (j + 1)) / bars;
      solid.box(x - 0.03, roofY(z1), z0, x + 0.03, roofY(z0) + 0.05, z1, white);
    }
  }
  solid.box(xa, g + hf, zb - 0.12, xb, g + hf + 0.06, zb, white);
  solid.box(xa, g + hb, za, xb, g + hb + 0.08, za + 0.12, white);
  for (const x of [xa + 0.08, xb - 0.08]) {
    for (let z = za + 0.6; z < zb; z += 0.6) {
      solid.cbox(x, z, 0.06, 0.06, g + 0.36, roofY(z), white);
    }
  }
  // The glass: see-through, left out of the shading's depth pass
  const material = new THREE.MeshStandardMaterial({
    color: 0xe8_f6_f8,
    transparent: true,
    opacity: 0.22,
    roughness: 0.08,
    metalness: 0.1,
    depthWrite: false,
  });
  const holder = new THREE.Group();
  holder.userData.offCode = true;
  k.add(holder);
  const glass = k.geoOf({ holder, material, untracked: true });
  const pane = p("glass");
  const ids = [pane, pane, pane, pane] as const;
  quadToward(
    glass,
    [
      [xa, roofY(za), za],
      [xb, roofY(za), za],
      [xb, roofY(zb), zb],
      [xa, roofY(zb), zb],
    ],
    [0, 1, 0.4],
    ids,
  );
  quadToward(
    glass,
    [
      [xa, g + 0.36, zb - 0.04],
      [xb, g + 0.36, zb - 0.04],
      [xb, g + hf, zb - 0.04],
      [xa, g + hf, zb - 0.04],
    ],
    [0, 0, 1],
    ids,
  );
  for (const x of [xa + 0.04, xb - 0.04]) {
    quadToward(
      glass,
      [
        [x, g + 0.36, za],
        [x, g + 0.36, zb],
        [x, roofY(zb), zb],
        [x, roofY(za), za],
      ],
      [x > 0 ? 1 : -1, 0, 0],
      ids,
    );
  }
  hideFromDepthPass(k, glass);
}

/** Keeps a see-through mesh out of the shading's depth pass (an override material ignores transparency). */
function hideFromDepthPass(k: Kit, geo: Geo) {
  let hooked = false;
  k.onLight(() => {
    const mesh = geo.mesh;
    if (hooked || !mesh) return;
    hooked = true;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.renderOrder = 2;
    mesh.onBeforeRender = (_renderer, scene) => {
      if (scene.overrideMaterial) mesh.geometry.setDrawRange(0, 0);
    };
    mesh.onAfterRender = () => {
      mesh.geometry.setDrawRange(0, Number.POSITIVE_INFINITY);
    };
  });
}

/** A potting shed against the west wall: painted boards, a shingle roof, a lit window, a water butt and pots. */
function shed(k: Kit, rim: number) {
  const e = edgeOf(k, rim);
  const { p, solid } = k;
  const x0 = -e + 0.5;
  const x1 = -e + 2.6;
  const z0 = SHED_Z - 1.3;
  const z1 = SHED_Z + 1.3;
  const g = Math.max(
    groundIn(k, x0, z0),
    groundIn(k, x1, z1),
    groundIn(k, x1, z0),
    groundIn(k, x0, z1),
  );
  const wallP = {
    top: p("shedWall"),
    side: p("shedWall"),
    low: p("shedWallLow"),
  };
  const H = 1.3;
  solid.box(x0, g - 0.6, z0, x1, g + H, z1, wallP);
  // Boards: darker lines down the face to the garden
  const line = p("shedWallLow");
  for (let z = z0 + 0.2; z < z1; z += 0.2) {
    solid.quad(
      [
        [x1 + 0.004, g, z],
        [x1 + 0.004, g + H, z],
        [x1 + 0.004, g + H, z + 0.025],
        [x1 + 0.004, g, z + 0.025],
      ],
      [1, 0, 0],
      [line, line, line, line],
    );
  }
  // A pitched shingle roof, its ridge along z, in steps
  const roof = { top: p("shedRoof"), side: p("shedRoofSide") };
  const steps = 5;
  for (let i = 0; i < steps; i++) {
    const inset = (i / steps) * ((x1 - x0) / 2 + 0.1);
    solid.box(
      x0 - 0.14 + inset,
      g + H + i * 0.13,
      z0 - 0.14,
      x1 + 0.14 - inset,
      g + H + (i + 1) * 0.13,
      z1 + 0.1,
      roof,
    );
  }
  // A window and a door on the garden side; the window lit at night
  const lit = p("window", { lit: [0.9, 1.6, 3.6] });
  const white = { top: p("frame"), side: p("frame") };
  solid.box(x1, g + 0.55, z0 + 0.3, x1 + 0.04, g + 1.1, z0 + 1.2, white);
  k.glow.box(x1 + 0.03, g + 0.6, z0 + 0.36, x1 + 0.05, g + 1.05, z0 + 1.14, {
    top: lit,
    side: lit,
  });
  solid.box(x1, g, z0 + 1.5, x1 + 0.05, g + 1.12, z0 + 2.15, {
    top: p("teak"),
    side: p("teakSide"),
  });
  // A water butt and a stack of pots
  solid.prism(
    x1 + 0.35,
    z0 + 0.3,
    g,
    g + 0.7,
    0.28,
    10,
    p("barrel"),
    p("barrelSide"),
  );
  for (let i = 0; i < 4; i++) {
    solid.prism(
      x1 + 0.3 + (i % 2) * 0.3,
      z1 + 0.25,
      g + Math.floor(i / 2) * 0.22,
      g + Math.floor(i / 2) * 0.22 + 0.22,
      0.14,
      8,
      p("terracotta"),
      p("terracottaSide"),
    );
  }
  // A spade and a fork leaning on the front
  for (const dz of [1.25, 1.38]) {
    solid.box(x1 + 0.06, g, z0 + dz, x1 + 0.1, g + 1.05, z0 + dz + 0.04, {
      top: p("teak"),
    });
    solid.box(x1 + 0.1, g, z0 + dz - 0.06, x1 + 0.12, g + 0.22, z0 + dz + 0.1, {
      top: p("metal"),
    });
  }
}

// ------------------------------------------------------------------ on the lawn

function lawnThings(k: Kit, rim: number) {
  const e = edgeOf(k, rim);
  const { p, solid } = k;
  // A teak bench against the west wall, facing the garden
  {
    const x = -e + 0.9;
    const z = e * 0.35;
    const g = groundIn(k, x, z);
    const teak = { top: p("teak"), side: p("teak"), low: p("teakSide") };
    solid.box(x - 0.2, g + 0.32, z - 0.8, x + 0.22, g + 0.38, z + 0.8, teak);
    solid.box(x - 0.24, g + 0.38, z - 0.8, x - 0.18, g + 0.85, z + 0.8, teak);
    for (const dz of [-0.75, 0.75]) {
      solid.box(
        x - 0.22,
        g,
        z + dz - 0.04,
        x + 0.22,
        g + 0.6,
        z + dz + 0.04,
        teak,
      );
    }
  }
  // A wheelbarrow on the front lawn, with a heap of cuttings
  {
    const x = -e * 0.45;
    const z = e - 2.9;
    const g = groundIn(k, x, z);
    const metal = { top: p("barrel"), side: p("barrelSide") };
    solid.box(x - 0.45, g + 0.25, z - 0.3, x + 0.35, g + 0.55, z + 0.3, metal);
    solid.prism(x + 0.5, z, g, g + 0.04, 0.2, 8, p("iron"), p("iron"));
    solid.box(x + 0.42, g + 0.02, z - 0.06, x + 0.58, g + 0.22, z + 0.06, {
      top: p("iron"),
    });
    for (const dz of [-0.24, 0.24]) {
      solid.box(
        x - 1,
        g + 0.4,
        z + dz - 0.03,
        x - 0.4,
        g + 0.46,
        z + dz + 0.03,
        { top: p("teak") },
      );
      solid.box(x - 0.45, g, z + dz - 0.03, x - 0.39, g + 0.28, z + dz + 0.03, {
        top: p("metal"),
      });
    }
    ball(
      k.leaf,
      x - 0.05,
      g + 0.58,
      z,
      0.3,
      { top: p("borderLeaf"), side: p("borderLeaf"), low: p("roseLeafLow") },
      { segments: 7, squash: 0.6, tiers: 3 },
    );
  }
  // A watering can by the east border
  {
    const x = e - 2.9;
    const z = -e * 0.2;
    const g = groundIn(k, x, z);
    const can = { top: p("barrel"), side: p("barrelSide") };
    solid.prism(x, z, g, g + 0.32, 0.16, 10, p("barrel"), p("barrelSide"));
    solid.box(x + 0.12, g + 0.15, z - 0.03, x + 0.45, g + 0.2, z + 0.03, can);
    solid.box(x + 0.4, g + 0.18, z - 0.06, x + 0.48, g + 0.3, z + 0.06, can);
    solid.box(x - 0.03, g + 0.32, z - 0.14, x + 0.03, g + 0.42, z + 0.14, can);
  }
  // Terracotta pots of geraniums by the gate
  for (const gx of [-1.9, 1.9]) {
    const g = groundIn(k, gx, e - 1);
    solid.prism(
      gx,
      e - 1,
      g,
      g + 0.36,
      0.26,
      10,
      p("terracotta"),
      p("terracottaSide"),
    );
    ball(
      k.leaf,
      gx,
      g + 0.5,
      e - 1,
      0.3,
      { top: p("geranium"), side: p("borderLeaf"), low: p("roseLeafLow") },
      { segments: 8, squash: 0.8, tiers: 4 },
    );
  }
}

// ------------------------------------------------------------------ outside: the orchard and the pond

function orchard(k: Kit, at: (x: number, z: number) => number, rim: number) {
  const e = edgeOf(k, rim);
  const trunk = { top: k.p("trunk"), side: k.p("trunk") };
  const tree = (x: number, z: number) => {
    const g = at(x, z);
    const s = k.R(0.9, 1.1);
    const pick = k.rand() > 0.5 ? 0 : 1;
    const crown = {
      top: k.p("treeTop", { pick, jit: 0.03 }),
      side: k.p("treeSide", { pick }),
      low: k.p("treeLow", { pick }),
    };
    k.solid.cbox(x, z, 0.22, 0.22, g - 0.2, g + 1.3 * s, trunk);
    const turn = k.rand() * Math.PI;
    puff(k.leaf, x, g + 1.2 * s, z, 1.15 * s, 1.15 * s, crown, 0.3 * s, turn);
    puff(
      k.leaf,
      x + 0.35 * s,
      g + 1.95 * s,
      z - 0.25 * s,
      0.7 * s,
      0.75 * s,
      crown,
      0,
      turn + 1,
    );
    puff(
      k.leaf,
      x - 0.4 * s,
      g + 1.8 * s,
      z + 0.3 * s,
      0.6 * s,
      0.6 * s,
      crown,
      0,
      turn + 2,
    );
    for (let n = 0; n < 7; n++) {
      const a = k.rand() * Math.PI * 2;
      const y = g + k.R(1.3, 1.7) * s;
      k.solid.cbox(
        x + Math.cos(a) * 1.08 * s,
        z + Math.sin(a) * 1.08 * s,
        0.13,
        0.13,
        y,
        y + 0.13,
        { top: k.p("apple") },
      );
    }
  };
  // Behind the back wall, their crowns over it
  for (let j = 0; j < 3; j++) {
    for (let x = -e * 0.35 + (j % 2) * 1.5; x < e + 7; x += 3) {
      tree(x, -e - 2.2 - j * 2.8);
    }
  }
  // Down the east side
  for (let i = 0; i < 2; i++) {
    for (let z = -e + 2 + (i % 2) * 1.5; z < -e * 0.1; z += 3) {
      tree(e + 2.4 + i * 2.8, z);
    }
  }
}

/** Where the orchard stands (no field trees or hedgerows there). */
const inOrchard = (e: number, x: number, z: number) =>
  (z < -e && z > -e - 10.5 && x > -e * 0.35 - 2 && x < e + 9) ||
  (x > e && x < e + 7 && z > -e - 1 && z < -e * 0.1 + 1);

/** The pond's middle and size, outside the front wall to the left of the gate. */
const pondAt = (e: number) => ({ x: -e * 0.55, z: e + 3.4, r: 2.3 });

function gardenPond(k: Kit, at: (x: number, z: number) => number, rim: number) {
  const e = edgeOf(k, rim);
  const { x: cx, z: cz, r } = pondAt(e);
  let g = Number.NEGATIVE_INFINITY;
  for (let a = 0; a < 8; a++) {
    g = Math.max(g, at(cx + Math.cos(a) * r, cz + Math.sin(a) * r));
  }
  g = Math.max(g, at(cx, cz));
  k.solid.prism(
    cx,
    cz,
    g - 0.6,
    g + 0.1,
    r + 0.35,
    16,
    k.p("pondEdge"),
    k.p("pondEdge"),
  );
  k.solid.prism(
    cx,
    cz,
    g + 0.1,
    g + 0.12,
    r,
    16,
    k.p("pondWater"),
    k.p("pondEdge"),
  );
  for (let i = 0; i < 8; i++) {
    const a = k.rand() * Math.PI * 2;
    const d = k.R(0.4, r - 0.4);
    const x = cx + Math.cos(a) * d;
    const z = cz + Math.sin(a) * d;
    k.solid.prism(x, z, g + 0.12, g + 0.14, 0.26, 7, k.p("lily"), k.p("lily"));
    if (k.rand() > 0.5)
      k.solid.cbox(x, z, 0.12, 0.12, g + 0.14, g + 0.22, {
        top: k.p("climber"),
      });
  }
  // Reeds at the back, a duck on the water
  for (let i = 0; i < 34; i++) {
    const a = k.R(Math.PI * 1.05, Math.PI * 1.75);
    const d = k.R(r - 0.2, r + 0.3);
    k.leaf.cbox(
      cx + Math.cos(a) * d,
      cz + Math.sin(a) * d,
      0.05,
      0.05,
      g,
      g + k.R(0.6, 1.1),
      {
        top: k.p("reed"),
        side: k.p("reed"),
        sway: [g, 1.2],
      },
    );
  }
  const duck = { top: k.p("duck"), side: k.p("duck") };
  k.solid.box(cx + 0.5, g + 0.12, cz + 0.2, cx + 0.9, g + 0.3, cz + 0.42, duck);
  k.solid.box(
    cx + 0.82,
    g + 0.3,
    cz + 0.25,
    cx + 0.95,
    g + 0.48,
    cz + 0.37,
    duck,
  );
  k.solid.box(cx + 0.95, g + 0.38, cz + 0.28, cx + 1.05, g + 0.43, cz + 0.34, {
    top: k.p("bee"),
  });
}

// ------------------------------------------------------------------ what moves

/** Bees and butterflies over the border and the meadow; fireflies at night. Never over the code. */
function fliers(k: Kit, at: (x: number, z: number) => number, rim: number) {
  const e = edgeOf(k, rim);
  const half = k.HALF;
  const band = half + rim / 2;
  const colour = new THREE.Color();
  // Butterflies: two wings each, flapping
  const count = 14;
  const wings = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.22, 0.16),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: true }),
    count * 2,
  );
  wings.frustumCulled = false;
  const WING = [0xfb_f6_ee, 0xf6_c0_4a, 0x9a_c8_f0, 0xf0_8a_b0, 0xe8_7a_3a];
  const flies = Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2 + k.R(-0.2, 0.2);
    const out = i % 3 === 0 ? k.R(e + 2, e + 8) : band;
    // On the band round the square, or out over the meadow
    const m = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    const cx = (Math.cos(a) / m) * out;
    const cz = (Math.sin(a) / m) * out;
    colour.setHex(WING[i % WING.length] as number);
    wings.setColorAt(i * 2, colour);
    wings.setColorAt(i * 2 + 1, colour);
    return {
      cx,
      cz,
      r: k.R(0.4, 0.9),
      sp: k.R(0.4, 0.8),
      ph: k.rand() * 6,
      g: at(cx, cz),
    };
  });
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e3 = new THREE.Euler();
  const pos = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const inner = half + 0.35;
  k.mover({
    object: wings,
    update: (time) => {
      for (const [i, f] of flies.entries()) {
        let x = f.cx + Math.sin(time * f.sp + f.ph) * f.r;
        let z = f.cz + Math.sin(time * f.sp * 1.3 + f.ph * 2) * f.r * 0.7;
        // Pushed back out of the square, should a loop reach in
        const mm = Math.max(Math.abs(x), Math.abs(z));
        if (mm < inner) {
          x *= inner / mm;
          z *= inner / mm;
        }
        const y = Math.max(f.g, 0) + 0.9 + Math.sin(time * 2.1 + f.ph) * 0.25;
        const flap = Math.sin(time * 14 + f.ph) * 0.9;
        const heading = time * f.sp + f.ph;
        for (const side of [0, 1]) {
          e3.set(-Math.PI / 2, heading, side ? flap : -flap, "YXZ");
          q.setFromEuler(e3);
          pos.set(
            x + (side ? 0.08 : -0.08) * Math.cos(heading),
            y,
            z - (side ? 0.08 : -0.08) * Math.sin(heading),
          );
          wings.setMatrixAt(i * 2 + side, m.compose(pos, q, one));
        }
      }
      wings.instanceMatrix.needsUpdate = true;
    },
  });
  // Bees: small and quick, over the border along the walls
  const bees = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.08, 0.06, 0.12),
    new THREE.MeshBasicMaterial({ color: 0xf2_c0_30 }),
    24,
  );
  bees.frustumCulled = false;
  const swarm = Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2;
    const m2 = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    const out = e - 1.2;
    const cx = (Math.cos(a) / m2) * out;
    const cz = (Math.sin(a) / m2) * out;
    return {
      cx,
      cz,
      ph: k.rand() * 9,
      g: groundIn(
        k,
        Math.max(-e + 1, Math.min(e - 1, cx)),
        Math.max(-e + 1, Math.min(e - 1, cz)),
      ),
    };
  });
  k.mover({
    object: bees,
    update: (time) => {
      for (const [i, b] of swarm.entries()) {
        const x = b.cx + Math.sin(time * 1.7 + b.ph) * 0.45;
        const z = b.cz + Math.cos(time * 2.3 + b.ph) * 0.45;
        const y = b.g + 0.9 + Math.sin(time * 3 + b.ph) * 0.2;
        bees.setMatrixAt(i, m.makeTranslation(x, y, z));
      }
      bees.instanceMatrix.needsUpdate = true;
    },
  });
  // Fireflies over the meadow at night
  const glow = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.07, 0.07, 0.07),
    new THREE.MeshBasicMaterial({ color: 0xe8_ff_7a, fog: false }),
    50,
  );
  glow.frustumCulled = false;
  glow.visible = false;
  const lights = Array.from({ length: 50 }, () => {
    const a = k.rand() * Math.PI * 2;
    const out = k.R(e + 1, e + 12);
    const m2 = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    const cx = (Math.cos(a) / m2) * out;
    const cz = (Math.sin(a) / m2) * out;
    return { cx, cz, ph: k.rand() * 9, g: at(cx, cz) };
  });
  let night = false;
  k.onLight((light) => {
    night = light === "night";
    glow.visible = night;
  });
  k.mover({
    object: glow,
    update: (time) => {
      for (const [i, f] of lights.entries()) {
        const x = f.cx + Math.sin(time * 0.3 + f.ph) * 0.8;
        const z = f.cz + Math.cos(time * 0.37 + f.ph) * 0.8;
        bees.visible = true;
        glow.setMatrixAt(
          i,
          m.makeTranslation(
            x,
            f.g + 0.6 + Math.sin(time * 0.8 + f.ph) * 0.3,
            z,
          ),
        );
      }
      glow.instanceMatrix.needsUpdate = true;
      glow.visible = night;
    },
  });
}

/** Everything round the flowers' code (its `props`). */
function props(k: Kit, theme: IslandTheme) {
  const land = landSetting(
    k,
    { rim: theme.rim, hill: theme.hill, windows: [0.5, 1.2, 2.4] },
    (x, z) => {
      const e = edgeOf(k, theme.rim);
      const pond = pondAt(e);
      return (
        inOrchard(e, x, z) || Math.hypot(x - pond.x, z - pond.z) < pond.r + 1.2
      );
    },
  );
  wall(k, theme.rim);
  climbers(k, theme.rim);
  glasshouse(k, theme.rim);
  shed(k, theme.rim);
  lawnThings(k, theme.rim);
  orchard(k, land.at, theme.rim);
  gardenPond(k, land.at, theme.rim);
  fliers(k, land.at, theme.rim);
}

export const flowersGarden = {
  apron,
  props,
};
