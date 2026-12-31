// GET /api/cron/webhooks: the frequent caller (?source=github from GitHub
// Actions, or the header X-QRdx-Cron: frequent from a scheduler that can't
// keep a query string) checks the Upstash marker first and skips without touching
// Postgres while nothing is due; it runs in full when work is due or the
// marker can't be trusted; the daily cron call always runs in full (and
// alone completes support's due turn-offs of two-step verification); every
// full run re-seeds the marker. Redis is in memory (tests/support/fake-redis)
// and the database work is replaced by fakes that record their calls.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FakeRedis } from "../support/fake-redis";

const state = vi.hoisted(() => ({
  redis: null as FakeRedis | null,
  live: true,
  dbCalls: [] as string[],
  nextDeliveryDueAt: null as number | null | Error,
  nextSyncDueAt: null as number | null,
  integrations: { streams: 0, ok: 0, failed: 0, skipped: 0 },
}));

vi.mock("@repo/rate-limit", async () => {
  const { FakeRedis } = await import("../support/fake-redis");
  state.redis = new FakeRedis();
  return { redis: state.redis };
});
vi.mock("@/lib/delivery-guard", () => ({
  isOutboundDeliveryAllowed: () => state.live,
}));
vi.mock("@/lib/events/deliveries", () => ({
  runDeliveryWorker: async () => {
    state.dbCalls.push("runDeliveryWorker");
    return { claimed: 0, succeeded: 0, retrying: 0, failed: 0 };
  },
  pruneDeliveries: async () => {
    state.dbCalls.push("pruneDeliveries");
    return 0;
  },
  nextDeliveryDueAt: async () => {
    state.dbCalls.push("nextDeliveryDueAt");
    if (state.nextDeliveryDueAt instanceof Error) throw state.nextDeliveryDueAt;
    return state.nextDeliveryDueAt;
  },
}));
vi.mock("@/lib/auth/verification-prune", () => ({
  pruneExpiredVerifications: async () => {
    state.dbCalls.push("pruneExpiredVerifications");
    return 0;
  },
  pruneStaleKnownDevices: async () => {
    state.dbCalls.push("pruneStaleKnownDevices");
    return 0;
  },
}));
vi.mock("@/lib/account/two-factor-reset-server", () => ({
  completeDueTwoFactorResets: async () => {
    state.dbCalls.push("completeDueTwoFactorResets");
    return { completed: 0, dropped: 0, failed: 0 };
  },
}));
vi.mock("@/lib/data-connections/sync", () => ({
  runIntegrationSyncs: async () => {
    state.dbCalls.push("runIntegrationSyncs");
    return state.integrations;
  },
  nextIntegrationSyncDueAt: async () => {
    state.dbCalls.push("nextIntegrationSyncDueAt");
    return state.nextSyncDueAt;
  },
}));

// Web Risk re-checks of large batches (lib/safety/recheck.ts).
const recheck = vi.hoisted(() => ({ calls: 0, pending: 0 }));
vi.mock("@/lib/safety/recheck", () => ({
  recheckWebRisk: async () => {
    recheck.calls++;
    return { checked: 0, flagged: 0, pending: recheck.pending };
  },
}));

// Friends' invites a first code already qualifies (lib/invites/qualify.ts).
const invites = vi.hoisted(() => ({ calls: 0, left: false }));
vi.mock("@/lib/invites/qualify", () => ({
  settleWaitingInvites: async () => {
    invites.calls++;
    return { settled: 0, left: invites.left };
  },
}));

// The note to accounts two days old with no code (lib/email/activation-nudge.tsx).
const nudges = vi.hoisted(() => ({ calls: 0, left: 0 }));
vi.mock("@/lib/email/activation-nudge", () => ({
  sendActivationNudges: async () => {
    nudges.calls++;
    return { sent: 0, skipped: 0, failed: 0, left: nudges.left };
  },
}));

// The Health view's destination checks (lib/health/scheduled.ts).
const health = vi.hoisted(() => ({
  calls: [] as { prune: boolean }[],
  left: 0,
  requestedLeft: 0,
  fail: false,
}));
vi.mock("@/lib/health/scheduled", () => ({
  HEALTH_RECHECK_INTERVAL_MS: 30 * 60_000,
  runScheduledHealthChecks: async (options: { prune: boolean }) => {
    health.calls.push({ prune: options.prune });
    if (health.fail) throw new Error("health down");
    return {
      picked: 0,
      checked: 0,
      failed: 0,
      left: health.left,
      requestedLeft: health.requestedLeft,
      more: false,
      pruned: 0,
    };
  },
}));

