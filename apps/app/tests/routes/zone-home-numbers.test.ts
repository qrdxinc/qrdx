// /zone/home-numbers.json (app/zone/home-numbers.json/route.ts): whether the
// home page shows "QRdx in numbers", published for QRdx's other deployments,
// and while it does, the counts the marketing site shows. Static, public and
// cached: the switch, and the counts only while it's on and only when the
// database could be read (never accounts, never an error page).
import {
  HOME_NUMBERS_PATH,
  parseHomeNumbersDocument,
} from "@repo/next-config/home-numbers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { HomeNumberCounts } from "@/lib/home-numbers/stats";

const queryHomeNumberCounts = vi.fn<() => Promise<HomeNumberCounts>>();

vi.mock("@/lib/home-numbers/query", () => ({ queryHomeNumberCounts }));
// Pass-through cache (tests/home/home-numbers.test.tsx checks its timing).
vi.mock("next/cache", () => ({
  unstable_cache: (fn: () => Promise<unknown>) => fn,
}));

const FLAG = "QRDX_HOME_NUMBERS";

// Fake counts: never the live ones.
const COUNTS: HomeNumberCounts = {
  codes: 4_321_000,
  codesSince: "2026-10",
  scans: 512_345,
  scansSince: "2026-09",
  countries: 87,
  accounts: 234,
  accountsSince: "2026-08",
};

/** The route, loaded with QRDX_HOME_NUMBERS set to `value` (or unset). */
async function load(value: string | undefined) {
  vi.resetModules();
  if (value === undefined) vi.stubEnv(FLAG, undefined);
  else vi.stubEnv(FLAG, value);
  return import("@/app/zone/home-numbers.json/route");
}

let errors: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  queryHomeNumberCounts.mockReset();
  queryHomeNumberCounts.mockResolvedValue(COUNTS);
  vi.stubEnv("QRDX_BUILD_WITHOUT_DATABASE", "");
  errors = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  errors.mockRestore();
  vi.unstubAllEnvs();
});

describe(HOME_NUMBERS_PATH, () => {
  it.each([[undefined], ["0"]])(
    "with %s, says off and reads nothing",
    async (value) => {
      const route = await load(value);
      const body = await (await route.GET()).json();
      expect(body).toEqual({ version: 1, on: false });
      expect(parseHomeNumbersDocument(body)).toEqual({ version: 1, on: false });
      expect(queryHomeNumberCounts).not.toHaveBeenCalled();
    },
  );

  it("with 1, says on and carries the counts, without accounts", async () => {
    const route = await load("1");
    const body = await (await route.GET()).json();
    expect(body).toEqual({
      version: 1,
      on: true,
      counts: {
        countedAt: expect.any(String),
        codes: 4_321_000,
        codesSince: "2026-10",
        scans: 512_345,
        scansSince: "2026-09",
        countries: 87,
      },
    });
    expect(Date.parse(body.counts.countedAt)).not.toBeNaN();
    expect(JSON.stringify(body)).not.toMatch(/accounts/);
    expect(parseHomeNumbersDocument(body)).toEqual(body);
  });

  it("fails closed: a failed read leaves the counts out, logged, not an error", async () => {
    queryHomeNumberCounts.mockRejectedValue(
      new Error("canceling statement due to statement timeout"),
    );
    const route = await load("1");
    const response = await route.GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ version: 1, on: true });
    expect(errors).toHaveBeenCalled();
    // Kept briefly by shared caches, so the next read comes soon.
    expect(response.headers.get("cache-control")).toMatch(/s-maxage=300\b/);
  });

  it("a build without a database publishes no counts and doesn't query", async () => {
    vi.stubEnv("QRDX_BUILD_WITHOUT_DATABASE", "1");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const route = await load("1");
    expect(await (await route.GET()).json()).toEqual({ version: 1, on: true });
    expect(queryHomeNumberCounts).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("is static, rebuilt hourly, cached and never indexed", async () => {
    const route = await load("1");
    expect(route.dynamic).toBe("force-static");
    expect(route.revalidate).toBe(3600);
    const response = await route.GET();
    expect(response.headers.get("x-robots-tag")).toBe("noindex");
    expect(response.headers.get("cache-control")).toMatch(/s-maxage=3600\b/);
  });

  it("names no variable", async () => {
    const text = await (await (await load("1")).GET()).text();
    expect(text).not.toContain(FLAG);
  });

  it("is where the route is", () => {
    expect(HOME_NUMBERS_PATH).toBe("/zone/home-numbers.json");
  });
});

describe("parseHomeNumbersDocument", () => {
  const counts = {
    countedAt: "2026-12-11T00:00:00.000Z",
    codes: 12,
    codesSince: "2026-10",
    scans: 345,
    scansSince: null,
    countries: 6,
  };

  it.each([
    ["an error page", "<html>"],
    ["null", null],
    ["another version", { version: 2, on: true }],
    ["a string switch", { version: 1, on: "1" }],
    ["no switch", { version: 1 }],
    ["counts that aren't an object", { version: 1, on: true, counts: 3 }],
    [
      "a count that isn't one",
      { version: 1, on: true, counts: { ...counts, scans: -1 } },
    ],
    [
      "a count as text",
      { version: 1, on: true, counts: { ...counts, codes: "12" } },
    ],
    [
      "a month that isn't one",
      { version: 1, on: true, counts: { ...counts, codesSince: "2026-13" } },
    ],
    [
      "no date",
      { version: 1, on: true, counts: { ...counts, countedAt: "soon" } },
    ],
  ])("rejects %s", (_name, value) => {
    expect(() => parseHomeNumbersDocument(value)).toThrow(/Home numbers/);
  });

  it("keeps only the switch and the counts", () => {
    expect(
      parseHomeNumbersDocument({ version: 1, on: false, extra: "x" }),
    ).toEqual({ version: 1, on: false });
    expect(
      parseHomeNumbersDocument({
        version: 1,
        on: true,
        counts: { ...counts, accounts: 9, extra: "x" },
      }),
    ).toEqual({ version: 1, on: true, counts });
  });

  it("still reads documents from before the counts", () => {
    expect(parseHomeNumbersDocument({ version: 1, on: true })).toEqual({
      version: 1,
      on: true,
    });
  });

  it("ignores counts while the switch is off", () => {
    expect(parseHomeNumbersDocument({ version: 1, on: false, counts })).toEqual(
      { version: 1, on: false },
    );
  });
});
