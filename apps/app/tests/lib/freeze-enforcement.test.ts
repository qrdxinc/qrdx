// Codes frozen over a Free limit (lib/freeze/server.ts), against in-memory
// tables: which rows syncFreeze freezes and thaws, that a frozen code
// refuses every change (destination and title, type, version restore,
// precise location, pausing) but can still be archived and deleted, that
// archiving down to the limit thaws the rest, that the owner's choice wins,
// and that the grace of a failed payment counts as the move to Free. The
// real code services run; the plan is stubbed.
import { ownWorkspaceId } from "@repo/auth/own-workspace-id";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ plan: "free" as "free" | "pro" }));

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
  codeActionText: async () => ({}),
}));

const { fakeDb } = await import("../support/fake-db");
const { FREEZE_EFFECTIVE_AT } = await import("@/lib/freeze/rule");
const {
  assertPageNotFrozen,
  chooseKeptCodes,
  listKeepableCodes,
  movedToFreeAt,
  syncFreeze,
} = await import("@/lib/freeze/server");
const { deleteCode, getCode, setCodeArchived, updateCode } = await import(
  "@/app/(app)/dashboard/codes/_lib/qr-codes"
);
const { switchCodeKind } = await import(
  "@/app/(app)/dashboard/codes/_lib/code-kind"
);
const { setPaused } = await import("@/app/(app)/dashboard/codes/_lib/organize");
const { restoreCodeVersion } = await import("@/lib/code-versions");
const { setCodePreciseLocation } = await import("@/lib/scan-location/settings");

const USER = "u_alice";
const ORG = ownWorkspaceId(USER);
const scope = { userId: USER, organizationId: ORG, role: "owner" } as never;
const DAY = 24 * 60 * 60 * 1000;
// Five days after the effective date.
const NOW = new Date(FREEZE_EFFECTIVE_AT.getTime() + 5 * DAY);
const AFTER = new Date(FREEZE_EFFECTIVE_AT.getTime() + DAY);
const BEFORE = new Date(FREEZE_EFFECTIVE_AT.getTime() - 14 * DAY);
const LIMIT = 10;

function seedWorkspace(movedToFreeAt: Date | null) {
  fakeDb.seed("organization", [
    {
      id: ORG,
      name: "Alice",
      slug: "alice",
      logo: null,
      createdAt: BEFORE,
      metadata: null,
      movedToFreeAt,
    },
  ]);
}

/** `count` active codes, code_<i> with i scans (code_0 the least scanned). */
function seedCodes(count: number, patch: Record<string, unknown> = {}) {
  fakeDb.seed(
    "qrCode",
    Array.from({ length: count }, (_, i) => ({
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
      createdVia: "dashboard",
      frozenAt: null,
      keptOnFreeAt: null,
      createdAt: new Date(BEFORE.getTime() + i * 3_600_000),
      updatedAt: BEFORE,
      ...patch,
    })),
  );
}

const rows = () =>
  fakeDb.rows("qrCode") as {
    id: string;
    frozenAt: Date | null;
    archivedAt: Date | null;
    keptOnFreeAt: Date | null;
  }[];
const frozenIds = () =>
  rows()
    .filter((row) => row.frozenAt)
    .map((row) => row.id)
    .sort();

