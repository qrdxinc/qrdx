// @vitest-environment jsdom
// Each checkout button sends its own surface (lib/checkout-surface.ts):
// CheckoutButtons passes the one it's given to checkout and to the
// upgrade_clicked and checkout_started events, and keeps it when checkout
// sends a signed-out visitor to the pricing page first. Then a spot check
// that the main buttons and links name their own surface, and that a link
// to the pricing page says pricing_opened, never upgrade_clicked: that one
// is a plan picked. Checkout is faked; nothing is created.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { NextIntlClientProvider } from "next-intl";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetLanding, VISIT_PARAM } from "@/lib/analytics/landing";
import { winter30Active } from "@/lib/pricing";
import en from "@/messages/en.json";

const state = vi.hoisted(() => {
  process.env.NEXT_PUBLIC_QRDX_PRO_MONTHLY_PRODUCT_ID = "prod_pro_month";
  process.env.NEXT_PUBLIC_QRDX_PRO_YEARLY_PRODUCT_ID = "prod_pro_year";
  process.env.NEXT_PUBLIC_QRDX_BUSINESS_MONTHLY_PRODUCT_ID = "prod_biz_month";
  process.env.NEXT_PUBLIC_QRDX_BUSINESS_YEARLY_PRODUCT_ID = "prod_biz_year";
  return {
    checkouts: [] as Record<string, unknown>[],
    answer: { url: "https://checkout.example/session" } as Record<
      string,
      unknown
    >,
    events: [] as [string, Record<string, unknown>][],
    visited: [] as string[],
  };
});

vi.mock("@repo/auth/client", () => ({
  authClient: {
    useSession: () => ({
      data: { user: { id: "u_ana", email: "ana@example.com" } },
      isPending: false,
    }),
  },
}));
vi.mock("@/lib/hooks/use-subscription", () => ({
  useSubscription: () => ({
    subscriptionStatus: { plan: "free", currency: "USD" },
    isError: false,
  }),
}));
vi.mock("@/components/availability-provider", () => ({
  useAvailability: () => ({ has: () => true }),
}));
vi.mock("@/lib/widget-routes/client", () => ({
  startCheckout: async (input: Record<string, unknown>) => {
    state.checkouts.push(input);
    return state.answer;
  },
}));
vi.mock("@repo/analytics", () => ({
  track: (event: string, props: Record<string, unknown>) => {
    state.events.push([event, props]);
  },
  trackAdsConversion: (name: string) => {
    state.events.push([`ads:${name}`, {}]);
  },
}));
vi.mock("@repo/design-system", () => ({ toast: { error: () => {} } }));

const { CheckoutButtons } = await import(
  "@/components/billing/checkout-buttons"
);

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
const realLocation = window.location;

