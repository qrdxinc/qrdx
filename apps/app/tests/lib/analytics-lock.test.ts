// Codes frozen over a Free limit keep recording scans (owner decision, 13 Dec
// 2026), and their analytics wait behind an upgrade (lib/freeze/server.ts
// isAnalyticsLocked): the per-code CSV export answers 402 CODE_FROZEN with
// the total so far, scan streams and exports (lib/data-connections) and the
// workspace's Analytics page leave frozen codes out, and a
// frozen code's scans since its freeze never push a kept code out of the
// kept set. A row left frozen by a plan change heals before it locks
// anything. Against in-memory tables; the plan is stubbed.
import { ownWorkspaceId } from "@repo/auth/own-workspace-id";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  plan: "free" as "free" | "pro",
  listed: [] as string[],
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
vi.mock("@/app/(app)/dashboard/domains/_lib/domains", () => ({
  getDomainRefs: async () => new Map(),
  assertBindableDomains: async () => {},
}));
vi.mock("@/lib/shared", () => ({ logError: () => {} }));
// The CSV's rows come from Postgres-specific SQL: record which code was read.
vi.mock("@/lib/scans", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/scans")>()),
  listScans: async (codeId: string) => {
    state.listed.push(codeId);
    return [];
  },
}));

const { fakeDb } = await import("../support/fake-db");
const { FREEZE_EFFECTIVE_AT, FROZEN_ANALYTICS_MESSAGE } = await import(
  "@/lib/freeze/rule"
);
const {
  assertAnalyticsUnlocked,
  chooseKeptCodes,
  isAnalyticsLocked,
  leavesFrozenOut,
  syncFreeze,
} = await import("@/lib/freeze/server");
const { loadScans } = await import("@/lib/data-connections/data");
const { filterScopeCodeIds, searchCodeOptions } = await import(
  "@/app/(app)/dashboard/analytics/_lib/queries"
);
const { hasScansBefore } = await import("@/lib/scans");
const { SCAN_HISTORY_DAYS } = await import("@/lib/scan-history");
const { rangeStart } = await import("@/lib/scan-ranges");

const USER = "u_alice";
const ORG = ownWorkspaceId(USER);
const scope = { userId: USER, organizationId: ORG, role: "owner" } as never;
const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date(FREEZE_EFFECTIVE_AT.getTime() + 5 * DAY);
const AFTER = new Date(FREEZE_EFFECTIVE_AT.getTime() + DAY);
const BEFORE = new Date(FREEZE_EFFECTIVE_AT.getTime() - 14 * DAY);
const LIMIT = 3;

vi.mock("@/lib/scope", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/scope")>()),
  getActiveScope: async () => ({
    userId: "u_alice",
    organizationId: (
      await import("@repo/auth/own-workspace-id")
    ).ownWorkspaceId("u_alice"),
    role: "owner",
  }),
}));
const exportRoute = await import(
  "@/app/(app)/dashboard/[workspace]/codes/[id]/export/route"
);

// The per-code Google Sheets export: a signed-in owner with a connected
// account, and Google's client faked so nothing leaves (spreadsheets made
// are recorded).
const sheets = vi.hoisted(() => ({ created: [] as string[] }));
vi.mock("@/lib/data-connections/http", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/data-connections/http")>()),
  requireUser: async () => ({ userId: "u_alice" }),
}));
vi.mock("@/lib/data-connections/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/data-connections/server")>()),
  dataCallsAllowed: () => true,
  getFreshConnection: async () => ({
    id: "conn_1",
    status: "active",
    accessToken: "fake-token",
    metadata: null,
  }),
}));
vi.mock(
  "@repo/integrations/src/integrations/google-sheets",
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import("@repo/integrations/src/integrations/google-sheets")
    >()),
    createGoogleSheetsClient: () => ({
      createSpreadsheet: async (input: {
        title: string;
        sheetTitle: string;
      }) => {
        sheets.created.push(input.title);
        return {
          spreadsheetId: "sheet_1",
          spreadsheetUrl: "https://sheets.example/sheet_1",
          sheetId: 0,
          sheetTitle: input.sheetTitle,
        };
      },
      appendRows: async () => undefined,
    }),
  }),
);
const sheetsRoute = await import(
  "@/app/api/integrations/google-sheets/export/route"
);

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
function seedCodes(count: number) {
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
      keptLeftAt: null,
      createdAt: new Date(BEFORE.getTime() + i * 3_600_000),
      updatedAt: BEFORE,
    })),
  );
}

