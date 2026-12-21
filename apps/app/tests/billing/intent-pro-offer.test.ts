import { describe, expect, it } from "vitest";
import {
  accountMayPreview,
  intentPreviewAfterCreate,
  intentPreviewAtCount,
} from "@/components/billing/intent-pro-offer";

describe("accountMayPreview", () => {
  const free = {
    signedIn: true,
    billing: true,
    plan: "free" as const,
    eligible: true,
  };

  it("offers the preview on a Free account", () => {
    expect(accountMayPreview(free)).toBe(true);
  });

  it("stays quiet when the account is already paid", () => {
    expect(accountMayPreview({ ...free, plan: "pro" })).toBe(false);
    expect(accountMayPreview({ ...free, plan: "business" })).toBe(false);
  });

  it("stays quiet when signed out, Pro is not sold, or the preview was used", () => {
    expect(accountMayPreview({ ...free, signedIn: false })).toBe(false);
    expect(accountMayPreview({ ...free, billing: false })).toBe(false);
    expect(accountMayPreview({ ...free, eligible: false })).toBe(false);
    expect(accountMayPreview({ ...free, plan: null })).toBe(false);
  });
});

describe("intentPreviewAfterCreate", () => {
  it("stays quiet after the first of three Free codes", () => {
    expect(intentPreviewAfterCreate(0, 3)).toBe(false);
  });

  it("offers the preview after the 2nd and 3rd Free codes", () => {
    expect(intentPreviewAfterCreate(1, 3)).toBe(true);
    expect(intentPreviewAfterCreate(2, 3)).toBe(true);
  });

  it("offers the preview when the create reaches a raised cap", () => {
    expect(intentPreviewAfterCreate(4, 5)).toBe(true);
  });

  it("refuses a missing or unlimited cap", () => {
    expect(intentPreviewAfterCreate(1, 0)).toBe(false);
    expect(intentPreviewAfterCreate(Number.NaN, 3)).toBe(false);
    expect(intentPreviewAfterCreate(1, Number.POSITIVE_INFINITY)).toBe(false);
  });
});

describe("intentPreviewAtCount", () => {
  it("stays quiet at the first of three Free codes", () => {
    expect(intentPreviewAtCount(1, 3)).toBe(false);
  });

  it("offers the preview at the 2nd and 3rd Free codes", () => {
    expect(intentPreviewAtCount(2, 3)).toBe(true);
    expect(intentPreviewAtCount(3, 3)).toBe(true);
  });

  it("refuses a missing or unlimited cap", () => {
    expect(intentPreviewAtCount(2, 0)).toBe(false);
    expect(intentPreviewAtCount(Number.NaN, 3)).toBe(false);
    expect(intentPreviewAtCount(2, Number.POSITIVE_INFINITY)).toBe(false);
  });
});
