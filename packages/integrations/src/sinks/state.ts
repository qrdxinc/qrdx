import { isIntegrationApiError } from "../core/http-client";
import {
  type SinkDeliveryResult,
  type SinkProviderSlug,
  SYNC_STATE_KEYS,
  type SyncCursor,
  type SyncState,
} from "./types";

/** What a reconnect keeps of a connection's metadata: the person's setup. */
const KEPT_ON_RECONNECT: readonly string[] = ["settings", ...SYNC_STATE_KEYS];

/**
 * The metadata a reconnect stores: the new account details, with the
 * streams' settings and sync state kept from the row it replaces, so the
 * mapping, pages, switch and cursor survive. Everything else about the old
 * account (its name, its data centre) is replaced, not merged.
 */
export function reconnectMetadata(
  previous: unknown,
  next: Record<string, unknown> | null
): Record<string, unknown> | null {
  const old =
    previous && typeof previous === "object" && !Array.isArray(previous)
      ? (previous as Record<string, unknown>)
      : {};
  const kept = Object.fromEntries(
    KEPT_ON_RECONNECT.filter((key) => Object.hasOwn(old, key)).map((key) => [
      key,
      old[key],
    ])
  );
  if (!next && Object.keys(kept).length === 0) return null;
  return { ...(next ?? {}), ...kept };
}

// Same schedule as webhook deliveries (apps/app lib/events/deliveries.ts):
// 8 tries over about two days, then the stream stops until "Retry now".
export const SYNC_MAX_ATTEMPTS = 8;
const MINUTE_MS = 60_000;
const MAX_RETRY_DELAY_MS = 24 * 60 * MINUTE_MS;
/** A worker that dies mid-delivery frees the stream after this. */
export const SYNC_LEASE_MS = 5 * MINUTE_MS;
/** Items read per run. */
export const SYNC_BATCH_SIZE = 500;
/**
 * Items read per run for a tool that takes them one request at a time (no
 * bulk endpoint). A small batch keeps one delivery well inside a worker's
 * time, so a worker that is cut off never leaves a long batch half done.
 */
export const ONE_BY_ONE_BATCH_SIZE = 10;

/** Items to read per run for this provider's stream. */
export function syncBatchSize(provider: SinkProviderSlug): number {
  // Pipedrive and Klaviyo take one person per request
  return provider === "pipedrive" || provider === "klaviyo"
    ? ONE_BY_ONE_BATCH_SIZE
    : SYNC_BATCH_SIZE;
}

/** 1 min, 4 min, 16 min, ~1 h, ~4 h, ~17 h, then 24 h (±10% jitter). */
export function syncRetryDelayMs(
  attempts: number,
  random: () => number = Math.random
): number {
  const base = Math.min(
    MINUTE_MS * 4 ** Math.max(0, attempts - 1),
    MAX_RETRY_DELAY_MS
  );
  return Math.round(base * (0.9 + random() * 0.2));
}

export function initialSyncState(
  organizationId: string | null,
  now: Date = new Date(),
  cursor: SyncCursor | null = null
): SyncState {
  return {
    enabled: true,
    organizationId,
    // Starting now: only items after turning the stream on are sent.
    cursor: cursor ?? { at: now.toISOString(), id: "" },
    attempts: 0,
    nextAttemptAt: null,
    leaseUntil: null,
    status: "idle",
    lastError: null,
    lastAttemptAt: null,
    lastSuccessAt: null,
    delivered: 0,
    skipped: 0,
  };
}

