import { describe, expect, it } from "vitest";
import {
  accountMayUpgrade,
  intentOfferAfterCreate,
  intentOfferAtCount,
} from "@/components/billing/intent-pro-offer";

describe("accountMayUpgrade", () => {
  const free = {
    signedIn: true,
    billing: true,
    plan: "free" as const,
  };

  it("offers Pro on a Free account", () => {
    expect(accountMayUpgrade(free)).toBe(true);
  });

  it("stays quiet when the account is already paid", () => {
    expect(accountMayUpgrade({ ...free, plan: "pro" })).toBe(false);
    expect(accountMayUpgrade({ ...free, plan: "business" })).toBe(false);
  });

  it("stays quiet when signed out or Pro is not sold", () => {
    expect(accountMayUpgrade({ ...free, signedIn: false })).toBe(false);
    expect(accountMayUpgrade({ ...free, billing: false })).toBe(false);
    expect(accountMayUpgrade({ ...free, plan: null })).toBe(false);
  });
});

describe("intentOfferAfterCreate", () => {
  it("stays quiet after the first of three Free codes", () => {
    expect(intentOfferAfterCreate(0, 3)).toBe(false);
  });

  it("offers Pro after the 2nd and 3rd Free codes", () => {
    expect(intentOfferAfterCreate(1, 3)).toBe(true);
    expect(intentOfferAfterCreate(2, 3)).toBe(true);
  });

  it("offers Pro when the create reaches a raised cap", () => {
    expect(intentOfferAfterCreate(4, 5)).toBe(true);
  });

  it("refuses a missing or unlimited cap", () => {
    expect(intentOfferAfterCreate(1, 0)).toBe(false);
    expect(intentOfferAfterCreate(Number.NaN, 3)).toBe(false);
    expect(intentOfferAfterCreate(1, Number.POSITIVE_INFINITY)).toBe(false);
  });
});

describe("intentOfferAtCount", () => {
  it("stays quiet at the first of three Free codes", () => {
    expect(intentOfferAtCount(1, 3)).toBe(false);
  });

  it("offers Pro at the 2nd and 3rd Free codes", () => {
    expect(intentOfferAtCount(2, 3)).toBe(true);
    expect(intentOfferAtCount(3, 3)).toBe(true);
  });

  it("refuses a missing or unlimited cap", () => {
    expect(intentOfferAtCount(2, 0)).toBe(false);
    expect(intentOfferAtCount(Number.NaN, 3)).toBe(false);
    expect(intentOfferAtCount(2, Number.POSITIVE_INFINITY)).toBe(false);
  });
});