const { GET } = await import("@/app/api/cron/webhooks/route");
const { WORKER_DUE_KEY, forgetScheduledRunsForTests, scheduleWorkerRun } =
  await import("@/lib/events/worker-due");
const { resetRedisIssueStateForTests } = await import("@/lib/redis-issue");

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const T0 = Date.parse("2026-11-01T10:00:30Z");

const redis = () => state.redis as FakeRedis;
const marker = () => Object.fromEntries(redis().members(WORKER_DUE_KEY));

function call(source?: "github") {
  return GET(
    new Request(
      `https://qrdx.dev/api/cron/webhooks${source ? `?source=${source}` : ""}`,
      { headers: { authorization: "Bearer test" } },
    ),
  );
}

async function json(response: Response) {
  expect(response.status).toBe(200);
  return (await response.json()) as Record<string, unknown>;
}

const ranWorker = () => state.dbCalls.includes("runDeliveryWorker");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(T0);
  vi.spyOn(console, "info").mockImplementation(() => undefined);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  redis().reset();
  forgetScheduledRunsForTests();
  resetRedisIssueStateForTests();
  state.live = true;
  state.dbCalls = [];
  state.nextDeliveryDueAt = null;
  state.nextSyncDueAt = null;
  state.integrations = { streams: 0, ok: 0, failed: 0, skipped: 0 };
  recheck.calls = 0;
  recheck.pending = 0;
  invites.calls = 0;
  invites.left = false;
  nudges.calls = 0;
  nudges.left = 0;
  health.calls = [];
  health.left = 0;
  health.requestedLeft = 0;
  health.fail = false;
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("frequent calls (?source=github)", () => {
  it("skips without touching the database when nothing is due", async () => {
    state.nextDeliveryDueAt = T0 + 30 * MINUTE;
    await call(); // the daily run seeds the marker
    state.dbCalls = [];
    redis().calls = [];

    vi.setSystemTime(T0 + 5 * MINUTE);
    const body = await json(await call("github"));

    expect(body).toEqual({
      skipped: true,
      nextDueAt: new Date(T0 + 30 * MINUTE).toISOString(),
    });
    expect(state.dbCalls).toEqual([]);
    // Read the marker, then record a check (not a run) for /admin/health.
    expect(redis().calls).toEqual(["exec", "zscore", "zrange", "set"]);
    expect(redis().strings.get("qrdx:cron:last-check:webhooks")).toBe(
      new Date(T0 + 5 * MINUTE).toISOString(),
    );
    const run = JSON.parse(
      redis().strings.get("qrdx:cron:last-run:webhooks") ?? "{}",
    );
    expect(run.at).toBe(new Date(T0).toISOString());
  });

  it("runs once scheduled work is due, then drops what it handled", async () => {
    await call(); // seeded, nothing pending in the database
    await scheduleWorkerRun(T0 + 2 * MINUTE); // e.g. a retry in 2 minutes
    state.dbCalls = [];

    vi.setSystemTime(T0 + MINUTE);
    expect(await json(await call("github"))).toMatchObject({ skipped: true });
    expect(ranWorker()).toBe(false);

    vi.setSystemTime(T0 + 3 * MINUTE);
    const body = await json(await call("github"));
    expect(body.skipped).toBeUndefined();
    expect(state.dbCalls).toEqual([
      "runDeliveryWorker",
      "pruneDeliveries",
      "pruneExpiredVerifications",
      "runIntegrationSyncs",
      "nextDeliveryDueAt",
      "nextIntegrationSyncDueAt",
    ]);
    expect(marker()).toEqual({ seeded: T0 + 3 * MINUTE + DAY });

    state.dbCalls = [];
    vi.setSystemTime(T0 + 8 * MINUTE);
    expect(await json(await call("github"))).toMatchObject({ skipped: true });
    expect(ranWorker()).toBe(false);
  });

  it("runs in full when the marker is missing, and seeds it", async () => {
    const body = await json(await call("github"));
    expect(body.skipped).toBeUndefined();
    expect(ranWorker()).toBe(true);
    expect(marker()).toEqual({ seeded: T0 + DAY });
  });

  it("runs in full when only scheduled members exist (expired or never seeded)", async () => {
    await scheduleWorkerRun(T0 + 30 * MINUTE);
    expect(await json(await call("github"))).not.toHaveProperty("skipped");
    expect(ranWorker()).toBe(true);
    // The future member survives the run.
    expect(marker()).toEqual({
      seeded: T0 + DAY,
      [`m:${Math.ceil((T0 + 30 * MINUTE) / MINUTE)}`]:
        Math.ceil((T0 + 30 * MINUTE) / MINUTE) * MINUTE,
    });
  });

  it("runs in full when Redis fails", async () => {
    await call();
    state.dbCalls = [];
    redis().failing = true;
    const body = await json(await call("github"));
    expect(body.skipped).toBeUndefined();
    expect(ranWorker()).toBe(true);
  });

  it("runs again when the marker couldn't be re-seeded", async () => {
    state.nextDeliveryDueAt = new Error("database unavailable");
    await json(await call("github"));
    expect(ranWorker()).toBe(true);
    expect(marker()).toEqual({});

    state.dbCalls = [];
    vi.setSystemTime(T0 + 5 * MINUTE);
    await json(await call("github"));
    expect(ranWorker()).toBe(true);
  });
});

