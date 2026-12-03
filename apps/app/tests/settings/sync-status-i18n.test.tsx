// @vitest-environment jsdom
// The sync status of a data-out connection (components/data-connections/
// sync-status.tsx) in another language: the status, a generic failure
// (stored as a code), times and numbers follow the page's language; a tool's
// own wording (its client's detail) and codes the app doesn't know show as
// stored.
import { mergeMessages } from "@repo/i18n/messages";
import type { SyncState } from "@repo/integrations";
import { SYNC_ERROR_CODES } from "@repo/integrations/src/sinks/state";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SyncStatus } from "@/components/data-connections/sync-status";
import en from "@/messages/en.json";
import es from "@/messages/es.json";

const NOW = Date.parse("2026-12-04T10:00:00.000Z");
const FIVE_MINUTES_AGO = new Date(NOW - 5 * 60_000).toISOString();
const english = en.editor.connections.syncStatus;
const spanish = es.editor.connections.syncStatus;

const state = (patch: Partial<SyncState>): SyncState => ({
  enabled: true,
  organizationId: null,
  cursor: null,
  attempts: 0,
  nextAttemptAt: null,
  leaseUntil: null,
  status: "ok",
  lastError: null,
  lastAttemptAt: null,
  lastSuccessAt: null,
  delivered: 0,
  skipped: 0,
  ...patch,
});

/** The panel's text in `locale` */
function text(locale: "en" | "es", value: SyncState): string {
  const markup = renderToStaticMarkup(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === "en" ? en : mergeMessages(en, es)}
      timeZone="UTC"
    >
      <SyncStatus noun="respuestas" state={value} />
    </NextIntlClientProvider>,
  );
  return new DOMParser().parseFromString(markup, "text/html").body
    .textContent as string;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("the sync status in Spanish", () => {
  it("has Spanish to show", () => {
    // Each would prove nothing if it were still the English
    expect(spanish.errors.not_found).not.toBe(english.errors.not_found);
    expect(spanish.status.failedAfterTries).not.toBe(
      english.status.failedAfterTries,
    );
    expect(spanish.never).not.toBe(english.never);
  });

  it("says a generic failure, the tries, times and numbers in Spanish", () => {
    const shown = text(
      "es",
      state({
        status: "failed",
        attempts: 3,
        lastError: "the destination no longer exists (HTTP 404)",
        lastErrorCode: "not_found",
        lastErrorStatus: 404,
        lastAttemptAt: FIVE_MINUTES_AGO,
        delivered: 12_345,
        skipped: 2,
      }),
    );
    expect(shown).toContain(`${spanish.errors.not_found} (HTTP 404)`);
    expect(shown).not.toContain(english.errors.not_found);
    expect(shown).toContain(
      spanish.status.failedAfterTries.replace("{count, number}", "3"),
    );
    // Never synced, the last try 5 minutes ago, 12.345 sent
    expect(shown).toContain(spanish.never);
    expect(shown).toContain(
      new Intl.RelativeTimeFormat("es", { numeric: "auto" }).format(
        -5,
        "minute",
      ),
    );
    expect(shown).toContain((12_345).toLocaleString("es"));
  });

  it("calls a failure that stopped at once Stopped, not after tries", () => {
    const shown = text(
      "es",
      state({
        status: "failed",
        attempts: 1,
        lastError: "the connection was rejected; reconnect the account",
        lastErrorCode: "unauthorized",
        lastErrorStatus: null,
      }),
    );
    expect(shown).toContain(spanish.status.failed);
    expect(shown).toContain(spanish.errors.unauthorized);
    expect(shown).not.toContain("HTTP");
  });

  it("shows a tool's own wording as written", () => {
    const detail =
      "Klaviyo: the list QRdx subscribes people to no longer exists; pick another list, then retry";
    const shown = text(
      "es",
      state({ status: "failed", attempts: 1, lastError: detail }),
    );
    expect(shown).toContain(detail);
  });

  it("shows the stored text for a code it doesn't know", () => {
    const shown = text(
      "es",
      state({
        status: "retrying",
        attempts: 2,
        lastError: "teapot (HTTP 418)",
        lastErrorCode: "teapot",
        lastErrorStatus: 418,
      }),
    );
    expect(shown).toContain("teapot (HTTP 418)");
    expect(shown).toContain(spanish.status.retrying);
  });
});

describe("the sync status in English", () => {
  it("has words for every failure code the integrations package stores", () => {
    expect(Object.keys(english.errors).sort()).toEqual(
      [...SYNC_ERROR_CODES].sort(),
    );
  });

  it("words a generic failure as the integrations package does", () => {
    const shown = text(
      "en",
      state({
        status: "retrying",
        attempts: 2,
        lastError: "rate limited (HTTP 429)",
        lastErrorCode: "rate_limited",
        lastErrorStatus: 429,
      }),
    );
    expect(shown).toContain("rate limited (HTTP 429)");
    expect(shown).toContain(english.status.retrying);
  });
});
