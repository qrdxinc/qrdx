import { type LightId, SAFETY_LEVELS, type SafetyLevel } from "../catalog";
import { SCAN_BARS, SHORT_LINK } from "../generated/scan-bars";
import type { SceneSpec } from "../generated/spec";
import type { ScorePixels } from "../scene-score-props";
import type { SceneDefinition } from "../scenes/types";

// The page's check of a generated scene on the person's own link, before it
// shows (generate spec, section 1, "The local check before the reveal").
// The server checked the spec on the two reference links only: the
// person's link never leaves the browser. Here the scene is built off
// screen through the adapter, its faced view drawn from above without a GPU
// (generated/top-raster.ts, the server check's own view: nothing is shown
// before it passes) in the palette and light on the stage, and scored by the
// page's scan score (scene-score.ts, its worker). Below the bar the safety
// level goes up by one and it checks again, up to 3. The level it settles on
// goes into the share link as `s`, so every viewer and embed draws that
// picture without scoring.

/**
 * The score the person's link must reach: the server check's own bars
 * (generated/scan-bars.ts SCAN_BARS, the live scenes' parity with a plain
 * code), so the page never refuses a level the server kept. A link whose
 * code has no more modules than the short reference link's is held to the
 * short bar; a bigger code to the long bar, the server's lowest.
 */
export function localScanBar(modules: number, shortModules: number): number {
  return modules <= shortModules ? SCAN_BARS.short : SCAN_BARS.long;
}

/** What the check uses; tests pass their own. */
export interface LocalCheckTools {
  /** The scene at a safety level (generated/adapter.ts generatedScene) */
  build: (id: string, spec: SceneSpec, safety: SafetyLevel) => SceneDefinition;
  /** Its faced code from above, off screen, in a palette (`p0`…) and a light */
  pixels: (
    definition: SceneDefinition,
    link: string,
    colour: string,
    light: LightId,
  ) => ScorePixels;
  /** Modules across a link's code, without the quiet zone (matrix.ts) */
  modules: (link: string) => number;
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
    { getSceneMatrix },
    { SCORE_CODE_WIDTH, scoreScene },
  ] = await Promise.all([
    import("../generated/adapter"),
    import("../generated/top-raster"),
    import("../matrix"),
    import("../scene-score"),
  ]);
  return {
    build: generatedScene,
    modules: (link) => getSceneMatrix(link).size,
    pixels: (definition, link, colour, light) =>
      topViewPixels(definition, link, {
        colour,
        light,
        width: SCORE_CODE_WIDTH,
      }),
    score: async (pixels, link, signal) =>
      (await scoreScene(pixels, link, signal)).score,
  };
}

export interface LocalCheckResult {
  /** The level to draw */
  safety: SafetyLevel;
  /** Its score on the person's link */
  score: number;
  /** The bar it was held to (localScanBar) */
  bar: number;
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
 * `spec.safety`) up to 3, whose picture scores the link's bar (localScanBar)
 * or more on `link` in `colour` and `light`. Rejects with the signal's
 * reason when aborted.
 */
export async function checkSceneLocally(
  {
    colour,
    from,
    id,
    light,
    link,
    signal,
    spec,
  }: {
    colour: string;
    from: SafetyLevel;
    id: string;
    light: LightId;
    link: string;
    signal?: AbortSignal;
    spec: SceneSpec;
  },
  tools?: LocalCheckTools,
): Promise<LocalCheckResult> {
  const use = tools ?? (await pageCheckTools());
  const bar = localScanBar(use.modules(link), use.modules(SHORT_LINK));
  let last: LocalCheckResult | null = null;
  for (const safety of SAFETY_LEVELS) {
    if (safety < from) continue;
    signal?.throwIfAborted();
    await breathe();
    signal?.throwIfAborted();
    const definition = use.build(id, spec, safety);
    const score = await use.score(
      use.pixels(definition, link, colour, light),
      link,
      signal,
    );
    last = { bar, safety, score, passed: score >= bar };
    if (last.passed) return last;
  }
  return last as LocalCheckResult;
}
