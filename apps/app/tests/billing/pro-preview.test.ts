// The Pro preview (owner decision, 29 Nov 2026): a free, no-card, 14-day
// taste of Pro, once per person, for people who never had a subscription
// (lib/pro-preview.ts). Since 17 Dec 2026 it starts in one place only: where
// a Free workspace's dynamic-code limit stopped someone ("the wall").
// POST /api/pro-preview decides, not the button: the person must be
// eligible and a workspace they own or pay for must really be at its limit
// (lib/pro-preview-wall.ts); anyone else is refused and nothing is written.
// Everywhere else "Try Pro free" starts Pro's free trial through Polar's
// checkout (tests/billing/trial-checkout.test.ts), for the same people, by
// this file's eligibility reads. While a preview runs the person's own plan
// counts as Pro for limits and features, in the app (lib/plans.ts getPlan
// and the workspace plans built on it) and in packages/auth (seats, more
// workspaces: plan.ts bestPlanOf); AI art stays at Free's allowance
// (lib/ai/art.ts reads the paid plan only); a paid plan always wins; and
// when it ends it simply stops counting. A Pro trial's subscription
// ("trialing") grants Pro the same way, with AI art at Free's allowance too.
//
// The database is the in-memory fake (tests/support/fake-db.ts); whether
// this deployment sells Pro, the rate limiter and invite rewards are faked;
// nothing connects anywhere.
import { PRO_PREVIEW_DAYS } from "@repo/config";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => {
  // lib/pricing.ts and packages/auth/plan.ts read the Business products when
  // they load; any other product counts as Pro.
  process.env.NEXT_PUBLIC_QRDX_BUSINESS_MONTHLY_PRODUCT_ID = "prod_business_m";
  return {
    sellsPro: true,
    /** The signed-in user (null: signed out) */
    userId: null as string | null,
    tracked: [] as { event: string; props: unknown }[],
    /** The rate limiter's answer */
    limited: false,
    /** Keys the limiter was asked about */
    limiterKeys: [] as string[],
    /** Codes invites added to a person's own workspace (lib/invites) */
    bonus: 0,
  };
});

vi.mock(
  "drizzle-orm",
  async () => (await import("../support/fake-db")).drizzle,
);
vi.mock(
  "@repo/database",
  async () => (await import("../support/fake-db")).repoDatabase,
);
vi.mock(
  "@repo/database/schema",
  async () => (await import("../support/fake-db")).repoDatabase,
);
vi.mock("@/lib/checkout-availability", () => ({
  getCheckoutOpen: () => ({ pro: state.sellsPro, business: state.sellsPro }),
}));
vi.mock("@/lib/analytics/server", () => ({
  trackServer: (event: string, props: unknown) => {
    state.tracked.push({ event, props });
  },
  trackServerAfter: () => {},
  userEventOptions: async () => ({}),
}));
vi.mock("@repo/rate-limit", () => ({
  slidingWindow: () => ({}),
  createRateLimiter: () => ({
    limit: async (key: string) => {
      state.limiterKeys.push(key);
      return { success: !state.limited };
    },
  }),
}));
// lib/code-limit.ts adds what invites earned to an own workspace's limit.
vi.mock("@/lib/feature-availability", () => ({
  isFeatureAvailable: () => true,
}));
vi.mock("@/lib/invites/bonus", () => ({
  inviteBonusCodes: async () => state.bonus,
}));
vi.mock("@/lib/shared", async (importOriginal) => {
  const { UnauthorizedError } = await import("@/types/errors");
  return {
    ...(await importOriginal<typeof import("@/lib/shared")>()),
    getCurrentUserId: async () => {
      if (!state.userId) throw new UnauthorizedError();
      return state.userId;
    },
  };
});

const { fakeDb } = await import("../support/fake-db");
const { database } = (await import("@repo/database")) as unknown as {
  database: { insert: (table: unknown) => unknown };
};
const preview = await import("@/lib/pro-preview");
const wall = await import("@/lib/pro-preview-wall");
const { FREE_DYNAMIC_CODES } = await import("@/lib/free-plan-limits");
const plans = await import("@/lib/plans");
const authPlan = await import("../../../../packages/auth/plan");
const { getArtCredits } = await import("@/lib/ai/art");
const { AI_ART_PER_MONTH } = await import("@/lib/plan-allowances");
const { POST } = await import("@/app/api/pro-preview/route");

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date("2026-11-29T12:00:00Z");

