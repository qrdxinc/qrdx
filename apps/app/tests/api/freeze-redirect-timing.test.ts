// The frozen read on the redirect path (lib/freeze/read.ts) never delays a
// redirect: for a code that doesn't ask scanners for their location it is
// decided after the response, where the scan is recorded; only a frozen
// code's scan is dropped. Same pipeline as freeze-redirect.test.ts, with a
// controllable read.
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "../support/fake-db";

const state = vi.hoisted(() => ({
  afterQueue: [] as (() => unknown)[],
  read: (async () => false) as (id: string) => Promise<boolean>,
  reads: 0,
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
vi.mock("@/lib/freeze/read", () => ({
  isFrozenCode: (id: string) => {
    state.reads += 1;
    return state.read(id);
  },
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

function request(slug: string) {
  return new NextRequest(new URL(`/q/${slug}`, "http://localhost:3000"), {
    method: "GET",
    headers: { "user-agent": PHONE, "x-real-ip": "203.0.113.7" },
  });
}

const scansRecorded = () => fakeDb.rows("qrScan").length;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  fakeDb.resetAll();
  state.afterQueue = [];
  state.read = async () => false;
  state.reads = 0;
});
afterEach(() => vi.useRealTimers());

describe("the frozen read on the redirect path", () => {
  it("never delays the redirect: a read that hangs still gets a 302 at once", async () => {
    seedCode();
    let release: (frozen: boolean) => void = () => {};
    const pending = new Promise<boolean>((resolve) => {
      release = resolve;
    });
    state.read = () => pending;
    const response = await Promise.race([
      route.GET(request("Menu123"), {
        params: Promise.resolve({ slug: "Menu123" }),
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("the redirect waited")), 1500),
      ),
    ]);
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("https://cafe.example/menu");
    // The decision runs after the response: frozen, so no scan.
    release(true);
    for (const task of state.afterQueue.splice(0)) await task();
    expect(scansRecorded()).toBe(0);
  });

  it("records the scan after the response when the code isn't frozen", async () => {
    seedCode();
    const response = await route.GET(request("Menu123"), {
      params: Promise.resolve({ slug: "Menu123" }),
    });
    expect(response.status).toBe(302);
    expect(state.reads).toBe(0);
    for (const task of state.afterQueue.splice(0)) await task();
    expect(state.reads).toBe(1);
    expect(scansRecorded()).toBe(1);
  });

  it("a read that fails after the response still records the scan", async () => {
    seedCode();
    state.read = async () => {
      throw new Error("database away");
    };
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await route.GET(request("Menu123"), {
      params: Promise.resolve({ slug: "Menu123" }),
    });
    expect(response.status).toBe(302);
    for (const task of state.afterQueue.splice(0)) await task();
    expect(scansRecorded()).toBe(1);
    error.mockRestore();
  });
});
