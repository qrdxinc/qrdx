// The second review's findings on codes frozen over a Free limit
// (lib/freeze): the owner's changes to the kept set are bounded per week,
// a keep needs an explicit drop, nothing starts a cooldown while nothing
// is frozen, a frozen code can be paused, resumed and have an end date
// cleared, an exempt workspace's pre-date codes stay out of the keep page,
// a page shared by a kept and a frozen code can be published, the render
// status never throws and costs a paid workspace nothing, and a move
// clears the cooldown too. The real services run against in-memory tables;
// the plan is stubbed.
import { ownWorkspaceId } from "@repo/auth/own-workspace-id";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  plan: "free" as "free" | "pro",
  scope: null as unknown,
}));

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
vi.mock("@repo/auth/server", () => ({
  auth: { api: { getSession: async () => null } },
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@repo/rate-limit", () => ({
  slidingWindow: () => ({}),
  fixedWindow: () => ({}),
  createRateLimiter: () => ({
    limit: async () => ({
      success: true,
      limit: 30,
      remaining: 29,
      reset: Date.now() + 60_000,
      pending: Promise.resolve(),
    }),
  }),
}));
vi.mock("@/lib/plans", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/plans")>()),
  getPlanForScope: async () => state.plan,
}));
vi.mock("@/lib/scope", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/scope")>()),
  getActiveScope: async () => state.scope,
}));
vi.mock("@/app/(app)/dashboard/domains/_lib/domains", () => ({
  getDomainRefs: async () => new Map(),
  assertBindableDomains: async () => {},
}));
vi.mock("@/app/(app)/dashboard/themes/_lib/queries", () => ({
  getDefaultThemeStyle: async () => null,
}));
vi.mock("@/lib/code-versions", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/code-versions")>()),
  snapshotCodeVersion: async () => {},
}));
vi.mock("@/lib/safety/web-risk", () => ({
  lookupWebRisk: async () => ({ status: "safe" }),
}));
vi.mock("@/lib/events/emit", () => ({
  emitCodesCreated: () => {},
  emitCodeUpdated: () => {},
}));
vi.mock("@/ee/audit-log/record", () => ({ recordAuditEvent: () => {} }));
vi.mock("@/lib/code-actions/messages-server", () => ({
  codeActionText: async () => ({
    lifecycle: { failed: "failed", notFound: "not found" },
    qrCodes: { failed: "failed", signIn: "sign in" },
  }),
}));

const { fakeDb, repoDatabase } = await import("../support/fake-db");
const { FREEZE_EFFECTIVE_AT, KEPT_COOLDOWN_DAYS } = await import(
  "@/lib/freeze/rule"
);
const {
  assertPageNotFrozen,
  chooseKeptCodes,
  listKeepableCodes,
  readFreezeStatus,
  syncFreeze,
} = await import("@/lib/freeze/server");
const { setPaused } = await import("@/app/(app)/dashboard/codes/_lib/organize");
const { setCodePaused, updateCodeLifecycle } = await import(
  "@/actions/code-lifecycle"
);

const USER = "u_alice";
const ORG = ownWorkspaceId(USER);
const scope = { userId: USER, organizationId: ORG, role: "owner" } as never;
state.scope = scope;
const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date(FREEZE_EFFECTIVE_AT.getTime() + 5 * DAY);
const AFTER = new Date(FREEZE_EFFECTIVE_AT.getTime() + DAY);
const LIMIT = 3;

function seedWorkspace(
  movedToFreeAt: Date | null,
  freezeExemptAt: Date | null = null,
) {
  fakeDb.seed("organization", [
    {
      id: ORG,
      name: "Alice",
      slug: "alice",
      logo: null,
      createdAt: new Date("2025-01-01T00:00:00Z"),
      metadata: null,
      movedToFreeAt,
      freezeExemptAt,
    },
  ]);
}

/** `count` codes, <prefix>_<i> with scans + i scans (<prefix>_0 the least scanned). */
function seedCodes(
  count: number,
  {
    prefix = "code",
    createdAt = new Date("2026-11-01T00:00:00Z"),
    scans = 0,
    patch = {} as Record<string, unknown>,
  } = {},
) {
  fakeDb.seed(
    "qrCode",
    Array.from({ length: count }, (_, i) => ({
      id: `${prefix}_${i}`,
      userId: USER,
      organizationId: ORG,
      slug: `${prefix}${i}abcde`,
      slugScope: "",
      destinationUrl: `https://example.com/${prefix}/${i}`,
      title: null,
      contentType: "url",
      style: null,
      domainId: null,
      isActive: true,
      archivedAt: null,
      scanCount: scans + i,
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
      createdAt: new Date(createdAt.getTime() + i * 3_600_000),
      updatedAt: createdAt,
      ...patch,
    })),
  );
}

