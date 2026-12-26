"use client";

import { SCENE_GENERATE_RELEASED } from "@repo/availability/releases";
import { useLocale } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { SCENE_PROMPT_MAX, SCENE_PROMPT_MIN } from "@/lib/scenes/config";
import type {
  GeneratedSceneView,
  SceneAllowanceResponse,
  SceneListItem,
} from "@/lib/scenes/types";
import { soundEvent } from "@/lib/sound/emit";
import type { SpecPalette } from "../generated/spec";
import {
  forgetGeneratedScene,
  rememberGeneratedScene,
} from "./generated-scenes";

// Generate's requests for the scenes page (components/scene/qr-scenes-tool.tsx
// keeps this, so a generation carries on while another tab of the panel is
// open): the allowance (GET /api/scenes/allowance, on load and after each
// try), the try itself (POST /api/scenes/generate, which Cancel aborts; the
// server then counts nothing), the page's local check and the reveal (the
// `reveal` it's given), and "Your scenes" (GET /api/scenes/mine, DELETE
// /api/scenes/{id}). A description typed before a sign-in is kept in this
// tab's session storage and put back after it. Until Generate is released
// (SCENE_GENERATE_RELEASED) it asks the server nothing and stays not offered.

/** Where a description waits for a sign-in (this tab only). */
export const PROMPT_STORAGE_KEY = "qrdx:scene-prompt";

/** What a try that kept nothing says (generate spec, section 1, the states' table). */
export type GenerateError =
  | "content"
  /** A subject the forms can't draw yet */
  | "cantDraw"
  | "notScannable"
  | "failed"
  | "timeout"
  | "attempts"
  | "rateLimited"
  /** Kept and counted, but the page couldn't draw it */
  | "cantShow";

export type GeneratePhase =
  | { kind: "idle" }
  /** The request is out (the model and the server's scan check) */
  | { kind: "generating" }
  /** The page's own check of the person's link */
  | { kind: "checking" }
  | { kind: "error"; error: GenerateError };

/**
 * How the page answers a failed try: a message, or "refresh" when the
 * allowance tells it best (signed out, a role that can't, used up, paused,
 * not offered); the section redraws from the new answer.
 */
export function generateErrorFor(
  status: number,
  code: string | undefined,
): GenerateError | "refresh" {
  if (status === 422) {
    return code === "SCENE_CONTENT_NOT_ALLOWED"
      ? "content"
      : code === "SCENE_NOT_DRAWABLE"
        ? "cantDraw"
        : code === "SCENE_NOT_SCANNABLE"
          ? "notScannable"
          : "failed";
  }
  if (status === 504) return "timeout";
  if (status === 429) {
    return code === "SCENE_GENERATE_ATTEMPTS"
      ? "attempts"
      : code === "RATE_LIMITED"
        ? "rateLimited"
        : "refresh";
  }
  if ([401, 402, 403, 503].includes(status)) return "refresh";
  return "failed";
}

/** Whether a description can be sent: 3 to 200 characters once trimmed. */
export const canSendPrompt = (prompt: string) => {
  const length = prompt.trim().length;
  return length >= SCENE_PROMPT_MIN && length <= SCENE_PROMPT_MAX;
};

export interface GenerateController {
  /** The server's answer; null before it (or when it couldn't be asked) */
  allowance: SceneAllowanceResponse | null;
  /** Generate is offered here (the section shows nothing otherwise) */
  offered: boolean;
  phase: GeneratePhase;
  prompt: string;
  setPrompt: (prompt: string) => void;
  generate: () => void;
  /** Aborts the request out (only while generating) */
  cancel: () => void;
  /** Keeps the description for after a sign-in */
  keepPrompt: () => void;
  /** The workspace's generated scenes, newest first */
  scenes: SceneListItem[];
  /** More to load ("Your scenes" shows a button) */
  hasMore: boolean;
  loadMore: () => void;
  /** Deletes one of the workspace's scenes; false when it didn't go */
  remove: (id: string) => Promise<boolean>;
}

const readJson = async <T>(response: Response): Promise<T | null> => {
  try {
    return (await response.json()) as T;
  } catch {
    return null;
  }
};

const sessionStore = () => {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
};

