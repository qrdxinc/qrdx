// Generated scenes from answers nobody wrote: a seeded stream of random
// model answers (any form, any list ids, numbers past their bounds, any hex
// colours) made strict by the sanitiser, each drawn by the organic adapter
// in Node. At safety level 3, the plainest picture the server's scan check
// can fall back to, every one must reach the built-in scenes' bars on both
// links in every palette (the engine's own score, as the server scores it),
// or a scene could be kept that nobody can scan. At levels 0 and 3 every
// one keeps dark modules dark and light ones light from straight above.
import { beforeAll, describe, expect, it } from "vitest";
import { generatedScene } from "@/components/scene/generated/adapter";
import { sanitizeSceneSpec } from "@/components/scene/generated/sanitize";
import {
  engineScore,
  LONG_LINK,
  SCAN_BARS,
  SHORT_LINK,
} from "@/components/scene/generated/scan-check";
import {
  MODEL_FORMS,
  type SceneSpec,
  type SceneSpecModelOutput,
  SPEC_AMBIENCE,
  SPEC_EYE_PIECES,
  SPEC_MATERIALS,
  SPEC_MOTIFS,
  SPEC_SHAPES,
  SPEC_THINGS,
  SPEC_TONES,
  SPEC_TOPPERS,
  SPEC_ZONES,
} from "@/components/scene/generated/spec";
import {
  buildFacedScene,
  faceAndColour,
  rasterTopView,
} from "@/components/scene/generated/top-raster";
import { getSceneMatrix } from "@/components/scene/matrix";
import { createRandom } from "@/components/scene/random";
import { SCORE_CODE_WIDTH } from "@/components/scene/scene-score-props";
import { topViewBreaks } from "./generated-support";

beforeAll(() => {
  globalThis.document ??= {
    createElement: () => ({ width: 0, height: 0, getContext: () => null }),
  } as unknown as Document;
});

/** How many sanitised specs the run draws (the brief asks for at least 200). */
const SPECS = 210;
const BATCH = 15;

type Random = () => number;
const one = <T>(r: Random, list: readonly T[]): T =>
  list[Math.floor(r() * list.length)] as T;
const between = (r: Random, low: number, high: number) =>
  low + r() * (high - low);
const count = (r: Random, most: number) => Math.floor(r() * (most + 1));
const anyHex = (r: Random) =>
  `#${Math.floor(r() * 0x1_00_00_00)
    .toString(16)
    .padStart(6, "0")}`;

const NAMES = ["Garden tree", "Winter fir", "Party cake", "Harvest", "Meadow"];

/** A model answer from a seed: anything the model schema lets through. */
function randomAnswer(seed: number): SceneSpecModelOutput {
  const r = createRandom(seed);
  const palettes = Array.from({ length: 1 + count(r, 2) }, (_, i) => ({
    name: `${one(r, ["Leaf", "Berry", "Frost", "Ember", "Sea"])}${i > 0 ? " tone" : ""}`,
    family: [anyHex(r), anyHex(r), anyHex(r)],
    accents: Array.from({ length: 1 + count(r, 3) }, () => anyHex(r)),
    pale: Array.from({ length: 1 + count(r, 1) }, () => anyHex(r)),
    eye: anyHex(r),
  }));
  return {
    refused: false,
    refusal: null,
    name: one(r, NAMES),
    line: "A small scene drawn for the random answers test.",
    subject: {
      form: one(r, MODEL_FORMS),
      reach: between(r, 0.2, 1),
      height: between(r, 0, 0.8),
      tiers: Math.round(between(r, 0, 7)),
      lobes: Math.round(between(r, -1, 10)),
      trunk: between(r, -0.02, 0.14),
      rim: between(r, -0.02, 0.25),
      lift: between(r, -0.2, 1.2),
      tone: one(r, SPEC_TONES),
      wall: one(r, SPEC_MATERIALS),
    },
    zones: Array.from({ length: count(r, 6) }, () => ({
      zone: one(r, SPEC_ZONES),
      t: between(r, -0.2, 1.2),
      v: between(r, 0.2, 1.2),
    })),
    shapes: Array.from({ length: count(r, 5) }, () => ({
      shape: one(r, SPEC_SHAPES),
      points: Math.round(between(r, 2, 14)),
      size: between(r, 0, 0.8),
      offset: [between(r, -0.7, 0.7), between(r, -0.7, 0.7)],
      onDark: Math.round(between(r, -1.4, 4)),
      onLight: Math.round(between(r, -1.4, 2)),
      raised: between(r, -0.2, 1.2),
    })),
    things: Array.from({ length: count(r, 7) }, () => ({
      thing: one(r, SPEC_THINGS),
      on: one(r, ["dark", "light"] as const),
      where: one(r, ["inside", "outside", "any"] as const),
      zone: r() < 0.4 ? one(r, SPEC_ZONES) : null,
      kind: one(r, ["accent", "counted"] as const),
      amount: between(r, -0.1, 1.2),
      span: Math.round(between(r, 0, 3)),
      rise: between(r, -0.05, 0.25),
      colour: Math.round(between(r, -1, 5)),
    })),
    eyePiece: one(r, SPEC_EYE_PIECES),
    topper: one(r, SPEC_TOPPERS),
    motif: one(r, SPEC_MOTIFS),
    ambience: one(r, SPEC_AMBIENCE),
    palettes,
  };
}

