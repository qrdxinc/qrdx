// Quiet, rate-limited logging for Redis failures that the caller already
// handles (cron bookkeeping, the webhook due marker). One line per event
// per instance every 15 minutes, so a quota outage doesn't fill the logs.

const LOG_GAP_MS = 15 * 60_000;
const QUOTA_SKIP_MS = 15 * 60_000;

const lastLoggedAt = new Map<string, number>();
let quotaSkipUntil = 0;

export function redisIssueMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isQuotaFailure(error: unknown): boolean {
  return /max requests limit exceeded/i.test(redisIssueMessage(error));
}

/** True while this instance should skip Redis after a quota refusal. */
export function redisQuotaBlocked(now = Date.now()): boolean {
  return now < quotaSkipUntil;
}

export function noteRedisIssue(event: string, error: unknown): void {
  if (isQuotaFailure(error)) {
    quotaSkipUntil = Date.now() + QUOTA_SKIP_MS;
  }
  const now = Date.now();
  const previous = lastLoggedAt.get(event) ?? 0;
  if (now - previous < LOG_GAP_MS) return;
  lastLoggedAt.set(event, now);
  console.error(
    JSON.stringify({
      event,
      error: redisIssueMessage(error),
    }),
  );
}

export function resetRedisIssueStateForTests(): void {
  lastLoggedAt.clear();
  quotaSkipUntil = 0;
}
