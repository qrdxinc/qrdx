// Plan & usage (/settings/usage): how limits, renewals and upgrades read.
// Pure functions; no database.
import { describe, expect, it } from "vitest";
import {
  type Meter,
  meterLevel,
  meterPercent,
  meterValue,
  meterValueParts,
  renewalLine,
  resetLine,
  type SubscriptionSummary,
  upgradeAction,
} from "@/app/(app)/settings/usage/_lib/meters";
import { PLAN_NAMES } from "@/lib/pricing";
import { EN_METERS, meterIntl } from "../support/meter-intl";

const meter = (overrides: Partial<Meter>): Meter => ({
  id: "dynamicCodes",
  label: "Dynamic QR codes",
  used: 0,
  limit: 10,
  unit: "count",
  ...overrides,
});

describe("meterLevel", () => {
  it("reads unlimited, not-included, full and near", () => {
    expect(meterLevel({ used: 4, limit: null })).toBe("unlimited");
    expect(meterLevel({ used: 0, limit: 0 })).toBe("excluded");
    expect(meterLevel({ used: 10, limit: 10 })).toBe("full");
    expect(meterLevel({ used: 12, limit: 10 })).toBe("full");
    expect(meterLevel({ used: 9, limit: 10 })).toBe("near");
    expect(meterLevel({ used: 8, limit: 10 })).toBe("ok");
  });
});

describe("meterPercent", () => {
  it("caps at 100 and is 0 without a cap", () => {
    expect(meterPercent({ used: 3, limit: 10 })).toBe(30);
    expect(meterPercent({ used: 30, limit: 10 })).toBe(100);
    expect(meterPercent({ used: 3, limit: null })).toBe(0);
    expect(meterPercent({ used: 3, limit: 0 })).toBe(0);
  });
});

describe("meterValueParts", () => {
  it("splits used of limit around the used amount, the same words as meterValue", () => {
    const parts = meterValueParts(
      meter({ used: 1200, limit: 10_000 }),
      EN_METERS,
    );
    expect(parts).toEqual({ before: "", used: "1,200", after: " of 10,000" });
    expect(`${parts?.before}${parts?.used}${parts?.after}`).toBe(
      meterValue(meter({ used: 1200, limit: 10_000 }), "pro", EN_METERS),
    );
  });

  it("formats storage in bytes", () => {
    expect(
      meterValueParts(
        meter({
          unit: "bytes",
          used: 1.5 * 1024 * 1024,
          limit: 50 * 1024 * 1024,
        }),
        EN_METERS,
      ),
    ).toEqual({ before: "", used: "1.5 MB", after: " of 50 MB" });
  });

  it("keeps another language's word order", async () => {
    const intl = await meterIntl("ja");
    const sample = meter({ used: 3, limit: 10 });
    const parts = meterValueParts(sample, intl);
    expect(parts?.used).toBe("3");
    expect(`${parts?.before}${parts?.used}${parts?.after}`).toBe(
      meterValue(sample, "free", intl),
    );
  });

  it("is null without a cap: unlimited, or not on the plan", () => {
    expect(
      meterValueParts(meter({ used: 26, limit: null }), EN_METERS),
    ).toBeNull();
    expect(meterValueParts(meter({ used: 0, limit: 0 }), EN_METERS)).toBeNull();
  });
});

describe("meterValue", () => {
  it("shows used of limit, with thousands separators", () => {
    expect(meterValue(meter({ used: 3, limit: 10 }), "free", EN_METERS)).toBe(
      "3 of 10",
    );
    expect(
      meterValue(meter({ used: 1200, limit: 10_000 }), "pro", EN_METERS),
    ).toBe("1,200 of 10,000");
  });

  it("formats storage in bytes", () => {
    expect(
      meterValue(
        meter({
          unit: "bytes",
          used: 1.5 * 1024 * 1024,
          limit: 50 * 1024 * 1024,
        }),
        "free",
        EN_METERS,
      ),
    ).toBe("1.5 MB of 50 MB");
  });

  it("says unlimited, or that the plan doesn't include it", () => {
    expect(
      meterValue(meter({ used: 26, limit: null }), "business", EN_METERS),
    ).toBe("26 · Unlimited");
    expect(meterValue(meter({ used: 0, limit: 0 }), "free", EN_METERS)).toBe(
      "Not on Free",
    );
    // Kept after a downgrade: still counted, still honest.
    expect(meterValue(meter({ used: 2, limit: 0 }), "free", EN_METERS)).toBe(
      "2 · Not on Free",
    );
  });
});

