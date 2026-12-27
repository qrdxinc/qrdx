import * as D from "../scenes/diwali";
import { type EyeSlot, type Kit, windowsOn } from "../scenes/island-kit";

/**
 * The plain haveli courtyard, a generated square's eye: the live Diwali
 * scene's haveli walls (rows of lit windows, small lights strung under the
 * parapet, the gate on the side the camera sees) round its pale courtyard
 * and the rangoli laid flush in its floor, in the scene's own paints,
 * without the corner towers, their domes and the central hall. An eye with
 * no landmark needs its core 2.5 over everything near it (the island kit's
 * eye check, tests/scene/generated-world.test.ts), so the core holds the
 * courtyard's old neem tree, the scene's own tree grown tall, its crown
 * inside the core.
 */
export const haveliCourt = (k: Kit, eye: EyeSlot) => {
  const { g, x0, z0, index } = eye;
  const x1 = x0 + 7;
  const z1 = z0 + 7;
  const tall = index === 0 ? 1.2 : 1;
  const i = 0.07;
  const wall = {
    top: k.p("haveliTop"),
    side: k.p("haveli"),
    low: k.p("haveliLow"),
  };
  const WH = 1.5 * tall;
  // diwali.ts haveli's walls, as drawn there
  const ring = (ax0: number, az0: number, ax1: number, az1: number) => {
    k.solid.box(ax0, g, az0, ax1, g + WH, az1, wall);
    windowsOn(
      k,
      ax0,
      az0,
      ax1,
      az1,
      g + 0.6 * tall,
      0.26,
      true,
      undefined,
      D.CALM,
    );
    D.lightsOn(k, ax0, az0, ax1, az1, g + WH - 0.08);
  };
  ring(x0 + i, z0 + i, x1 - i, z0 + 1 - i);
  ring(x0 + i, z1 - 1 + i, x1 - i, z1 - i);
  ring(x0 + i, z0 + 1 - i, x0 + 1 - i, z1 - 1 + i);
  ring(x1 - 1 + i, z0 + 1 - i, x1 - i, z1 - 1 + i);
  // The gate on the face towards the camera
  const door = { top: k.p("door"), side: k.p("door") };
  if (index === 1) {
    k.solid.box(
      x0 + 3.1,
      g,
      z1 - i - 0.01,
      x0 + 3.9,
      g + 1,
      z1 - i + 0.005,
      door,
    );
  } else {
    k.solid.box(
      x1 - i - 0.01,
      g,
      z0 + 3.1,
      x1 - i + 0.005,
      g + 1,
      z0 + 3.9,
      door,
    );
  }
  // The courtyard's neem on the core: its crown 0.86 of the core across
  D.neemTree(
    k,
    {
      area: 9,
      c: eye.c + 2,
      dark: true,
      g,
      h: 3,
      r: eye.r + 2,
      w: 3,
      x0: x0 + 2 + i,
      x1: x0 + 5 - i,
      z0: z0 + 2 + i,
      z1: z0 + 5 - i,
      zone: "middle",
    },
    NEEM_SCALE * tall,
  );
  // The rangoli laid flush in the courtyard's floor (it stays the floor from above)
  for (let r = 1; r <= 5; r++) {
    for (let c = 1; c <= 5; c++) {
      if (r >= 2 && r <= 4 && c >= 2 && c <= 4) continue;
      D.rangoliOn(
        k,
        {
          area: 1,
          c: eye.c + c,
          dark: false,
          g,
          h: 1,
          r: eye.r + r,
          w: 1,
          x0: x0 + c,
          x1: x0 + c + 1,
          z0: z0 + r,
          z1: z0 + r + 1,
          zone: "middle",
        },
        g,
        0.004,
      );
    }
  }
};

/** The neem's size: its top about 4 over the courtyard (diwali.ts neemTree tops near 1.04 × scale). */
const NEEM_SCALE = 4;
