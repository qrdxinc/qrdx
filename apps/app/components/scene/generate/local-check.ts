import { SAFETY_LEVELS, type SafetyLevel } from "../catalog";
import type { SceneSpec } from "../generated/spec";
import type { ScorePixels } from "../scene-score-props";
import type { SceneDefinition } from "../scenes/types";

// The page's check of a generated scene on the person's own link, before it
// shows (generate spec, section 1, "The local check before the reveal").
// The server checked the spec on the two reference links only: the
// person's link never leaves the browser. Here the scene is built off
// screen through the adapter, its faced view drawn from above without a GPU
// (generated/top-raster.ts, the server check's own view: nothing is shown
// before it passes) and scored by the page's scan score (scene-score.ts, its
// worker). Below the bar the safety level goes up by one and it checks
// again, up to 3. The level it settles on goes into the share link as `s`,
// so every viewer and embed draws that picture without scoring.

/**
 * The person's link must score this or more: the score pill's line between
 * a pass and a low score (scene-score-pill.tsx).
 */
export const LOCAL_SCORE_BAR = 75;

/** What the check uses; tests pass their own. */
export interface LocalCheckTools {
  /** The scene at a safety level (generated/adapter.ts generatedScene) */
  build: (id: string, spec: SceneSpec, safety: SafetyLevel) => SceneDefinition;
  /** Its faced code from above, off screen, in a palette (`p0`…) */
  pixels: (
    definition: SceneDefinition,
    link: string,
    colour: string,
  ) => ScorePixels;
  /** The engine's score of those pixels for the link (0 to 100) */
  score: (
    pixels: ScorePixels,
    link: string,
    signal?: AbortSignal,
  ) => Promise<number>;
}

/** The page's own tools, loaded when first needed (three.js and the engine). */
export async function pageCheckTools(): Promise<LocalCheckTools> {
  const [
    { generatedScene },
    { topViewPixels },
    { SCORE_CODE_WIDTH, scoreScene },
  ] = await Promise.all([
    import("../generated/adapter"),
    import("../generated/top-raster"),
    import("../scene-score"),
  ]);
  return {
    build: generatedScene,
    pixels: (definition, link, colour) =>
      topViewPixels(definition, link, { colour, width: SCORE_CODE_WIDTH }),
    score: async (pixels, link, signal) =>
      (await scoreScene(pixels, link, signal)).score,
  };
}

export interface LocalCheckResult {
  /** The level to draw */
  safety: SafetyLevel;
  /** Its score on the person's link */
  score: number;
  /** False only when even level 3 is under the bar (it is drawn anyway; the score pill says so) */
  passed: boolean;
}

/** A turn for the page between the steps (each raster is a moment of work). */
const breathe = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });

/**
 * The lowest safety level, from `from` (the server's level, the scene's
 * `spec.safety`) up to 3, whose picture scores LOCAL_SCORE_BAR or more on
 * `link` in `colour`. Rejects with the signal's reason when aborted.
 */
export async function checkSceneLocally(
  {
    colour,
    from,
    id,
    link,
    signal,
    spec,
  }: {
    colour: string;
    from: SafetyLevel;
    id: string;
    link: string;
    signal?: AbortSignal;
    spec: SceneSpec;
  },
  tools?: LocalCheckTools,
): Promise<LocalCheckResult> {
  const use = tools ?? (await pageCheckTools());
  let last: LocalCheckResult | null = null;
  for (const safety of SAFETY_LEVELS) {
    if (safety < from) continue;
    signal?.throwIfAborted();
    await breathe();
    signal?.throwIfAborted();
    const definition = use.build(id, spec, safety);
    const score = await use.score(
      use.pixels(definition, link, colour),
      link,
      signal,
    );
    last = { safety, score, passed: score >= LOCAL_SCORE_BAR };
    if (last.passed) return last;
  }
  return last as LocalCheckResult;
}
