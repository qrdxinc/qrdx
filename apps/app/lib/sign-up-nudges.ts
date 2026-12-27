// Quiet sign-up lines for signed-out visitors, at moments they already want
// something (components/sign-up-nudge.tsx): after a download, on a return
// visit whose design came back from this browser, after a bulk run. Each
// can be waved off for good in this browser (localStorage), except the one
// after a download: "Not now" rests it for a week, and the third one is for
// good. When storage is blocked the line still shows, and waving it off
// lasts until a reload.
// Client-safe; every read and write is wrapped, so private windows and
// blocked storage never break the page.

export const SIGN_UP_NUDGES = [
  "after_download",
  "keep_designs",
  "bulk_done",
] as const;

export type SignUpNudge = (typeof SIGN_UP_NUDGES)[number];

const DISMISSED_KEY = "qrdx:sign-up-nudges";
/** Nudges shown in this tab already (sessionStorage): once per visit is enough. */
const SHOWN_KEY = "qrdx:sign-up-nudges-shown";

/** "Not now" after a download: `{ after_download: { count, until } }`. */
const COOLDOWN_KEY = "qrdx:sign-up-nudge-cooldowns";
/** Downloads made in this tab (sessionStorage), for the prompt's events. */
const DOWNLOADS_KEY = "qrdx:sign-up-nudge-downloads";

/** Nudges whose "Not now" rests them instead of ending them. */
const RESTING_NUDGES: ReadonlySet<SignUpNudge> = new Set(["after_download"]);
export const NUDGE_REST_MS = 7 * 24 * 60 * 60 * 1000;
/** This many "Not now"s, and it doesn't come back in this browser. */
export const NUDGE_MAX_DISMISSALS = 3;

type StorageLike = Pick<Storage, "getItem" | "setItem">;

function browserStorage(kind: "local" | "session"): StorageLike | null {
  try {
    if (typeof window === "undefined") return null;
    return kind === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

function readSet(storage: StorageLike | null, key: string): Set<string> {
  try {
    const raw = storage?.getItem(key);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return new Set(
      Array.isArray(parsed)
        ? parsed.filter((id): id is string => typeof id === "string")
        : [],
    );
  } catch {
    return new Set();
  }
}

function addToSet(storage: StorageLike | null, key: string, id: string) {
  const ids = readSet(storage, key);
  ids.add(id);
  try {
    storage?.setItem(key, JSON.stringify([...ids]));
  } catch {
    // Blocked or full: it just isn't remembered.
  }
}

// Kept for this page load too, for browsers that refuse storage.
const dismissedHere = new Set<string>();
const shownHere = new Set<string>();
const restingHere = new Map<string, Rest>();
let downloadsHere = 0;

/** How often a nudge was waved off, and until when it rests. */
interface Rest {
  count: number;
  until: number;
}
const NEVER_RESTED: Rest = { count: 0, until: 0 };

function readRests(storage: StorageLike | null): Record<string, Rest> {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(COOLDOWN_KEY) ?? "{}");
    if (!parsed || typeof parsed !== "object") return {};
    return Object.fromEntries(
      Object.entries(parsed).filter(
        ([, rest]) =>
          Number.isInteger(rest?.count) &&
          rest.count > 0 &&
          Number.isFinite(rest?.until),
      ),
    );
  } catch {
    return {};
  }
}

const restOf = (id: SignUpNudge, storage: StorageLike | null): Rest =>
  readRests(storage)[id] ?? restingHere.get(id) ?? NEVER_RESTED;

/** Whether "Not now" only rests this one, so its button mustn't say "never". */
export const nudgeRests = (id: SignUpNudge): boolean => RESTING_NUDGES.has(id);

/** Whether the line stays away: for good, or for the week after "Not now". */
export function isNudgeDismissed(
  id: SignUpNudge,
  storage: StorageLike | null = browserStorage("local"),
  now: number = Date.now(),
): boolean {
  // "Don't show this again", as every nudge once said, still holds.
  if (dismissedHere.has(id) || readSet(storage, DISMISSED_KEY).has(id)) {
    return true;
  }
  if (!RESTING_NUDGES.has(id)) return false;
  const { count, until } = restOf(id, storage);
  if (count >= NUDGE_MAX_DISMISSALS) return true;
  // A clock set back must not stretch the week.
  return now < until && until - now <= NUDGE_REST_MS;
}

/** How many times "Not now" was pressed on it in this browser. */
export function nudgeDismissCount(
  id: SignUpNudge,
  storage: StorageLike | null = browserStorage("local"),
): number {
  return restOf(id, storage).count;
}

/** Waves the line off: for good, or for a week where it rests. */
export function dismissNudge(
  id: SignUpNudge,
  storage: StorageLike | null = browserStorage("local"),
  now: number = Date.now(),
): void {
  if (!RESTING_NUDGES.has(id)) {
    dismissedHere.add(id);
    addToSet(storage, DISMISSED_KEY, id);
    return;
  }
  const rest = {
    count: nudgeDismissCount(id, storage) + 1,
    until: now + NUDGE_REST_MS,
  };
  restingHere.set(id, rest);
  try {
    storage?.setItem(
      COOLDOWN_KEY,
      JSON.stringify({ ...readRests(storage), [id]: rest }),
    );
  } catch {
    // Blocked or full: it rests until a reload.
  }
}

