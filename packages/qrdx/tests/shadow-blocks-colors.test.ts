// The shadow under the blocks finish on other colors (looks.ts
// resolveShadow; the rule, its measurements and the plain black-on-white
// edge are in tests/shadow-blocks.test.ts). Light modules on a dark
// background take SHADOW_BLOCKS_INK_SHARE_DARK, and a palette, brand
// colors, square eyes and smaller dots take the rule as black on white
// does: a dark ink is lowered to the edge of the room the code's colors
// leave, and the copy reads wherever the code reads without it, sharp (4
// to 20 px per module, jsQR and ZXing) and through the camera model.
import { describe, expect, it } from "vitest";
import { BLOCKS_SHADOWLESS_BODIES, resolveShadow } from "../src/looks";
import type { QRProps } from "../types";
import {
  BODY_PATTERN,
  SHADOW_BLOCKS_INK_SHARE,
  SHADOW_BLOCKS_INK_SHARE_DARK,
  SHADOW_BLOCKS_OFFSET_MAX,
} from "../types/constants";
import { PALETTE_PRESETS } from "../types/palettes";
import { INVERTED, PLAIN } from "./support/catalog";
import { SIZES, VALUES } from "./support/new-shapes";
import { missedRenders } from "./support/sharp-capture";

const MAX = SHADOW_BLOCKS_OFFSET_MAX;
/** Down-right and up-left, the directions the sweeps found hardest. */
const DIAGONALS = [
  [MAX, MAX],
  [-MAX, -MAX],
] as const;

const TAKING = BODY_PATTERN.filter(
  (body) => !BLOCKS_SHADOWLESS_BODIES.has(body)
);

/** The renders each shadow costs `base`: misses the code without it reads. */
async function lostTo(
  base: Omit<QRProps, "value">,
  shadows: NonNullable<QRProps["shadow"]>[]
): Promise<string[]> {
  const without = await missedRenders(base, VALUES, SIZES);
  const lost: string[] = [];
  for (const shadow of shadows) {
    const missed = await missedRenders({ ...base, shadow }, VALUES, SIZES);
    for (const render of missed) {
      if (!without.includes(render)) {
        lost.push(`${shadow.dx},${shadow.dy}: ${render}`);
      }
    }
  }
  return lost;
}

describe("light on dark under the blocks finish", () => {
  // #111827 reads 23.6 to both decoders; the edge ink sits the dark share
  // of the way to white
  const ink = `#${Math.round(23.6 + SHADOW_BLOCKS_INK_SHARE_DARK * (255 - 23.6))
    .toString(16)
    .padStart(2, "0")
    .repeat(3)}`;
  const shifts = [0.1, MAX].flatMap((d) => [
    [d, d],
    [d, 0],
    [-d, 0],
    [-d, -d],
  ]);

  it.each(TAKING)(
    "%s: the lightest ink the rule prints, at 0.1 of a module and the widest shift, reads wherever the code reads",
    async (body) => {
      const base = {
        ...INVERTED,
        finish: "blocks" as const,
        bodyPattern: body,
        level: "M" as const,
        size: 256,
      };
      const shadows = shifts.map(([dx, dy]) => ({
        color: ink,
        opacity: 1,
        dx,
        dy,
      }));
      for (const shadow of shadows) {
        expect(resolveShadow(shadow, base)?.opacity).toBeCloseTo(1, 1);
      }
      expect(await lostTo(base, shadows)).toEqual([]);
    },
    600_000
  );
});

describe("other colors and looks under the blocks finish", () => {
  const spectrum = PALETTE_PRESETS.find((item) => item.id === "spectrum")
    ?.colors as readonly string[];
  const looks: [string, Partial<QRProps>][] = [
    [
      "the spectrum palette",
      { fgColor: { type: "palette", colors: [...spectrum] } },
    ],
    [
      "brand colors",
      {
        fgColor: "#1e3a8a",
        bgColor: "#fef3c7",
        eyeColor: "#7c2d12",
        dotColor: "#166534",
      },
    ],
    ["square eyes", PLAIN],
    ["smaller dots", { moduleScale: 0.8 }],
  ];
  for (const [name, look] of looks) {
    it.each(["square", "rounded", "stitch", "pixel", "liquid"] as const)(
      `%s with ${name}: a black ink, lowered by the rule, reads wherever the code reads`,
      async (body) => {
        const base = {
          finish: "blocks" as const,
          bodyPattern: body,
          level: "M" as const,
          size: 256,
          ...look,
        };
        // Black at full opacity: the rule lowers it to the edge of the room
        const shadows = DIAGONALS.map(([dx, dy]) => ({
          color: "#000000",
          opacity: 1,
          dx,
          dy,
        }));
        for (const shadow of shadows) {
          const drawn = resolveShadow(shadow, base)?.opacity ?? 0;
          expect(drawn).toBeGreaterThan(0);
          expect(drawn).toBeLessThanOrEqual(SHADOW_BLOCKS_INK_SHARE + 1e-9);
        }
        expect(await lostTo(base, shadows)).toEqual([]);
      },
      600_000
    );
  }

  it.each(["square", "rounded", "stitch", "pixel"] as const)(
    "%s: the default shadow, drawn closer and lighter, reads wherever the code reads",
    async (body) => {
      const base = {
        bgColor: "#ffffff",
        fgColor: "#000000",
        finish: "blocks" as const,
        bodyPattern: body,
        level: "M" as const,
        size: 256,
      };
      // Black at 30%, 0.2 modules away: drawn at 20%, 0.15 away
      const drawn = resolveShadow({}, base);
      expect(drawn).toMatchObject({ dx: MAX, dy: MAX });
      expect(drawn?.opacity).toBeCloseTo(SHADOW_BLOCKS_INK_SHARE, 6);
      expect(await lostTo(base, [{}])).toEqual([]);
    },
    600_000
  );
});
