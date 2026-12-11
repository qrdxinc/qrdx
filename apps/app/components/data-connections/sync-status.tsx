"use client";

import { ModuleOrbit } from "@repo/design-system/components/loaders";
import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import type { SyncState } from "@repo/integrations";
import type { SyncErrorCode } from "@repo/integrations/src/sinks/state";
import { useLocale, useTranslations } from "next-intl";
import type { Translator } from "@/lib/i18n/translator";

type SyncStatusTranslator = Translator<"editor.connections.syncStatus">;

/**
 * A sync that's on and working, for the panels' skeletons to be measured
 * from while their settings load (never shown).
 */
export const SAMPLE_SYNC_STATE: SyncState = {
  enabled: true,
  organizationId: null,
  cursor: null,
  attempts: 0,
  nextAttemptAt: null,
  leaseUntil: null,
  status: "ok",
  lastError: null,
  lastAttemptAt: "2026-12-01T09:30:00.000Z",
  lastSuccessAt: "2026-12-01T09:30:00.000Z",
  delivered: 128,
  skipped: 3,
};

/** "4 minutes ago" / "in 3 minutes", in `locale` */
export function timeFrom(
  iso: string | null,
  now: number,
  t: SyncStatusTranslator,
  locale: string,
): string {
  if (!iso) return t("never");
  const seconds = Math.round((Date.parse(iso) - now) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 45) return seconds <= 0 ? t("justNow") : t("inAMoment");
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (abs < 3600) return relative.format(Math.round(seconds / 60), "minute");
  if (abs < 86_400) return relative.format(Math.round(seconds / 3600), "hour");
  return relative.format(Math.round(seconds / 86_400), "day");
}

/** The failures the dashboard words itself (packages/integrations sinks/state). */
const ERROR_CODES: Record<SyncErrorCode, true> = {
  unauthorized: true,
  forbidden: true,
  not_found: true,
  rate_limited: true,
  server: true,
  network: true,
  bad_request: true,
  conflict: true,
  upgrade_required: true,
  unexpected: true,
};

const isErrorCode = (code: unknown): code is SyncErrorCode =>
  typeof code === "string" && Object.hasOwn(ERROR_CODES, code);

/**
 * The last error in the reader's language when it's one of the generic
 * failures; a tool's own wording (its client's detail) stays as written.
 */
export function errorText(state: SyncState, t: SyncStatusTranslator): string {
  if (!isErrorCode(state.lastErrorCode)) return state.lastError ?? "";
  const label = t(`errors.${state.lastErrorCode}`);
  return state.lastErrorStatus
    ? `${label} (HTTP ${state.lastErrorStatus})`
    : label;
}

function statusLabel(
  status: SyncState["status"],
  attempts: number,
  t: SyncStatusTranslator,
): string {
  // A failure that retrying can't fix stops at once (attempts 1).
  if (status === "failed" && attempts > 1) {
    return t("status.failedAfterTries", { count: attempts });
  }
  return t(`status.${status}`);
}

// The status square's colour: the clean look's status tokens (styles/clean.css).
const DOTS: Record<SyncState["status"], string> = {
  idle: "bg-[var(--hc-dim)]",
  ok: "bg-[var(--hc-ok)]",
  retrying: "bg-[var(--hc-warn)]",
  failed: "bg-[var(--hc-bad)]",
  paused: "bg-[var(--hc-dim)]",
};

interface SyncStatusProps {
  state: SyncState | null;
  /** What is synced, e.g. "responses" or "scans" */
  noun: string;
  onRetry?: () => void;
  retrying?: boolean;
}

/** Last sync, totals and the last error (never personal data). */
export function SyncStatus({
  state,
  noun,
  onRetry,
  retrying,
}: SyncStatusProps) {
  const t = useTranslations("editor.connections.syncStatus");
  const locale = useLocale();
  if (!state) return null;
  const now = Date.now();
  const status = state.enabled ? state.status : "paused";
  return (
    <div className="space-y-2 rounded-lg border p-4" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-medium">
          <span
            aria-hidden
            className={cn("size-[7px] shrink-0", DOTS[status])}
          />
          {statusLabel(status, state.attempts, t)}
        </p>
        {onRetry && (status === "failed" || status === "retrying") && (
          <Button
            disabled={retrying}
            onClick={onRetry}
            size="sm"
            type="button"
            variant="outline"
          >
            {retrying && <ModuleOrbit aria-hidden className="size-3.5" />}
            {t("retryNow")}
          </Button>
        )}
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-4">
        <div>
          <dt className="text-muted-foreground">{t("lastSync")}</dt>
          <dd className="font-medium">
            {timeFrom(state.lastSuccessAt, now, t, locale)}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{t("sent")}</dt>
          <dd className="font-medium tabular-nums">
            {state.delivered.toLocaleString(locale)} {noun}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{t("skipped")}</dt>
          <dd className="font-medium tabular-nums">
            {state.skipped.toLocaleString(locale)}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">
            {status === "retrying" ? t("nextTry") : t("lastTry")}
          </dt>
          <dd className="font-medium">
            {status === "retrying"
              ? timeFrom(state.nextAttemptAt, now, t, locale)
              : timeFrom(state.lastAttemptAt, now, t, locale)}
          </dd>
        </div>
      </dl>
      {state.lastError && status !== "ok" && (
        <p className="text-muted-foreground text-xs text-pretty">
          {t("lastError")} {errorText(state, t)}
          {status === "retrying"
            ? t("tryAttemptsOf8", { attempts: state.attempts })
            : ""}
          .
        </p>
      )}
    </div>
  );
}
