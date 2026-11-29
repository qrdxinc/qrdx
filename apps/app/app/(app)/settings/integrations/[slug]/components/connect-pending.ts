// A provider's sign-in can end somewhere other than QRdx's callback: on
// 29 Nov 2026, signing in to Zoho during a connect twice landed on Zoho's
// own account page instead of its "allow access" page, and the person never
// came back connected (a second try went straight through, once they were
// signed in to Zoho). QRdx can't see that happen, so Enable remembers, in
// this tab, which sign-in it started; when the person is back on that
// integration's page within PENDING_MINUTES without it having finished, the
// page says so and how to try again.
//
// sessionStorage: per tab, gone when the tab closes, never sent anywhere.
// Every read and write is guarded: storage can be missing or throw (private
// windows, blocked site data), and then nothing is remembered or shown.

/** How long after Enable a return without a connection still counts. */
export const PENDING_MINUTES = 30;

const KEY = "qrdx:integration-connect-started";

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function read(storage: StorageLike): { slug: string; at: number } | null {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (
      typeof value === "object" &&
      value !== null &&
      typeof (value as { slug?: unknown }).slug === "string" &&
      typeof (value as { at?: unknown }).at === "number"
    ) {
      return value as { slug: string; at: number };
    }
    return null;
  } catch {
    return null;
  }
}

function forget(storage: StorageLike) {
  try {
    storage.removeItem(KEY);
  } catch {
    // Nothing to do: storage isn't usable here.
  }
}

/** Enable is about to send this tab to `slug`'s sign-in. */
export function rememberConnectStart(
  storage: StorageLike | null,
  slug: string,
  now: number,
): void {
  if (!storage) return;
  try {
    storage.setItem(KEY, JSON.stringify({ slug, at: now }));
  } catch {
    // Storage is full or blocked: the hint just won't show.
  }
}

/**
 * On `slug`'s settings page: whether a sign-in Enable started here came back
 * unfinished. `returned` is true when the URL carries the callback's answer
 * (`success` or `error`), which settles it either way. Forgets what it read,
 * so the hint shows once.
 */
export function takeUnfinishedConnect(
  storage: StorageLike | null,
  slug: string,
  options: { now: number; returned: boolean; connected: boolean },
): boolean {
  if (!storage) return false;
  const started = read(storage);
  if (!started || started.slug !== slug) return false;
  forget(storage);
  if (options.returned || options.connected) return false;
  const age = options.now - started.at;
  return age >= 0 && age <= PENDING_MINUTES * 60_000;
}

/** sessionStorage, or null where reading it throws. */
export function tabStorage(): StorageLike | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}