type Row = {
  id: string;
  frozenAt: Date | null;
  keptLeftAt: Date | null;
  keptOnFreeAt: Date | null;
  pausedAt: Date | null;
  expiresAt: Date | null;
  pageId: string | null;
};
const rows = () => fakeDb.rows("qrCode") as Row[];
const row = (id: string) => fakeDb.find("qrCode", { id }) as Row;
const frozenIds = () =>
  rows()
    .filter((r) => r.frozenAt)
    .map((r) => r.id)
    .sort();
const keptIds = () =>
  rows()
    .filter((r) => !r.frozenAt)
    .map((r) => r.id)
    .sort();
const ids = (prefix: string, from: number, to: number) =>
  Array.from({ length: to - from }, (_, i) => `${prefix}_${from + i}`);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  fakeDb.resetAll();
  state.plan = "free";
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("finding 3: rotating every code through the kept set", () => {
  it("lets at most the limit's worth of codes leave the kept set per cooldown period", async () => {
    seedWorkspace(AFTER);
    seedCodes(100);
    await syncFreeze(scope);
    expect(keptIds()).toEqual(ids("code", 100 - LIMIT, 100).sort());
    const everKept = new Set(keptIds());

    // Pass 1: the LIMIT least scanned in, the LIMIT most scanned out. Allowed.
    await chooseKeptCodes(scope, {
      keep: ids("code", 0, LIMIT),
      drop: ids("code", 100 - LIMIT, 100),
    });
    expect(keptIds()).toEqual(ids("code", 0, LIMIT).sort());
    for (const id of keptIds()) everKept.add(id);

    // Pass 2, the same day: refused, even one code at a time.
    const refused = /drop at most/;
    await expect(
      chooseKeptCodes(scope, {
        keep: ids("code", LIMIT, 2 * LIMIT),
        drop: ids("code", 0, LIMIT),
      }),
    ).rejects.toThrow(refused);
    await expect(
      chooseKeptCodes(scope, { keep: ["code_3"], drop: ["code_0"] }),
    ).rejects.toThrow(refused);
    expect(keptIds()).toEqual(ids("code", 0, LIMIT).sort());

    // Day 6: still refused. Day 7: the budget is back.
    vi.setSystemTime(new Date(NOW.getTime() + 6 * DAY));
    await expect(
      chooseKeptCodes(scope, { keep: ["code_3"], drop: ["code_0"] }),
    ).rejects.toThrow(refused);
    for (const id of keptIds()) everKept.add(id);
    expect(everKept.size).toBe(2 * LIMIT);

    vi.setSystemTime(new Date(NOW.getTime() + KEPT_COOLDOWN_DAYS * DAY));
    await chooseKeptCodes(scope, {
      keep: ids("code", LIMIT, 2 * LIMIT),
      drop: ids("code", 0, LIMIT),
    });
    expect(keptIds()).toEqual(ids("code", LIMIT, 2 * LIMIT).sort());
  });

  it("says when the next drop is possible, and dropping fewer still counts", async () => {
    seedWorkspace(AFTER);
    seedCodes(LIMIT + 5);
    await syncFreeze(scope);
    expect(keptIds()).toEqual(ids("code", 5, 5 + LIMIT).sort());
    // One swapped: two drops left this week.
    await chooseKeptCodes(scope, {
      keep: ids("code", 0, 1),
      drop: ids("code", 5, 6),
    });
    expect(keptIds()).toEqual(
      [...ids("code", 0, 1), ...ids("code", 6, 5 + LIMIT)].sort(),
    );
    await expect(
      chooseKeptCodes(scope, {
        keep: [],
        drop: [...ids("code", 6, 5 + LIMIT), "code_0"],
      }),
    ).rejects.toThrow(/drop at most/);
    // Exactly the two left are fine; the message of the next names the day.
    await chooseKeptCodes(scope, { keep: [], drop: ids("code", 6, 5 + LIMIT) });
    const until = new Date(NOW.getTime() + KEPT_COOLDOWN_DAYS * DAY);
    // The date reads like every other date in the dashboard (format.ts).
    await expect(
      chooseKeptCodes(scope, { keep: [], drop: ["code_0"] }),
    ).rejects.toThrow(
      new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      }).format(until),
    );
  });
});

