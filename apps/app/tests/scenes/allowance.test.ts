// What a workspace may generate (lib/scenes/allowance.ts): Pro 5 and
// Business 20 a calendar month (UTC) per workspace, nothing on Free, a trial
// or a Pro preview; ready and deleted scenes count, refused, rejected,
// failed and stale pending tries don't; the attempt caps; the month's spend
// cap; and a reservation that lets exactly one of six parallel tries take
// the last scene. In-memory tables, no database.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(
  "drizzle-orm",
  async () => (await import("../support/fake-db")).drizzle,
);
vi.mock(
  "@repo/database",
  async () => (await import("../support/fake-db")).repoDatabase,
);
type Plan = "free" | "pro" | "business";
const plans = vi.hoisted(() => ({
  paid: new Map<string, Plan>(),
  /** What a running trial gives (getTrialPlanForScope); a Pro preview gives nothing here */
  trial: new Map<string, Plan>(),
}));
vi.mock("@/lib/plans", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/plans")>()),
  getTrialPlanForScope: async (scope: { organizationId: string }) =>
    plans.trial.get(scope.organizationId) ?? "free",
  getPaidPlanForScope: async (scope: { organizationId: string }) =>
    plans.paid.get(scope.organizationId) ?? "free",
}));

const { fakeDb } = await import("../support/fake-db");
const { SCENE_SPEC_VERSION } = await import(
  "@/components/scene/generated/spec"
);
const { SCENE_KIT } = await import("@/lib/scenes/config");
const { sceneDefaults, useSceneTable } = await import("./fixtures");
const {
  attemptCapReached,
  getSceneAllowance,
  monthlySpendCapMicros,
  reserveScene,
  sceneMonth,
  sceneSpend,
  spendPaused,
  unpaidPlan,
} = await import("@/lib/scenes/allowance");

const NOW = new Date("2026-12-13T12:00:00Z");
const scope = (user: string, workspace: string) => ({
  userId: user,
  organizationId: workspace,
});

let seq = 0;
function scene(patch: Record<string, unknown>) {
  seq += 1;
  return {
    id: `row${String(seq).padStart(4, "0")}`,
    publicId: `pub${String(seq).padStart(9, "0")}`,
    organizationId: "ws-a",
    userId: "u1",
    status: "ready",
    prompt: "a snowy fir",
    failure: null,
    costMicros: 0,
    createdAt: NOW,
    ...patch,
  };
}
const rows = () => fakeDb.rows("generatedScene") as Record<string, unknown>[];
const minutesAgo = (n: number) => new Date(NOW.getTime() - n * 60_000);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  fakeDb.resetAll();
  plans.paid.clear();
  plans.trial.clear();
  seq = 0;
  useSceneTable();
});

