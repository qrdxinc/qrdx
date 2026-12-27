import { SAFETY_LEVELS } from "../catalog";
import { SCORE_CODE_WIDTH, sceneScoreProps } from "../scene-score-props";
import { generatedScene } from "./adapter";
import type {
  GeneratedSceneCheck,
  GeneratedSceneScores,
  SceneRasterScorer,
} from "./check-types";
import { topViewPixels } from "./top-raster";

// The server's scan check of a generated scene before it is kept (generate
// spec, section 2, "How the scan score is guaranteed"; lib/scenes/
// scene-check.ts loads it): for safety 0, 1, 2 and 3 in turn, the scene is
// built through ./adapter.ts as the page builds it (id `gen:<id>`, the same
// seed), turned to face you, drawn from above without a GPU
// (./top-raster.ts) and scored by the engine on the two links the built-in
// scenes are held to, for every palette: the short link first (palette 0,
// then the others), then the long one. The first level where every score
// reaches its bar is the scene's safety level. It stops at the first score
// under its bar, between scores it checks the deadline and the request's
// signal, and it gives the event loop a turn so one check doesn't hold the
// server's other requests.
//
// The kit's structural rules the spec puts before the scores are held by
// the organic adapter as it draws, not checked here per request: every dark
// tile is made dark (organic-look.ts darkTile, TILE_MAX), light modules
// stay the slab's cream, families are one calm hue (./sanitize.ts) and
// accents keep within 5 % of the dark modules (organic-adapter.ts). The
// tests hold them for every form, level and palette and for random specs
// (tests/scene/generated-adapter.test.ts, generated-fuzz.test.ts).

/** The short link the built-in scenes are held to: 100 on it. */
export const SHORT_LINK = "https://qrdx.dev";
/** The 105-character link the built-in scenes' tests use: 75 or more on it. */
export const LONG_LINK =
  "https://qrdx.dev/scan?ref=holiday-card&utm_source=social&utm_medium=share&utm_campaign=winter-026&lang=fr";

/** The scores a generated scene must reach on each link (the built-in scenes' bar). */
export const SCAN_BARS = { short: 100, long: 75 } as const;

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
        const raster = topViewPixels(definition, link, {
          colour,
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