describe("finding 9: a keep needs a drop", () => {
  it("refuses a keep that would displace a kept code on another page", async () => {
    seedWorkspace(AFTER);
    seedCodes(120);
    await syncFreeze(scope);
    expect(frozenIds()).toHaveLength(120 - LIMIT);
    // Page 2 lists only frozen codes; the counter shows the whole kept set.
    const page2 = await listKeepableCodes(scope, { limit: 50, offset: 50 });
    expect(page2.kept).toBe(LIMIT);
    expect(page2.codes.every((code) => code.frozen)).toBe(true);
    await expect(
      chooseKeptCodes(scope, { keep: ["code_0"], drop: [] }),
    ).rejects.toThrow(`Choose up to ${LIMIT} codes to keep`);
    expect(keptIds()).toEqual(ids("code", 120 - LIMIT, 120).sort());
    // With a drop, the slot is free.
    await chooseKeptCodes(scope, { keep: ["code_0"], drop: ["code_119"] });
    expect(keptIds()).toEqual(
      ["code_0", ...ids("code", 120 - LIMIT, 119)].sort(),
    );
  });
});

describe("finding 10: saving while nothing is frozen", () => {
  it("starts no cooldown and keeps the status unaffected", async () => {
    seedWorkspace(AFTER);
    seedCodes(LIMIT);
    const status = await chooseKeptCodes(scope, {
      keep: ["code_0"],
      drop: ids("code", 1, LIMIT),
    });
    expect(status.affected).toBe(false);
    expect(rows().every((r) => r.keptLeftAt === null)).toBe(true);
    expect(frozenIds()).toEqual([]);
  });
});

describe("finding 5: a frozen code is never stuck dark", () => {
  beforeEach(async () => {
    seedWorkspace(AFTER);
    seedCodes(LIMIT + 2, { patch: { pausedAt: NOW } });
    await syncFreeze(scope);
    expect(frozenIds()).toEqual(["code_0", "code_1"]);
  });

  it("can be resumed and paused again, alone and in a batch", async () => {
    const resumed = await setCodePaused({ id: "code_0", paused: false });
    expect(resumed.success).toBe(true);
    expect(row("code_0").pausedAt).toBeNull();
    const paused = await setCodePaused({ id: "code_0", paused: true });
    expect(paused.success).toBe(true);
    expect(row("code_0").pausedAt).not.toBeNull();
    expect(await setPaused(scope, ["code_1", "code_2"], false)).toEqual({
      updated: 2,
    });
    expect(row("code_1").pausedAt).toBeNull();
    expect(row("code_2").pausedAt).toBeNull();
    // Still frozen: nothing else about it changed.
    expect(frozenIds()).toEqual(["code_0", "code_1"]);
  });

  it("can have its end date and scan cap cleared, but not set", async () => {
    row("code_0").expiresAt = new Date(NOW.getTime() - DAY);
    const cleared = await updateCodeLifecycle({
      id: "code_0",
      expiresAt: null,
      scanLimit: null,
    });
    expect(cleared.success).toBe(true);
    expect(row("code_0").expiresAt).toBeNull();
    const set = await updateCodeLifecycle({
      id: "code_0",
      expiresAt: new Date(NOW.getTime() + DAY).toISOString(),
    });
    expect(set.success).toBe(false);
    expect(set.success === false && set.error.code).toBe("CODE_FROZEN");
    const other = await updateCodeLifecycle({
      id: "code_0",
      fallbackUrl: "https://example.com/elsewhere",
    });
    expect(other.success === false && other.error.code).toBe("CODE_FROZEN");
  });
});