fakeDb.unique("proPreview", "userId");

function seedPreview(userId: string, endsAt: Date, startedAt?: Date) {
  fakeDb.seed("proPreview", [
    {
      userId,
      startedAt: startedAt ?? new Date(endsAt.getTime() - 14 * DAY),
      endsAt,
      source: "limit_dialog",
    },
  ]);
}

function seedSubscription(
  userId: string,
  status: string,
  productId = "prod_pro_m",
) {
  fakeDb.seed("subscription", [
    {
      id: `sub_${userId}_${status}`,
      userId,
      status,
      productId,
      pastDueSince: null,
      createdAt: new Date("2026-10-01T00:00:00Z"),
    },
  ]);
}

function seedMember(userId: string, organizationId: string, role: string) {
  fakeDb.seed("member", [
    { id: `m_${userId}_${organizationId}`, userId, organizationId, role },
  ]);
}

/** `total` dynamic codes in a workspace, `archived` of them archived. */
function seedCodes(organizationId: string, total: number, archived = 0) {
  fakeDb.seed(
    "qrCode",
    Array.from({ length: total }, (_, index) => ({
      id: `code_${organizationId}_${index}`,
      userId: "u_maker",
      organizationId,
      archivedAt: index < archived ? new Date("2026-12-01T00:00:00Z") : null,
      deletedAt: null,
    })),
  );
}

/** u_new owns a workspace with Free's limit of active codes: the wall. */
function atTheWall(userId = "u_new", organizationId = "org_own") {
  seedMember(userId, organizationId, "owner");
  seedCodes(organizationId, FREE_DYNAMIC_CODES);
}

beforeEach(() => {
  fakeDb.reset();
  state.sellsPro = true;
  state.userId = null;
  state.tracked = [];
  state.limited = false;
  state.limiterKeys = [];
  state.bonus = 0;
});

describe("who may start one", () => {
  it("someone who never had a subscription or a preview", async () => {
    const got = await preview.getProPreviewState("u_new", NOW);
    expect(got).toEqual({ status: "eligible" });
    expect(preview.summarizeProPreview(got)).toEqual({
      eligible: true,
      endsAt: null,
    });
  });

  it.each(["active", "canceled", "past_due", "incomplete"])(
    "not someone who had a subscription (%s)",
    async (status) => {
      seedSubscription("u_paid", status);
      const got = await preview.getProPreviewState("u_paid", NOW);
      expect(got).toEqual({ status: "subscribed" });
      expect(preview.summarizeProPreview(got).eligible).toBe(false);
    },
  );

  it("not someone whose preview is running, and says when it ends", async () => {
    const endsAt = new Date(NOW.getTime() + 3 * DAY);
    seedPreview("u_on", endsAt);
    const got = await preview.getProPreviewState("u_on", NOW);
    expect(got.status).toBe("active");
    expect(preview.summarizeProPreview(got)).toEqual({
      eligible: false,
      endsAt: endsAt.toISOString(),
    });
  });

  it("not someone who already used theirs", async () => {
    seedPreview("u_used", new Date(NOW.getTime() - DAY));
    const got = await preview.getProPreviewState("u_used", NOW);
    expect(got.status).toBe("ended");
    expect(preview.summarizeProPreview(got)).toEqual({
      eligible: false,
      endsAt: null,
    });
  });

  it("nobody where this deployment doesn't sell Pro", async () => {
    state.sellsPro = false;
    expect(await preview.getProPreviewState("u_new", NOW)).toEqual({
      status: "unavailable",
    });
  });

  it("nobody before the table exists, without failing", async () => {
    fakeDb.missing("proPreview");
    expect(await preview.getProPreviewState("u_new", NOW)).toEqual({
      status: "unavailable",
    });
  });
});

