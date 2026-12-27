"use client";

import { SCENE_GENERATE_RELEASED } from "@repo/availability/releases";
import { useEffect, useState } from "react";
import type { GeneratedSceneView } from "@/lib/scenes/types";
import type { SafetyLevel } from "../catalog";
import { sceneSpecSchema } from "../generated/spec";
import type { SceneDefinition } from "../scenes/types";

// Generated scenes on the page (the editor, the embed, the share sheet): one
// request per scene for its spec (GET /api/scenes/{id}, public, no link
// sent), kept for the page's life, and each safety level's definition built
// once through the adapter (components/scene/generated/adapter.ts). A scene
// just generated or picked from "Your scenes" goes straight in. Until
// Generate is released (SCENE_GENERATE_RELEASED) none is asked for: each
// reads as missing, and the page shows a built-in scene.

export type GeneratedSceneLoad =
  | { status: "ready"; scene: GeneratedSceneView }
  /** 404: deleted, never kept, or not a scene */
  | { status: "missing" }
  /** The request or the answer failed (not kept, so a later try asks again) */
  | { status: "error" };

const loads = new Map<string, Promise<GeneratedSceneLoad>>();
const definitions = new Map<string, SceneDefinition>();

/** A generated scene's public view, loaded once. */
export function loadGeneratedScene(id: string): Promise<GeneratedSceneLoad> {
  if (!SCENE_GENERATE_RELEASED) return Promise.resolve({ status: "missing" });
  const cached = loads.get(id);
  if (cached) return cached;
  const load = (async (): Promise<GeneratedSceneLoad> => {
    try {
      const response = await fetch(`/api/scenes/${encodeURIComponent(id)}`, {
        headers: { accept: "application/json" },
      });
      if (response.status === 404) return { status: "missing" };
      if (!response.ok) {
        throw new Error(`GET /api/scenes/${id} answered ${response.status}`);
      }
      const body = (await response.json()) as GeneratedSceneView;
      const spec = sceneSpecSchema.safeParse(body.spec);
      if (!spec.success) {
        throw new Error(`GET /api/scenes/${id} sent a spec that doesn't parse`);
      }
      return { status: "ready", scene: { ...body, spec: spec.data } };
    } catch (error) {
      console.error("qr-scenes: the generated scene didn't load", error);
      loads.delete(id);
      return { status: "error" };
    }
  })();
  loads.set(id, load);
  return load;
}

/** Keeps a scene the page already has (just generated, or from "Your scenes"). */
export function rememberGeneratedScene(scene: GeneratedSceneView) {
  loads.set(scene.id, Promise.resolve({ status: "ready", scene }));
}

/** Drops a deleted scene, so a later visit asks the server again. */
export function forgetGeneratedScene(id: string) {
  loads.delete(id);
  for (const key of definitions.keys()) {
    if (key.startsWith(`${id}:`)) definitions.delete(key);
  }
}

/**
 * A generated scene's definition at a safety level, built once; null when
 * the scene can't be loaded. Throws GeneratedSceneNotBuiltError while the
 * kit adapter isn't written (and whatever the adapter throws).
 */
export async function generatedDefinition(
  id: string,
  safety: SafetyLevel,
): Promise<SceneDefinition | null> {
  const key = `${id}:${safety}`;
  const cached = definitions.get(key);
  if (cached) return cached;
  const loaded = await loadGeneratedScene(id);
  if (loaded.status !== "ready") return null;
  const { generatedScene } = await import("../generated/adapter");
  const definition = generatedScene(id, loaded.scene.spec, safety);
  definitions.set(key, definition);
  return definition;
}

/** A built definition already in hand, or null (for the share sheet's video). */
export function cachedGeneratedDefinition(
  id: string,
  safety: SafetyLevel,
): SceneDefinition | null {
  return definitions.get(`${id}:${safety}`) ?? null;
}

export type GeneratedSceneState =
  | { status: "loading" }
  | { status: "ready"; scene: GeneratedSceneView }
  | { status: "missing" }
  /** Loaded, but it can't be drawn here (the kit adapter isn't built, or it failed) */
  | { status: "unavailable" }
  | { status: "error" };

/**
 * The generated scene a choice names (`gen`) as the page needs it: its
 * name, line and palettes once it is loaded and can be drawn at `safety`.
 * Null without one. A change of safety keeps the scene's last state until
 * the new level is built.
 */
export function useGeneratedScene(
  id: string | undefined,
  safety: SafetyLevel = 0,
): GeneratedSceneState | null {
  const [state, setState] = useState<{
    id: string;
    state: GeneratedSceneState;
  } | null>(null);
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    const settle = (next: GeneratedSceneState) => {
      if (!cancelled) setState({ id, state: next });
    };
    (async () => {
      const loaded = await loadGeneratedScene(id);
      if (loaded.status !== "ready") {
        settle(loaded);
        return;
      }
      try {
        await generatedDefinition(id, safety);
        settle(loaded);
      } catch (error) {
        console.error("qr-scenes: the generated scene can't be drawn", error);
        settle({ status: "unavailable" });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, safety]);
  if (!id) return null;
  return state?.id === id ? state.state : { status: "loading" };
}