describe("getSceneAllowance", () => {
  it("gives Pro 5 and Business 20 a month, per workspace", async () => {
    plans.paid.set("ws-pro", "pro");
    plans.paid.set("ws-biz", "business");
    fakeDb.seed("generatedScene", [
      scene({ organizationId: "ws-pro" }),
      scene({ organizationId: "ws-biz" }),
      scene({ organizationId: "ws-biz" }),
    ]);
    expect(await getSceneAllowance(scope("u1", "ws-pro"))).toEqual({
      plan: "pro",
      limit: 5,
      used: 1,
      remaining: 4,
      resetsAt: "2027-01-01T00:00:00.000Z",
    });
    expect(await getSceneAllowance(scope("u1", "ws-biz"))).toMatchObject({
      plan: "business",
      limit: 20,
      used: 2,
      remaining: 18,
    });
  });

  it("gives Free, a Pro trial and a Pro preview nothing, and says which plan only a trial would give", async () => {
    // A trial has a payment coming; a Pro preview has none (lib/plans.ts
    // getTrialPlanForScope counts it as Free)
    plans.trial.set("ws-trial", "pro");
    for (const workspace of ["ws-free", "ws-trial", "ws-preview"]) {
      expect(await getSceneAllowance(scope("u1", workspace))).toMatchObject({
        plan: "free",
        limit: 0,
        remaining: 0,
      });
    }
    expect(await unpaidPlan(scope("u1", "ws-free"))).toBeNull();
    expect(await unpaidPlan(scope("u1", "ws-trial"))).toBe("pro");
    expect(await unpaidPlan(scope("u1", "ws-preview"))).toBeNull();
    plans.paid.set("ws-paid", "pro");
    plans.trial.set("ws-paid", "pro");
    expect(await unpaidPlan(scope("u1", "ws-paid"))).toBeNull();
  });

  it("counts ready, deleted and young pending scenes; never refused, rejected, failed or stale pending ones", async () => {
    plans.paid.set("ws-a", "business");
    fakeDb.seed("generatedScene", [
      scene({ status: "ready" }),
      scene({ status: "deleted", spec: null, name: null }),
      scene({ status: "pending", createdAt: minutesAgo(2) }),
      scene({ status: "pending", createdAt: minutesAgo(4) }),
      scene({ status: "refused", failure: "refused:flag" }),
      scene({ status: "rejected", failure: "not-scannable" }),
      scene({ status: "failed", failure: "timeout" }),
      scene({ status: "failed", failure: "allowance" }),
      scene({ status: "failed", failure: "paused" }),
    ]);
    expect(await getSceneAllowance(scope("u1", "ws-a"))).toMatchObject({
      used: 3,
      remaining: 17,
    });
  });

  it("starts the month at 00:00 UTC on the 1st", async () => {
    plans.paid.set("ws-a", "pro");
    fakeDb.seed("generatedScene", [
      scene({ createdAt: new Date("2026-11-30T23:59:59.999Z") }),
      scene({ createdAt: new Date("2026-12-01T00:00:00.000Z") }),
    ]);
    expect(await getSceneAllowance(scope("u1", "ws-a"))).toMatchObject({
      used: 1,
    });
    const lastMoment = new Date("2026-11-30T23:59:59.999Z");
    // At the last moment of November that row counts, and the month resets at midnight.
    fakeDb.reset();
    useSceneTable();
    fakeDb.seed("generatedScene", [
      scene({ createdAt: new Date("2026-10-31T23:59:59.999Z") }),
      scene({ createdAt: new Date("2026-11-30T23:59:59.999Z") }),
    ]);
    expect(
      await getSceneAllowance(scope("u1", "ws-a"), lastMoment),
    ).toMatchObject({ used: 1, resetsAt: "2026-12-01T00:00:00.000Z" });
    expect(sceneMonth(new Date("2026-12-31T23:59:59.999Z"))).toEqual({
      start: new Date("2026-12-01T00:00:00.000Z"),
      resetsAt: new Date("2027-01-01T00:00:00.000Z"),
    });
  });

  it("counts two workspaces of one person apart", async () => {
    plans.paid.set("ws-a", "pro");
    plans.paid.set("ws-b", "pro");
    fakeDb.seed(
      "generatedScene",
      Array.from({ length: 5 }, () => scene({ organizationId: "ws-a" })),
    );
    expect(await getSceneAllowance(scope("u1", "ws-a"))).toMatchObject({
      used: 5,
      remaining: 0,
    });
    expect(await getSceneAllowance(scope("u1", "ws-b"))).toMatchObject({
      used: 0,
      remaining: 5,
    });
  });
});

describe("reserveScene", () => {
  it("lets exactly one of six parallel tries take a Pro workspace's last scene", async () => {
    plans.paid.set("ws-a", "pro");
    fakeDb.seed(
      "generatedScene",
      Array.from({ length: 4 }, () => scene({ createdAt: minutesAgo(60) })),
    );
    const outcomes = await Promise.all(
      Array.from({ length: 6 }, () =>
        reserveScene(scope("u1", "ws-a"), { prompt: "a fir", plan: "pro" }),
      ),
    );
    const won = outcomes.filter((outcome) => outcome.ok);
    expect(won).toHaveLength(1);
    expect(won[0]).toMatchObject({
      ok: true,
      reservation: { allowance: { used: 5, remaining: 0, limit: 5 } },
    });
    expect(outcomes.filter((outcome) => !outcome.ok)).toEqual(
      Array.from({ length: 5 }, () =>
        expect.objectContaining({ ok: false, why: "allowance" }),
      ),
    );
    const fresh = rows().filter((row) => row.prompt === "a fir");
    expect(fresh.filter((row) => row.status === "pending")).toHaveLength(1);
    // Every try names the kit that draws it
    expect(fresh.every((row) => row.kit === "sekai")).toBe(true);
    expect(
      fresh.filter(
        (row) => row.status === "failed" && row.failure === "allowance",
      ),
    ).toHaveLength(5);
    expect(await getSceneAllowance(scope("u1", "ws-a"))).toMatchObject({
      used: 5,
      remaining: 0,
    });
  });

  it("writes a pending row with a 12-character public id, the plan, the spec version and the kit", async () => {
    plans.paid.set("ws-a", "business");
    // No column defaults for the two: the insert must write them itself
    useSceneTable(() => {
      const { specVersion: _version, kit: _kit, ...rest } = sceneDefaults();
      return rest;
    });
    const outcome = await reserveScene(scope("u1", "ws-a"), {
      prompt: "a lotus pond",
      plan: "business",
    });
    if (!outcome.ok) throw new Error("expected a reservation");
    expect(outcome.reservation.publicId).toMatch(/^[0-9A-Za-z]{12}$/);
    expect(rows()).toEqual([
      expect.objectContaining({
        id: outcome.reservation.id,
        publicId: outcome.reservation.publicId,
        organizationId: "ws-a",
        userId: "u1",
        status: "pending",
        prompt: "a lotus pond",
        plan: "business",
        specVersion: SCENE_SPEC_VERSION,
        kit: SCENE_KIT,
      }),
    ]);
    // What they are today: spec v2, drawn by the QR Sekai kit
    expect([SCENE_SPEC_VERSION, SCENE_KIT]).toEqual([2, "sekai"]);
  });

  it("refuses a try past the month's spend cap and marks it paused, not an attempt", async () => {
    plans.paid.set("ws-a", "business");
    // US$20 is the default cap: 19.99 spent leaves less than one try's ceiling.
    fakeDb.seed("generatedScene", [
      scene({ organizationId: "ws-other", costMicros: 19_990_000 }),
    ]);
    const outcome = await reserveScene(scope("u1", "ws-a"), {
      prompt: "a lotus pond",
      plan: "business",
    });
    expect(outcome).toMatchObject({ ok: false, why: "paused" });
    expect(rows().find((row) => row.prompt === "a lotus pond")).toMatchObject({
      status: "failed",
      failure: "paused",
    });
    expect(await attemptCapReached(scope("u1", "ws-a"), 20)).toBeNull();
  });
});

