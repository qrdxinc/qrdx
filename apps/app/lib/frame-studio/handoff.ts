// Hand a Frame Studio design to the playground. The editor reads this once
// after mount and clears it, so a refresh does not re-apply the frame.

import type { QRCustomFrame } from "qrdx";
import { isValidSpec } from "./spec";

export const FRAME_STUDIO_APPLY_KEY = "qrdx.frame-studio.apply";

export function storeStudioFrame(frame: QRCustomFrame): void {
  sessionStorage.setItem(FRAME_STUDIO_APPLY_KEY, JSON.stringify(frame));
}

export function takeStudioFrame(): QRCustomFrame | null {
  if (typeof sessionStorage === "undefined") return null;
  const raw = sessionStorage.getItem(FRAME_STUDIO_APPLY_KEY);
  if (!raw) return null;
  sessionStorage.removeItem(FRAME_STUDIO_APPLY_KEY);
  try {
    const parsed = JSON.parse(raw) as QRCustomFrame;
    if (parsed?.style !== "custom" || !isValidSpec(parsed.spec)) return null;
    return parsed;
  } catch {
    return null;
  }
}
