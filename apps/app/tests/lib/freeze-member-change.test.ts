// A workspace's plan can go from paid to Free with no billing event: its
// paying owner hands it to a free owner and leaves, or drops to admin
// (packages/auth/workspace-plan-change.ts, lib/freeze/billing.ts). The
// plan is snapshotted before the member change and, when it went from
// paid to Free, moved_to_free_at is stamped and the codes are brought in
// line, exactly as after a cancellation. Real plans from in-memory rows.
import { ownWorkspaceId } from "@repo/auth/own-workspace-id";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(
  "drizzle-orm",
  async () => (await import("../support/fake-db")).drizzle,
);
vi.mock(
  "@repo/database",
  async () => (await import("../support/fake-db")).repoDatabase,
);
vi.mock("@repo/auth/server", () => ({
  auth: { api: { getSession: async () => null } },
}));
vi.mock("@/lib/analytics/server", () => ({
  trackServer: () => {},
  trackServerAfter: () => {},
}));

const { fakeDb } = await import("../support/fake-db");
const { FREEZE_EFFECTIVE_AT } = await import("@/lib/freeze/rule");
// Registers the freeze listener with packages/auth.
await import("@/lib/plans");
const { beforeWorkspacePlanChange, notifyWorkspacePlanChange } = await import(
  "@repo/auth/workspace-plan-change"
);

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date(FREEZE_EFFECTIVE_AT.getTime() + 5 * DAY);
const START = new Date(FREEZE_EFFECTIVE_AT.getTime() - 40 * DAY);
const PAYER = "u_payer";
const FREE = "u_free";
const TEAM = "org_team";
const LIMIT = 10;

function seedTeam() {
  fakeDb.seed("organization", [
    {
      id: TEAM,
      name: "Team",
      slug: "team",
      logo: null,
      createdAt: START,
      metadata: null,
      movedToFreeAt: null,
      freezeExemptAt: null,
    },
  ]);
  fakeDb.seed("member", [
    {
      id: "m_payer",
      organizationId: TEAM,
      userId: PAYER,
      role: "owner",
      createdAt: START,
    },
    {
      id: "m_free",
      organizationId: TEAM,
      userId: FREE,
      role: "member",
      createdAt: START,
    },
  ]);
  fakeDb.seed("subscription", [
    {
      id: "sub_payer",
      createdAt: START,
      modifiedAt: START,
      amount: 500,
      currency: "usd",
      recurringInterval: "month",
      status: "active",
      currentPeriodStart: START,
      currentPeriodEnd: new Date(NOW.getTime() + 20 * DAY),
      cancelAtPeriodEnd: false,
      canceledAt: null,
      startedAt: START,
      endsAt: null,
      endedAt: null,
      customerId: "polar_customer_1",
      productId: "prod_pro_month",
      discountId: null,
      checkoutId: "checkout_1",
      customerCancellationReason: null,
      customerCancellationComment: null,
      metadata: null,
      customFieldData: null,
      userId: PAYER,
      pastDueSince: null,
    },
  ]);
  fakeDb.seed(
    "qrCode",
    Array.from({ length: LIMIT + 2 }, (_, i) => ({
      id: `code_${i}`,
      userId: PAYER,
      organizationId: TEAM,
      slug: `t${i}abcde`,
      slugScope: "",
      destinationUrl: `https://example.com/${i}`,
      title: null,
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
      createdVia: "dashboard",
      frozenAt: null,
      keptOnFreeAt: null,
      keptLeftAt: null,
      createdAt: new Date(START.getTime() + i * 3_600_000),
      updatedAt: START,
    })),
  );
}

type Member = { id: string; role: string };
const member = (id: string) => fakeDb.find("member", { id }) as Member;
const stamp = () =>
  (fakeDb.find("organization", { id: TEAM }) as { movedToFreeAt: Date | null })
    .movedToFreeAt;
const frozenIds = () =>
  (fakeDb.rows("qrCode") as { id: string; frozenAt: Date | null }[])
    .filter((r) => r.frozenAt)
    .map((r) => r.id)
    .sort();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  fakeDb.resetAll();
  seedTeam();
});
afterEach(() => vi.useRealTimers());

describe("a member change that ends the team's paid plan", () => {
  it("the paying owner dropping to admin stamps the move to Free and freezes", async () => {
    await beforeWorkspacePlanChange(TEAM);
    member("m_payer").role = "admin";
    await notifyWorkspacePlanChange(TEAM);
    expect(stamp()).toEqual(NOW);
    expect(frozenIds()).toEqual(["code_0", "code_1"]);
  });

  it("the recipe: a free member made owner, then the payer leaves", async () => {
    await beforeWorkspacePlanChange(TEAM);
    member("m_free").role = "owner";
    await notifyWorkspacePlanChange(TEAM);
    // Still paid: nothing stamped.
    expect(stamp()).toBeNull();
    expect(frozenIds()).toEqual([]);

    const later = new Date(NOW.getTime() + DAY);
    vi.setSystemTime(later);
    await beforeWorkspacePlanChange(TEAM);
    fakeDb.rows("member").splice(
      fakeDb.rows("member").findIndex((r) => r.id === "m_payer"),
      1,
    );
    await notifyWorkspacePlanChange(TEAM);
    expect(stamp()).toEqual(later);
    expect(frozenIds()).toEqual(["code_0", "code_1"]);
  });

  it("stamps nothing when the plan stays paid, or with no snapshot before", async () => {
    await beforeWorkspacePlanChange(TEAM);
    fakeDb.seed("member", [
      {
        id: "m_new",
        organizationId: TEAM,
        userId: "u_new",
        role: "member",
        createdAt: NOW,
      },
    ]);
    await notifyWorkspacePlanChange(TEAM);
    expect(stamp()).toBeNull();
    // A change with no snapshot (an older path) never stamps.
    member("m_payer").role = "admin";
    await notifyWorkspacePlanChange(TEAM);
    expect(stamp()).toBeNull();
    expect(frozenIds()).toEqual([]);
  });

  it("before the effective date it stamps that time and freezes nothing", async () => {
    const before = new Date(FREEZE_EFFECTIVE_AT.getTime() - 3 * DAY);
    vi.setSystemTime(before);
    await beforeWorkspacePlanChange(TEAM);
    member("m_payer").role = "admin";
    await notifyWorkspacePlanChange(TEAM);
    expect(stamp()).toEqual(before);
    expect(frozenIds()).toEqual([]);
  });

  it("the stamp belongs to the ownership path too: ownWorkspaceId stays untouched", () => {
    expect(ownWorkspaceId(PAYER)).not.toBe(TEAM);
  });
});
