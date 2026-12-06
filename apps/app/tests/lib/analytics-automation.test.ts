// Browsers driven by a script stay out of the numbers
// (packages/analytics/automation.ts): the rule itself, on the screens and
// agents seen since 3 Dec 2026 and on ordinary ones, and what it switches
// off (Umami, track(), PostHog) without anything throwing. posthog-js is a
// fake and the browser is a stub: nothing here leaves the process.

import {
  type AutomationEnv,
  isAutomatedBrowser,
  isLikelyAutomation,
} from "@repo/analytics/automation";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const posthog = vi.hoisted(() => ({
  init: vi.fn(),
  capture: vi.fn(),
  opt_in_capturing: vi.fn(),
  opt_out_capturing: vi.fn(),
  has_opted_out_capturing: vi.fn(() => false),
  get_property: vi.fn(() => undefined),
  get_distinct_id: vi.fn(() => "anonymous-id"),
  reset: vi.fn(),
  resetGroups: vi.fn(),
}));
vi.mock("posthog-js", () => ({ default: posthog }));

const CHROME_WINDOWS =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const desktop = (width: number, height: number): AutomationEnv => ({
  webdriver: false,
  userAgent: CHROME_WINDOWS,
  maxTouchPoints: 0,
  screenWidth: width,
  screenHeight: height,
});

describe("isLikelyAutomation", () => {
  it.each([
    [1280, 1200],
    [1600, 1600],
    [1234, 1147],
    [1205, 1057],
  ])(
    "flags the near-square laptop screens seen since 3 Dec (%ix%i)",
    (width, height) => {
      expect(isLikelyAutomation(desktop(width, height))).toBe(true);
    },
  );

  it("flags headless Chrome's default 800x600 screen", () => {
    expect(isLikelyAutomation(desktop(800, 600))).toBe(true);
  });

  it("flags a browser that says it's driven (navigator.webdriver)", () => {
    expect(
      isLikelyAutomation({ ...desktop(1920, 1080), webdriver: true }),
    ).toBe(true);
  });

  it.each([
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 Chrome-Lighthouse",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X) AppleWebKit/538.1 (KHTML, like Gecko) PhantomJS/2.1.1 Safari/538.1",
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
    "Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)",
    "Mozilla/5.0 (Linux; Android 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Safari/537.36 (compatible; Bytespider; spider-feedback@bytedance.com)",
    "Mozilla/5.0 (compatible; SemrushCrawler/1.0)",
  ])("flags a headless, audit or crawler agent: %s", (userAgent) => {
    expect(isLikelyAutomation({ ...desktop(1920, 1080), userAgent })).toBe(
      true,
    );
  });

  it.each([
    ["full HD", 1920, 1080],
    ["a MacBook", 1440, 900],
    ["QHD", 2560, 1440],
    ["a small laptop", 1366, 768],
    ["5:4", 1280, 1024],
    ["4:3", 1024, 768],
    ["4:3 large", 1600, 1200],
    ["a portrait monitor", 1080, 1920],
    ["a portrait 16:10 monitor", 1200, 1920],
    ["ultrawide", 3440, 1440],
  ])("counts an ordinary desktop: %s (%ix%i)", (_name, width, height) => {
    expect(isLikelyAutomation(desktop(width, height))).toBe(false);
  });

  it("counts touch screens, near-square or not", () => {
    // An iPad in desktop mode reports a Mac and touch points.
    expect(
      isLikelyAutomation({ ...desktop(1024, 1366), maxTouchPoints: 5 }),
    ).toBe(false);
    expect(
      isLikelyAutomation({ ...desktop(1280, 1200), maxTouchPoints: 10 }),
    ).toBe(false);
  });

  it("counts near-square screens under 1000 px wide, and phones", () => {
    expect(isLikelyAutomation(desktop(900, 900))).toBe(false);
    expect(
      isLikelyAutomation({
        webdriver: false,
        userAgent:
          "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
        maxTouchPoints: 5,
        screenWidth: 393,
        screenHeight: 852,
      }),
    ).toBe(false);
  });

  it("doesn't take Cubot, a phone brand, for a bot", () => {
    expect(
      isLikelyAutomation({
        userAgent:
          "Mozilla/5.0 (Linux; Android 10; CUBOT KING KONG 5 Pro) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
        maxTouchPoints: 5,
        screenWidth: 360,
        screenHeight: 780,
      }),
    ).toBe(false);
  });

  it("counts a browser it knows nothing about", () => {
    expect(isLikelyAutomation({})).toBe(false);
    expect(
      isLikelyAutomation({ userAgent: CHROME_WINDOWS, screenWidth: 0 }),
    ).toBe(false);
  });
});