beforeEach(() => {
  state.checkouts = [];
  state.events = [];
  state.visited = [];
  state.answer = { url: "https://checkout.example/session" };
  // jsdom can't navigate: note where the buttons send the browser.
  Object.defineProperty(window, "location", {
    configurable: true,
    value: {
      ...realLocation,
      assign: (url: string) => {
        state.visited.push(url);
      },
    },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  Object.defineProperty(window, "location", {
    configurable: true,
    value: realLocation,
  });
});

/** Renders the buttons and clicks the one for `interval`. */
async function clickButton(
  surface: "get_pro_dialog" | "limit_dialog",
  interval: "month" | "year",
) {
  act(() =>
    root.render(
      <NextIntlClientProvider locale="en" messages={en}>
        <CheckoutButtons surface={surface} />
      </NextIntlClientProvider>,
    ),
  );
  const label = interval === "month" ? /month/i : /year/i;
  const button = [...container.querySelectorAll("button")].find((b) =>
    label.test(b.textContent ?? ""),
  );
  expect(button, `the ${interval} button`).toBeDefined();
  await act(async () => {
    button?.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

describe("CheckoutButtons", () => {
  it("sends its own surface to checkout and to both events", async () => {
    await clickButton("get_pro_dialog", "year");
    expect(state.checkouts).toEqual([
      { plan: "pro", interval: "year", surface: "get_pro_dialog" },
    ]);
    expect(state.events).toEqual([
      ["upgrade_clicked", { plan: "pro", surface: "get_pro_dialog" }],
      [
        "checkout_started",
        { plan: "pro", interval: "year", surface: "get_pro_dialog" },
      ],
      // Google Ads' "checkout started" (sent only with Marketing consent).
      ["ads:checkout", {}],
    ]);
    expect(state.visited).toEqual(["https://checkout.example/session"]);
  });

  it("shows WINTER30 first-cycle prices on the upgrade buttons while the sale is on", () => {
    act(() =>
      root.render(
        <NextIntlClientProvider locale="en" messages={en}>
          <CheckoutButtons surface="get_pro_dialog" />
        </NextIntlClientProvider>,
      ),
    );
    const text = container.textContent ?? "";
    if (winter30Active()) {
      expect(text).toContain("WINTER30");
      expect(text).toContain("30% off first cycle");
      expect(text).toContain("$4.90");
      expect(text).toContain("$48.30");
      expect(text).toContain("$7");
      expect(text).toContain("$69");
    } else {
      expect(text).not.toContain("WINTER30");
      expect(text).toContain("$7");
      expect(text).toContain("$69");
      expect(text).toContain("$84");
      expect(text).toContain("Save 18%");
      const struck = container.querySelector("s");
      expect(struck?.textContent).toBe("$84");
    }
  });

  it("shows Business Yearly prices, with WINTER30 while the sale is on", () => {
    act(() =>
      root.render(
        <NextIntlClientProvider locale="en" messages={en}>
          <CheckoutButtons plan="business" surface="get_pro_dialog" />
        </NextIntlClientProvider>,
      ),
    );
    const text = container.textContent ?? "";
    if (winter30Active()) {
      expect(text).toContain("WINTER30");
      expect(text).toContain("$15.40");
      expect(text).toContain("$118.30");
      expect(text).toContain("$22");
      expect(text).toContain("$169");
    } else {
      expect(text).toContain("$22");
      expect(text).toContain("$169");
      expect(text).toContain("$264");
      expect(text).toContain("Save 36%");
      const struck = container.querySelector("s");
      expect(struck?.textContent).toBe("$264");
    }
  });

  it("signed out at checkout: the pricing page, still from this button and on this period, with the visit's start", async () => {
    // A launch visitor from X, on the AI art page's upgrade button: the
    // pricing page may be the marketing site's (another app), so the visit
    // rides along for the sign-up's record (lib/analytics/landing.ts).
    forgetLanding();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        ...realLocation,
        href: "https://qrdx.dev/ai/art?utm_source=x&utm_medium=social&utm_campaign=launch-2026-12",
        assign: (url: string) => {
          state.visited.push(url);
        },
      },
    });
    Object.defineProperty(document, "referrer", {
      configurable: true,
      value: "https://t.co/abc",
    });
    state.answer = { error: "Sign in to upgrade.", reason: "sign_in" };
    await clickButton("limit_dialog", "month");
    expect(state.checkouts).toEqual([
      { plan: "pro", interval: "month", surface: "limit_dialog" },
    ]);
    expect(state.visited).toHaveLength(1);
    const pricing = new URL(state.visited[0] as string);
    expect(pricing.origin).toBe("https://qrdx.dev");
    expect(pricing.pathname).toBe("/pricing");
    expect(pricing.searchParams.get("interval")).toBe("month");
    expect(pricing.searchParams.get("from")).toBe("limit_dialog");
    expect(JSON.parse(pricing.searchParams.get(VISIT_PARAM) ?? "")).toEqual({
      referrer_host: "t.co",
      landing_path: "/ai/art",
      utm_source: "x",
      utm_medium: "social",
      utm_campaign: "launch-2026-12",
    });
    forgetLanding();
  });
});

describe("the main buttons and links name their own surface", () => {
  const APP = join(import.meta.dirname, "..", "..");
  const read = (file: string) => readFileSync(join(APP, file), "utf8");

  it.each([
    // The dialog's own surface unless the gate that opens it names one.
    ["components/get-pro-dialog.tsx", 'surface = "get_pro_dialog"'],
    ["components/get-pro-dialog.tsx", "surface={surface}"],
    ["components/get-pro-dialog.tsx", "pricingHref(surface)"],
    ["store/get-pro-dialog-store.ts", '"get_pro_dialog"'],
    [
      "app/(app)/dashboard/codes/[id]/_components/analytics-lock.tsx",
      'surface="analytics_lock"',
    ],
    [
      "app/(app)/dashboard/codes/[id]/_components/analytics-tab.tsx",
      'surface="analytics_locked"',
    ],
    [
      "app/(app)/dashboard/analytics/_components/analytics-view.tsx",
      'surface="analytics_lock"',
    ],
    // The upgrade gates over a part of a page the plan doesn't include.
    [
      "app/(app)/dashboard/codes/[id]/_components/precise-locations-card.tsx",
      'surface="precise_locations_gate"',
    ],
    [
      "app/(app)/dashboard/[workspace]/settings/webhooks/(list)/page.tsx",
      'surface="webhooks_gate"',
    ],
    [
      "app/(app)/dashboard/[workspace]/settings/domains/page.tsx",
      'surface="domains_gate"',
    ],
    [
      "app/(app)/dashboard/[workspace]/settings/team/page.tsx",
      'surface="team_gate"',
    ],
    ["ee/audit-log/settings-page.tsx", 'surface="audit_log_gate"'],
    ["ee/sso/settings-page.tsx", 'surface="sso_gate"'],
    ["ee/client-portal/settings-page.tsx", 'surface="client_portal_gate"'],
    // A code option's lock row (PlanLock) and the access panel's upgrade.
    [
      "app/(app)/dashboard/codes/[id]/_components/routing-panel.tsx",
      'surface: "code_options"',
    ],
    [
      "app/(app)/dashboard/codes/[id]/_components/lifecycle-panel-form.tsx",
      'surface: "code_options"',
    ],
    ["components/limits/limit-dialog.tsx", 'surface="limit_dialog"'],
    ["components/limits/inline-limit.tsx", 'surface="inline_limit"'],
    [
      "app/(app)/settings/usage/_components/usage-meters.tsx",
      'surface="plan_usage"',
    ],
    [
      "app/(app)/dashboard/codes/_components/usage.tsx",
      'surface="codes_meter"',
    ],
    [
      "app/(app)/dashboard/pages/_components/page-list-controls.tsx",
      'surface="pages_meter"',
    ],
    ["components/sections/ai-art/ai-art-studio.tsx", 'surface="ai_art_studio"'],
    ["components/editor/art/ai-art-panel.tsx", 'surface="art_tab"'],
    // Generate on the scenes page: its faded gate and the upgrade to Business
    [
      "components/scene/generate/generate-section.tsx",
      'surface="scenes_generate"',
    ],
    ["components/get-pro-cta.tsx", 'pricingHref("header_get_pro")'],
    ["components/app-shell/upgrade-row.tsx", 'pricingHref("sidebar_upgrade")'],
    [
      "app/(app)/dashboard/_components/home/code-live-card.tsx",
      'pricingHref("home_card")',
    ],
    ["lib/limit-notices/notify.tsx", 'pricingHref("limit_email", "month")'],
    ["lib/email/first-scan.tsx", 'pricingHref("first_scan_email", "month")'],
    [
      "lib/email/free-scan-milestone.tsx",
      'pricingHref("scan_milestone_email", "month")',
    ],
    ["app/(app)/(home)/success/page.tsx", 'pricingHref("success_page")'],
    [
      "components/billing/post-download-upgrade.tsx",
      "pricingHref(POST_DOWNLOAD_SURFACE)",
    ],
    [
      "components/billing/dashboard-upgrade-offer.tsx",
      "checkoutSurfaceForPlacement(placement)",
    ],
    [
      "app/(app)/dashboard/codes/_components/codes-view.tsx",
      'placement="codes"',
    ],
    [
      "app/(app)/dashboard/[workspace]/settings/usage/page.tsx",
      'placement="usage"',
    ],
  ])("%s: %s", (file, needle) => {
    expect(read(file)).toContain(needle);
  });
});

describe("pricing_opened and upgrade_clicked", () => {
  const APP = join(import.meta.dirname, "..", "..");
  const read = (file: string) => readFileSync(join(APP, file), "utf8");
  const pricingOpened = (surface: string) =>
    new RegExp(
      `track\\(\\s*"pricing_opened",\\s*\\{\\s*surface: ${surface}\\s*\\}`,
    );

  it.each([
    ["components/get-pro-cta.tsx", '"header_get_pro"'],
    ["components/app-shell/upgrade-row.tsx", '"sidebar_upgrade"'],
    ["app/(app)/dashboard/_components/home/code-live-card.tsx", '"home_card"'],
    // The dialog and a limit's link, with the surface they're given
    ["components/get-pro-dialog.tsx", ""],
    ["components/limits/upgrade-button.tsx", ""],
    ["components/billing/post-download-upgrade.tsx", "POST_DOWNLOAD_SURFACE"],
    ["components/billing/dashboard-upgrade-offer.tsx", ""],
  ])("a link to /pricing sends pricing_opened: %s", (file, surface) => {
    const source = read(file);
    expect(source).toMatch(
      surface
        ? pricingOpened(surface)
        : /track\("pricing_opened", \{ surface \}\)/,
    );
    expect(source).not.toContain('"upgrade_clicked"');
  });

  it("only the controls that start checkout send upgrade_clicked", () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) walk(path);
        else if (/\.tsx?$/.test(entry.name)) files.push(path);
      }
    };
    for (const dir of ["app", "components", "lib", "ee"]) walk(join(APP, dir));
    const senders = files
      .filter((file) =>
        readFileSync(file, "utf8").includes('"upgrade_clicked"'),
      )
      .map((file) => relative(APP, file))
      .sort();
    // The pricing page's plan cards, which sent it too, are the marketing
    // site's now.
    expect(senders).toEqual(["components/billing/checkout-buttons.tsx"]);
  });
});