const row = (id: string) =>
  fakeDb.find("qrCode", { id }) as {
    id: string;
    frozenAt: Date | null;
    scanCount: number;
    lastScannedAt: Date | null;
  };
const frozenIds = () =>
  (fakeDb.rows("qrCode") as { id: string; frozenAt: Date | null }[])
    .filter((r) => r.frozenAt)
    .map((r) => r.id)
    .sort();

/** `count` scans of `codeId` at `at` and after, as recordScan stores them. */
function seedScans(codeId: string, count: number, at: Date) {
  fakeDb.seed(
    "qrScan",
    Array.from({ length: count }, (_, i) => ({
      id: `scan_${codeId}_${at.getTime()}_${i}`,
      qrCodeId: codeId,
      scannedAt: new Date(at.getTime() + i * 60_000),
      country: "DE",
      city: null,
      region: null,
      deviceType: "mobile",
      os: "iOS",
      browser: "Safari",
      referer: null,
      language: "de",
      variant: null,
      source: "qr",
      visitorHash: `v${i}`,
    })),
  );
  const code = row(codeId);
  code.scanCount += count;
  code.lastScannedAt = new Date(at.getTime() + (count - 1) * 60_000);
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  fakeDb.resetAll();
  state.plan = "free";
  state.listed = [];
  sheets.created = [];
  seedWorkspace(AFTER);
  seedCodes(LIMIT + 2);
  await syncFreeze(scope);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("a frozen code's analytics", () => {
  it("are locked; a kept code's aren't", async () => {
    expect(frozenIds()).toEqual(["code_0", "code_1"]);
    expect(await isAnalyticsLocked(scope, { id: "code_0", frozen: true })).toBe(
      true,
    );
    expect(
      await isAnalyticsLocked(scope, { id: "code_2", frozen: false }),
    ).toBe(false);
  });

  it("answer 402 CODE_FROZEN with the scans recorded so far", async () => {
    seedScans("code_0", 3, NOW);
    const code = { ...row("code_0"), frozen: true };
    await expect(assertAnalyticsUnlocked(scope, code)).rejects.toMatchObject({
      status: 402,
      code: "CODE_FROZEN",
      message: FROZEN_ANALYTICS_MESSAGE,
      data: { scanCount: 3, lastScannedAt: expect.any(String) },
    });
  });

  it("unlock once the workspace pays again: a stale row heals first", async () => {
    state.plan = "pro";
    expect(await isAnalyticsLocked(scope, { id: "code_0", frozen: true })).toBe(
      false,
    );
    expect(row("code_0").frozenAt).toBeNull();
  });

  it("unlock when the owner keeps the code instead of another", async () => {
    await chooseKeptCodes(scope, { keep: ["code_0"], drop: ["code_2"] });
    expect(await isAnalyticsLocked(scope, { id: "code_0", frozen: true })).toBe(
      false,
    );
  });
});

describe("the per-code CSV export", () => {
  const exportCsv = (id: string) =>
    exportRoute.GET(
      new NextRequest(
        new URL(`/dashboard/alice/codes/${id}/export?range=30d`, "http://x"),
      ),
      { params: Promise.resolve({ id }) },
    );

  it("answers 402 CODE_FROZEN for a frozen code and reads none of its scans", async () => {
    const response = await exportCsv("code_0");
    expect(response.status).toBe(402);
    expect(await response.json()).toMatchObject({
      code: "CODE_FROZEN",
      data: { scanCount: 0 },
    });
    expect(state.listed).toEqual([]);
  });

  it("downloads a kept code's scans as before", async () => {
    const response = await exportCsv("code_2");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/csv");
    expect(state.listed).toEqual(["code_2"]);
  });
});

describe("the per-code Google Sheets export", () => {
  const exportSheet = (codeId: string) =>
    sheetsRoute.POST(
      new Request("http://x/api/integrations/google-sheets/export", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: "scans", codeId }),
      }),
    );

  it("answers 402 CODE_FROZEN for a frozen code and makes no spreadsheet", async () => {
    const response = await exportSheet("code_0");
    expect(response.status).toBe(402);
    expect(await response.json()).toMatchObject({ code: "CODE_FROZEN" });
    expect(sheets.created).toEqual([]);
  });

  it("exports a kept code's scans as before", async () => {
    const response = await exportSheet("code_2");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      url: "https://sheets.example/sheet_1",
    });
    expect(sheets.created).toHaveLength(1);
  });
});

