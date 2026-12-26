import {
  generatedDefinitionId,
  generatedSceneKey,
  type SafetyLevel,
  toSafetyLevel,
} from "../catalog";
import type { SceneDefinition } from "../scenes/types";
import { sceneKitAdapter } from "./kit-adapter";
import type { SceneSpec } from "./spec";

// The seam every generated scene is drawn through: the page (the stage, the
// local check before a new scene shows, the video), the embed and the
// server's scan check (./scan-check.ts) all call `generatedScene`, so they
// draw the same picture for the same spec, safety level and link. The kit
// adapter behind it (./kit-adapter.ts) draws a QR Sekai island from the live
// scenes' parts (./world-adapter.ts); were it ever null again, this would
// throw and Generate would not be offered anywhere.

/** Thrown when no kit adapter is set (./kit-adapter.ts). */
export class GeneratedSceneNotBuiltError extends Error {
  constructor() {
    super(
      "Generated scenes are not built yet: the adapter from a scene spec to the scenes' kit (components/scene/generated/kit-adapter.ts) isn't written.",
    );
    this.name = "GeneratedSceneNotBuiltError";
  }
}

/** Whether generated scenes can be drawn here (a kit adapter is set). */
export function generatedScenesBuilt(): boolean {
  return sceneKitAdapter !== null;
}

/**
 * A generated scene as a scene definition, for its public id, its spec and
 * a safety level (0 to 3; anything else is 0). Its `id` is `gen:<id>`
 * whatever the adapter returned (the stage and the scan check seed the
 * picture from it, so both draw the same one) and its `key` names the
 * level (`gen:<id>:s<n>`), so the stage never shows one level's picture for
 * another's. Throws GeneratedSceneNotBuiltError when no adapter is set.
 */
export function generatedScene(
  id: string,
  spec: SceneSpec,
  safety: number,
): SceneDefinition {
  const adapt = sceneKitAdapter;
  if (!adapt) throw new GeneratedSceneNotBuiltError();
  const level: SafetyLevel = toSafetyLevel(safety);
  return {
    ...adapt(spec, level),
    id: generatedDefinitionId(id),
    key: generatedSceneKey(id, level),
  };
}
