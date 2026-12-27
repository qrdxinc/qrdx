"use client";

import {
  type CommunitySceneEntry,
  type CommunitySceneShelf,
  sceneChoiceOf,
} from "@/lib/community/scene-items";
import type { CommunitySceneRef } from "@/lib/scene-link";
import { generatedChoice, type SceneChoice } from "../catalog";
import { rememberGeneratedScene } from "../generate/generated-scenes";
import { sceneSpecSchema } from "../generated/spec";

// Members' scenes on /sekai (lib/community/scene-items.ts): the shelf under
// the built-in scenes (GET /api/sekai/community), one item for a share link
// (`?c=<slug>`, GET /api/sekai/community/{slug}), and the copies of
// generated scenes the page has met, so it draws them like any generated
// scene (by their seed, from the page's cache: a copy is never asked of
// /api/scenes) and writes their share links by their item.

export type CommunitySceneLoad =
  | { status: "ready"; entry: CommunitySceneEntry }
  /** 404: taken out of the community, or never in it */
  | { status: "missing" }
  | { status: "error" };

let shelf: Promise<CommunitySceneEntry[]> | null = null;
const loads = new Map<string, Promise<CommunitySceneLoad>>();
/** A copy's seed → its item's slug, for share links */
const slugs = new Map<string, string>();
/** Items whose use this page has counted */
const counted = new Set<string>();

/** The shelf's items, asked once for the page's life (none when it fails). */
export function loadCommunityShelf(): Promise<CommunitySceneEntry[]> {
  if (shelf) return shelf;
  shelf = (async () => {
    try {
      const response = await fetch("/api/sekai/community", {
        headers: { accept: "application/json" },
      });
      if (!response.ok) {
        throw new Error(`GET /api/sekai/community answered ${response.status}`);
      }
      const body = (await response.json()) as CommunitySceneShelf;
      return body.items.filter(usable);
    } catch (error) {
      console.error("qr-scenes: the community's scenes didn't load", error);
      shelf = null;
      return [];
    }
  })();
  return shelf;
}

/** One member's scene by its slug, asked once (a failure is asked again later). */
export function loadCommunityScene(slug: string): Promise<CommunitySceneLoad> {
  const cached = loads.get(slug);
  if (cached) return cached;
  const load = (async (): Promise<CommunitySceneLoad> => {
    try {
      const response = await fetch(
        `/api/sekai/community/${encodeURIComponent(slug)}`,
        { headers: { accept: "application/json" } },
      );
      if (response.status === 404) return { status: "missing" };
      if (!response.ok) {
        throw new Error(
          `GET /api/sekai/community/${slug} answered ${response.status}`,
        );
      }
      const entry = (await response.json()) as CommunitySceneEntry;
      if (!usable(entry)) return { status: "missing" };
      return { status: "ready", entry };
    } catch (error) {
      console.error("qr-scenes: the community scene didn't load", error);
      loads.delete(slug);
      return { status: "error" };
    }
  })();
  loads.set(slug, load);
  return load;
}

/** A copy's spec parses here too (an older page may meet a newer spec). */
function usable(entry: CommunitySceneEntry): boolean {
  if (entry.payload.scene.kind !== "generated") return true;
  return sceneSpecSchema.safeParse(entry.payload.scene.spec).success;
}

/**
 * Makes a member's copy of a generated scene drawable by its seed (the
 * page's cache of generated scenes), and remembers its item for share
 * links. Nothing to do for a built-in scene.
 */
export function keepCommunityScene(entry: CommunitySceneEntry) {
  const { scene } = entry.payload;
  if (scene.kind !== "generated") return;
  rememberGeneratedScene({
    id: scene.seed,
    name: scene.spec.name,
    line: scene.spec.line,
    spec: scene.spec,
    createdAt: new Date(0).toISOString(),
  });
  slugs.set(scene.seed, entry.slug);
}

/**
 * What the stage shows for a member's scene: its own look, or the one a
 * share link names (`ref`: the colour, light and backdrop the sharer had,
 * and the safety level their page settled on for their link).
 */
export function communityChoice(
  entry: CommunitySceneEntry,
  ref?: CommunitySceneRef,
): SceneChoice {
  const { payload } = entry;
  if (payload.scene.kind !== "generated" || !ref) return sceneChoiceOf(payload);
  return generatedChoice(payload.scene.seed, {
    backdrop: ref.backdrop ?? payload.backdrop,
    colour: ref.colour ?? payload.colour,
    light: ref.light ?? payload.light,
    safety: ref.safety,
  });
}

/** The item a generated choice's id is a copy of, or null (a workspace's own scene). */
export const communitySlugOf = (gen: string | undefined): string | null =>
  gen ? (slugs.get(gen) ?? null) : null;

/** Counts a use of a member's scene, once per item for the page's life. */
export function countCommunityUse(slug: string) {
  if (counted.has(slug)) return;
  counted.add(slug);
  // Loaded when a use is counted: the page doesn't need the action before
  import("@/actions/community-scenes")
    .then(({ recordCommunitySceneUse }) => recordCommunitySceneUse(slug))
    .catch((error: unknown) => {
      console.error("qr-scenes: the scene's use wasn't counted", error);
    });
}

const BASE62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

/**
 * A new copy's seed: 12 base62 characters (SCENE_SEED_PATTERN). The copy is
 * drawn from it, so the picture the dialog shows is the one the community
 * gets; the server refuses one that's taken.
 */
export function newSceneSeed(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  // 248 is the largest multiple of 62 under 256: no character is likelier
  let seed = "";
  while (seed.length < 12) {
    for (const byte of bytes) {
      if (seed.length === 12) break;
      if (byte < 248) seed += BASE62[byte % 62];
    }
    crypto.getRandomValues(bytes);
  }
  return seed;
}