// A scheduler that can't keep ?source=github on the URL (a QStash schedule
// forwards headers reliably) marks the frequent call with a header instead.
function callWithCronHeader(value: string) {
  return GET(
    new Request("https://qrdx.dev/api/cron/webhooks", {
      headers: { authorization: "Bearer test", "x-qrdx-cron": value },
    }),
  );
}

describe("frequent calls (X-QRdx-Cron: frequent)", () => {
  it("skips like ?source=github when nothing is due, and records a check", async () => {
    state.nextDeliveryDueAt = T0 + 30 * MINUTE;
    await call(); // the daily run seeds the marker
    state.dbCalls = [];

    vi.setSystemTime(T0 + 5 * MINUTE);
    const body = await json(await callWithCronHeader("frequent"));

    expect(body).toEqual({
      skipped: true,
      nextDueAt: new Date(T0 + 30 * MINUTE).toISOString(),
    });
    expect(state.dbCalls).toEqual([]);
    expect(redis().strings.get("qrdx:cron:last-check:webhooks")).toBe(
      new Date(T0 + 5 * MINUTE).toISOString(),
    );
  });

  it("runs without the daily-only work once scheduled work is due", async () => {
    await call();
    await scheduleWorkerRun(T0 + 2 * MINUTE);
    state.dbCalls = [];

    vi.setSystemTime(T0 + 3 * MINUTE);
    const body = await json(await callWithCronHeader("frequent"));
    expect(body.skipped).toBeUndefined();
    expect(state.dbCalls).not.toContain("pruneStaleKnownDevices");
    expect(state.dbCalls).not.toContain("completeDueTwoFactorResets");
    expect(ranWorker()).toBe(true);
  });

  it("treats any other value as the daily call", async () => {
    state.nextDeliveryDueAt = T0 + 30 * MINUTE;
    await call();
    state.dbCalls = [];

    vi.setSystemTime(T0 + 5 * MINUTE);
    const body = await json(await callWithCronHeader("daily"));
    expect(body.skipped).toBeUndefined();
    expect(state.dbCalls).toContain("completeDueTwoFactorResets");
  });
});

