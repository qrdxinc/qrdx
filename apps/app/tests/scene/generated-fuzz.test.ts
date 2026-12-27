// Generated scenes from answers nobody wrote: a seeded stream of random
// model answers (any ground, any part, eye, landmark, surroundings, shape
// and look ids whether they fit or not, weights past their bounds and not numbers,
// festival dressing anywhere) made strict by the sanitiser, each drawn by the world
// adapter in Node. Every one, as specified and at the plainest, passes the
// island kit's own picture checks (tests/scene/island.test.ts) on both
// links in every palette and light, with no colour missing; and at level 3,
// the plainest picture the server's scan check can fall back to, every one
// reaches the bars on both links in every palette and every light the page
// offers (the engine's own score, as the server scores it), or a scene
// could be kept that nobody can scan.
//
// The normal suite draws a fixed 9 of the stream's specs, the first on each
// ground, to stay near 2 minutes. The full run draws all 36:
//   QRDX_SCENE_FUZZ=full bun x vitest run tests/scene/generated-fuzz.test.ts
import { beforeAll, describe, expect, it } from "vitest";
import { generatedScene } from "@/components/scene/generated/adapter";
import { sanitizeSceneSpec } from "@/components/scene/generated/sanitize";
import {
  engineScore,
  LONG_LINK,
  SCAN_BARS,
  SCAN_LIGHTS,
  SHORT_LINK,
} from "@/components/scene/generated/scan-check";
import {
  type SceneSpec,
  type SceneSpecModelOutput,
  SPEC_LIGHTS,
} from "@/components/scene/generated/spec";
import {
  buildFacedScene,
  faceAndColour,
  rasterTopView,
} from "@/components/scene/generated/top-raster";
import {
  CENTRE_IDS,
  EYE_IDS,
  GROUND_IDS,
  GROUNDS,
  LOOK_IDS,
  PART_IDS,
  PLAN_IDS,
  partsFor,
  SHAPE_IDS,
  SURROUND_IDS,
  surroundsFor,
} from "@/components/scene/generated/world-vocab";
import { getSceneMatrix } from "@/components/scene/matrix";
import { partitionDark } from "@/components/scene/partition";
import { createRandom, seedFrom } from "@/components/scene/random";
import { SCORE_CODE_WIDTH } from "@/components/scene/scene-score-props";
import { missingColours } from "./generated-support";
import { islandProblems } from "./island-checks";

beforeAll(() => {
  globalThis.document ??= {
    createElement: () => ({ width: 0, height: 0, getContext: () => null }),
  } as unknown as Document;
});

/** How many sanitised specs the stream makes. */
const SPECS = 36;
/** All of them with QRDX_SCENE_FUZZ=full, else the first on each ground. */
const FULL = process.env.QRDX_SCENE_FUZZ === "full";
const BATCH = 3;

type Random = () => number;
const one = <T>(r: Random, list: readonly T[]): T =>
  list[Math.floor(r() * list.length)] as T;
const count = (r: Random, most: number) => Math.floor(r() * (most + 1));
const weight = (r: Random): unknown =>
  r() < 0.1 ? "lots" : Math.round((r() * 9 - 1) * 10) / 10;

const NAMES = ["Market day", "Harbour", "Party cake", "Harvest", "Meadow"];

/** A model answer from a seed: anything the model schema lets through. */
function randomAnswer(seed: number): SceneSpecModelOutput {
  const r = createRandom(seed);
  const ground = one(r, GROUND_IDS);
  // Mostly the ground's own and borrowed parts, some from anywhere
  const parts = (side: "dark" | "light") =>
    Array.from({ length: 1 + count(r, 7) }, () => ({
      part: r() < 0.75 ? one(r, partsFor(ground, side)).id : one(r, PART_IDS),
      weight: weight(r) as number,
    }));
  return {
    refused: false,
    refusal: null,
    name: one(r, NAMES),
    line: "A small world drawn for the random answers test.",
    ground,
    dark: parts("dark"),
    light: parts("light"),
    eye: one(r, EYE_IDS),
    centre: r() < 0.4 ? one(r, CENTRE_IDS) : null,
    festive: r() < 0.4,
    palettes: Array.from({ length: 1 + count(r, 3) }, () => ({
      name: one(r, ["Dusk", "Leaf", "Ember 9", "Sea"]),
      look:
        r() < 0.7
          ? one(r, GROUNDS[ground].looks)
          : (one(r, LOOK_IDS) as (typeof LOOK_IDS)[number]),
    })),
    // Mostly surroundings the ground stands in; some left open (the
    // sanitiser picks them by the description); it gives the ground its
    // own for any other
    surround:
      r() < 0.6
        ? one(r, surroundsFor(ground))
        : r() < 0.5
          ? null
          : one(r, SURROUND_IDS),
    // Any shape on any ground: the sanitiser drops one the ground can't take
    shape: r() < 0.5 ? one(r, SHAPE_IDS) : null,
    // Any plan or none: the sanitiser drops another ground's, picks an open one
    plan: r() < 0.5 ? one(r, PLAN_IDS) : null,
    // Any light or none: the sanitiser keeps golden and night
    lighting: r() < 0.5 ? one(r, SPEC_LIGHTS) : null,
  };
}

