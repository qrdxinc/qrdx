import type { SceneSpec } from "./spec";

// The contract of the scan check every generated scene passes before it is
// kept (generate spec, section 2, "How the scan score is guaranteed"). The
// check itself (./scan-check.ts, checkGeneratedScene) builds the scene with
// the id `gen:<id>`, so it scores the same picture the page draws, and walks
// the safety ladder 0 → 3. The server's runner (lib/scenes/generate-run.ts)
// takes any function of this type, so its tests use a fake.

/**
 * Engine scan scores (0-100), one per palette and light: palette by palette
 * in the spec's order, each in the lights' order (./scan-bars.ts
 * SCAN_LIGHTS), up to the first score under its bar.
 */
export interface GeneratedSceneScores {
  /** On https://qrdx.dev (bar: SCAN_BARS.short) */
  short: number[];
  /** On the 105-character link the scene tests use (bar: SCAN_BARS.long) */
  long: number[];
}

/** RGBA pixels of the code and its quiet zone, seen from straight above (top-raster.ts). */
export interface SceneRaster {
  data: Uint8ClampedArray;
  width: number;
  height: number;
  /** Light modules round the code in the picture */
  quiet: number;
}

/** Scores one raster for one link (the engine's getScanScoreFromPixels). */
export type SceneRasterScorer = (
  raster: SceneRaster,
  link: string,
) => Promise<number> | number;

export interface GeneratedSceneCheckOptions {
  /** Scores each raster; the engine's own scorer when absent (tests pass a fake) */
  score?: SceneRasterScorer;
  /** Milliseconds since the epoch by which the check must answer */
  deadlineMs: number;
  /** The request's signal: an abort stops the check (it rejects with the signal's reason) */
  signal?: AbortSignal;
}

export type GeneratedSceneCheckResult =
  | {
      ok: true;
      /** The first safety level (0 as specified … 3 plainest) that passed every check */
      safety: 0 | 1 | 2 | 3;
      scores: GeneratedSceneScores;
    }
  | {
      ok: false;
      /** No level passed (level 3 failing is a bug, logged loudly by the check) */
      reason: "not-scannable";
      /** The last level's scores, when it got as far as scoring */
      scores: GeneratedSceneScores | null;
    }
  | {
      ok: false;
      /** The deadline came first */
      reason: "timeout";
    };

/** checkGeneratedScene(spec, id, options): `id` is the scene's public id. */
export type GeneratedSceneCheck = (
  spec: SceneSpec,
  id: string,
  options: GeneratedSceneCheckOptions,
) => Promise<GeneratedSceneCheckResult>;
