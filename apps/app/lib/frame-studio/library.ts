// Browser library of Frame Studio designs. Signed-in workspace save uses
// qr_preset (themes); this list is the local copy the studio always keeps.

import type { FrameSpec } from "qrdx";
import { isValidSpec } from "./spec";

export const FRAME_STUDIO_LIBRARY_KEY = "qrdx.frame-studio.library";
export const FRAME_STUDIO_LIBRARY_MAX = 48;

export interface SavedStudioFrame {
  id: string;
  name: string;
  spec: FrameSpec;
  savedAt: number;
}

function readRaw(): SavedStudioFrame[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const parsed = JSON.parse(
      localStorage.getItem(FRAME_STUDIO_LIBRARY_KEY) ?? "[]",
    ) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isSaved);
  } catch {
    return [];
  }
}

function isSaved(value: unknown): value is SavedStudioFrame {
  if (!value || typeof value !== "object") return false;
  const item = value as SavedStudioFrame;
  return (
    typeof item.id === "string" &&
    typeof item.name === "string" &&
    typeof item.savedAt === "number" &&
    isValidSpec(item.spec)
  );
}

export function listStudioFrames(): SavedStudioFrame[] {
  return readRaw().slice(0, FRAME_STUDIO_LIBRARY_MAX);
}

export function saveStudioFrame(
  name: string,
  spec: FrameSpec,
): SavedStudioFrame[] {
  const trimmed = name.trim().slice(0, 60) || "Custom frame";
  const next: SavedStudioFrame = {
    id: `studio-${Date.now().toString(36)}`,
    name: trimmed,
    spec,
    savedAt: Date.now(),
  };
  const list = [
    next,
    ...readRaw().filter((item) => item.name !== trimmed),
  ].slice(0, FRAME_STUDIO_LIBRARY_MAX);
  localStorage.setItem(FRAME_STUDIO_LIBRARY_KEY, JSON.stringify(list));
  return list;
}

export function removeStudioFrame(id: string): SavedStudioFrame[] {
  const list = readRaw().filter((item) => item.id !== id);
  localStorage.setItem(FRAME_STUDIO_LIBRARY_KEY, JSON.stringify(list));
  return list;
}