describe("the wall: a dynamic-code limit their plan lifts, reached", () => {
  it("their own workspace at Free's limit", async () => {
    expect(FREE_DYNAMIC_CODES).toBe(3);
    atTheWall();
    expect(await wall.isAtDynamicCodeWall("u_new")).toBe(true);
  });

  it("over the limit counts too", async () => {
    seedMember("u_new", "org_own", "owner");
    seedCodes("org_own", FREE_DYNAMIC_CODES + 3);
    expect(await wall.isAtDynamicCodeWall("u_new")).toBe(true);
  });

  it("a workspace they pay for as a billing member", async () => {
    seedMember("u_new", "org_client", "billing");
    seedMember("u_owner", "org_client", "owner");
    seedCodes("org_client", FREE_DYNAMIC_CODES);
    expect(await wall.isAtDynamicCodeWall("u_new")).toBe(true);
  });

  it("not one code short of it", async () => {
    seedMember("u_new", "org_own", "owner");
    seedCodes("org_own", FREE_DYNAMIC_CODES - 1);
    expect(await wall.isAtDynamicCodeWall("u_new")).toBe(false);
  });

  it("not with no workspace or no codes at all", async () => {
    expect(await wall.isAtDynamicCodeWall("u_new")).toBe(false);
    seedMember("u_new", "org_own", "owner");
    expect(await wall.isAtDynamicCodeWall("u_new")).toBe(false);
  });

  it("archived codes and codes in the trash don't count", async () => {
    seedMember("u_new", "org_own", "owner");
    seedCodes("org_own", FREE_DYNAMIC_CODES, 1);
    expect(await wall.isAtDynamicCodeWall("u_new")).toBe(false);
    fakeDb.seed("qrCode", [
      {
        id: "code_trashed",
        userId: "u_maker",
        organizationId: "org_own",
        archivedAt: null,
        deletedAt: new Date("2026-12-02T00:00:00Z"),
      },
    ]);
    expect(await wall.isAtDynamicCodeWall("u_new")).toBe(false);
  });

  it("not a full workspace they're only a member or an admin of", async () => {
    seedMember("u_new", "org_other", "member");
    seedMember("u_new", "org_third", "admin");
    seedMember("u_owner", "org_other", "owner");
    seedMember("u_owner", "org_third", "owner");
    seedCodes("org_other", FREE_DYNAMIC_CODES);
    seedCodes("org_third", FREE_DYNAMIC_CODES);
    expect(await wall.isAtDynamicCodeWall("u_new")).toBe(false);
  });

  it("not a workspace another owner's paid plan already lifts", async () => {
    seedMember("u_new", "org_team", "owner");
    seedMember("u_paid", "org_team", "owner");
    seedSubscription("u_paid", "active");
    seedCodes("org_team", FREE_DYNAMIC_CODES + 5);
    expect(await wall.isAtDynamicCodeWall("u_new")).toBe(false);
  });

  it("the limit is the one creating a code checks: invites raise it", async () => {
    // lib/code-limit.ts adds what invites earned, in the owner's own
    // workspace only (its id is made from theirs: packages/auth).
    const { ownWorkspaceId } = await import("@repo/auth/own-workspace-id");
    const own = ownWorkspaceId("u_new");
    seedMember("u_new", own, "owner");
    seedCodes(own, FREE_DYNAMIC_CODES);
    expect(await wall.isAtDynamicCodeWall("u_new")).toBe(true);
    state.bonus = 5;
    expect(await wall.isAtDynamicCodeWall("u_new")).toBe(false);
    fakeDb.seed(
      "qrCode",
      Array.from({ length: state.bonus }, (_, index) => ({
        id: `code_more_${index}`,
        userId: "u_new",
        organizationId: own,
        archivedAt: null,
        deletedAt: null,
      })),
    );
    expect(await wall.isAtDynamicCodeWall("u_new")).toBe(true);
  });
});

