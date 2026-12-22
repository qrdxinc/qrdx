// The picture the server scores is the picture the page shows. The server's
// scan check (components/scene/generated/scan-check.ts) builds a generated
// scene with motion off, colours it and faces it (top-raster.ts
// buildFacedScene). The page (stage.ts buildContent) builds it with motion
// on or off, merges its still parts (merge.ts mergeByMaterial), recolours
// it in place when a palette is picked, fades its air as it turns and calls
// onTurn(1) to face you. From straight above the two must match pixel for
// pixel, for every form, level, palette and link, and recolouring in place
// must draw what a fresh build in that palette draws.
import { beforeAll, describe, expect, it } from "vitest";
import { SAFETY_LEVELS } from "@/components/scene/catalog";
import { generatedScene } from "@/components/scene/generated/adapter";
import { LONG_LINK, SHORT_LINK } from "@/components/scene/generated/scan-check";
import {
  rasterTopView,
  type TopViewPixels,
  topViewPixels,
} from "@/components/scene/generated/top-raster";
import { getSceneMatrix } from "@/components/scene/matrix";
import { mergeByMaterial } from "@/components/scene/merge";
import { partitionDark } from "@/components/scene/partition";
import { createRandom, seedFrom } from "@/components/scene/random";
import type { SceneDefinition } from "@/components/scene/scenes/types";
import { FORM_SPECS } from "./generated-support";

beforeAll(() => {
  globalThis.document ??= {
    createElement: () => ({ width: 0, height: 0, getContext: () => null }),
  } as unknown as Document;
});

const RASTER = { supersample: 1, width: 320 } as const;

interface Fadeable {
  setOpacity: (opacity: number) => void;
}

/**
 * The page's faced picture: built as stage.ts builds it (motion as given),
 * still parts merged, the palette picked in place after the first build,
 * the air faded out and the scene turned to face you.
 */
function pagePicture(
  definition: SceneDefinition,
  link: string,
  { first, shown, motion }: { first: string; motion: boolean; shown: string },
): TopViewPixels {
  const { dark, size } = getSceneMatrix(link);
  const rand = createRandom(seedFrom(`${definition.id}:${link}`));
  const built = definition.build({
    blocks: partitionDark(dark, definition.limits, rand),
    choice: { colour: first, frame: "fine", light: "day" },
    dark,
    motion,
    rand,
    size,
  });
  const parts = mergeByMaterial(built);
  (parts.userData.applyOptions as (options: { colour: string }) => void)({
    colour: shown,
  });
  // stage.ts: effects fade to 1 − smooth(0.15, 0.7, t), nothing at t = 1
  for (const effect of (parts.userData.effects as Fadeable[] | undefined) ??
    []) {
    effect.setOpacity(0);
  }
  (parts.userData.onTurn as (t: number) => void)(1);
  parts.updateMatrixWorld(true);
  return rasterTopView(parts, size, RASTER);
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
  for (const [form, spec] of FORM_SPECS) {
    for (const link of [SHORT_LINK, LONG_LINK]) {
      it(`${form}: the page's faced picture is the server's, at every level, in every palette, with motion on and off (${link.length} chars)`, () => {
        const palettes = spec.palettes.map((_, i) => `p${i}`);
        for (const level of SAFETY_LEVELS) {
          const definition = generatedScene(`Pic${form}`, spec, level);
          for (const colour of palettes) {
            const server = topViewPixels(definition, link, {
              colour,
              ...RASTER,
            });
            for (const motion of [true, false]) {
              const page = pagePicture(definition, link, {
                first: "p0",
                motion,
                shown: colour,
              });
              expect(
                differing(server, page),
                `${form} level ${level} ${colour} motion ${motion}`,
              ).toBe(0);
            }
          }
        }
      });
    }
  }

  it("recolours in place to exactly what a fresh build in that palette draws", () => {
    for (const [form, spec] of FORM_SPECS) {
      const definition = generatedScene(`Pic${form}`, spec, 0);
      const fresh = pagePicture(definition, SHORT_LINK, {
        first: "p2",
        motion: false,
        shown: "p2",
      });
      // p0 first, then p1, then p2: the page's palette picker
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
      const parts = mergeByMaterial(built);
      const apply = parts.userData.applyOptions as (options: {
        colour: string;
      }) => void;
      const turn = parts.userData.onTurn as (t: number) => void;
      for (const colour of ["p1", "p2"]) {
        apply({ colour });
        turn(1);
      }
      parts.updateMatrixWorld(true);
      expect(differing(fresh, rasterTopView(parts, size, RASTER)), form).toBe(
        0,
      );
    }
  });
});
