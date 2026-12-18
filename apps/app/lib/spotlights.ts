// Feature spotlights (components/app-shell/feature-spotlight.tsx): a "New"
// popover beside a recently shipped control, shown once per person. Each
// one has an id here; dismissed or used ones are listed in
// user.settings.spotlightsSeen (actions/spotlights.ts), mirrored in
// localStorage. Pure and client-safe.

/** Every spotlight in the app. Add an id here before using it. */
export const SPOTLIGHT_IDS = [
  // Settings → Profile & security → Two-step verification → Add passkey
  // (changelog v0.4.0: a passkey can be your second step).
  "passkey-second-step",
  // Not a spotlight: the app's "Get set up" launcher
  // (components/app-shell/setup-guide.tsx), once dismissed. It's a one-time
  // guide the account remembers the same way.
  "setup-guide",
  // Not spotlights either: Home's one-time cards, remembered the same way
  // (app/(app)/dashboard/_components/home). The first steps checklist and
  // the invite card once hidden, the "Where did you first hear about
  // QRdx?" card once answered or hidden, and the checklist's last step,
  // done once a dynamic code is downloaded from the dashboard.
  "home-first-steps",
  "home-invite",
  "home-team-invite",
  "where-heard",
  "first-download",
] as const;

export type SpotlightId = (typeof SPOTLIGHT_IDS)[number];

/** Seen spotlights an account remembers (the newest ones). */
export const SPOTLIGHTS_LIMIT = 50;

/** This browser's seen spotlights, per person. */
export function spotlightStorageKey(userId: string): string {
  return `qrdx:spotlights-seen:${userId}`;
}

/**
 * The spotlight that may show now: the first one waiting on the page that
 * the person hasn't seen. Only one shows at a time; the next waits its turn.
 */
export function activeSpotlight(
  waiting: readonly string[],
  seen: ReadonlySet<string>,
): string | null {
  return waiting.find((id) => !seen.has(id)) ?? null;
}

// The lists in user.settings (lib/settings-list.ts) and their copies in
// localStorage: what a caller may store and how a stored one reads back.

/**
 * `added` moved to the end of `list` (newest last), keeping the last
 * `limit`. The same merge settingsWithAppended runs in SQL.
 */
export function appendRecent(
  list: readonly string[],
  added: readonly string[],
  limit = SPOTLIGHTS_LIMIT,
): string[] {
  const fresh = new Set(added);
  return [...list.filter((value) => !fresh.has(value)), ...fresh].slice(-limit);
}

/**
 * The ids a caller sent that are in `known`: strings only, each once, at
 * most `max`. Anything else is dropped, so a request can't store values
 * the app doesn't have.
 */
export function knownIds(
  input: unknown,
  known: ReadonlySet<string>,
  max = 10,
): string[] {
  const values: unknown[] = Array.isArray(input) ? input : [input];
  const ids: string[] = [];
  for (const value of values) {
    if (ids.length >= max) break;
    if (typeof value === "string" && known.has(value) && !ids.includes(value)) {
      ids.push(value);
    }
  }
  return ids;
}

/** A stored list read back: its strings, or empty for anything else. */
export function storedList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}
