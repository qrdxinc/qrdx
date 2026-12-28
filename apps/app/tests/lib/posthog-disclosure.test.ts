// The privacy policy and the subprocessors page say what PostHog receives
// about a signed-in person. Every person property the app sends has to be
// named on both, so a new one can't ship without the pages changing too.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const posthog = vi.hoisted(() => ({
  init: vi.fn(),
  capture: vi.fn(),
  identify: vi.fn(),
  group: vi.fn(),
  resetGroups: vi.fn(),
  reset: vi.fn(),
  setPersonProperties: vi.fn(),
  opt_in_capturing: vi.fn(),
  opt_out_capturing: vi.fn(),
  has_opted_out_capturing: vi.fn(() => false),
  get_property: vi.fn(() => undefined),
  get_distinct_id: vi.fn(() => "anonymous-id"),
}));
vi.mock("posthog-js", () => ({ default: posthog }));

/** How the legal pages name each person property. */
const DISCLOSED_AS: Record<string, RegExp> = {
  signup_date: /sign-up date/,
  plan: /\bplan\b/,
  email_domain: /domain of your email address/,
  is_work_email: /work address/,
};

/** The one line of a legal page that starts with `start`. */
function legalLine(page: string, start: string): string {
  const text = readFileSync(
    join(import.meta.dirname, "../../content/legal", `${page}.mdx`),
    "utf8",
  );
  const lines = text.split("\n").filter((line) => line.startsWith(start));
  expect(lines, `${page}.mdx: "${start}"`).toHaveLength(1);
  return lines[0] as string;
}

/** The person properties PostHog gets for a signed-in person who consented. */
async function sentProperties(): Promise<string[]> {
  const store = new Map<string, string>();
  const storage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
  };
  const url = new URL("http://localhost:3000/playground");
  vi.stubGlobal("window", {
    location: url,
    localStorage: storage,
    sessionStorage: storage,
  });
  vi.stubGlobal("document", { cookie: "", referrer: "", title: "" });
  vi.stubGlobal("navigator", {});
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "phc_test_key");
  vi.resetModules();
  const { setPostHogConsent, setPostHogPersonProperties } = await import(
    "@repo/analytics/posthog"
  );
  const { syncAnalyticsSession } = await import("@repo/analytics/identity");

  syncAnalyticsSession(
    {
      userId: "user_1",
      userCreatedAt: Date.UTC(2026, 0, 1),
      sessionCreatedAt: Date.UTC(2026, 0, 2),
      organizationId: "org_1",
      email: "ops@printstudio.co",
    },
    () => null,
  );
  // What AnalyticsIdentity adds once it has read the plan.
  setPostHogPersonProperties({ plan: "pro" });
  setPostHogConsent(true);
  await vi.waitFor(() => expect(posthog.identify).toHaveBeenCalled());
  return Object.keys(posthog.identify.mock.calls[0]?.[1] ?? {});
}

beforeEach(() => {
  posthog.identify.mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("what PostHog receives about a signed-in person", () => {
  it.each([
    ["privacy-policy", "- **Product analytics, only if you allow it.**"],
    ["subprocessors", "| **PostHog** |"],
  ])("is all named in %s.mdx", async (page, start) => {
    const line = legalLine(page, start);
    const sent = await sentProperties();
    expect(sent).toEqual(
      expect.arrayContaining(["signup_date", "email_domain", "plan"]),
    );
    const missing = sent.filter((name) => !DISCLOSED_AS[name]?.test(line));
    expect(missing).toEqual([]);
  });
});
