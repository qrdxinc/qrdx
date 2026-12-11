// @vitest-environment jsdom
// The audit log's loading states (ee/audit-log/audit-log-view.tsx): while
// "Load more" fetches the next page, three sample rows are drawn as bars
// under the list (components/clean/skeleton.tsx) and the rows already there
// stay usable; the button keeps its own "Loading…". The samples
// (ee/audit-log/samples.ts) are everyday events in the catalogue's words, so
// they measure like real rows. jsdom has no layout: the skeleton reveals at
// once and its sample sits in an aria-hidden copy.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AUDIT_ACTION_IDS } from "@/ee/audit-log/catalogue";
import type { AuditEventView } from "@/ee/audit-log/queries";
import { sampleAuditEvents } from "@/ee/audit-log/samples";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const server = vi.hoisted(() => ({
  answer: null as null | ((value: unknown) => void),
}));

vi.mock("@/ee/audit-log/actions", () => ({
  loadMoreAuditEvents: () =>
    new Promise((resolve) => {
      server.answer = resolve;
    }),
}));
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));

const { AuditLogView } = await import("@/ee/audit-log/audit-log-view");

/** Real-looking events with ids of their own (not the samples'). */
const events = (from: number, count: number): AuditEventView[] =>
  sampleAuditEvents(count).map((event, index) => ({
    ...event,
    id: `event_${from + index}`,
  }));

/** The rows people (and screen readers) can reach. */
const rows = (root: HTMLElement) =>
  [...root.querySelectorAll("li[data-audit-action]")].filter(
    (row) => !row.closest("[aria-hidden='true']"),
  );

/** Busy regions other than the Load more button's own state. */
const busyRegions = (root: HTMLElement) =>
  [...root.querySelectorAll("[aria-busy='true']")].filter(
    (element) => element.tagName !== "BUTTON",
  );

describe("audit log samples", () => {
  it("are recorded actions in the catalogue's words", () => {
    const samples = sampleAuditEvents();
    expect(samples.length).toBeGreaterThanOrEqual(8);
    for (const sample of samples) {
      expect(AUDIT_ACTION_IDS).toContain(sample.action);
      expect(sample.category).not.toBeNull();
      // The sentence reads like the row it stands for ("Joined the workspace" has no target).
      expect(sample.sentence.length).toBeGreaterThan(0);
      expect(sample.actor.label).toMatch(/^\S+ \S+ <\S+@\S+>$/);
    }
  });

  it("keep their ids apart past the ten they start over from", () => {
    const ids = sampleAuditEvents(25).map((sample) => sample.id);
    expect(new Set(ids).size).toBe(25);
  });
});

describe("audit log while the next page loads", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    server.answer = null;
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    await act(async () =>
      root.render(
        <AuditLogView
          actors={[{ id: "user_1", label: "Noor Castellanos" }]}
          basePath="/dashboard/acme/settings/audit-log"
          exportHref="/dashboard/acme/settings/audit-log/export"
          exportLimit={50_000}
          filter={{ actor: null, category: null, from: null, to: null }}
          initial={{ events: events(0, 2), nextCursor: "cursor_1" }}
          retentionDays={365}
        />,
      ),
    );
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  const loadMore = () => {
    const button = [...container.querySelectorAll("button")].find(
      (element) => element.textContent?.trim() === "Load more",
    );
    expect(button).toBeDefined();
    return act(async () => button?.click());
  };

  it("draws nothing busy while nothing loads", () => {
    expect(rows(container)).toHaveLength(2);
    expect(busyRegions(container)).toEqual([]);
  });

  it("draws three sample rows as bars while the next page loads, the rows above still usable", async () => {
    await loadMore();
    const [region, ...others] = busyRegions(container);
    expect(others).toEqual([]);
    expect(region?.textContent).toContain("Loading…");
    expect(region?.querySelectorAll("li[data-audit-action]")).toHaveLength(3);
    expect(rows(container)).toHaveLength(2);
  });

  it("puts the next page's rows in when they arrive", async () => {
    await loadMore();
    await act(async () =>
      server.answer?.({
        ok: true,
        data: { events: events(2, 3), nextCursor: null },
      }),
    );
    expect(busyRegions(container)).toEqual([]);
    expect(rows(container)).toHaveLength(5);
  });
});