describe("workspace-wide reads", () => {
  it("scan streams and exports leave frozen codes' scans out", async () => {
    seedScans("code_0", 2, NOW);
    seedScans("code_2", 1, NOW);
    const withoutFrozen = await leavesFrozenOut(scope);
    expect(withoutFrozen).toBe(true);
    const scans = await loadScans(scope, {
      codeId: null,
      cursor: null,
      limit: 100,
      withoutFrozen,
    });
    expect(scans.map((scan) => scan.code.id)).toEqual(["code_2"]);
    // One frozen code asked for by id gives nothing either.
    expect(
      await loadScans(scope, {
        codeId: "code_0",
        cursor: null,
        limit: 100,
        withoutFrozen,
      }),
    ).toEqual([]);
  });

  it("include every code once nothing is frozen", async () => {
    state.plan = "pro";
    seedScans("code_0", 2, NOW);
    const withoutFrozen = await leavesFrozenOut(scope);
    expect(withoutFrozen).toBe(false);
    const scans = await loadScans(scope, {
      codeId: null,
      cursor: null,
      limit: 100,
      withoutFrozen,
    });
    expect(scans.map((scan) => scan.code.id)).toEqual(["code_0", "code_0"]);
  });

  it("the Analytics page's picker and comparisons leave frozen codes out", async () => {
    const { options } = await searchCodeOptions(scope, {
      withoutFrozen: true,
    });
    expect(options.map((option) => option.id)).not.toContain("code_0");
    expect(options).toHaveLength(LIMIT);
    expect(await filterScopeCodeIds(scope, ["code_0", "code_2"], true)).toEqual(
      ["code_2"],
    );
    expect(await filterScopeCodeIds(scope, ["code_0", "code_2"])).toEqual([
      "code_0",
      "code_2",
    ]);
  });
});

describe("the kept set", () => {
  it("isn't moved by the scans a frozen code records after its freeze", async () => {
    // code_0 is frozen with no scans; printed somewhere busy, it now records
    // many. Working the set out again (the owner saving it as it is) keeps
    // the same codes: its new scans don't count for the ranking.
    seedScans("code_0", 50, new Date(NOW.getTime() + DAY));
    vi.setSystemTime(new Date(NOW.getTime() + 2 * DAY));
    await chooseKeptCodes(scope, { keep: [], drop: [] });
    expect(frozenIds()).toEqual(["code_0", "code_1"]);
    expect(row("code_0").scanCount).toBe(50);
  });

  it("still ranks a frozen code by the scans it had when it was frozen", async () => {
    // Archiving a kept code frees one slot: code_1 (1 scan before its
    // freeze) takes it over code_0 (none before, 50 since).
    seedScans("code_0", 50, new Date(NOW.getTime() + DAY));
    (row("code_4") as unknown as { archivedAt: Date | null }).archivedAt =
      new Date(NOW.getTime() + 2 * DAY);
    vi.setSystemTime(new Date(NOW.getTime() + 2 * DAY));
    await syncFreeze(scope);
    expect(frozenIds()).toEqual(["code_0"]);
  });
});

describe("history older than Free's window", () => {
  it("is found, so the pages can show it as locked", async () => {
    const windowStart = rangeStart(SCAN_HISTORY_DAYS.free);
    expect(await hasScansBefore("code_2", windowStart)).toBe(false);
    seedScans("code_2", 1, new Date(windowStart.getTime() - DAY));
    expect(await hasScansBefore("code_2", windowStart)).toBe(true);
  });
});
