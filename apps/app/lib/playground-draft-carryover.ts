// Carries an anonymous playground QR draft (from localStorage "editor-storage")
// into a newly signed-up user's first saved dynamic code on the dashboard.
// Pure and client-safe; wrapped so private windows or blocked storage never throw.

import { EDITOR_STORAGE_KEY } from "@/lib/sign-up-nudges";
import type { QRStyle } from "@/types/theme";

const CARRIED_KEY = "qrdx:playground-draft-carried";

export interface PlaygroundDraftCarryover {
  destination: string;
  style: QRStyle | null;
}

type StorageLike = Pick<Storage, "getItem" | "setItem">;

function browserStorage(kind: "local" | "session"): StorageLike | null {
  try {
    if (typeof window === "undefined") return null;
    return kind === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * Parses a persisted playground editor state and returns a carry-over draft
 * when it holds a non-empty URL code that isn't already a QRdx short link.
 */
export function parsePlaygroundDraft(
  raw: string | null,
): PlaygroundDraftCarryover | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as {
      state?: {
        contentType?: unknown;
        value?: unknown;
        contentConfigs?: { url?: { url?: unknown } };
        themeState?: { styles?: unknown };
      };
    };
    const state = parsed?.state;
    if (!state || typeof state !== "object") return null;
    if (state.contentType !== "url") return null;
    const rawUrl =
      typeof state.contentConfigs?.url?.url === "string"
        ? state.contentConfigs.url.url
        : typeof state.value === "string"
          ? state.value
          : "";
    const destination = rawUrl.trim();
    if (!destination) return null;
    // Skip links that are already QRdx short links.
    if (/^https?:\/\/[^/]*qrdx\.dev\/q\//i.test(destination)) return null;
    const styles = state.themeState?.styles;
    const style =
      styles && typeof styles === "object" ? (styles as QRStyle) : null;
    return { destination, style };
  } catch {
    return null;
  }
}

/**
 * Reads and consumes the playground draft once per browser tab when creating a
 * workspace's first dynamic code.
 */
export function takePlaygroundDraftCarryover(
  local: Pick<Storage, "getItem"> | null = browserStorage("local"),
  session: StorageLike | null = browserStorage("session"),
): PlaygroundDraftCarryover | null {
  try {
    if (session?.getItem(CARRIED_KEY) === "1") return null;
    const draft = parsePlaygroundDraft(
      local?.getItem(EDITOR_STORAGE_KEY) ?? null,
    );
    if (!draft) return null;
    session?.setItem(CARRIED_KEY, "1");
    return draft;
  } catch {
    return null;
  }
}