/** Counts a download in this tab and returns its number: 1 for the first. */
export function nextDownloadIndex(
  storage: StorageLike | null = browserStorage("session"),
): number {
  let stored = 0;
  try {
    stored = Number(storage?.getItem(DOWNLOADS_KEY) ?? 0);
  } catch {
    stored = 0;
  }
  downloadsHere =
    Math.max(downloadsHere, Number.isInteger(stored) ? stored : 0) + 1;
  try {
    storage?.setItem(DOWNLOADS_KEY, String(downloadsHere));
  } catch {
    // Counted for this page load only.
  }
  return downloadsHere;
}

/**
 * Playground nudges that share a per-visit cap. `after_download` is left
 * out: a download is the moment to offer an account, even if the return-
 * visit "keep your designs" line already showed.
 */
export const PLAYGROUND_NUDGES: ReadonlySet<SignUpNudge> = new Set([
  "keep_designs",
]);

export const MAX_PLAYGROUND_NUDGES_PER_VISIT = 1;

/** The line appeared in this tab already (it shows once per visit). */
export function wasNudgeShown(
  id: SignUpNudge,
  storage: StorageLike | null = browserStorage("session"),
): boolean {
  return shownHere.has(id) || readSet(storage, SHOWN_KEY).has(id);
}

/**
 * Whether showing `id` is capped for this tab: never for the one after a
 * download, which follows each download; for the rest, either `id` already appeared
 * in this visit, or it is a playground nudge and the per-visit playground cap
 * has already been reached.
 */
export function isNudgeCapped(
  id: SignUpNudge,
  storage: StorageLike | null = browserStorage("session"),
): boolean {
  if (RESTING_NUDGES.has(id)) return false;
  if (wasNudgeShown(id, storage)) return true;
  if (!PLAYGROUND_NUDGES.has(id)) return false;
  const shown = new Set([...shownHere, ...readSet(storage, SHOWN_KEY)]);
  let playgroundCount = 0;
  for (const item of shown) {
    if (PLAYGROUND_NUDGES.has(item as SignUpNudge)) playgroundCount += 1;
  }
  return playgroundCount >= MAX_PLAYGROUND_NUDGES_PER_VISIT;
}

export function markNudgeShown(
  id: SignUpNudge,
  storage: StorageLike | null = browserStorage("session"),
): void {
  shownHere.add(id);
  addToSet(storage, SHOWN_KEY, id);
}

// ── Returning visitors ─────────────────────────────────────────────────────
// The editor keeps the last design in this browser (store/editor-store.ts,
// "editor-storage"). A visit that starts with one there is a return visit:
// the design came back on its own. Worked out once per tab, before the
// store loads, and kept in sessionStorage so a reload in the same visit
// doesn't turn a first visit into a "return".

/** The editor store's localStorage key (zustand persist). */
export const EDITOR_STORAGE_KEY = "editor-storage";
const VISIT_KEY = "qrdx:editor-visit";

/**
 * Whether a persisted editor state holds a design someone made: a code's
 * content, an edit (undo history) or a preset other than the default.
 */
export function hasStoredDesign(raw: string | null): boolean {
  if (!raw) return false;
  try {
    const parsed = JSON.parse(raw) as { state?: Record<string, unknown> };
    const state = parsed?.state;
    if (!state || typeof state !== "object") return false;
    if (typeof state.value === "string" && state.value.trim()) return true;
    if (Array.isArray(state.history) && state.history.length > 0) return true;
    const preset = (state.themeState as { preset?: unknown } | undefined)
      ?.preset;
    return typeof preset === "string" && preset !== "" && preset !== "default";
  } catch {
    return false;
  }
}

let visitStartedWithDesign: boolean | null = null;

/**
 * Notes, once per tab, whether this visit started with a stored design.
 * Call it before the editor store reads its storage (editor-store.ts does).
 */
export function noteEditorVisitStart(
  local: Pick<Storage, "getItem"> | null = browserStorage("local"),
  session: StorageLike | null = browserStorage("session"),
): boolean {
  if (visitStartedWithDesign !== null) return visitStartedWithDesign;
  // On the server there's no visit to note (nothing is cached there).
  if (!(local || session)) return false;
  let noted: string | null = null;
  try {
    noted = session?.getItem(VISIT_KEY) ?? null;
  } catch {
    noted = null;
  }
  if (noted === "restored" || noted === "fresh") {
    visitStartedWithDesign = noted === "restored";
    return visitStartedWithDesign;
  }
  let raw: string | null = null;
  try {
    raw = local?.getItem(EDITOR_STORAGE_KEY) ?? null;
  } catch {
    raw = null;
  }
  visitStartedWithDesign = hasStoredDesign(raw);
  try {
    session?.setItem(VISIT_KEY, visitStartedWithDesign ? "restored" : "fresh");
  } catch {
    // Kept for this page load only.
  }
  return visitStartedWithDesign;
}

/** This visit's editor opened on a design kept from an earlier one. */
export function designRestoredThisVisit(): boolean {
  return visitStartedWithDesign ?? noteEditorVisitStart();
}

/** Test hook. */
export function __resetSignUpNudgesForTests() {
  dismissedHere.clear();
  shownHere.clear();
  restingHere.clear();
  downloadsHere = 0;
  visitStartedWithDesign = null;
}
