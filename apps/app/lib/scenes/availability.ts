import "server-only";

import type { GeneratedSceneCheck } from "@/components/scene/generated/check-types";
import { isMissingSchemaError } from "@/lib/community/tables";
import { HttpError } from "@/lib/error-response";
import { isFeatureAvailable } from "@/lib/feature-availability";
import { loadServerSceneCheck } from "@/lib/scenes/scene-check";

// Whether Generate is offered here: it's released (SCENE_GENERATE_RELEASED,
// packages/availability/releases.ts; until then its routes answer 404 before
// this, release-gate.ts), the gateway key is set, its switch
// (SCENE_GENERATE_ENABLED) isn't off, the server has its scan check, and the
// generated_scene table exists (readers treat a missing table as "not
// offered", and a missing scene as not found). Viewing scenes already made
// needs none of this.

export const sceneNotOffered = () =>
  new HttpError(
    503,
    "AI_NOT_CONFIGURED",
    "Generating 3D scenes isn't offered on this server.",
  );

/** The scan check when Generate is offered here (before the table is read), else null. */
export async function offeredSceneCheck(): Promise<GeneratedSceneCheck | null> {
  if (!isFeatureAvailable("sceneGenerate")) return null;
  return loadServerSceneCheck();
}

/** `error` as "not offered" when it's the table not existing yet; else as it is. */
export function notOfferedWhenMissing(error: unknown): unknown {
  return isMissingSchemaError(error) ? sceneNotOffered() : error;
}