/** The first SPECS answers the sanitiser makes strict, with their seeds. */
function sanitisedSpecs(): { seed: number; spec: SceneSpec }[] {
  const specs: { seed: number; spec: SceneSpec }[] = [];
  for (let seed = 1; specs.length < SPECS && seed < SPECS * 3; seed++) {
    const spec = sanitizeSceneSpec(randomAnswer(seed));
    if (spec) specs.push({ seed, spec });
  }
  return specs;
}

const ALL = sanitisedSpecs();

describe("generated scenes from random answers", () => {
  it(`the sanitiser makes at least ${SPECS} random answers strict, over every form the model may write`, () => {
    expect(ALL.length).toBe(SPECS);
    for (const form of MODEL_FORMS) {
      expect(
        ALL.filter(({ spec }) => spec.subject.form === form).length,
        form,
      ).toBeGreaterThan(10);
    }
  });

  for (let from = 0; from < SPECS; from += BATCH) {
    const batch = ALL.slice(from, from + BATCH);
    it(`specs ${from + 1} to ${from + batch.length}: level 3 reaches the bars on both links in every palette, and every level 0 and 3 picture keeps the top-view rule`, async () => {
      for (const { seed, spec } of batch) {
        const palettes = spec.palettes.map((_, i) => `p${i}`);
        for (const [link, bar] of [
          [SHORT_LINK, SCAN_BARS.short],
          [LONG_LINK, SCAN_BARS.long],
        ] as const) {
          const { dark } = getSceneMatrix(link);
          // The picture as specified keeps the rule too
          const first = buildFacedScene(
            generatedScene(`Fuzz${seed}`, spec, 0),
            link,
            { colour: "p0" },
          );
          for (const colour of palettes) {
            faceAndColour(first.group, colour);
            expect(
              topViewBreaks(
                rasterTopView(first.group, first.size, {
                  supersample: 1,
                  width: 320,
                }),
                dark,
              ),
              `seed ${seed} level 0 ${colour} ${link.length}`,
            ).toEqual([]);
          }
          const plainest = buildFacedScene(
            generatedScene(`Fuzz${seed}`, spec, 3),
            link,
            { colour: "p0" },
          );
          for (const colour of palettes) {
            faceAndColour(plainest.group, colour);
            const raster = rasterTopView(plainest.group, plainest.size, {
              width: SCORE_CODE_WIDTH,
            });
            expect(
              topViewBreaks(raster, dark),
              `seed ${seed} level 3 ${colour} ${link.length}`,
            ).toEqual([]);
            const score = await engineScore(raster, link);
            expect(
              score,
              `seed ${seed} (${spec.subject.form}) level 3 ${colour} on the ${link.length}-character link`,
            ).toBeGreaterThanOrEqual(bar);
          }
        }
      }
    }, 240_000);
  }
});
