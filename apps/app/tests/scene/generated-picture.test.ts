// The picture the server scores is the picture the page shows. The server's
// scan check (components/scene/generated/scan-check.ts) builds a generated
// scene with motion off, colours it and faces it (top-raster.ts
// buildFacedScene). The page (stage.ts buildContent) builds it with motion
// on or off (an island merges its own still parts), recolours it in place
// when a palette is picked, runs its movers frame by frame and turns only
// the camera to face you. From straight above the two must match pixel for
// pixel, for every hand-written spec (tests/scene/generated-support.ts), at
// the level the spec asks for and the plainest, in every palette and every
// light the page offers (scan-bars.ts SCAN_LIGHTS: the check builds each
// palette once and relights it, as the page does), on both links, at any
// moment of the movers' loop, and recolouring or relighting in place must
// draw what a fresh build in that palette and light draws.
import { beforeAll, describe, expect, it } from "vitest";
import type { LightId } from "@/components/scene/catalog";
import { generatedScene } from "@/components/scene/generated/adapter";
import {
  LONG_LINK,
  SCAN_LIGHTS,
  SHORT_LINK,
} from "@/components/scene/generated/scan-check";
import {
  buildFacedScene,
  faceAndColour,
  rasterTopView,
  type TopViewPixels,
} from "@/components/scene/generated/top-raster";
import { getSceneMatrix } from "@/components/scene/matrix";
import { partitionDark } from "@/components/scene/partition";
import { createRandom, seedFrom } from "@/components/scene/random";
import type { SceneDefinition } from "@/components/scene/scenes/types";
import { HAND_SPECS } from "./generated-support";

beforeAll(() => {
  globalThis.document ??= {
    createElement: () => ({ width: 0, height: 0, getContext: () => null }),
  } as unknown as Document;
});

const RASTER = { supersample: 1, width: 320 } as const;

/** A public id for a hand spec (12 base62 characters). */
const picId = (form: string) =>
  `Pic${form.replace(/[^a-z]/g, "")}`.slice(0, 12).padEnd(12, "0");

interface Fadeable {
  setOpacity: (opacity: number) => void;
}

/**
 * The page's faced picture: built as stage.ts builds an island (motion as
 * given; the kit merges its own still parts) in the first palette and light,
 * the palette and light picked in place after the first build, the movers at
 * `time`, any air faded out, and the scene faced (an island's turn is the
 * camera's alone).
 */
function pagePicture(
  definition: SceneDefinition,
  link: string,
  {
    first,
    firstLight = "day",
    light = "day",
    shown,
    motion,
    time = 0,
  }: {
    first: string;
    firstLight?: LightId;
    light?: LightId;
    motion: boolean;
    shown: string;
    time?: number;
  },
): TopViewPixels {
  const { dark, size } = getSceneMatrix(link);
  const rand = createRandom(seedFrom(`${definition.id}:${link}`));
  const built = definition.build({
    blocks: partitionDark(dark, definition.limits, rand),
    choice: { colour: first, frame: "fine", light: firstLight },
    dark,
    motion,
    rand,
    size,
  });
  const parts = built;
  (
    parts.userData.applyOptions as (options: {
      colour: string;
      light: LightId;
    }) => void
  )({ colour: shown, light });
  if (motion) {
    (parts.userData.onFrame as ((t: number) => void) | undefined)?.(time);
  }
  // stage.ts: effects fade to 1 − smooth(0.15, 0.7, t), nothing at t = 1
  for (const effect of (parts.userData.effects as Fadeable[] | undefined) ??
    []) {
    effect.setOpacity(0);
  }
  (parts.userData.onTurn as ((t: number) => void) | undefined)?.(1);
  parts.updateMatrixWorld(true);
  return rasterTopView(parts, size, { ...RASTER, light });
}

