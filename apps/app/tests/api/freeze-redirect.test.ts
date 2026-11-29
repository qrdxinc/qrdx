// A code frozen over a Free limit (lib/freeze) at its short link,
// /q/<slug>: it redirects exactly as any other code, and the only
// difference is that no scan is recorded. Runs the real pipeline against
// in-memory tables, like short-links.test.ts.
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "../support/fake-db";

const state = vi.hoisted(() => ({
  afterQueue: [] as (() => unknown)[],
}));

vi.mock(
  "drizzle-orm",
  async () => (await import("../support/fake-db")).drizzle,
);
vi.mock(
  "@repo/database",
  async () => (await import("../support/fake-db")).repoDatabase,
);
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: (task: () => unknown) => {
    state.afterQueue.push(task);
  },
}));
vi.mock("@repo/rate-limit", () => ({
  slidingWindow: () => ({}),
  createRateLimiter: () => ({
    limit: async () => ({
      success: true,
      limit: 120,
      remaining: 119,
      reset: Date.now() + 10_000,
      pending: Promise.resolve(),
    }),
  }),
}));
vi.mock("@repo/auth/server", () => ({
  auth: { api: { getSession: async () => null } },
}));
vi.mock("@/lib/events/emit", () => ({
  emitScanRecorded: async () => {},
}));

const route = await import("@/app/q/[slug]/route");

const NOW = new Date("2026-12-20T12:00:00Z");
const PHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

function seedCode(overrides: Record<string, unknown> = {}) {
  fakeDb.seed("qrCode", [
    {
      id: "code_1",
      userId: "u_alice",
      organizationId: null,
      slug: "Menu123",
      slugScope: "",
      kind: "redirect",
      destinationUrl: "https://cafe.example/menu",
      domainId: null,
      isActive: true,
      archivedAt: null,
      deletedAt: null,
      scanCount: 0,
      lastScannedAt: null,
      passwordHash: null,
      startsAt: null,
      expiresAt: null,
      scanLimit: null,
      pausedAt: null,
      fallbackUrl: null,
      routing: null,
      utm: null,
      pixels: null,
      frozenAt: null,
      title: "Menu",
      updatedAt: new Date("2026-10-01T00:00:00Z"),
      ...overrides,
    },
  ]);
}

async function visit(slug: string, method: "GET" | "HEAD" = "GET") {
  const request = new NextRequest(
    new URL(`/q/${slug}`, "http://localhost:3000"),
    {
      method,
      headers: { "user-agent": PHONE, "x-real-ip": "203.0.113.7" },
    },
  );
  const handler = method === "HEAD" ? route.HEAD : route.GET;
  const response = await handler(request, {
    params: Promise.resolve({ slug }),
  });
  for (const task of state.afterQueue.splice(0)) await task();
  return response;
}

const scansRecorded = () => fakeDb.rows("qrScan").length;
const scanCount = () =>
  (fakeDb.find("qrCode", { id: "code_1" }) as { scanCount: number }).scanCount;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  fakeDb.resetAll();
  state.afterQueue = [];
});

afterEach(() => {
  vi.useRealTimers();
});

describe("a frozen code at its short link", () => {
  it("still redirects to its destination, uncached, and records no scan", async () => {
    seedCode({ frozenAt: new Date("2026-12-18T00:00:00Z") });
    const response = await visit("Menu123");
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("https://cafe.example/menu");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(scansRecorded()).toBe(0);
    expect(scanCount()).toBe(0);
  });

  it("records a scan again once it is thawed", async () => {
    seedCode({ frozenAt: new Date("2026-12-18T00:00:00Z") });
    await visit("Menu123");
    expect(scansRecorded()).toBe(0);
    (
      fakeDb.find("qrCode", { id: "code_1" }) as { frozenAt: Date | null }
    ).frozenAt = null;
    const response = await visit("Menu123");
    expect(response.status).toBe(302);
    expect(scansRecorded()).toBe(1);
    expect(scanCount()).toBe(1);
  });

  it("a code that isn't frozen records its scan as before", async () => {
    seedCode();
    const response = await visit("Menu123");
    expect(response.status).toBe(302);
    expect(scansRecorded()).toBe(1);
  });

  it("a row read without the column (an older fake) isn't frozen", async () => {
    seedCode({ frozenAt: undefined });
    await visit("Menu123");
    expect(scansRecorded()).toBe(1);
  });

  it("a frozen hosted-page code still opens its page", async () => {
    seedCode({ kind: "page", pageId: "page_1", frozenAt: NOW });
    const response = await visit("Menu123");
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/p/Menu123");
    expect(scansRecorded()).toBe(0);
  });
});

const planState = vi.hoisted(() => ({ plan: "free" as "free" | "pro" }));
vi.mock("@/lib/plans", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/plans")>()),
  getPlanForScope: async () => planState.plan,
}));

beforeEach(() => {
  planState.plan = "free";
});

describe("when the column doesn't exist yet (the SQL not applied)", () => {
  it("still redirects, and records the scan as before", async () => {
    seedCode({ frozenAt: new Date("2026-12-18T00:00:00Z") });
    fakeDb.missingColumn("qrCode", "frozenAt");
    const response = await visit("Menu123");
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("https://cafe.example/menu");
    expect(scansRecorded()).toBe(1);
  });
});

describe("a frozen row left stale by a plan change", () => {
  it("drops this scan, heals after the response, and records the next", async () => {
    seedCode({ frozenAt: new Date("2026-12-18T00:00:00Z") });
    planState.plan = "pro";
    expect((await visit("Menu123")).status).toBe(302);
    expect(scansRecorded()).toBe(0);
    expect(
      (fakeDb.find("qrCode", { id: "code_1" }) as { frozenAt: Date | null })
        .frozenAt,
    ).toBeNull();
    expect((await visit("Menu123")).status).toBe(302);
    expect(scansRecorded()).toBe(1);
  });
});