describe("finding 6: the keep page of an exempt workspace", () => {
  const since2025 = new Date("2025-03-01T00:00:00Z");
  const january = new Date("2027-01-10T00:00:00Z");

  beforeEach(async () => {
    seedWorkspace(january, FREEZE_EFFECTIVE_AT);
    seedCodes(50, { prefix: "old", createdAt: since2025, scans: 1000 });
    seedCodes(30, {
      prefix: "new",
      createdAt: new Date("2026-12-22T00:00:00Z"),
    });
    vi.setSystemTime(new Date(january.getTime() + DAY));
    expect((await syncFreeze(scope)).frozen).toBe(30 - LIMIT);
  });

  it("lists, counts and limits only the codes made after the date", async () => {
    const status = await syncFreeze(scope);
    expect(status.exempt).toBe(true);
    expect(status.counted).toBe(30);
    const listed = await listKeepableCodes(scope, {
      limit: 100,
      exempt: status.exempt,
    });
    expect(listed.total).toBe(30);
    expect(listed.kept).toBe(LIMIT);
    expect(listed.codes.every((code) => code.id.startsWith("new_"))).toBe(true);
    // Choosing among them works as in any workspace.
    await chooseKeptCodes(scope, { keep: ["new_0"], drop: ["new_29"] });
    expect(row("new_0").frozenAt).toBeNull();
    expect(row("new_29").frozenAt).not.toBeNull();
    expect(rows().filter((r) => r.id.startsWith("old_") && r.frozenAt)).toEqual(
      [],
    );
  });

  it("refuses to drop or keep a code that is always kept", async () => {
    await expect(
      chooseKeptCodes(scope, { keep: [], drop: ["old_0"] }),
    ).rejects.toThrow(/always kept/);
    await expect(
      chooseKeptCodes(scope, { keep: ["old_0"], drop: [] }),
    ).rejects.toThrow(/always kept/);
  });
});

describe("finding 12: a page shared by a kept and a frozen code", () => {
  it("can be published; one opened only by frozen codes can't", async () => {
    seedWorkspace(AFTER);
    seedCodes(LIMIT + 2, { patch: { kind: "page" } });
    row("code_0").pageId = "page_shared";
    row("code_2").pageId = "page_shared";
    row("code_1").pageId = "page_frozen";
    await syncFreeze(scope);
    expect(frozenIds()).toEqual(["code_0", "code_1"]);
    await expect(
      assertPageNotFrozen(scope, "page_shared"),
    ).resolves.toBeUndefined();
    await expect(
      assertPageNotFrozen(scope, "page_frozen"),
    ).rejects.toMatchObject({ status: 402, code: "CODE_FROZEN" });
  });
});

describe("finding 8: the status a page render reads", () => {
  it("costs a paid workspace no query at all", async () => {
    seedWorkspace(AFTER);
    seedCodes(LIMIT + 2);
    state.plan = "pro";
    const db = (repoDatabase as { database: { select: unknown } }).database;
    const select = vi.spyOn(db as { select: () => unknown }, "select");
    const status = await readFreezeStatus(scope);
    expect(status).toMatchObject({ affected: false, frozen: 0, limit: null });
    expect(select).not.toHaveBeenCalled();
  });

  it("never throws: a failing sync answers 'nothing frozen' and is logged", async () => {
    seedWorkspace(AFTER);
    seedCodes(LIMIT + 2);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    fakeDb.missing("organization");
    await expect(syncFreeze(scope)).rejects.toThrow();
    const status = await readFreezeStatus(scope);
    expect(status).toMatchObject({ affected: false, frozen: 0 });
    expect(error).toHaveBeenCalled();
  });

  it("brings a Free workspace in line, as before", async () => {
    seedWorkspace(AFTER);
    seedCodes(LIMIT + 2);
    const status = await readFreezeStatus(scope);
    expect(status.frozen).toBe(2);
    expect(frozenIds()).toEqual(["code_0", "code_1"]);
  });

  it("a paid workspace with rows left frozen still thaws where it matters", async () => {
    seedWorkspace(AFTER);
    seedCodes(LIMIT + 2);
    await syncFreeze(scope);
    state.plan = "pro";
    // The sync the edit paths and the webhook run does thaw (one read first).
    expect((await syncFreeze(scope)).frozen).toBe(0);
    expect(frozenIds()).toEqual([]);
  });
});

describe("finding 13: a move clears the cooldown too", () => {
  it("clearFreezeMarks resets frozen_at, the choice and kept_left_at", async () => {
    const { clearFreezeMarks } = await import("@/lib/freeze/server");
    seedWorkspace(AFTER);
    seedCodes(LIMIT + 2);
    await syncFreeze(scope);
    await chooseKeptCodes(scope, { keep: ["code_0"], drop: ["code_4"] });
    expect(row("code_4").keptLeftAt).not.toBeNull();
    await clearFreezeMarks(["code_4", "code_0"]);
    expect(row("code_4")).toMatchObject({
      frozenAt: null,
      keptLeftAt: null,
      keptOnFreeAt: null,
    });
    expect(row("code_0").keptOnFreeAt).toBeNull();
  });
});
