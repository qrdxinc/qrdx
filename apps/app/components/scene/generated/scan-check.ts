import { SAFETY_LEVELS } from "../catalog";
import { SCORE_CODE_WIDTH, sceneScoreProps } from "../scene-score-props";
import { generatedScene } from "./adapter";
import type {
  GeneratedSceneCheck,
  GeneratedSceneScores,
  SceneRasterScorer,
} from "./check-types";
import { LONG_LINK, SCAN_BARS, SCAN_LIGHTS, SHORT_LINK } from "./scan-bars";
import { buildFacedScene, faceAndColour, rasterTopView } from "./top-raster";

// The server's scan check of a generated scene before it is kept (generate
// spec, section 2, "How the scan score is guaranteed"; lib/scenes/
// scene-check.ts loads it): for safety 0, 1, 2 and 3 in turn, the scene is
// built through ./adapter.ts as the page builds it (id `gen:<id>`, the same
// seed), turned to face you, drawn from above without a GPU
// (./top-raster.ts) and scored by the engine on the two links the built-in
// scenes are held to, for every palette in every light the page offers
// (./scan-bars.ts): the short link first (palette 0, then the others), then
// the long one; each palette is built once and recoloured for each light, as
// the page changes lights without a rebuild. The first level where every
// score reaches its bar is the scene's safety level. It stops at the first score
// under its bar, between scores it checks the deadline and the request's
// signal, and it gives the event loop a turn so one check doesn't hold the
// server's other requests.
//
// The kit's structural rules the spec puts before the scores are held by
// the island kit as it draws, not checked here per request: every part is a
// live scene's own, on its own ground's island, so dark modules keep dark
// tops and light ones the pale floor (scenes/island-kit.ts, TOP_DARK and
// TOP_PALE). The tests hold them for every ground, level and palette and for
// random specs (tests/scene/generated-adapter.test.ts, generated-fuzz.test.ts).

export {
  LONG_LINK,
  SCAN_BARS,
  SCAN_LIGHTS,
  SHORT_LINK,
} from "./scan-bars";

/** The engine's score of a raster, as the page scores its faced view. */
export const engineScore: SceneRasterScorer = async (raster, link) => {
  const { getScanScoreFromPixels } = await import("qrdx/core");
  const result = await getScanScoreFromPixels(
    sceneScoreProps(raster, link),
    raster,
  );
  return result.score;
};

/** A turn for the event loop between scores. */
const yieldTurn = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });

const timedOut = { ok: false, reason: "timeout" } as const;

export const checkGeneratedScene: GeneratedSceneCheck = async (
  spec,
  id,
  { score = engineScore, deadlineMs, signal },
) => {
  const palettes = spec.palettes.map((_, index) => `p${index}`);
  let last: GeneratedSceneScores | null = null;
  for (const safety of SAFETY_LEVELS) {
    signal?.throwIfAborted();
    if (Date.now() > deadlineMs) return timedOut;
    const definition = generatedScene(id, spec, safety);
    const scores: GeneratedSceneScores = { short: [], long: [] };
    last = scores;
    let passed = true;
    for (const [link, bar, list] of [
      [SHORT_LINK, SCAN_BARS.short, scores.short],
      [LONG_LINK, SCAN_BARS.long, scores.long],
    ] as const) {
      for (const colour of palettes) {
        signal?.throwIfAborted();
        if (Date.now() > deadlineMs) return timedOut;
        const { group, size } = buildFacedScene(definition, link, { colour });
        for (const light of SCAN_LIGHTS) {
          signal?.throwIfAborted();
          if (Date.now() > deadlineMs) return timedOut;
          faceAndColour(group, colour, light);
          const raster = rasterTopView(group, size, {
            width: SCORE_CODE_WIDTH,
          });
          const value = await score(raster, link);
          list.push(value);
          await yieldTurn();
          if (value < bar) {
            passed = false;
            break;
          }
        }
        if (!passed) break;
      }
      if (!passed) break;
    }
    if (passed) return { ok: true, safety, scores };
    if (safety === 3) {
      // The plainest picture failing is a bug in the adapter, never the spec
      console.error(
        JSON.stringify({
          event: "scene_generate.level3_failed",
          id,
          scores,
        }),
      );
    }
  }
  return { ok: false, reason: "not-scannable", scores: last };
};