describe("starting it", () => {
  it("at the wall: starts once, for 14 days, and remembers where", async () => {
    atTheWall();
    const result = await preview.startProPreview("u_new", {
      source: "limit_dialog",
      now: NOW,
    });
    const endsAt = new Date(NOW.getTime() + PRO_PREVIEW_DAYS * DAY);
    expect(PRO_PREVIEW_DAYS).toBe(14);
    expect(result).toEqual({ ok: true, endsAt: endsAt.toISOString() });
    expect(fakeDb.rows("proPreview")).toEqual([
      { userId: "u_new", startedAt: NOW, endsAt, source: "limit_dialog" },
    ]);
  });

  it("not at the wall: starts cleanly without a card from any eligible surface", async () => {
    seedMember("u_new", "org_own", "owner");
    seedCodes("org_own", FREE_DYNAMIC_CODES - 1);
    const result = await preview.startProPreview("u_new", {
      source: "plan_usage",
      now: NOW,
    });
    const endsAt = new Date(NOW.getTime() + PRO_PREVIEW_DAYS * DAY);
    expect(result).toEqual({ ok: true, endsAt: endsAt.toISOString() });
    expect(fakeDb.rows("proPreview")).toEqual([
      { userId: "u_new", startedAt: NOW, endsAt, source: "plan_usage" },
    ]);
  });

  it("refuses a second start, running or over", async () => {
    atTheWall();
    await preview.startProPreview("u_new", {
      source: "limit_dialog",
      now: NOW,
    });
    const again = await preview.startProPreview("u_new", {
      source: "limit_dialog",
      now: new Date(NOW.getTime() + DAY),
    });
    expect(again).toMatchObject({ ok: false, code: "ALREADY_USED" });
    const later = await preview.startProPreview("u_new", {
      source: "limit_dialog",
      now: new Date(NOW.getTime() + 30 * DAY),
    });
    expect(later).toMatchObject({ ok: false, code: "ALREADY_USED" });
    expect(fakeDb.rows("proPreview")).toHaveLength(1);
  });

  it("two starts at once make one row", async () => {
    atTheWall();
    const results = await Promise.all([
      preview.startProPreview("u_new", { source: "inline_limit", now: NOW }),
      preview.startProPreview("u_new", { source: "limit_dialog", now: NOW }),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok)).toEqual([
      expect.objectContaining({ ok: false, code: "ALREADY_USED" }),
    ]);
    expect(fakeDb.rows("proPreview")).toHaveLength(1);
  });

  it("a start that loses to the primary key is refused, not doubled", async () => {
    atTheWall();
    // Another request inserts between this one's check and its insert.
    const insert = database.insert;
    database.insert = (table: unknown) => {
      database.insert = insert;
      seedPreview("u_new", new Date(NOW.getTime() + 14 * DAY), NOW);
      return insert(table);
    };
    const result = await preview.startProPreview("u_new", {
      source: "limit_dialog",
      now: NOW,
    });
    expect(result).toMatchObject({ ok: false, code: "ALREADY_USED" });
    expect(fakeDb.rows("proPreview")).toHaveLength(1);
  });

  it("refuses someone who had a subscription, at the wall or not", async () => {
    seedSubscription("u_paid", "canceled");
    atTheWall("u_paid");
    expect(
      await preview.startProPreview("u_paid", { source: "x", now: NOW }),
    ).toMatchObject({ ok: false, code: "NOT_ELIGIBLE" });
    expect(fakeDb.rows("proPreview")).toEqual([]);
  });

  it("refuses where Pro isn't sold", async () => {
    state.sellsPro = false;
    atTheWall();
    expect(
      await preview.startProPreview("u_new", { source: "x", now: NOW }),
    ).toMatchObject({ ok: false, code: "UNAVAILABLE" });
    expect(fakeDb.rows("proPreview")).toEqual([]);
  });
});