/** Reads metadata.sync defensively (it is JSON written by older code too). */
export function readSyncState(value: unknown): SyncState | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<SyncState>;
  if (typeof raw.enabled !== "boolean") return null;
  const str = (v: unknown) => (typeof v === "string" ? v : null);
  const num = (v: unknown) =>
    typeof v === "number" && Number.isFinite(v) ? v : 0;
  const cursor =
    raw.cursor && typeof raw.cursor === "object" && str(raw.cursor.at)
      ? { at: raw.cursor.at, id: str(raw.cursor.id) ?? "" }
      : null;
  const status = raw.status;
  const errorCode = str(raw.lastErrorCode);
  return {
    enabled: raw.enabled,
    organizationId: str(raw.organizationId),
    cursor,
    attempts: num(raw.attempts),
    nextAttemptAt: str(raw.nextAttemptAt),
    leaseUntil: str(raw.leaseUntil),
    status:
      status === "ok" ||
      status === "retrying" ||
      status === "failed" ||
      status === "paused"
        ? status
        : "idle",
    lastError: str(raw.lastError),
    // Only written with an error; older states have neither.
    ...(errorCode && {
      lastErrorCode: errorCode,
      lastErrorStatus:
        typeof raw.lastErrorStatus === "number" &&
        Number.isInteger(raw.lastErrorStatus)
          ? raw.lastErrorStatus
          : null,
    }),
    lastAttemptAt: str(raw.lastAttemptAt),
    lastSuccessAt: str(raw.lastSuccessAt),
    delivered: num(raw.delivered),
    skipped: num(raw.skipped),
  };
}

/** Enabled, not failed for good, not leased, and its retry time has come. */
export function isSyncDue(state: SyncState, now: Date = new Date()): boolean {
  if (
    !state.enabled ||
    state.status === "failed" ||
    state.status === "paused"
  ) {
    return false;
  }
  if (state.leaseUntil && Date.parse(state.leaseUntil) > now.getTime()) {
    return false;
  }
  return (
    !state.nextAttemptAt || Date.parse(state.nextAttemptAt) <= now.getTime()
  );
}

/**
 * Errors worth retrying: rate limits, provider outages, network failures.
 * Rejected credentials or a deleted sheet/audience need the person.
 */
export function isRetryableSyncError(error: unknown): boolean {
  if (!isIntegrationApiError(error)) return true;
  return (
    error.code === "rate_limited" ||
    error.code === "server" ||
    error.code === "network"
  );
}

/**
 * Thrown by a sink that sends a batch in several requests when a later one
 * fails: `delivered` is what the tool accepted (its cursor is the last item
 * that went through) and `cause` is the failure. The worker moves the cursor
 * past what was delivered and retries the rest, so a retry hours later never
 * sends the delivered part again.
 */
export class SinkPartialDeliveryError extends Error {
  readonly delivered: SinkDeliveryResult;

  constructor(delivered: SinkDeliveryResult, cause: unknown) {
    super("Part of the batch was delivered before a request failed", {
      cause,
    });
    this.name = "SinkPartialDeliveryError";
    this.delivered = delivered;
  }
}

/** The failure behind a delivery error (a partial delivery's cause). */
export function syncFailure(error: unknown): unknown {
  return error instanceof SinkPartialDeliveryError ? error.cause : error;
}

/**
 * The generic wording of each failure, in English for logs and the admin
 * console. The dashboard says it in the reader's language from the code
 * (`lastErrorCode`).
 */
const SYNC_ERROR_LABELS = {
  unauthorized: "the connection was rejected; reconnect the account",
  forbidden: "the account doesn't allow this",
  not_found: "the destination no longer exists",
  rate_limited: "rate limited",
  server: "the service had an error",
  network: "the service couldn't be reached",
  bad_request: "the request was rejected",
  conflict: "conflict",
  upgrade_required: "needs a paid plan",
  unexpected: "unexpected error",
} as const;

export type SyncErrorCode = keyof typeof SYNC_ERROR_LABELS;

export const SYNC_ERROR_CODES = Object.keys(
  SYNC_ERROR_LABELS
) as readonly SyncErrorCode[];

/** True for a code the dashboard has its own wording for. */
export function isSyncErrorCode(code: unknown): code is SyncErrorCode {
  return typeof code === "string" && Object.hasOwn(SYNC_ERROR_LABELS, code);
}