async function rejectsFrozen(promise: Promise<unknown>) {
  await expect(promise).rejects.toMatchObject({
    status: 402,
    code: "CODE_FROZEN",
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  fakeDb.resetAll();
  state.plan = "free";
});

afterEach(() => {
  vi.useRealTimers();
});

describe("syncFreeze", () => {
  it("freezes the least-scanned codes over the limit of a workspace that moved to Free after the date", async () => {
    seedWorkspace(AFTER);
    seedCodes(LIMIT + 2);
    const status = await syncFreeze(scope);
    expect(status).toEqual({
      affected: true,
      limit: LIMIT,
      active: LIMIT + 2,
      counted: LIMIT + 2,
      exempt: false,
      frozen: 2,
    });
    expect(frozenIds()).toEqual(["code_0", "code_1"]);
    // Running it again changes nothing.
    await syncFreeze(scope);
    expect(frozenIds()).toEqual(["code_0", "code_1"]);
  });

  it("changes nothing for a workspace that moved to Free before the date, however many codes it has", async () => {
    seedWorkspace(BEFORE);
    seedCodes(50);
    const status = await syncFreeze(scope);
    expect(status).toEqual({
      affected: false,
      limit: LIMIT,
      active: 50,
      counted: 50,
      exempt: false,
      frozen: 0,
    });
    expect(frozenIds()).toEqual([]);
  });

  it("changes nothing for a workspace that was never stamped", async () => {
    seedWorkspace(null);
    seedCodes(LIMIT + 5);
    expect((await syncFreeze(scope)).frozen).toBe(0);
    expect(frozenIds()).toEqual([]);
  });

  it("changes nothing at or under the limit", async () => {
    seedWorkspace(AFTER);
    seedCodes(LIMIT);
    expect((await syncFreeze(scope)).affected).toBe(false);
    expect(frozenIds()).toEqual([]);
  });

  it("thaws every code once the workspace is on a paid plan", async () => {
    seedWorkspace(AFTER);
    seedCodes(LIMIT + 2);
    await syncFreeze(scope);
    expect(frozenIds()).toHaveLength(2);
    state.plan = "pro";
    const status = await syncFreeze(scope);
    expect(status).toEqual({
      affected: false,
      limit: null,
      active: 0,
      counted: 0,
      exempt: false,
      frozen: 0,
    });
    expect(frozenIds()).toEqual([]);
  });

  it("thaws every code once the effective date is moved past the stamp", async () => {
    seedWorkspace(AFTER);
    seedCodes(LIMIT + 2);
    await syncFreeze(scope);
    expect(frozenIds()).toHaveLength(2);
    const later = new Date(AFTER.getTime() + DAY);
    expect((await syncFreeze(scope, { effectiveAt: later })).frozen).toBe(0);
    expect(frozenIds()).toEqual([]);
  });

  it("never leaves an archived or trashed code frozen", async () => {
    seedWorkspace(AFTER);
    seedCodes(LIMIT + 2);
    await syncFreeze(scope);
    const row = fakeDb.find("qrCode", { id: "code_0" }) as {
      archivedAt: Date | null;
    };
    row.archivedAt = NOW;
    await syncFreeze(scope);
    // 11 active: the next least scanned takes code_0's place.
    expect(frozenIds()).toEqual(["code_1"]);
  });
});

describe("the grace of a failed payment", () => {
  function seedPastDue(pastDueSince: Date) {
    fakeDb.seed("subscription", [
      {
        id: "sub_1",
        createdAt: BEFORE,
        modifiedAt: pastDueSince,
        amount: 500,
        currency: "usd",
        recurringInterval: "month",
        status: "past_due",
        currentPeriodStart: BEFORE,
        currentPeriodEnd: NOW,
        cancelAtPeriodEnd: false,
        canceledAt: null,
        startedAt: BEFORE,
        endsAt: null,
        endedAt: null,
        customerId: "cus_1",
        productId: "prod_pro",
        discountId: null,
        checkoutId: "chk_1",
        customerCancellationReason: null,
        customerCancellationComment: null,
        metadata: null,
        customFieldData: null,
        userId: USER,
        pastDueSince,
      },
    ]);
  }

  it("counts as the move to Free when it ran out on or after the date, before any webhook stamps it", async () => {
    seedWorkspace(null);
    // Failed 3 days before the date: the 7 days ran out 4 days after it.
    const failedAt = new Date(FREEZE_EFFECTIVE_AT.getTime() - 3 * DAY);
    seedPastDue(failedAt);
    const ended = await movedToFreeAt(scope, NOW);
    expect(ended?.toISOString()).toBe(
      new Date(failedAt.getTime() + 7 * DAY).toISOString(),
    );
    seedCodes(LIMIT + 1);
    expect((await syncFreeze(scope)).frozen).toBe(1);
    expect(frozenIds()).toEqual(["code_0"]);
  });

  it("doesn't count when it ran out before the date", async () => {
    seedWorkspace(null);
    seedPastDue(new Date(FREEZE_EFFECTIVE_AT.getTime() - 10 * DAY));
    seedCodes(LIMIT + 1);
    expect((await syncFreeze(scope)).frozen).toBe(0);
  });

  it("doesn't count while the grace still runs (the plan is still paid then)", async () => {
    seedWorkspace(null);
    seedPastDue(new Date(NOW.getTime() - 2 * DAY));
    expect(await movedToFreeAt(scope, NOW)).toBeNull();
  });

  it("keeps the later of the stamp and the grace's end", async () => {
    const stamp = new Date(NOW.getTime() - DAY);
    seedWorkspace(stamp);
    seedPastDue(new Date(FREEZE_EFFECTIVE_AT.getTime() - 3 * DAY));
    expect((await movedToFreeAt(scope, NOW))?.toISOString()).toBe(
      stamp.toISOString(),
    );
  });
});

describe("a Pro preview (lib/pro-preview.ts)", () => {
  function seedPreview(endsAt: Date) {
    fakeDb.seed("proPreview", [
      {
        userId: USER,
        startedAt: new Date(endsAt.getTime() - 14 * DAY),
        endsAt,
        source: "test",
      },
    ]);
  }

  it("that ended on or after the date counts as the move to Free", async () => {
    seedWorkspace(null);
    const endsAt = new Date(FREEZE_EFFECTIVE_AT.getTime() + 2 * DAY);
    seedPreview(endsAt);
    expect((await movedToFreeAt(scope, NOW))?.toISOString()).toBe(
      endsAt.toISOString(),
    );
    seedCodes(LIMIT + 1);
    expect((await syncFreeze(scope)).frozen).toBe(1);
  });

  it("that ended before the date freezes nothing", async () => {
    seedWorkspace(null);
    const endsAt = new Date(FREEZE_EFFECTIVE_AT.getTime() - DAY);
    seedPreview(endsAt);
    expect((await movedToFreeAt(scope, NOW))?.toISOString()).toBe(
      endsAt.toISOString(),
    );
    seedCodes(LIMIT + 1);
    expect((await syncFreeze(scope)).frozen).toBe(0);
  });

  it("that still runs isn't a move to Free", async () => {
    seedWorkspace(null);
    seedPreview(new Date(NOW.getTime() + 3 * DAY));
    expect(await movedToFreeAt(scope, NOW)).toBeNull();
  });

  it("is simply absent while its table doesn't exist yet", async () => {
    seedWorkspace(null);
    fakeDb.missing("proPreview");
    expect(await movedToFreeAt(scope, NOW)).toBeNull();
  });
});

describe("a frozen code", () => {
  beforeEach(async () => {
    seedWorkspace(AFTER);
    seedCodes(LIMIT + 2);
    await syncFreeze(scope);
    expect(frozenIds()).toEqual(["code_0", "code_1"]);
  });

  it("reads as frozen", async () => {
    expect((await getCode(scope, "code_0")).frozen).toBe(true);
    expect((await getCode(scope, "code_5")).frozen).toBe(false);
  });

  it("refuses a new destination or title with CODE_FROZEN", async () => {
    await rejectsFrozen(
      updateCode(scope, "code_0", {
        destinationUrl: "https://example.com/new",
      }),
    );
    await rejectsFrozen(updateCode(scope, "code_1", { title: "Renamed" }));
    expect((await getCode(scope, "code_0")).destinationUrl).toBe(
      "https://example.com/0",
    );
  });

  it("refuses a change of type", async () => {
    await rejectsFrozen(
      switchCodeKind(scope, "code_0", {
        kind: "redirect",
        destinationUrl: "https://example.com/new",
      }),
    );
  });

  it("refuses a version restore", async () => {
    await rejectsFrozen(restoreCodeVersion(scope, "code_0", "ver_1"));
  });

  it("refuses precise location, but can be paused and resumed", async () => {
    await rejectsFrozen(setCodePreciseLocation(scope, "code_0", true));
    expect(await setPaused(scope, ["code_5", "code_0"], true)).toEqual({
      updated: 2,
    });
    expect(
      (fakeDb.find("qrCode", { id: "code_0" }) as { pausedAt: Date | null })
        .pausedAt,
    ).not.toBeNull();
    expect(await setPaused(scope, ["code_0"], false)).toEqual({
      updated: 1,
    });
    expect(frozenIds()).toEqual(["code_0", "code_1"]);
  });

  it("leaves a kept code editable", async () => {
    const code = await updateCode(scope, "code_5", { title: "Kept" });
    expect(code.title).toBe("Kept");
  });

  it("can still be archived, which thaws it", async () => {
    const code = await setCodeArchived(scope, "code_0", true);
    expect(code.status).toBe("archived");
    expect(frozenIds()).toEqual(["code_1"]);
  });

  it("can still be deleted", async () => {
    await deleteCode(scope, "code_1");
    expect(fakeDb.find("qrCode", { id: "code_1" })).toBeUndefined();
    expect(frozenIds()).toEqual(["code_0"]);
  });

  it("thaws when the workspace archives down to the limit", async () => {
    await setCodeArchived(scope, "code_11", true);
    expect(frozenIds()).toEqual(["code_0"]);
    await setCodeArchived(scope, "code_10", true);
    expect(frozenIds()).toEqual([]);
  });
});

describe("chooseKeptCodes", () => {
  it("keeps the owner's choice in place of the code they drop", async () => {
    seedWorkspace(AFTER);
    seedCodes(LIMIT + 2);
    await syncFreeze(scope);
    const status = await chooseKeptCodes(scope, {
      keep: ["code_0"],
      drop: ["code_11"],
    });
    expect(status.frozen).toBe(2);
    expect(frozenIds()).toEqual(["code_1", "code_11"]);
    expect(
      rows()
        .filter((row) => row.keptOnFreeAt)
        .map((row) => row.id),
    ).toEqual(["code_0"]);
  });

  it("replaces an earlier choice", async () => {
    seedWorkspace(AFTER);
    seedCodes(LIMIT + 2);
    await chooseKeptCodes(scope, { keep: ["code_0"], drop: ["code_11"] });
    await chooseKeptCodes(scope, { keep: ["code_1"], drop: ["code_0"] });
    expect(frozenIds()).toEqual(["code_0", "code_11"]);
    await chooseKeptCodes(scope, { keep: [], drop: ["code_1"] });
    // code_0, code_1 and code_11 all left the kept set by the owner's hand,
    // and a code in its cooldown takes no slot: one stays open.
    expect(frozenIds()).toEqual(["code_0", "code_1", "code_11"]);
  });

  it("refuses more codes than the limit, and codes that aren't active here", async () => {
    seedWorkspace(AFTER);
    seedCodes(LIMIT + 2);
    await expect(
      chooseKeptCodes(scope, {
        keep: Array.from({ length: LIMIT + 1 }, (_, i) => `code_${i}`),
        drop: [],
      }),
    ).rejects.toThrow(`Choose up to ${LIMIT} codes to keep.`);
    await expect(
      chooseKeptCodes(scope, { keep: ["code_nope"], drop: [] }),
    ).rejects.toMatchObject({
      status: 404,
    });
  });
});

// The REST API's scope comes from the API key; here it's the owner's.
vi.mock("@/app/api/v1/codes/_lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/app/api/v1/codes/_lib/api")>()),
  resolveApiScope: async () => scope,
}));
vi.mock("@/lib/analytics/usage", () => ({
  withApiUsage: (_name: string, handler: unknown) => handler,
}));
vi.mock("@/lib/api-quota", () => ({
  withApiQuotaHeaders: (handler: unknown) => handler,
}));