/** The first SPECS answers the sanitiser makes strict, with their seeds. */
function sanitisedSpecs(): { seed: number; spec: SceneSpec }[] {
  const specs: { seed: number; spec: SceneSpec }[] = [];
  for (let seed = 1; specs.length < SPECS && seed < SPECS * 4; seed++) {
    const spec = sanitizeSceneSpec(randomAnswer(seed), {
      seed: `a random answer ${seed}`,
    });
    if (spec) specs.push({ seed, spec });
  }
  return specs;
}

const ALL = sanitisedSpecs();
const RUN = FULL
  ? ALL
  : GROUND_IDS.flatMap((ground) => {
      const first = ALL.find(({ spec }) => spec.ground === ground);
      return first ? [first] : [];
    });

describe("generated scenes from random answers", () => {
  it(`the sanitiser makes ${SPECS} random answers strict, on every ground`, () => {
    expect(ALL.length).toBe(SPECS);
    for (const ground of GROUND_IDS) {
      expect(
        ALL.filter(({ spec }) => spec.ground === ground).length,
        ground,
      ).toBeGreaterThan(0);
    }
  });

  it(`draws ${FULL ? `all ${SPECS}` : "the first on each ground"}`, () => {
    expect(RUN.length).toBe(FULL ? SPECS : GROUND_IDS.length);
  });

  for (let from = 0; from < RUN.length; from += BATCH) {
    const batch = RUN.slice(from, from + BATCH);
    it(`seeds ${batch.map(({ seed }) => seed).join(", ")}: levels 0 and 3 pass the island kit's checks, and level 3 reaches the bars on both links in every palette and light`, async () => {
      for (const { seed, spec } of batch) {
        const id = `Fuzz${String(seed).padStart(8, "0")}`;
        const palettes = spec.palettes.map((_, i) => `p${i}`);
        for (const [link, bar] of [
          [SHORT_LINK, SCAN_BARS.short],
          [LONG_LINK, SCAN_BARS.long],
        ] as const) {
          const { dark, size } = getSceneMatrix(link);
          for (const safety of [0, 3] as const) {
            const definition = generatedScene(id, spec, safety);
            // Seeded as the stage and the scan check seed it
            const rand = createRandom(seedFrom(`${definition.id}:${link}`));
            const group = definition.build({
              blocks: partitionDark(dark, definition.limits, rand),
              choice: { colour: "p0", frame: "fine", light: "day" },
              dark,
              motion: true,
              rand,
              size,
            });
            const where = `seed ${seed} (${spec.ground}) level ${safety} on the ${link.length}-character link`;
            expect(
              islandProblems(group, dark, size, palettes, [...SCAN_LIGHTS]),
              where,
            ).toEqual([]);
            const apply = group.userData.applyOptions as (options: {
              colour: string;
            }) => void;
            for (const colour of palettes) {
              apply({ colour });
              expect(missingColours(group), `${where} ${colour}`).toBe(0);
            }
            if (safety !== 3) continue;
            for (const colour of palettes) {
              // As the check draws them: one build a palette, relit
              const faced = buildFacedScene(definition, link, { colour });
              for (const light of SCAN_LIGHTS) {
                faceAndColour(faced.group, colour, light);
                const score = await engineScore(
                  rasterTopView(faced.group, faced.size, {
                    width: SCORE_CODE_WIDTH,
                  }),
                  link,
                );
                expect(
                  score,
                  `${where} ${colour} ${light}`,
                ).toBeGreaterThanOrEqual(bar);
              }
            }
          }
        }
      }
    }, 600_000);
  }
});
