// "QRdx in numbers": off unless QRDX_HOME_NUMBERS=1, and even then shown
// only from real counts. A failed read, or counts that are all zero, give
// nothing: never zeros or stand-ins. The marketing site's home page shows
// its own copy of the section; here it's what /admin/numbers previews (and
// the console's numbers page compiles). The database query itself is
// tests/lib/home-numbers-query.test.ts, the published switch
// tests/routes/zone-home-numbers.test.ts.
import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
const { NumbersSection } = await import(
  "@/components/sections/home/numbers/numbers-section"
);
const { homeNumbersOnHomePage } = await import("@/lib/home-numbers/flag");
const { getHomeNumbers, HOME_NUMBERS_REVALIDATE } = await import(
  "@/lib/home-numbers/load"
);
const { buildHomeNumbers } = await import("@/lib/home-numbers/stats");

const FLAG = "QRDX_HOME_NUMBERS";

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

describe("the switch", () => {
  it.each([
    ["unset", undefined],
    ["empty", ""],
    ["0", "0"],
    ["true", "true"],
    ["yes", "yes"],
  ])("%s keeps the section off", (_name, value) => {
    vi.stubEnv(FLAG, value);
    expect(homeNumbersOnHomePage()).toBe(false);
  });

  it("1 turns it on", () => {
    vi.stubEnv(FLAG, "1");
    expect(homeNumbersOnHomePage()).toBe(true);
  });

  // Decided where the app is built: defined for server code only (never
  // `compiler.define` or `env`), so client code never sees it.
  it("is a build-time value of server code", () => {
    const config = readFileSync(
      path.resolve(__dirname, "../../next.config.ts"),
      "utf8",
    );
    expect(config).toMatch(
      /defineServer: \{[^}]*"process\.env\.QRDX_HOME_NUMBERS": process\.env\.QRDX_HOME_NUMBERS \?\? ""/,
    );
    expect(config).not.toMatch(/\benv: \{[^}]*QRDX_HOME_NUMBERS/);
  });
});

describe("when the counts can't be shown", () => {
  beforeEach(() => vi.stubEnv(FLAG, "1"));

  it("a failed query gives nothing and is logged", async () => {
    queryHomeNumberCounts.mockRejectedValue(
      new Error("canceling statement due to statement timeout"),
    );
    expect(await getHomeNumbers()).toBeNull();
    expect(errors).toHaveBeenCalled();
  });

  it("the cached function throws instead of caching the failure", async () => {
    queryHomeNumberCounts.mockRejectedValue(new Error("database down"));
    await getHomeNumbers();
    await expect(state.cachedFn?.()).rejects.toThrow("database down");
  });

  it("all-zero counts give nothing (never zeros)", async () => {
    queryHomeNumberCounts.mockResolvedValue(ZERO);
    expect(await getHomeNumbers()).toBeNull();
  });

  it("a zero count is left out, the rest still show", async () => {
    queryHomeNumberCounts.mockResolvedValue({ ...COUNTS, countries: 0 });
    const numbers = await getHomeNumbers();
    expect(numbers?.items.map((item) => item.id)).toEqual([
      "codes",
      "scans",
      "accounts",
    ]);
  });

  it("a build without a database skips the query", async () => {
    vi.stubEnv("QRDX_BUILD_WITHOUT_DATABASE", "1");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await getHomeNumbers()).toBeNull();
    expect(queryHomeNumberCounts).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe("caching", () => {
  it("reads the database at most every 12 hours, by timer", async () => {
    vi.stubEnv(FLAG, "1");
    queryHomeNumberCounts.mockResolvedValue(COUNTS);
    await getHomeNumbers();
    expect(HOME_NUMBERS_REVALIDATE).toBe(12 * 60 * 60);
    expect(state.cacheOptions?.revalidate).toBe(HOME_NUMBERS_REVALIDATE);
    expect(HOME_NUMBERS_REVALIDATE).toBeGreaterThanOrEqual(6 * 60 * 60);
  });
});

describe("the section", () => {
  const numbers = buildHomeNumbers(COUNTS, "2026-11-10T00:00:00.000Z");
  if (!numbers) throw new Error("expected numbers");

  const render = () =>
    renderToStaticMarkup(<NumbersSection numbers={numbers} />);

  it("labels say exactly what is counted, with the window", () => {
    expect(
      numbers.items.map(({ label, count, since }) => [
        label,
        count.text,
        since,
      ]),
    ).toEqual([
      ["Dynamic QR codes created", "4.32M+", "Since Oct 2026"],
      ["Scans of dynamic QR codes", "512K+", "Since Oct 2026"],
      ["Countries with scans", "87", "Since Oct 2026"],
      ["Accounts created", "230+", "Since Sep 2026"],
    ]);
  });

  it("renders the real counts", () => {
    const html = render();
    expect(html).toContain("QRdx in numbers");
    expect(html).toContain("Dynamic QR codes created");
    expect(html).toContain("4.32M+");
  });

  it("is a vertical tab list with one selected tab and its panel", () => {
    const html = render();
    expect(html).toContain('role="tablist"');
    expect(html).toContain('aria-orientation="vertical"');
    expect(html).toContain('aria-labelledby="home-numbers-heading"');
    expect(html.match(/role="tab"/g)).toHaveLength(4);
    expect(html.match(/aria-selected="true"/g)).toHaveLength(1);
    expect(html.match(/aria-selected="false"/g)).toHaveLength(3);
    expect(html.match(/tabindex="0"/g)?.length).toBe(2); // the tab + panel
    expect(html.match(/tabindex="-1"/g)).toHaveLength(3);
    const firstTab = html.match(/id="([^"]+)" type="button" role="tab"/)?.[1];
    expect(html).toContain(`role="tabpanel" aria-labelledby="${firstTab}"`);
  });

  it("gives screen readers the final values, never in-between ones", () => {
    const html = render();
    for (const item of numbers.items) {
      expect(html).toContain(
        `<span class="sr-only">${item.count.spoken}</span>`,
      );
    }
    // Server HTML (and no-JS visitors) show the final text, not a count-up.
    expect(html).not.toMatch(/>0(\.0{1,2})?[KM]?\+?</);
    // Digits that animate are hidden from assistive tech.
    expect(html).toMatch(
      /aria-hidden="true" class="col-start-1 row-start-1">4\.32M\+</,
    );
  });

  it("shows no pause control until the browser allows motion", () => {
    const html = render();
    expect(html).not.toContain("Pause the numbers");
  });
});