export function useGenerate({
  reveal,
}: {
  /** The page's local check and the cross-fade to the new scene; rejects when aborted */
  reveal: (scene: GeneratedSceneView, signal: AbortSignal) => Promise<void>;
}): GenerateController {
  // The page's language: the scene's labels are written in it (the route
  // resolves it as the other actions do)
  const locale = useLocale();
  const [allowance, setAllowance] = useState<SceneAllowanceResponse | null>(
    null,
  );
  const [phase, setPhase] = useState<GeneratePhase>({ kind: "idle" });
  const [prompt, setPromptState] = useState("");
  const [scenes, setScenes] = useState<SceneListItem[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const running = useRef<AbortController | null>(null);
  const revealRef = useRef(reveal);
  useEffect(() => {
    revealRef.current = reveal;
  }, [reveal]);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/scenes/allowance", {
        cache: "no-store",
        headers: { accept: "application/json" },
      });
      const body = response.ok
        ? await readJson<SceneAllowanceResponse>(response)
        : null;
      setAllowance(body);
    } catch (error) {
      console.error("qr-scenes: the Generate allowance didn't load", error);
      setAllowance(null);
    }
  }, []);

  const loadScenes = useCallback(async (from: string | null) => {
    try {
      const response = await fetch(
        `/api/scenes/mine${from ? `?cursor=${encodeURIComponent(from)}` : ""}`,
        { cache: "no-store", headers: { accept: "application/json" } },
      );
      if (!response.ok) return;
      const body = await readJson<{
        items: SceneListItem[];
        nextCursor: string | null;
      }>(response);
      if (!body) return;
      setScenes((current) => {
        const seen = new Set(from ? current.map((item) => item.id) : []);
        const items = body.items.filter((item) => !seen.has(item.id));
        return from ? [...current, ...items] : items;
      });
      setCursor(body.nextCursor);
    } catch (error) {
      console.error("qr-scenes: your generated scenes didn't load", error);
    }
  }, []);

  // The allowance on load; a description kept for a sign-in comes back
  useEffect(() => {
    if (!SCENE_GENERATE_RELEASED) return;
    refresh();
    const store = sessionStore();
    const kept = store?.getItem(PROMPT_STORAGE_KEY);
    if (kept) {
      setPromptState(kept.slice(0, SCENE_PROMPT_MAX));
      store?.removeItem(PROMPT_STORAGE_KEY);
    }
    return () => running.current?.abort();
  }, [refresh]);

  const signedIn = Boolean(allowance?.available && allowance.signedIn);
  // "Your scenes" once signed in where Generate is offered
  useEffect(() => {
    if (signedIn) loadScenes(null);
    else {
      setScenes([]);
      setCursor(null);
    }
  }, [signedIn, loadScenes]);

  const setPrompt = useCallback((next: string) => {
    setPromptState(next.slice(0, SCENE_PROMPT_MAX));
    setPhase((current) =>
      current.kind === "error" ? { kind: "idle" } : current,
    );
  }, []);

  const keepPrompt = useCallback(() => {
    if (prompt.trim()) sessionStore()?.setItem(PROMPT_STORAGE_KEY, prompt);
  }, [prompt]);

  const generate = useCallback(async () => {
    if (running.current || !canSendPrompt(prompt)) return;
    const controller = new AbortController();
    running.current = controller;
    setPhase({ kind: "generating" });
    const fail = (error: GenerateError) => {
      setPhase({ kind: "error", error });
      soundEvent("error");
    };
    /** The server kept the scene (and counted it) */
    let kept = false;
    try {
      const response = await fetch("/api/scenes/generate", {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/json",
        },
        body: JSON.stringify({ locale, prompt: prompt.trim() }),
        signal: controller.signal,
      });
      if (!response.ok) {
        const body = await readJson<{ code?: string }>(response);
        const answer = generateErrorFor(response.status, body?.code);
        if (answer === "refresh") {
          if (response.status === 401) {
            sessionStore()?.setItem(PROMPT_STORAGE_KEY, prompt);
          }
          setPhase({ kind: "idle" });
        } else {
          fail(answer);
        }
        await refresh();
        return;
      }
      const body = await readJson<{ scene: GeneratedSceneView }>(response);
      if (!body?.scene) {
        fail("failed");
        await refresh();
        return;
      }
      const scene = body.scene;
      kept = true;
      rememberGeneratedScene(scene);
      setScenes((current) => [
        {
          id: scene.id,
          name: scene.name,
          // A spec has one palette or more (spec.ts)
          swatch: (scene.spec.palettes[0] as SpecPalette).family,
          createdAt: scene.createdAt,
        },
        ...current.filter((item) => item.id !== scene.id),
      ]);
      setPhase({ kind: "checking" });
      refresh();
      await revealRef.current(scene, controller.signal);
      setPhase({ kind: "idle" });
      setPromptState("");
      soundEvent("ai-done");
    } catch (error) {
      if (controller.signal.aborted) {
        setPhase({ kind: "idle" });
        // The server counts nothing for a cancelled try
        refresh();
        return;
      }
      console.error("qr-scenes: Generate failed", error);
      fail(kept ? "cantShow" : "failed");
      refresh();
    } finally {
      if (running.current === controller) running.current = null;
    }
  }, [locale, prompt, refresh]);

  const cancel = useCallback(() => {
    if (phase.kind === "generating") running.current?.abort();
  }, [phase.kind]);

  const remove = useCallback(async (id: string) => {
    try {
      const response = await fetch(`/api/scenes/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!(response.ok || response.status === 404)) return false;
      forgetGeneratedScene(id);
      setScenes((current) => current.filter((item) => item.id !== id));
      return true;
    } catch (error) {
      console.error("qr-scenes: the scene wasn't deleted", error);
      return false;
    }
  }, []);

  return {
    allowance,
    offered: Boolean(allowance?.available),
    phase,
    prompt,
    setPrompt,
    generate: () => {
      generate();
    },
    cancel,
    keepPrompt,
    scenes,
    hasMore: cursor !== null,
    loadMore: () => {
      if (cursor) loadScenes(cursor);
    },
    remove,
  };
}
