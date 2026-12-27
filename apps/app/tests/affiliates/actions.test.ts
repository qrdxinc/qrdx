// The affiliate's own server actions against the in-memory database
// (app/(app)/settings/affiliate/_lib/actions.ts): applying once with a random
// code and the terms version, choosing a code once, and the PayPal email only
// once approved, after "Confirm it's you", with a security email. Also what
// stays of a payout when the account goes. Reviewing and paying affiliates is
// the back-office console's, tested there.
import { beforeEach, describe, expect, it, it as test, vi } from "vitest";

const state = vi.hoisted(() => ({
  session: null as null | { userId: string; name: string; email: string },
  recentConfirmation: true,
  payoutNotices: [] as unknown[],
}));

vi.mock(
  "drizzle-orm",
  async () => (await import("../support/fake-db")).drizzle,
);
vi.mock(
  "@repo/database",
  async () => (await import("../support/fake-db")).repoDatabase,
);
vi.mock("@/lib/feature-availability", () => ({
  isFeatureAvailable: (id: string) => id === "affiliates",
}));
vi.mock("@repo/rate-limit", () => ({
  createRateLimiter: () => ({
    limit: async () => ({
      success: true,
      limit: 30,
      remaining: 29,
      reset: Date.now() + 60_000,
      pending: Promise.resolve(),
    }),
  }),
  slidingWindow: () => ({}),
  redis: null,
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/affiliates/paypal-notice-server", () => ({
  sendPayoutEmailNotice: vi.fn(async (notice: unknown) => {
    state.payoutNotices.push(notice);
  }),
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/account/confirmation-server", () => ({
  currentSession: vi.fn(async () => {
    return state.session
      ? {
          userId: state.session.userId,
          email: state.session.email,
          sessionId: "session_1",
          sessionCreatedAt: new Date(),
          held: false,
        }
      : null;
  }),
  requireRecentConfirmation: vi.fn(async () =>
    state.recentConfirmation
      ? null
      : { ok: false, error: "CONFIRMATION_REQUIRED" },
  ),
}));
vi.mock("@repo/auth/server", () => ({
  auth: {
    api: {
      getSession: async () =>
        state.session
          ? {
              user: {
                id: state.session.userId,
                name: state.session.name,
                email: state.session.email,
              },
            }
          : null,
    },
  },
}));

import {
  applyForAffiliateAction,
  chooseReferralCodeAction,
  getAffiliateApplyState,
  savePaypalEmailAction,
} from "@/app/(app)/settings/affiliate/_lib/actions";
import { anonymiseAffiliatePayouts } from "@/lib/affiliates/program";
import { AFFILIATE_TERMS_VERSION } from "@/lib/affiliates/terms";
import { fakeDb } from "../support/fake-db";
import { AFFILIATE_USER, resetAffiliateDb, seedAffiliate } from "./seed";

