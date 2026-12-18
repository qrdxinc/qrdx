// The billing webhook (app/api/webhook/polar) stamps when a workspace's
// paid plan ends (organization.moved_to_free_at, lib/freeze/billing.ts)
// and freezes its codes over the Free limit (lib/freeze/server.ts): a
// cancellation or refund that takes effect on or after the effective date
// freezes, one before it doesn't, a failed payment counts from the end of
// its grace, and paying again thaws. Requests are signed like Polar's with
// a fake secret; the database is the in-memory fake.
import { createHmac } from "node:crypto";
import { ownWorkspaceId } from "@repo/auth/own-workspace-id";
import { PAST_DUE_GRACE_DAYS } from "@repo/auth/subscription-access";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  // env.ts reads this when the route loads.
  process.env.POLAR_WEBHOOK_SECRET = "test-polar-webhook-secret";
});

vi.mock(
  "drizzle-orm",
  async () => (await import("../support/fake-db")).drizzle,
);
vi.mock(
  "@repo/database",
  async () => (await import("../support/fake-db")).repoDatabase,
);
vi.mock("@/ee/audit-log/plan-change", () => ({
  plansBeforeBillingChange: async () => null,
  recordPlanChanges: async () => {},
}));
vi.mock("@/lib/affiliates/commissions", () => ({
  handleAffiliateWebhook: async () => {},
}));
vi.mock("@/lib/analytics/server", () => ({
  trackServer: () => {},
  trackServerAfter: () => {},
}));
vi.mock("@/lib/email/payment-failed", () => ({
  sendPaymentFailedEmail: async () => "sent",
}));
vi.mock("@/lib/email/new-customer", () => ({
  sendNewCustomerEmail: async () => "sent",
}));

import { POST } from "@/app/api/webhook/polar/route";
import { FREE_DYNAMIC_CODES } from "@/lib/free-plan-limits";
import { FREEZE_EFFECTIVE_AT } from "@/lib/freeze/rule";
import { fakeDb } from "../support/fake-db";

const SECRET = "test-polar-webhook-secret";
const DAY = 24 * 60 * 60 * 1000;
const USER = "u_ana";
const ORG = ownWorkspaceId(USER);
const LIMIT = FREE_DYNAMIC_CODES;
const START = new Date(FREEZE_EFFECTIVE_AT.getTime() - 40 * DAY);
const at = (days: number) =>
  new Date(FREEZE_EFFECTIVE_AT.getTime() + days * DAY);

function signed(payload: unknown) {
  const body = JSON.stringify(payload);
  const id = `msg_${Math.random().toString(36).slice(2)}`;
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = createHmac("sha256", Buffer.from(SECRET, "utf8"))
    .update(`${id}.${timestamp}.${body}`)
    .digest("base64");
  return new NextRequest("http://localhost:3000/api/webhook/polar", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "webhook-id": id,
      "webhook-timestamp": String(timestamp),
      "webhook-signature": `v1,${signature}`,
    },
    body,
  });
}

async function deliver(
  type: string,
  status: string,
  modifiedAt: Date,
  extra: Record<string, unknown> = {},
) {
  const response = await POST(
    signed({
      type,
      timestamp: new Date().toISOString(),
      data: {
        id: "sub_1",
        created_at: START.toISOString(),
        modified_at: modifiedAt.toISOString(),
        amount: 500,
        currency: "usd",
        recurring_interval: "month",
        status,
        current_period_start: START.toISOString(),
        current_period_end: at(20).toISOString(),
        cancel_at_period_end: false,
        canceled_at: null,
        started_at: START.toISOString(),
        ends_at: null,
        ended_at: null,
        customer_id: "polar_customer_1",
        product_id: "prod_pro_month",
        discount_id: null,
        checkout_id: "checkout_1",
        customer_cancellation_reason: null,
        customer_cancellation_comment: null,
        metadata: {},
        custom_field_data: {},
        customer: { external_id: USER, email: "ana@example.com" },
        ...extra,
      },
    } as never),
  );
  expect(response.status).toBe(200);
}