/** How many bytes differ between two rasters of the same size. */
function differing(a: TopViewPixels, b: TopViewPixels): number {
  expect(a.width).toBe(b.width);
  let count = 0;
  for (let i = 0; i < a.data.length; i++) {
    if (a.data[i] !== b.data[i]) count += 1;
  }
  return count;
}

describe("a generated scene's picture, server and page", () => {
  for (const [form, spec] of HAND_SPECS) {
    for (const link of [SHORT_LINK, LONG_LINK]) {
      it(`${form}: the page's faced picture is the server's, at levels 0 and 3, in every palette and light, with motion on and off (${link.length} chars)`, () => {
        const palettes = spec.palettes.map((_, i) => `p${i}`);
        for (const level of [0, 3] as const) {
          const definition = generatedScene(picId(form), spec, level);
          for (const colour of palettes) {
            // The check: one build a palette, relit for each light in turn
            const { group, size } = buildFacedScene(definition, link, {
              colour,
            });
            for (const light of SCAN_LIGHTS) {
              faceAndColour(group, colour, light);
              const server = rasterTopView(group, size, RASTER);
              for (const [motion, time] of [
                [false, 0],
                [true, 3.7],
              ] as const) {
                const page = pagePicture(definition, link, {
                  first: "p0",
                  light,
                  motion,
                  shown: colour,
                  time,
                });
                expect(
                  differing(server, page),
                  `${form} level ${level} ${colour} ${light} motion ${motion} at ${time}s`,
                ).toBe(0);
              }
            }
            // The page's movers at their start, by day
            faceAndColour(group, colour, "day");
            const day = rasterTopView(group, size, RASTER);
            const start = pagePicture(definition, link, {
              first: "p0",
              motion: true,
              shown: colour,
            });
            expect(
              differing(day, start),
              `${form} level ${level} ${colour} motion at 0s`,
            ).toBe(0);
          }
        }
      }, 300_000);
    }
  }

  it("relights in place to exactly what a fresh build in that light draws", () => {
    for (const [form, spec] of HAND_SPECS) {
      for (const level of [0, 3] as const) {
        const definition = generatedScene(picId(form), spec, level);
        const last = `p${spec.palettes.length - 1}`;
        for (const light of SCAN_LIGHTS) {
          const fresh = pagePicture(definition, SHORT_LINK, {
            first: last,
            firstLight: light,
            light,
            motion: false,
            shown: last,
          });
          // Built by day in the first palette, then the page's pickers
          const relit = pagePicture(definition, SHORT_LINK, {
            first: "p0",
            light,
            motion: false,
            shown: last,
          });
          expect(
            differing(fresh, relit),
            `${form} level ${level} ${light}`,
          ).toBe(0);
        }
      }
    }
  }, 300_000);
  it("recolours in place to exactly what a fresh build in that palette draws", () => {
    for (const [form, spec] of HAND_SPECS) {
      const definition = generatedScene(picId(form), spec, 0);
      const palettes = spec.palettes.map((_, i) => `p${i}`);
      const last = palettes.at(-1) as string;
      const fresh = pagePicture(definition, SHORT_LINK, {
        first: last,
        motion: false,
        shown: last,
      });
      // p0 first, then each in turn to the last: the page's palette picker
      const { dark, size } = getSceneMatrix(SHORT_LINK);
      const rand = createRandom(seedFrom(`${definition.id}:${SHORT_LINK}`));
      const built = definition.build({
        blocks: partitionDark(dark, definition.limits, rand),
        choice: { colour: "p0", frame: "fine", light: "day" },
        dark,
        motion: false,
        rand,
        size,
      });
      const parts = built;
      const apply = parts.userData.applyOptions as (options: {
        colour: string;
      }) => void;
      for (const colour of palettes.slice(1)) apply({ colour });
      parts.updateMatrixWorld(true);
      expect(differing(fresh, rasterTopView(parts, size, RASTER)), form).toBe(
        0,
      );
    }
  }, 300_000);
});