describe("in the browser", () => {
  function installBrowser({
    webdriver = false,
    width = 1920,
    height = 1080,
    maxTouchPoints = 0,
  }: {
    webdriver?: boolean;
    width?: number;
    height?: number;
    maxTouchPoints?: number;
  } = {}) {
    const store = new Map<string, string>([["qrdx:analytics-debug", "1"]]);
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, String(value)),
      removeItem: (key: string) => store.delete(key),
    };
    const url = new URL("/playground", "http://localhost:3000");
    const umami = { track: vi.fn() };
    vi.stubGlobal("window", {
      location: {
        href: url.href,
        origin: url.origin,
        hostname: url.hostname,
        pathname: url.pathname,
        protocol: url.protocol,
      },
      screen: { width, height },
      localStorage: storage,
      sessionStorage: storage,
      umami,
    });
    vi.stubGlobal("document", { cookie: "", referrer: "", title: "" });
    vi.stubGlobal("navigator", {
      webdriver,
      userAgent: CHROME_WINDOWS,
      maxTouchPoints,
      doNotTrack: null,
      globalPrivacyControl: false,
    });
    return { umami };
  }

  /** Fresh modules, so module state starts clean for each case. */
  async function load() {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "phc_test_key");
    vi.stubEnv("NEXT_PUBLIC_UMAMI_WEBSITE_ID", "umami-site");
    const track = await import("@repo/analytics/track");
    const ph = await import("@repo/analytics/posthog");
    const umami = await import("@repo/analytics/umami");
    await import("@/lib/analytics/privacy");
    return { ...track, ...ph, ...umami };
  }

  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

  beforeEach(() => {
    vi.spyOn(console, "debug").mockImplementation(() => {});
    for (const fn of Object.values(posthog)) fn.mockClear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("reads navigator and the screen", () => {
    installBrowser({ width: 1600, height: 1600 });
    expect(isAutomatedBrowser()).toBe(true);
    installBrowser();
    expect(isAutomatedBrowser()).toBe(false);
    installBrowser({ webdriver: true });
    expect(isAutomatedBrowser()).toBe(true);
  });

  it("is false, not an error, outside a browser or when navigator can't be read", () => {
    vi.stubGlobal("navigator", undefined);
    expect(isAutomatedBrowser()).toBe(false);
    vi.stubGlobal("navigator", {
      get webdriver(): boolean {
        throw new Error("blocked");
      },
    });
    expect(isAutomatedBrowser()).toBe(false);
  });

  it("an ordinary browser sends to Umami and PostHog as before", async () => {
    const { umami } = installBrowser();
    const a = await load();
    expect(a.isUmamiEnabled()).toBe(true);
    a.setPostHogConsent(true);
    a.track("editor_opened", { surface: "playground", source: "direct" });
    await settle();
    expect(umami.track).toHaveBeenCalledTimes(1);
    expect(posthog.init).toHaveBeenCalledTimes(1);
  });

  it("an automated one loads neither Umami nor PostHog, and track() is a quiet no-op", async () => {
    const { umami } = installBrowser({ width: 1280, height: 1200 });
    const a = await load();
    expect(a.isUmamiEnabled()).toBe(false);
    a.setPostHogConsent(true);
    expect(() => {
      a.track("editor_opened", { surface: "playground", source: "direct" });
      a.trackPageview();
      a.trackOncePerPageview("pro_preview_offer_shown", {
        source: "home_card",
      });
    }).not.toThrow();
    await settle();
    expect(umami.track).not.toHaveBeenCalled();
    expect(posthog.init).not.toHaveBeenCalled();
    expect(posthog.capture).not.toHaveBeenCalled();
    // Consent still works: the choice can change without errors.
    expect(() => a.setPostHogConsent(false)).not.toThrow();
    expect(a.hasPostHogConsent()).toBe(false);
  });
});