/** Text for the dashboard and logs: provider and status, no response body. */
export function describeSyncError(error: unknown): string {
  if (isIntegrationApiError(error)) {
    // The client's own safe wording (Zoho CRM's record errors) says more.
    if (error.detail) return error.detail.slice(0, 300);
    const status = error.status ? ` (HTTP ${error.status})` : "";
    const label = isSyncErrorCode(error.code)
      ? SYNC_ERROR_LABELS[error.code]
      : error.code;
    return `${label}${status}`;
  }
  return SYNC_ERROR_LABELS.unexpected;
}

/**
 * The code and HTTP status behind describeSyncError's generic wording, or
 * null when its text is the client's own detail (shown as written).
 */
export function syncErrorKey(
  error: unknown
): { code: SyncErrorCode; status: number | null } | null {
  if (isIntegrationApiError(error)) {
    if (error.detail || !isSyncErrorCode(error.code)) return null;
    return { code: error.code, status: error.status || null };
  }
  return { code: "unexpected", status: null };
}

/** A state's failure fields once it has none (the code ones are left out). */
const NO_ERROR = {
  lastError: null,
  lastErrorCode: undefined,
  lastErrorStatus: undefined,
} as const;

/** State after a delivery attempt; `now` is when the attempt finished. */
export function nextSyncState(
  state: SyncState,
  outcome:
    | { ok: true; result: SinkDeliveryResult }
    | { ok: false; error: unknown },
  now: Date = new Date(),
  random: () => number = Math.random
): SyncState {
  if (!outcome.ok && outcome.error instanceof SinkPartialDeliveryError) {
    // What went through counts as delivered (cursor, totals, attempts back
    // to 0); the rest failed and is retried on the backoff.
    const delivered = nextSyncState(
      state,
      { ok: true, result: outcome.error.delivered },
      now,
      random
    );
    return nextSyncState(
      delivered,
      { ok: false, error: outcome.error.cause },
      now,
      random
    );
  }
  const base = { ...state, leaseUntil: null, lastAttemptAt: now.toISOString() };
  if (outcome.ok) {
    const { result } = outcome;
    return {
      ...base,
      cursor: result.cursor ?? state.cursor,
      attempts: 0,
      nextAttemptAt: null,
      status: "ok",
      ...NO_ERROR,
      lastSuccessAt: now.toISOString(),
      delivered: state.delivered + result.delivered,
      skipped: state.skipped + result.skipped,
    };
  }
  const attempts = state.attempts + 1;
  const retry =
    isRetryableSyncError(outcome.error) && attempts < SYNC_MAX_ATTEMPTS;
  const key = syncErrorKey(outcome.error);
  return {
    ...base,
    attempts,
    status: retry ? "retrying" : "failed",
    lastError: describeSyncError(outcome.error),
    lastErrorCode: key?.code,
    lastErrorStatus: key ? key.status : undefined,
    nextAttemptAt: retry
      ? new Date(
          now.getTime() + syncRetryDelayMs(attempts, random)
        ).toISOString()
      : null,
  };
}

/** "Retry now" and re-enabling: clear the failure, keep the cursor. */
export function resumeSyncState(state: SyncState): SyncState {
  return {
    ...state,
    enabled: true,
    attempts: 0,
    nextAttemptAt: null,
    leaseUntil: null,
    status:
      state.status === "failed" || state.status === "paused"
        ? "idle"
        : state.status,
    ...NO_ERROR,
  };
}

/** Last item per key wins, original order kept (e.g. one contact per email). */
export function dedupeLatest<T>(items: T[], key: (item: T) => string): T[] {
  const last = new Map<string, number>();
  items.forEach((item, index) => {
    last.set(key(item), index);
  });
  return items.filter((item, index) => last.get(key(item)) === index);
}

/** The cursor after a batch of items read in (time, id) order. */
export function cursorAfter<T>(
  items: T[],
  read: (item: T) => SyncCursor
): SyncCursor | null {
  const last = items.at(-1);
  return last ? read(last) : null;
}