beforeEach(() => {
  resetAffiliateDb();
  state.payoutNotices = [];
  state.session = null;
  state.recentConfirmation = true;
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("affiliate: applying and the PayPal email", () => {
  beforeEach(() => {
    state.session = {
      userId: AFFILIATE_USER.id,
      name: AFFILIATE_USER.name,
      email: AFFILIATE_USER.email,
    };
  });

  const application = {
    website: "https://ana.example",
    promotion: "A weekly newsletter for restaurant owners.",
    agree: true as const,
  };

  // D-C3 and B11: a random code, never from the name or email, and the
  // version of the terms accepted.
  it("applies once, pending, with a random code and the terms version", async () => {
    expect(await getAffiliateApplyState()).toEqual({
      signedIn: true,
      ready: true,
      status: null,
    });
    const first = await applyForAffiliateAction(application);
    expect(first).toEqual({ ok: true, data: { status: "pending" } });
    const [row] = fakeDb.rows("affiliate");
    expect(row).toMatchObject({
      userId: AFFILIATE_USER.id,
      status: "pending",
      application: expect.objectContaining({
        website: "https://ana.example",
        promotion: application.promotion,
        termsVersion: AFFILIATE_TERMS_VERSION,
        agreedToTermsAt: expect.any(String),
      }),
    });
    // No PayPal address is asked for, or kept, before approval.
    expect(row?.paypalEmail ?? null).toBe(null);
    expect(String(row?.code)).toMatch(/^[a-hjkmnp-z2-9]{8}$/);
    expect(String(row?.code)).not.toMatch(/ana|diaz/);
    await applyForAffiliateAction(application);
    expect(fakeDb.rows("affiliate")).toHaveLength(1);
  });

  it("needs the terms accepted and a real answer", async () => {
    expect(
      await applyForAffiliateAction({ ...application, agree: false as never }),
    ).toMatchObject({ ok: false });
    expect(
      await applyForAffiliateAction({ ...application, promotion: "ads" }),
    ).toMatchObject({ ok: false });
    expect(fakeDb.rows("affiliate")).toEqual([]);
  });

  it("keeps a PayPal email only for an approved affiliate", async () => {
    seedAffiliate({ status: "pending", paypalEmail: null });
    expect(
      await savePaypalEmailAction({ email: "ana@paypal.example" }),
    ).toMatchObject({ ok: false, error: expect.stringMatching(/approved/) });
    expect(fakeDb.find("affiliate", { id: "aff_1" })?.paypalEmail).toBe(null);
    (
      fakeDb.find("affiliate", { id: "aff_1" }) as Record<string, unknown>
    ).status = "approved";
    expect(
      await savePaypalEmailAction({ email: " Ana@PayPal.example " }),
    ).toEqual({ ok: true, data: null });
    expect(fakeDb.find("affiliate", { id: "aff_1" })?.paypalEmail).toBe(
      "ana@paypal.example",
    );
  });

  // B6: a security email to the account's address, and the time it changed.
  it("emails the account and records when the PayPal email changes", async () => {
    seedAffiliate({ paypalEmail: "old@paypal.example" });
    expect(
      await savePaypalEmailAction({ email: "new@paypal.example" }),
    ).toEqual({ ok: true, data: null });
    await vi.waitFor(() => expect(state.payoutNotices).toHaveLength(1));
    expect(state.payoutNotices[0]).toEqual({
      email: AFFILIATE_USER.email,
      paypalEmail: "new@paypal.example",
      replaced: true,
    });
    expect(
      fakeDb.find("affiliate", { id: "aff_1" })?.paypalEmailChangedAt,
    ).toBeInstanceOf(Date);
    // Saving the same address again changes nothing and sends nothing.
    await savePaypalEmailAction({ email: "new@paypal.example" });
    expect(state.payoutNotices).toHaveLength(1);
  });

  it("asks 'Confirm it's you' before changing where payouts go", async () => {
    seedAffiliate({ paypalEmail: "old@paypal.example" });
    state.recentConfirmation = false;
    expect(
      await savePaypalEmailAction({ email: "new@paypal.example" }),
    ).toEqual({ ok: false, error: "CONFIRMATION_REQUIRED" });
    expect(fakeDb.find("affiliate", { id: "aff_1" })?.paypalEmail).toBe(
      "old@paypal.example",
    );
  });

  // D-C3: an affiliate chooses their own code once; the old one keeps working.
  it("lets an approved affiliate choose their code once, keeping the random one", async () => {
    seedAffiliate({ code: "k7q2mx9p" });
    seedAffiliate({ id: "aff_2", userId: "user_other", code: "taken-one" });
    expect(await chooseReferralCodeAction({ code: "ana-diaz" })).toMatchObject({
      ok: false,
      error: expect.stringMatching(/start of your email address/),
    });
    expect(await chooseReferralCodeAction({ code: "admin" })).toMatchObject({
      ok: false,
      error: expect.stringMatching(/reserved/),
    });
    expect(await chooseReferralCodeAction({ code: "taken-one" })).toMatchObject(
      {
        ok: false,
        error: expect.stringMatching(/taken/),
      },
    );
    expect(await chooseReferralCodeAction({ code: "Ana-Picks" })).toEqual({
      ok: true,
      data: { code: "ana-picks" },
    });
    expect(fakeDb.find("affiliate", { id: "aff_1" })).toMatchObject({
      code: "ana-picks",
      previousCode: "k7q2mx9p",
      codeChangedAt: expect.any(Date),
    });
    // Once only.
    expect(await chooseReferralCodeAction({ code: "ana-again" })).toMatchObject(
      {
        ok: false,
        error: expect.stringMatching(/only change once/),
      },
    );
    // Nobody else can take the old random code.
    state.session = {
      userId: "user_other",
      name: "Other",
      email: "other@example.com",
    };
    fakeDb.rows("affiliate")[1] = {
      ...fakeDb.rows("affiliate")[1],
      codeChangedAt: null,
      previousCode: null,
    };
    expect(await chooseReferralCodeAction({ code: "k7q2mx9p" })).toMatchObject({
      ok: false,
      error: expect.stringMatching(/taken/),
    });
  });

  it("asks a signed-out visitor to sign in", async () => {
    state.session = null;
    expect(await getAffiliateApplyState()).toMatchObject({ signedIn: false });
    expect(await applyForAffiliateAction(application)).toMatchObject({
      ok: false,
      error: expect.stringMatching(/Sign in/),
    });
  });

  it("says 'not ready' instead of failing before the tables exist", async () => {
    fakeDb.missing("affiliate");
    expect(await getAffiliateApplyState()).toEqual({
      signedIn: true,
      ready: false,
      status: null,
    });
    expect(await applyForAffiliateAction(application)).toEqual({
      ok: false,
      error: "The affiliate program isn't available yet.",
    });
  });
});

// D-C4: payouts stay for the books when the affiliate deletes their
// account, without the PayPal address (the ids are set null by the FKs).
test("keeps payouts, without the PayPal address, when the affiliate's account goes", async () => {
  const payout = (id: string, userId: string) => ({
    id,
    affiliateId: "aff_1",
    userId,
    amount: 3000,
    currency: "usd",
    commissionCount: 1,
    paypalReference: `ref_${id}`,
    paypalEmail: "ana@paypal.example",
    paidAt: new Date(),
    createdBy: "admin_1",
    createdAt: new Date(),
  });
  fakeDb.seed("affiliatePayout", [
    payout("p1", AFFILIATE_USER.id),
    payout("p2", "user_other"),
  ]);
  await anonymiseAffiliatePayouts(AFFILIATE_USER.id);
  expect(fakeDb.find("affiliatePayout", { id: "p1" })).toMatchObject({
    amount: 3000,
    currency: "usd",
    paypalReference: "ref_p1",
    paypalEmail: null,
  });
  // Nobody else's.
  expect(fakeDb.find("affiliatePayout", { id: "p2" })?.paypalEmail).toBe(
    "ana@paypal.example",
  );
});