function seedWorkspace(codes: number) {
  fakeDb.seed("organization", [
    {
      id: ORG,
      name: "Ana",
      slug: "ana",
      logo: null,
      createdAt: START,
      metadata: null,
      movedToFreeAt: null,
    },
  ]);
  fakeDb.seed(
    "qrCode",
    Array.from({ length: codes }, (_, i) => ({
      id: `code_${i}`,
      userId: USER,
      organizationId: ORG,
      slug: `s${i}abcde`,
      slugScope: "",
      destinationUrl: `https://example.com/${i}`,
      title: `Code ${i}`,
      contentType: "url",
      style: null,
      domainId: null,
      isActive: true,
      archivedAt: null,
      scanCount: i,
      lastScannedAt: null,
      kind: "redirect",
      pageId: null,
      folderId: null,
      notes: null,
      isFavorite: false,
      passwordHash: null,
      startsAt: null,
      expiresAt: null,
      scanLimit: null,
      pausedAt: null,
      fallbackUrl: null,
      routing: null,
      utm: null,
      pixels: null,
      deletedAt: null,
      webRiskRecheckAt: null,
      createdVia: "api",
      frozenAt: null,
      keptOnFreeAt: null,
      createdAt: new Date(START.getTime() + i * 3_600_000),
      updatedAt: START,
    })),
  );
}

const stamp = () =>
  (fakeDb.find("organization", { id: ORG }) as { movedToFreeAt: Date | null })
    .movedToFreeAt;
const frozenIds = () =>
  (fakeDb.rows("qrCode") as { id: string; frozenAt: Date | null }[])
    .filter((row) => row.frozenAt)
    .map((row) => row.id)
    .sort();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  fakeDb.resetAll();
  // The webhook upserts by Polar's subscription id.
  fakeDb.unique("subscription", "id");
});

afterEach(() => {
  vi.useRealTimers();
});

describe("a paid plan that ends", () => {
  it("on or after the date: stamps the end and freezes the codes over the limit", async () => {
    seedWorkspace(LIMIT + 2);
    vi.setSystemTime(START);
    await deliver("subscription.created", "active", START);
    expect(stamp()).toBeNull();
    expect(frozenIds()).toEqual([]);

    // A refund: Polar revokes the subscription at once.
    vi.setSystemTime(at(3));
    await deliver("subscription.revoked", "canceled", at(3), {
      ended_at: at(3).toISOString(),
    });
    expect(stamp()?.toISOString()).toBe(at(3).toISOString());
    expect(frozenIds()).toEqual(["code_0", "code_1"]);
  });

  it("before the date: stamps the end and freezes nothing, now or later", async () => {
    seedWorkspace(LIMIT + 2);
    vi.setSystemTime(START);
    await deliver("subscription.created", "active", START);
    vi.setSystemTime(at(-2));
    await deliver("subscription.revoked", "canceled", at(-2), {
      ended_at: at(-2).toISOString(),
    });
    expect(stamp()?.toISOString()).toBe(at(-2).toISOString());
    expect(frozenIds()).toEqual([]);
    // Nothing changes once the date passes either.
    vi.setSystemTime(at(10));
    await deliver("subscription.updated", "canceled", at(-2), {
      ended_at: at(-2).toISOString(),
    });
    expect(frozenIds()).toEqual([]);
  });

  it("is stamped with Polar's time, not the delivery's", async () => {
    seedWorkspace(LIMIT + 1);
    vi.setSystemTime(START);
    await deliver("subscription.created", "active", START);
    // Delivered two days late.
    vi.setSystemTime(at(4));
    await deliver("subscription.revoked", "canceled", at(2), {
      ended_at: at(2).toISOString(),
    });
    expect(stamp()?.toISOString()).toBe(at(2).toISOString());
    expect(frozenIds()).toEqual(["code_0"]);
  });

  // A redelivered older snapshot changes nothing in Postgres (the upsert's
  // setWhere leaves the row alone, so `stored` is empty and no stamp is
  // written); the in-memory fake applies every upsert, so that guard has
  // no test here.
});

