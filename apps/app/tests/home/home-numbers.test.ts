// The counts behind "QRdx in numbers", which the marketing site's home page
// shows (from /zone/home-numbers.json) and the console previews: only ever
// real ones. A failed read, or counts that are all zero, give nothing: never
// zeros or stand-ins. The database query itself is
// tests/lib/home-numbers-query.test.ts, the published switch and document
// tests/routes/zone-home-numbers.test.ts.
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  it as test,
  vi,
} from "vitest";
import type { HomeNumberCounts } from "@/lib/home-numbers/stats";

const state = vi.hoisted(() => ({
  cacheOptions: null as null | { revalidate?: number; tags?: string[] },
  cachedFn: null as null | (() => Promise<unknown>),
}));

const queryHomeNumberCounts = vi.fn<() => Promise<HomeNumberCounts>>();

vi.mock("@/lib/home-numbers/query", () => ({ queryHomeNumberCounts }));
// Pass-through cache: Next's own cache keeps the last good value when a
// refresh throws; here we check the function throws rather than caching a
// failure, and the timing it's given.
vi.mock("next/cache", () => ({
  unstable_cache: (
    fn: () => Promise<unknown>,
    _keys: string[],
    options: { revalidate?: number; tags?: string[] },
  ) => {
    state.cachedFn = fn;
    state.cacheOptions = options;
    return fn;
  },
}));
const { getHomeNumberCounts, HOME_NUMBERS_REVALIDATE } = await import(
  "@/lib/home-numbers/load"
);
const { buildHomeNumbers } = await import("@/lib/home-numbers/stats");

const COUNTS: HomeNumberCounts = {
  codes: 4_321_000,
  codesSince: "2026-10",
  scans: 512_345,
  scansSince: "2026-10",
  countries: 87,
  accounts: 234,
  accountsSince: "2026-09",
};

const ZERO: HomeNumberCounts = {
  codes: 0,
  codesSince: null,
  scans: 0,
  scansSince: null,
  countries: 0,
  accounts: 0,
  accountsSince: null,
};

let errors: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  queryHomeNumberCounts.mockReset();
  vi.unstubAllEnvs();
  vi.stubEnv("QRDX_BUILD_WITHOUT_DATABASE", "");
  errors = vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  errors.mockRestore();
  vi.unstubAllEnvs();
});

// Decided where the app is built: defined for server code only (never
// `compiler.define` or `env`), so client code never sees it.
test("the switch is a build-time value of server code", () => {
  const config = readFileSync(
    path.resolve(__dirname, "../../next.config.ts"),
    "utf8",
  );
  expect(config).toMatch(
    /defineServer: \{[^}]*"process\.env\.QRDX_HOME_NUMBERS": process\.env\.QRDX_HOME_NUMBERS \?\? ""/,
  );
  expect(config).not.toMatch(/\benv: \{[^}]*QRDX_HOME_NUMBERS/);
});

describe("reading the counts", () => {
  it("gives them with the time they were read", async () => {
    queryHomeNumberCounts.mockResolvedValue(COUNTS);
    expect(await getHomeNumberCounts()).toEqual({
      counts: COUNTS,
      countedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
    });
  });

  it("a failed query gives nothing and is logged", async () => {
    queryHomeNumberCounts.mockRejectedValue(
      new Error("canceling statement due to statement timeout"),
    );
    expect(await getHomeNumberCounts()).toBeNull();
    expect(errors).toHaveBeenCalled();
  });

  it("the cached function throws instead of caching the failure", async () => {
    queryHomeNumberCounts.mockRejectedValue(new Error("database down"));
    await getHomeNumberCounts();
    await expect(state.cachedFn?.()).rejects.toThrow("database down");
  });

  it("a build without a database skips the query", async () => {
    vi.stubEnv("QRDX_BUILD_WITHOUT_DATABASE", "1");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await getHomeNumberCounts()).toBeNull();
    expect(queryHomeNumberCounts).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("reads the database at most every 12 hours, by timer", async () => {
    queryHomeNumberCounts.mockResolvedValue(COUNTS);
    await getHomeNumberCounts();
    expect(HOME_NUMBERS_REVALIDATE).toBe(12 * 60 * 60);
    expect(state.cacheOptions?.revalidate).toBe(HOME_NUMBERS_REVALIDATE);
  });
});

describe("buildHomeNumbers (what the site and the console show)", () => {
  const COUNTED_AT = "2026-11-10T00:00:00.000Z";

  it("labels say exactly what is counted, with the window", () => {
    expect(
      buildHomeNumbers(COUNTS, COUNTED_AT)?.items.map(
        ({ label, count, since }) => [label, count.text, since],
      ),
    ).toEqual([
      ["Dynamic QR codes created", "4.32M+", "Since Oct 2026"],
      ["Scans of dynamic QR codes", "512K+", "Since Oct 2026"],
      ["Countries with scans", "87", "Since Oct 2026"],
      ["Accounts created", "230+", "Since Sep 2026"],
    ]);
  });

  it("all-zero counts give nothing (never zeros)", () => {
    expect(buildHomeNumbers(ZERO, COUNTED_AT)).toBeNull();
  });

  it("a zero count is left out, the rest still show", () => {
    expect(
      buildHomeNumbers({ ...COUNTS, countries: 0 }, COUNTED_AT)?.items.map(
        (item) => item.id,
      ),
    ).toEqual(["codes", "scans", "accounts"]);
  });
});