describe("a frozen row left stale by a plan change", () => {
  it("heals itself before refusing an edit once the workspace pays again", async () => {
    seedWorkspace(AFTER);
    seedCodes(LIMIT + 2);
    await syncFreeze(scope);
    expect(frozenIds()).toEqual(["code_0", "code_1"]);
    state.plan = "pro";
    const code = await updateCode(scope, "code_0", { title: "Thawed" });
    expect(code.title).toBe("Thawed");
    expect(frozenIds()).toEqual([]);
  });

  it("heals itself before refusing a page's publish, and refuses it otherwise", async () => {
    seedWorkspace(AFTER);
    seedCodes(LIMIT + 2, { kind: "page" });
    for (const row of fakeDb.rows("qrCode") as {
      id: string;
      pageId: string | null;
    }[]) {
      row.pageId = `page_${row.id}`;
    }
    await syncFreeze(scope);
    await expect(
      assertPageNotFrozen(scope, "page_code_0"),
    ).rejects.toMatchObject({ status: 402, code: "CODE_FROZEN" });
    await expect(
      assertPageNotFrozen(scope, "page_code_5"),
    ).resolves.toBeUndefined();
    state.plan = "pro";
    await expect(
      assertPageNotFrozen(scope, "page_code_0"),
    ).resolves.toBeUndefined();
    expect(frozenIds()).toEqual([]);
  });
});