describe("POST /api/pro-preview", () => {
  const post = (body: unknown, headers: Record<string, string> = {}) =>
    POST(
      new Request("http://localhost:3000/api/pro-preview", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
          "sec-fetch-site": "same-origin",
          ...headers,
        },
        body: JSON.stringify(body),
      }) as never,
    );
  const nothingWritten = () => {
    expect(fakeDb.rows("proPreview")).toEqual([]);
    expect(state.tracked).toEqual([]);
  };

  it("eligible and at the wall: starts it (201), keeps the surface and sends pro_preview_started", async () => {
    state.userId = "u_new";
    atTheWall();
    const response = await post({ source: "limit_dialog" });
    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.ok).toBe(true);
    expect(new Date(body.endsAt).getTime()).toBeGreaterThan(Date.now());
    expect(fakeDb.rows("proPreview")).toHaveLength(1);
    expect(fakeDb.rows("proPreview")[0]).toMatchObject({
      userId: "u_new",
      source: "limit_dialog",
    });
    expect(state.tracked).toEqual([
      { event: "pro_preview_started", props: { source: "limit_dialog" } },
    ]);
    // The preview is what lifts the wall.
    expect(await plans.getOwnerPlanForOrganization("org_own")).toBe("pro");
    expect(await wall.isAtDynamicCodeWall("u_new")).toBe(false);
  });

  it("eligible and not at the wall: starts it (201) from any surface without a card", async () => {
    state.userId = "u_new";
    seedMember("u_new", "org_own", "owner");
    seedCodes("org_own", 1);
    const response = await post({ source: "home_card" });
    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.ok).toBe(true);
    expect(new Date(body.endsAt).getTime()).toBeGreaterThan(Date.now());
    expect(fakeDb.rows("proPreview")).toHaveLength(1);
    expect(state.tracked).toEqual([
      { event: "pro_preview_started", props: { source: "home_card" } },
    ]);
  });

  it.each([
    [
      "had a subscription",
      "NOT_ELIGIBLE",
      () => seedSubscription("u_new", "canceled"),
    ],
    [
      "had a preview",
      "ALREADY_USED",
      () => seedPreview("u_new", new Date(Date.now() - DAY)),
    ],
  ] as const)(
    "not eligible (%s), at the wall: 409 %s",
    async (_name, code, setup) => {
      state.userId = "u_new";
      atTheWall();
      setup();
      const before = fakeDb.rows("proPreview").length;
      const response = await post({ source: "limit_dialog" });
      expect(response.status).toBe(409);
      expect(await response.json()).toMatchObject({ ok: false, code });
      expect(fakeDb.rows("proPreview")).toHaveLength(before);
      expect(state.tracked).toEqual([]);
    },
  );

  it("where Pro isn't sold: 503 and nothing starts", async () => {
    state.userId = "u_new";
    state.sellsPro = false;
    atTheWall();
    const response = await post({ source: "limit_dialog" });
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ code: "UNAVAILABLE" });
    nothingWritten();
  });

  it("signed out: 401 and nothing starts", async () => {
    atTheWall();
    const response = await post({ source: "limit_dialog" });
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ ok: false, code: "SIGN_IN" });
    nothingWritten();
  });

  it("another site's page: 403 and nothing starts", async () => {
    state.userId = "u_new";
    atTheWall();
    const response = await post(
      { source: "limit_dialog" },
      { origin: "https://evil.example", "sec-fetch-site": "cross-site" },
    );
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({
      ok: false,
      code: "FORBIDDEN",
    });
    nothingWritten();
    // Refused before anything about the person was read.
    expect(state.limiterKeys).toEqual([]);
  });

  it("rate-limited: 429 and nothing starts, per person", async () => {
    state.userId = "u_new";
    state.limited = true;
    atTheWall();
    const response = await post({ source: "limit_dialog" });
    expect(response.status).toBe(429);
    expect(await response.json()).toMatchObject({
      ok: false,
      code: "RATE_LIMITED",
    });
    expect(state.limiterKeys).toEqual(["pro-preview:u_new"]);
    nothingWritten();
  });

  it("a second press doesn't make a second row: 409 ALREADY_USED", async () => {
    state.userId = "u_new";
    atTheWall();
    expect((await post({ source: "<script>" })).status).toBe(201);
    // A surface that isn't on the list is kept as unknown.
    expect(fakeDb.rows("proPreview")[0]?.source).toBe("unknown");
    const again = await post({ source: "limit_dialog" });
    expect(again.status).toBe(409);
    expect(await again.json()).toMatchObject({ code: "ALREADY_USED" });
    expect(fakeDb.rows("proPreview")).toHaveLength(1);
    expect(state.tracked).toHaveLength(1);
  });

  it("two presses at once make one row", async () => {
    state.userId = "u_new";
    atTheWall();
    const statuses = (
      await Promise.all([
        post({ source: "limit_dialog" }),
        post({ source: "limit_dialog" }),
      ])
    ).map((response) => response.status);
    expect(statuses.sort()).toEqual([201, 409]);
    expect(fakeDb.rows("proPreview")).toHaveLength(1);
  });
});