describe("attempt caps", () => {
  it("stops a person at 10 tries a day (UTC), across workspaces, whatever came of them", async () => {
    plans.paid.set("ws-a", "business");
    fakeDb.seed("generatedScene", [
      ...Array.from({ length: 5 }, () =>
        scene({ status: "refused", failure: "refused:flag" }),
      ),
      ...Array.from({ length: 4 }, () =>
        scene({ organizationId: "ws-b", status: "ready" }),
      ),
      // Stopped before the model: never an attempt
      scene({ status: "failed", failure: "allowance" }),
      scene({ status: "failed", failure: "paused" }),
      // Yesterday
      scene({ createdAt: new Date("2026-12-12T23:59:59Z") }),
      // Someone else
      scene({ userId: "u2" }),
    ]);
    expect(await attemptCapReached(scope("u1", "ws-a"), 20)).toBeNull();
    fakeDb.seed("generatedScene", [
      scene({ status: "failed", failure: "model" }),
    ]);
    expect(await attemptCapReached(scope("u1", "ws-a"), 20)).toBe("daily");
  });

  it("stops a workspace at twice its allowance of tries that kept nothing this month", async () => {
    const earlier = new Date("2026-12-02T12:00:00Z");
    fakeDb.seed("generatedScene", [
      ...Array.from({ length: 9 }, (_, i) =>
        scene({
          userId: `u${i + 10}`,
          createdAt: earlier,
          status: i % 3 === 0 ? "refused" : i % 3 === 1 ? "rejected" : "failed",
          failure: i % 3 === 2 ? "timeout" : "x",
        }),
      ),
      // Not attempts, other workspaces, last month
      scene({
        userId: "u30",
        createdAt: earlier,
        status: "failed",
        failure: "allowance",
      }),
      scene({
        userId: "u31",
        createdAt: earlier,
        organizationId: "ws-b",
        status: "failed",
        failure: "model",
      }),
      scene({
        userId: "u32",
        createdAt: new Date("2026-11-20T00:00:00Z"),
        status: "failed",
        failure: "model",
      }),
    ]);
    expect(await attemptCapReached(scope("u1", "ws-a"), 5)).toBeNull();
    // A pending row that never finished is a failed try too.
    fakeDb.seed("generatedScene", [
      scene({
        userId: "u33",
        createdAt: new Date("2026-12-03T00:00:00Z"),
        status: "pending",
      }),
    ]);
    expect(await attemptCapReached(scope("u1", "ws-a"), 5)).toBe("failed");
  });
});

describe("the month's spend cap", () => {
  it("defaults to US$20 and adds every workspace's cost this month", async () => {
    expect(monthlySpendCapMicros()).toBe(20_000_000);
    fakeDb.seed("generatedScene", [
      scene({ organizationId: "ws-a", costMicros: 4100 }),
      scene({ organizationId: "ws-b", status: "refused", costMicros: 900 }),
      scene({ organizationId: "ws-c", status: "pending", costMicros: 0 }),
      scene({
        createdAt: new Date("2026-11-30T00:00:00Z"),
        costMicros: 9_000_000,
      }),
    ]);
    expect(await sceneSpend()).toEqual({
      spentMicros: 5000,
      inFlight: 1,
      capMicros: 20_000_000,
    });
  });

  it("pauses when the tries in flight and one more, at their ceiling, would pass the cap", () => {
    const state = {
      spentMicros: 19_974_000,
      inFlight: 1,
      capMicros: 20_000_000,
    };
    // 19.974 + 2 × 0.013 = 20.000: not past the cap
    expect(spendPaused(state, 1)).toBe(false);
    expect(spendPaused({ ...state, spentMicros: 19_974_001 }, 1)).toBe(true);
    expect(spendPaused({ ...state, inFlight: 2 }, 1)).toBe(true);
  });
});