describe("the keep list", () => {
  it("is paged, most scans first, with the totals", async () => {
    seedWorkspace(AFTER);
    seedCodes(LIMIT + 2);
    await syncFreeze(scope);
    const first = await listKeepableCodes(scope, { limit: 5, offset: 0 });
    expect(first.codes.map((code) => code.id)).toEqual([
      "code_11",
      "code_10",
      "code_9",
      "code_8",
      "code_7",
    ]);
    expect(first.total).toBe(LIMIT + 2);
    expect(first.kept).toBe(LIMIT);
    const last = await listKeepableCodes(scope, { limit: 5, offset: 10 });
    expect(last.codes.map((code) => code.id)).toEqual(["code_1", "code_0"]);
    expect(last.codes.every((code) => code.frozen)).toBe(true);
  });

  it("saves a page at a time, keeping the other pages' choices, up to the limit", async () => {
    seedWorkspace(AFTER);
    seedCodes(LIMIT + 2);
    await chooseKeptCodes(scope, { keep: ["code_0"], drop: ["code_11"] });
    await chooseKeptCodes(scope, { keep: ["code_1"], drop: ["code_5"] });
    expect(
      rows()
        .filter((row) => row.keptOnFreeAt)
        .map((row) => row.id)
        .sort(),
    ).toEqual(["code_0", "code_1"]);
    // code_11 and code_5 left the kept set by the owner's hand; nothing
    // else moved.
    expect(frozenIds()).toEqual(["code_11", "code_5"]);
    await expect(
      chooseKeptCodes(scope, {
        keep: Array.from({ length: LIMIT - 1 }, (_, i) => `code_${i + 2}`),
        drop: [],
      }),
    ).rejects.toThrow(`Choose up to ${LIMIT} codes to keep.`);
  });
});

describe("REST PATCH /v1/codes/{id} on a frozen code", () => {
  async function patch(id: string, body: Record<string, unknown>) {
    const { PATCH } = await import("@/app/api/v1/codes/[id]/route");
    const { NextRequest } = await import("next/server");
    const response = await PATCH(
      new NextRequest(`http://localhost:3000/api/v1/codes/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      }),
      { params: Promise.resolve({ id }) },
    );
    return {
      status: response.status,
      body: (await response.json()) as Record<string, unknown>,
    };
  }

  it("answers 402 CODE_FROZEN for a change, and still archives", async () => {
    seedWorkspace(AFTER);
    seedCodes(LIMIT + 2);
    await syncFreeze(scope);
    const refused = await patch("code_0", { title: "Renamed" });
    expect(refused.status).toBe(402);
    expect(refused.body.code).toBe("CODE_FROZEN");
    const archived = await patch("code_0", { archived: true });
    expect(archived.status).toBe(200);
    expect((archived.body.data as { status: string }).status).toBe("archived");
  });
});