describe("a failed payment", () => {
  it("counts from the end of its grace when Polar cancels later", async () => {
    seedWorkspace(LIMIT + 1);
    vi.setSystemTime(START);
    await deliver("subscription.created", "active", START);
    // Failed 4 days before the date: paid features run out 3 days after it.
    const failed = at(-4);
    vi.setSystemTime(failed);
    await deliver("subscription.updated", "past_due", failed);
    expect(stamp()).toBeNull();
    expect(frozenIds()).toEqual([]);
    // Polar gives up two weeks later.
    vi.setSystemTime(at(10));
    await deliver("subscription.revoked", "canceled", at(10), {
      ended_at: at(10).toISOString(),
    });
    expect(stamp()?.toISOString()).toBe(
      new Date(failed.getTime() + PAST_DUE_GRACE_DAYS * DAY).toISOString(),
    );
    expect(frozenIds()).toEqual(["code_0"]);
  });

  it("whose grace ran out before the date freezes nothing", async () => {
    seedWorkspace(LIMIT + 1);
    vi.setSystemTime(START);
    await deliver("subscription.created", "active", START);
    const failed = at(-12);
    vi.setSystemTime(failed);
    await deliver("subscription.updated", "past_due", failed);
    vi.setSystemTime(at(10));
    await deliver("subscription.revoked", "canceled", at(10), {
      ended_at: at(10).toISOString(),
    });
    expect(stamp()?.toISOString()).toBe(
      new Date(failed.getTime() + PAST_DUE_GRACE_DAYS * DAY).toISOString(),
    );
    expect(frozenIds()).toEqual([]);
  });

  it("that is paid again thaws what the grace's end had frozen", async () => {
    seedWorkspace(LIMIT + 1);
    vi.setSystemTime(START);
    await deliver("subscription.created", "active", START);
    const failed = at(-4);
    vi.setSystemTime(failed);
    await deliver("subscription.updated", "past_due", failed);
    // The dashboard, after the grace ran out, froze one code.
    vi.setSystemTime(at(5));
    const { syncFreeze } = await import("@/lib/freeze/server");
    await syncFreeze({ userId: USER, organizationId: ORG });
    expect(frozenIds()).toEqual(["code_0"]);
    // The card goes through.
    vi.setSystemTime(at(6));
    await deliver("subscription.active", "active", at(6));
    expect(frozenIds()).toEqual([]);
  });
});

describe("paying again", () => {
  it("thaws every code, and a later cancellation stamps the later time", async () => {
    seedWorkspace(LIMIT + 2);
    vi.setSystemTime(START);
    await deliver("subscription.created", "active", START);
    vi.setSystemTime(at(1));
    await deliver("subscription.revoked", "canceled", at(1), {
      ended_at: at(1).toISOString(),
    });
    expect(frozenIds()).toEqual(["code_0", "code_1"]);

    vi.setSystemTime(at(2));
    await deliver("subscription.created", "active", at(2), {
      id: "sub_2",
      created_at: at(2).toISOString(),
      started_at: at(2).toISOString(),
      checkout_id: "checkout_2",
    });
    expect(frozenIds()).toEqual([]);
    expect(stamp()?.toISOString()).toBe(at(1).toISOString());

    vi.setSystemTime(at(9));
    await deliver("subscription.revoked", "canceled", at(9), {
      id: "sub_2",
      created_at: at(2).toISOString(),
      started_at: at(2).toISOString(),
      checkout_id: "checkout_2",
      ended_at: at(9).toISOString(),
    });
    expect(stamp()?.toISOString()).toBe(at(9).toISOString());
    expect(frozenIds()).toEqual(["code_0", "code_1"]);
  });
});

const thaw = vi.hoisted(() => ({ fail: false }));
vi.mock("@/lib/freeze/server", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/freeze/server")>();
  return {
    ...real,
    syncFreeze: async (
      scope: Parameters<typeof real.syncFreeze>[0],
      options?: Parameters<typeof real.syncFreeze>[1],
    ) => {
      if (thaw.fail && options?.plan && options.plan !== "free") {
        throw new Error("thaw failed");
      }
      return real.syncFreeze(scope, options);
    },
  };
});

describe("a thaw that fails", () => {
  it("fails the webhook, so Polar retries it", async () => {
    seedWorkspace(LIMIT + 1);
    vi.setSystemTime(START);
    thaw.fail = true;
    try {
      // deliver() expects a 200; a thaw failure answers 5xx.
      await expect(
        deliver("subscription.created", "active", START),
      ).rejects.toThrow();
    } finally {
      thaw.fail = false;
    }
    await deliver("subscription.created", "active", START);
  });
});