describe("the daily call", () => {
  it("always runs and re-seeds from the database", async () => {
    // Seeded and nothing due for an hour: the frequent caller would skip.
    state.nextDeliveryDueAt = T0 + 60 * MINUTE;
    await call();
    await scheduleWorkerRun(T0 + 90 * MINUTE);
    state.dbCalls = [];

    vi.setSystemTime(T0 + 10 * MINUTE);
    state.nextDeliveryDueAt = T0 + 45 * MINUTE;
    state.nextSyncDueAt = T0 + 20 * MINUTE;
    const body = await json(await call());

    expect(body.skipped).toBeUndefined();
    expect(ranWorker()).toBe(true);
    const later = Math.ceil((T0 + 90 * MINUTE) / MINUTE);
    expect(marker()).toEqual({
      db: T0 + 20 * MINUTE, // the earliest of deliveries and syncs
      [`m:${later}`]: later * MINUTE,
      seeded: T0 + 10 * MINUTE + DAY,
    });
    expect(redis().ttl.get(WORKER_DUE_KEY)).toBeGreaterThan(DAY / 1000);
  });

  it("also forgets browsers not seen for 400 days and completes due 2FA resets, which frequent runs don't", async () => {
    await json(await call());
    expect(state.dbCalls).toEqual([
      "runDeliveryWorker",
      "pruneDeliveries",
      "pruneExpiredVerifications",
      "pruneStaleKnownDevices",
      "completeDueTwoFactorResets",
      "runIntegrationSyncs",
      "nextDeliveryDueAt",
      "nextIntegrationSyncDueAt",
    ]);
  });

  it("keeps the worker due when syncs ran out of time", async () => {
    state.integrations = { streams: 3, ok: 1, failed: 0, skipped: 0 };
    await call();
    vi.setSystemTime(T0 + 5 * MINUTE);
    state.dbCalls = [];
    await json(await call("github"));
    expect(ranWorker()).toBe(true);
  });

  it("re-checks Web Risk on full runs, and stays due while some are pending", async () => {
    await call();
    expect(recheck.calls).toBe(1);
    // Nothing pending: the next frequent call skips.
    vi.setSystemTime(T0 + 5 * MINUTE);
    expect((await json(await call("github"))).skipped).toBe(true);
    expect(recheck.calls).toBe(1);
    // Some left: the next frequent call runs in full again.
    recheck.pending = 3;
    await call();
    vi.setSystemTime(T0 + 10 * MINUTE);
    state.dbCalls = [];
    await json(await call("github"));
    expect(ranWorker()).toBe(true);
    expect(recheck.calls).toBe(3);
  });

  it("settles waiting invites on full runs, and stays due while some are left", async () => {
    await call();
    expect(invites.calls).toBe(1);
    vi.setSystemTime(T0 + 5 * MINUTE);
    expect((await json(await call("github"))).skipped).toBe(true);
    expect(invites.calls).toBe(1);
    invites.left = true;
    await call();
    vi.setSystemTime(T0 + 10 * MINUTE);
    state.dbCalls = [];
    await json(await call("github"));
    expect(ranWorker()).toBe(true);
    expect(invites.calls).toBe(3);
  });

  it("sends the two-day notes on full runs, and stays due while some are left", async () => {
    await call();
    expect(nudges.calls).toBe(1);
    vi.setSystemTime(T0 + 5 * MINUTE);
    expect((await json(await call("github"))).skipped).toBe(true);
    expect(nudges.calls).toBe(1);
    nudges.left = 3;
    await call();
    vi.setSystemTime(T0 + 10 * MINUTE);
    state.dbCalls = [];
    await json(await call("github"));
    expect(ranWorker()).toBe(true);
    expect(nudges.calls).toBe(3);
  });

  it("checks destinations on full runs, pruning old checks on the daily one", async () => {
    await call();
    expect(health.calls).toEqual([{ prune: true }]);
    vi.setSystemTime(T0 + 5 * MINUTE);
    expect((await json(await call("github"))).skipped).toBe(true);
    expect(health.calls).toHaveLength(1);
  });

  it("runs again at the next call while Check now's destinations are left", async () => {
    health.requestedLeft = 4;
    await call();
    vi.setSystemTime(T0 + 5 * MINUTE);
    state.dbCalls = [];
    await json(await call("github"));
    expect(ranWorker()).toBe(true);
    expect(health.calls).toEqual([{ prune: true }, { prune: false }]);
  });

  it("waits 30 minutes, not 5, while other destinations are due or the step failed", async () => {
    for (const set of [() => (health.left = 12), () => (health.fail = true)]) {
      redis().reset();
      forgetScheduledRunsForTests();
      health.left = 0;
      health.fail = false;
      vi.setSystemTime(T0);
      set();
      await call();
      vi.setSystemTime(T0 + 25 * MINUTE);
      expect((await json(await call("github"))).skipped).toBe(true);
      vi.setSystemTime(T0 + 31 * MINUTE);
      state.dbCalls = [];
      await json(await call("github"));
      expect(ranWorker()).toBe(true);
    }
  });

  it("doesn't touch the database outside production", async () => {
    state.live = false;
    expect(await json(await call())).toEqual({
      skipped: true,
      reason: "delivery_off",
      trigger: "daily",
    });
    expect(await json(await call("github"))).toEqual({
      skipped: true,
      reason: "delivery_off",
      trigger: "unseeded",
    });
    expect(state.dbCalls).toEqual([]);
    expect(redis().strings.size + redis().sets.size).toBe(0);
  });
});