describe("resetLine", () => {
  it("names the reset day in UTC, or nothing", () => {
    expect(resetLine("2026-12-01T00:00:00.000Z", EN_METERS)).toBe(
      "Resets Dec 1",
    );
    expect(resetLine(undefined, EN_METERS)).toBeNull();
    expect(resetLine("not a date", EN_METERS)).toBeNull();
  });
});

describe("renewalLine", () => {
  const base: SubscriptionSummary = {
    plan: "pro",
    status: "active",
    interval: "month",
    currentPeriodEnd: "2026-12-02T10:00:00.000Z",
    cancelAtPeriodEnd: false,
    endsAt: null,
  };

  it("gives the renewal date and billing interval", () => {
    expect(renewalLine(base, EN_METERS)).toBe(
      "Renews on December 2, 2026 · billed monthly",
    );
    expect(renewalLine({ ...base, interval: "year" }, EN_METERS)).toBe(
      "Renews on December 2, 2026 · billed yearly",
    );
  });

  it("says when a canceled plan ends, and that codes keep working", () => {
    expect(renewalLine({ ...base, cancelAtPeriodEnd: true }, EN_METERS)).toBe(
      "Ends on December 2, 2026. Your codes keep working after that.",
    );
    expect(
      renewalLine({ ...base, endsAt: "2026-11-20T00:00:00.000Z" }, EN_METERS),
    ).toBe("Ends on November 20, 2026. Your codes keep working after that.");
  });

  it("says a failed payment's plan stays on until its grace ends", () => {
    expect(
      renewalLine(
        {
          ...base,
          status: "past_due",
          graceEndsAt: "2026-12-09T10:00:00.000Z",
        },
        EN_METERS,
      ),
    ).toBe(
      "Your last payment didn't go through. Pro stays on until December 9, 2026. Update your card under Manage billing.",
    );
  });

  it("names a trial's end, then what it charges unless it's cancelled", () => {
    const trial = {
      ...base,
      status: "trialing",
      amount: 700,
      currency: "usd",
    };
    expect(renewalLine(trial, EN_METERS)).toBe(
      "Trial ends on December 2, 2026. Then $7 a month, unless you cancel in Manage billing before then.",
    );
    // The subscription's own amount and currency, never a list price.
    expect(
      renewalLine(
        { ...trial, interval: "year", amount: 214_900, currency: "inr" },
        EN_METERS,
      ),
    ).toBe(
      "Trial ends on December 2, 2026. Then ₹2,149 a year, unless you cancel in Manage billing before then.",
    );
    // Cancelled during the trial: it ends then, and nothing is charged.
    expect(renewalLine({ ...trial, cancelAtPeriodEnd: true }, EN_METERS)).toBe(
      "Ends on December 2, 2026. Your codes keep working after that.",
    );
    // Without the amount (an older row), the date alone.
    expect(renewalLine({ ...base, status: "trialing" }, EN_METERS)).toBe(
      "Trial ends on December 2, 2026",
    );
  });
});

describe("upgradeAction", () => {
  it("points Free and Pro to pricing, and stops at Business", () => {
    expect(upgradeAction("free", true)).toEqual({
      href: "/pricing",
      plan: "pro",
    });
    expect(upgradeAction("pro", true)).toEqual({
      href: "/pricing",
      plan: "business",
    });
    expect(upgradeAction("business", true)).toBeNull();
  });

  it("names the plan on its button", () => {
    expect(EN_METERS.t("upgradeTo", { plan: PLAN_NAMES.pro })).toBe(
      "Upgrade to Pro",
    );
    expect(EN_METERS.t("upgradeTo", { plan: PLAN_NAMES.business })).toBe(
      "Upgrade to Business",
    );
  });

  it("offers nothing to team members who can't change the plan", () => {
    expect(upgradeAction("free", false)).toBeNull();
  });
});
