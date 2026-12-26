// The quiet sign-up lines: waved off for good in this browser (the one after
// a download rests for a week instead), shown once a visit, and the "keep your designs" line only on a return visit. Storage
// is a fake; blocked storage must never break the page.
import { beforeEach, describe, expect, it } from "vitest";
import {
  __resetSignUpNudgesForTests,
  designRestoredThisVisit,
  dismissNudge,
  hasStoredDesign,
  isNudgeCapped,
  isNudgeDismissed,
  markNudgeShown,
  nextDownloadIndex,
  noteEditorVisitStart,
  nudgeDismissCount,
  wasNudgeShown,
} from "@/lib/sign-up-nudges";

function fakeStorage(seed: Record<string, string> = {}) {
  const store = new Map(Object.entries(seed));
  return {
    store,
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
}

const blocked = {
  getItem: (): string | null => {
    throw new Error("SecurityError");
  },
  setItem: () => {
    throw new Error("SecurityError");
  },
};

const persisted = (state: Record<string, unknown>) =>
  JSON.stringify({ state, version: 0 });

beforeEach(() => {
  __resetSignUpNudgesForTests();
});

describe("dismissing a nudge", () => {
  it("is remembered in this browser, per nudge", () => {
    const local = fakeStorage();
    expect(isNudgeDismissed("keep_designs", local)).toBe(false);
    dismissNudge("keep_designs", local);
    expect(isNudgeDismissed("keep_designs", local)).toBe(true);
    expect(isNudgeDismissed("after_download", local)).toBe(false);
    // A new page load reads it back from storage.
    __resetSignUpNudgesForTests();
    expect(isNudgeDismissed("keep_designs", local)).toBe(true);
    expect(JSON.parse(local.store.get("qrdx:sign-up-nudges") ?? "")).toEqual([
      "keep_designs",
    ]);
  });

  it("still works for this page load when storage is blocked", () => {
    expect(isNudgeDismissed("bulk_done", blocked)).toBe(false);
    expect(() => dismissNudge("bulk_done", blocked)).not.toThrow();
    expect(isNudgeDismissed("bulk_done", blocked)).toBe(true);
  });

  it("ignores a stored value that isn't a list", () => {
    const local = fakeStorage({ "qrdx:sign-up-nudges": '{"oops":1}' });
    expect(isNudgeDismissed("bulk_done", local)).toBe(false);
    dismissNudge("bulk_done", local);
    expect(isNudgeDismissed("bulk_done", local)).toBe(true);
  });

  it("shows once a visit", () => {
    const session = fakeStorage();
    expect(wasNudgeShown("keep_designs", session)).toBe(false);
    markNudgeShown("keep_designs", session);
    __resetSignUpNudgesForTests();
    expect(wasNudgeShown("keep_designs", session)).toBe(true);
    expect(wasNudgeShown("after_download", session)).toBe(false);
  });
});

describe('"Not now" after a download', () => {
  const NOW = Date.UTC(2026, 11, 26);
  const DAY = 24 * 60 * 60 * 1000;

  it("rests it for a week, and the third one is for good", () => {
    const local = fakeStorage();
    let now = NOW;
    for (const count of [1, 2]) {
      expect(isNudgeDismissed("after_download", local, now)).toBe(false);
      dismissNudge("after_download", local, now);
      expect(nudgeDismissCount("after_download", local)).toBe(count);
      // A new page load, up to the last moment of the week.
      __resetSignUpNudgesForTests();
      expect(isNudgeDismissed("after_download", local, now + 7 * DAY - 1)).toBe(
        true,
      );
      now += 7 * DAY;
    }
    dismissNudge("after_download", local, now);
    __resetSignUpNudgesForTests();
    expect(nudgeDismissCount("after_download", local)).toBe(3);
    expect(isNudgeDismissed("after_download", local, now + 365 * DAY)).toBe(
      true,
    );
  });

  it('keeps an earlier "Don\'t show this again"', () => {
    const local = fakeStorage({ "qrdx:sign-up-nudges": '["after_download"]' });
    expect(isNudgeDismissed("after_download", local, NOW)).toBe(true);
  });

  it("rests until a reload when storage is blocked", () => {
    expect(() => dismissNudge("after_download", blocked, NOW)).not.toThrow();
    expect(isNudgeDismissed("after_download", blocked, NOW)).toBe(true);
    expect(nudgeDismissCount("after_download", blocked)).toBe(1);
  });

  it("ignores stored values it can't read", () => {
    for (const bad of [
      "not json",
      "null",
      "[1]",
      '{"after_download":null}',
      '{"after_download":{"count":"3","until":1}}',
      '{"after_download":{"count":3}}',
    ]) {
      const local = fakeStorage({ "qrdx:sign-up-nudge-cooldowns": bad });
      expect(isNudgeDismissed("after_download", local, NOW), bad).toBe(false);
    }
  });

  it("counts the downloads of this tab", () => {
    const session = fakeStorage();
    expect(nextDownloadIndex(session)).toBe(1);
    expect(nextDownloadIndex(session)).toBe(2);
    __resetSignUpNudgesForTests();
    expect(nextDownloadIndex(session)).toBe(3);
    __resetSignUpNudgesForTests();
    expect(nextDownloadIndex(blocked)).toBe(1);
    expect(nextDownloadIndex(blocked)).toBe(2);
  });
});

describe("a design kept from an earlier visit", () => {
  it("counts content, edits or a preset, not an untouched editor", () => {
    expect(hasStoredDesign(null)).toBe(false);
    expect(hasStoredDesign("not json")).toBe(false);
    expect(
      hasStoredDesign(
        persisted({
          value: "",
          history: [],
          themeState: { preset: "default" },
        }),
      ),
    ).toBe(false);
    expect(hasStoredDesign(persisted({ value: "https://example.com" }))).toBe(
      true,
    );
    expect(hasStoredDesign(persisted({ value: "", history: [{}] }))).toBe(true);
    expect(
      hasStoredDesign(persisted({ value: "", themeState: { preset: "neon" } })),
    ).toBe(true);
  });

  it("is a return visit when the tab's first page found one", () => {
    const local = fakeStorage({
      "editor-storage": persisted({ value: "https://example.com" }),
    });
    const session = fakeStorage();
    expect(noteEditorVisitStart(local, session)).toBe(true);
    expect(designRestoredThisVisit()).toBe(true);
    expect(session.store.get("qrdx:editor-visit")).toBe("restored");
  });

  it("stays a first visit after a reload in the same tab", () => {
    const local = fakeStorage();
    const session = fakeStorage();
    expect(noteEditorVisitStart(local, session)).toBe(false);
    // The visitor designs something, then reloads: same tab, same visit.
    local.store.set(
      "editor-storage",
      persisted({ value: "https://example.com" }),
    );
    __resetSignUpNudgesForTests();
    expect(noteEditorVisitStart(local, session)).toBe(false);
    // A new tab (fresh sessionStorage) is a return visit.
    __resetSignUpNudgesForTests();
    expect(noteEditorVisitStart(local, fakeStorage())).toBe(true);
  });

  it("never throws when storage is blocked", () => {
    expect(noteEditorVisitStart(blocked, blocked)).toBe(false);
    expect(designRestoredThisVisit()).toBe(false);
  });
});

describe("playground nudge cap", () => {
  it("caps keep_designs to one per visit, and still allows after_download", () => {
    const session = fakeStorage();
    expect(isNudgeCapped("after_download", session)).toBe(false);
    expect(isNudgeCapped("keep_designs", session)).toBe(false);
    markNudgeShown("keep_designs", session);
    expect(isNudgeCapped("keep_designs", session)).toBe(true);
    expect(isNudgeCapped("after_download", session)).toBe(false);
    // It follows every download, so showing it doesn't use it up.
    markNudgeShown("after_download", session);
    expect(isNudgeCapped("after_download", session)).toBe(false);
    // Non-playground nudges are unaffected by the playground cap.
    expect(isNudgeCapped("bulk_done", session)).toBe(false);
  });
});
