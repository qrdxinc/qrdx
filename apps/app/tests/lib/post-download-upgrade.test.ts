// Who may see the post-download upgrade offer, and remembering a wave-off.
import { beforeEach, describe, expect, it } from "vitest";
import {
  __resetPostDownloadUpgradeForTests,
  dismissPostDownloadUpgrade,
  isPostDownloadUpgradeDismissed,
  markPostDownloadUpgradeShown,
  shouldOfferPostDownloadUpgrade,
  wasPostDownloadUpgradeShown,
} from "@/lib/post-download-upgrade";

function fakeStorage(seed: Record<string, string> = {}) {
  const store = new Map(Object.entries(seed));
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
}

const free = {
  signedIn: true,
  sessionPending: false,
  plan: "free" as const,
  subscriptionPending: false,
  showsPricing: true,
  dismissed: false,
  shownThisVisit: false,
};

beforeEach(() => {
  __resetPostDownloadUpgradeForTests();
});

describe("shouldOfferPostDownloadUpgrade", () => {
  it("offers it to a signed-in Free account after a download", () => {
    expect(shouldOfferPostDownloadUpgrade(free)).toBe(true);
  });

  it.each([
    ["signed out", { ...free, signedIn: false }],
    ["session still loading", { ...free, sessionPending: true }],
    ["plan still loading", { ...free, plan: null, subscriptionPending: true }],
    ["Pro", { ...free, plan: "pro" as const }],
    ["Business", { ...free, plan: "business" as const }],
    ["plans not sold here", { ...free, showsPricing: false }],
    ["waved off", { ...free, dismissed: true }],
    ["already shown this visit", { ...free, shownThisVisit: true }],
  ] as const)("hides it when %s", (_name, input) => {
    expect(shouldOfferPostDownloadUpgrade(input)).toBe(false);
  });
});

describe("dismissal and the per-visit cap", () => {
  it("remembers a wave-off in this browser", () => {
    const local = fakeStorage();
    expect(isPostDownloadUpgradeDismissed(local)).toBe(false);
    dismissPostDownloadUpgrade(local);
    expect(isPostDownloadUpgradeDismissed(local)).toBe(true);
  });

  it("shows once per visit", () => {
    const session = fakeStorage();
    expect(wasPostDownloadUpgradeShown(session)).toBe(false);
    markPostDownloadUpgradeShown(session);
    expect(wasPostDownloadUpgradeShown(session)).toBe(true);
  });
});