describe("the plan while it runs", () => {
  const running = () => seedPreview("u_on", new Date(Date.now() + 5 * DAY));

  it("an active preview counts as Pro; the paid plan stays Free", async () => {
    running();
    expect(await plans.getPlan("u_on")).toBe("pro");
    expect(await plans.getPaidPlan("u_on")).toBe("free");
    expect(
      await plans.getPlanForScope({ userId: "u_on", organizationId: null }),
    ).toBe("pro");
    expect(
      await plans.getPaidPlanForScope({ userId: "u_on", organizationId: null }),
    ).toBe("free");
  });

  it("an expired preview counts for nothing", async () => {
    seedPreview("u_used", new Date(Date.now() - 60 * 1000));
    expect(await plans.getPlan("u_used")).toBe("free");
  });

  it("a paid plan always wins", async () => {
    running();
    seedSubscription("u_on", "active", "prod_business_m");
    expect(await plans.getPlan("u_on")).toBe("business");
    expect(await plans.getPaidPlan("u_on")).toBe("business");
  });

  it("lifts the workspaces they own or pay for, not ones they're a member of", async () => {
    running();
    seedMember("u_on", "org_own", "owner");
    seedMember("u_on", "org_billing", "billing");
    seedMember("u_on", "org_other", "member");
    seedMember("u_owner", "org_other", "owner");
    expect(await plans.getOwnerPlanForOrganization("org_own")).toBe("pro");
    expect(await plans.getOwnerPlanForOrganization("org_billing")).toBe("pro");
    expect(await plans.getOwnerPlanForOrganization("org_other")).toBe("free");
    expect(await plans.getPaidOwnerPlanForOrganization("org_own")).toBe("free");
    expect(
      await plans.getPaidPlanForScope({
        userId: "u_on",
        organizationId: "org_own",
      }),
    ).toBe("free");
  });

  it("AI art stays at Free's allowance", async () => {
    running();
    seedMember("u_on", "org_own", "owner");
    for (const organizationId of [null, "org_own"]) {
      const credits = await getArtCredits({ userId: "u_on", organizationId });
      expect(credits).toMatchObject({
        plan: "free",
        limit: AI_ART_PER_MONTH.free,
      });
    }
    // A real Pro subscription does lift it.
    seedSubscription("u_on", "active");
    expect(
      await getArtCredits({ userId: "u_on", organizationId: null }),
    ).toMatchObject({ plan: "pro", limit: AI_ART_PER_MONTH.pro });
  });

  it("packages/auth counts it: more workspaces and Pro's seats", async () => {
    running();
    seedMember("u_on", "org_own", "owner");
    expect((await authPlan.userPlanLimits("u_on")).teams).toBe(true);
    expect(await authPlan.workspacePlanTier("org_own")).toBe("pro");
    expect((await authPlan.workspacePlanLimits("org_own")).teamMembers).toBe(3);
  });

  it("packages/auth: an expired preview is Free, a paid plan wins", async () => {
    seedPreview("u_used", new Date(Date.now() - 60 * 1000));
    seedMember("u_used", "org_used", "owner");
    expect((await authPlan.userPlanLimits("u_used")).teams).toBe(false);
    expect(await authPlan.workspacePlanTier("org_used")).toBe("free");

    running();
    seedSubscription("u_on", "active", "prod_business_m");
    seedMember("u_on", "org_own", "owner");
    expect(await authPlan.workspacePlanTier("org_own")).toBe("business");
  });

  it("before the table exists, plans stay what they were", async () => {
    fakeDb.missing("proPreview");
    expect(await plans.getPlan("u_new")).toBe("free");
    expect((await authPlan.userPlanLimits("u_new")).teams).toBe(false);
  });
});

describe("a Pro trial (Polar's trialing)", () => {
  it("grants Pro and bills as Pro; AI follows Free's allowance", async () => {
    seedSubscription("u_trial", "trialing");
    seedMember("u_trial", "org_trial", "owner");
    expect(await plans.getPlan("u_trial")).toBe("pro");
    expect(await plans.getPaidPlan("u_trial")).toBe("pro");
    expect(await plans.getOwnerPlanForOrganization("org_trial")).toBe("pro");
    expect(await plans.getAiPlan("u_trial")).toBe("free");
    for (const organizationId of [null, "org_trial"]) {
      expect(
        await plans.getPaidPlanForScope({ userId: "u_trial", organizationId }),
      ).toBe("free");
    }
    expect(await authPlan.workspacePlanTier("org_trial")).toBe("pro");
  });

  it("AI art stays at Free's allowance until the trial is paid", async () => {
    seedSubscription("u_trial", "trialing");
    seedMember("u_trial", "org_trial", "owner");
    for (const organizationId of [null, "org_trial"]) {
      expect(
        await getArtCredits({ userId: "u_trial", organizationId }),
      ).toMatchObject({ plan: "free", limit: AI_ART_PER_MONTH.free });
    }
  });

  it("once Polar charges it (active), AI art is Pro's", async () => {
    seedSubscription("u_paid", "active");
    expect(await plans.getAiPlan("u_paid")).toBe("pro");
    expect(
      await getArtCredits({ userId: "u_paid", organizationId: null }),
    ).toMatchObject({ plan: "pro", limit: AI_ART_PER_MONTH.pro });
  });
});
