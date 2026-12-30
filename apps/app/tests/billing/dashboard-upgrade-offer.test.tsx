// @vitest-environment jsdom
// The dashboard upgrade offer: WINTER30 copy while the sale is on, a plain
// Pro offer after it ends, hidden for paid plans, and dismissible.
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/messages/en.json";

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_QRDX_PRO_MONTHLY_PRODUCT_ID = "prod_pro_month";
  process.env.NEXT_PUBLIC_QRDX_PRO_YEARLY_PRODUCT_ID = "prod_pro_year";
});
const state = vi.hoisted(() => ({
  session: {
    data: { user: { id: "u_ana" } } as { user: { id: string } } | null,
    isPending: false,
  },
  plan: "free" as "free" | "pro" | "business",
  billing: true,
  events: [] as [string, Record<string, unknown>][],
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
  usePathname: () => "/dashboard/acme/codes",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@repo/auth/client", () => ({
  authClient: {
    useSession: () => state.session,
  },
}));
vi.mock("@/lib/hooks/use-subscription", () => ({
  useSubscription: () => ({
    subscriptionStatus: { plan: state.plan, currency: "USD" },
    isPending: false,
    isError: false,
  }),
}));
vi.mock("@/components/availability-provider", () => ({
  useAvailability: () => ({ showsPricing: true, has: () => state.billing }),
}));
vi.mock("@repo/analytics", () => ({
  track: (event: string, props: Record<string, unknown>) => {
    state.events.push([event, props]);
  },
  trackAdsConversion: () => {},
}));
const startCheckout = vi.hoisted(() =>
  vi.fn(async (_input: Record<string, unknown>) => ({ reason: "failed" })),
);
vi.mock("@/lib/widget-routes/client", () => ({ startCheckout }));

const { DashboardUpgradeOffer, DashboardUpgradeOfferHost } = await import(
  "@/components/billing/dashboard-upgrade-offer"
);
const {
  __resetDashboardUpgradeOfferForTests,
  checkoutSurfaceForPlacement,
  shouldOfferDashboardUpgrade,
} = await import("@/lib/dashboard-upgrade-offer");

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

function render(node: ReactNode) {
  act(() => {
    root.render(
      <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
        {node}
      </NextIntlClientProvider>,
    );
  });
}

const saleCopy = {
  saleOn: true,
  saleMonth: "$4.90",
  saleYear: "$48.30",
  listMonth: "$7",
  listYear: "$69",
};

const listCopy = {
  saleOn: false,
  saleMonth: "$7",
  saleYear: "$69",
  listMonth: "$7",
  listYear: "$69",
};

beforeEach(() => {
  __resetDashboardUpgradeOfferForTests();
  state.session = { data: { user: { id: "u_ana" } }, isPending: false };
  state.plan = "free";
  state.billing = true;
  state.events = [];
  startCheckout.mockClear();
  localStorage.clear();
  sessionStorage.clear();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
});

describe("shouldOfferDashboardUpgrade", () => {
  const free = {
    signedIn: true,
    sessionPending: false,
    plan: "free" as const,
    accountPlan: "free" as const,
    subscriptionPending: false,
    showsPricing: true,
    canUpgrade: true,
    dismissed: false,
  };

  it("offers Pro on a Free account that can change the plan", () => {
    expect(shouldOfferDashboardUpgrade(free)).toBe(true);
  });

  it("stays quiet when the account or workspace is already paid", () => {
    expect(shouldOfferDashboardUpgrade({ ...free, plan: "pro" })).toBe(false);
    expect(shouldOfferDashboardUpgrade({ ...free, accountPlan: "pro" })).toBe(
      false,
    );
    expect(shouldOfferDashboardUpgrade({ ...free, plan: "business" })).toBe(
      false,
    );
  });

  it("stays quiet when signed out, dismissed, or unable to buy", () => {
    expect(shouldOfferDashboardUpgrade({ ...free, signedIn: false })).toBe(
      false,
    );
    expect(shouldOfferDashboardUpgrade({ ...free, dismissed: true })).toBe(
      false,
    );
    expect(shouldOfferDashboardUpgrade({ ...free, canUpgrade: false })).toBe(
      false,
    );
    expect(shouldOfferDashboardUpgrade({ ...free, showsPricing: false })).toBe(
      false,
    );
  });
});

describe("checkoutSurfaceForPlacement", () => {
  it("uses the codes meter and Plan & usage surfaces", () => {
    expect(checkoutSurfaceForPlacement("codes")).toBe("codes_meter");
    expect(checkoutSurfaceForPlacement("usage")).toBe("plan_usage");
  });
});

describe("DashboardUpgradeOffer", () => {
  it("opens checkout from the card, as codes_meter", async () => {
    render(
      <DashboardUpgradeOffer
        copy={saleCopy}
        onDismiss={() => undefined}
        placement="codes"
      />,
    );
    const pro = [...container.querySelectorAll("button")].filter((button) =>
      button.textContent?.startsWith("Pro · "),
    );
    expect(pro).toHaveLength(2);
    await act(async () => pro[0]?.click());
    expect(startCheckout).toHaveBeenCalledWith({
      plan: "pro",
      interval: "month",
      surface: "codes_meter",
    });
    expect(state.events).toContainEqual([
      "upgrade_clicked",
      { plan: "pro", surface: "codes_meter" },
    ]);
    expect(state.events).toContainEqual([
      "upgrade_offer_clicked",
      { placement: "codes" },
    ]);
  });

  it("opens checkout from Plan & usage, as plan_usage", async () => {
    render(
      <DashboardUpgradeOffer
        copy={saleCopy}
        onDismiss={() => undefined}
        placement="usage"
      />,
    );
    const pro = [...container.querySelectorAll("button")].filter((button) =>
      button.textContent?.startsWith("Pro · "),
    );
    await act(async () => pro[1]?.click());
    expect(startCheckout).toHaveBeenCalledWith({
      plan: "pro",
      interval: "year",
      surface: "plan_usage",
    });
  });
});

describe("DashboardUpgradeOffer where checkout can't open", () => {
  beforeEach(() => {
    state.billing = false;
  });

  it("highlights WINTER30 while the sale is on", () => {
    render(
      <DashboardUpgradeOffer
        copy={saleCopy}
        onDismiss={() => undefined}
        placement="codes"
      />,
    );
    const text = container.textContent ?? "";
    expect(text).toContain("WINTER30");
    expect(text).toContain("30%");
    expect(text).toContain("$4.90");
    expect(text).toContain("$48.30");
    expect(text).toContain("3 dynamic codes");
    expect(text).toContain("1 hosted page");
    const link = container.querySelector("a");
    expect(link?.getAttribute("href")).toBe("/pricing?from=codes_meter");
    expect(text).toContain("Upgrade to Pro with WINTER30");
  });

  it("falls back to a standard Pro offer after the sale ends", () => {
    render(
      <DashboardUpgradeOffer
        copy={listCopy}
        onDismiss={() => undefined}
        placement="usage"
      />,
    );
    const text = container.textContent ?? "";
    expect(text).not.toContain("WINTER30");
    expect(text).toContain("$7");
    expect(text).toContain("$69");
    expect(text).toContain("Upgrade to Pro");
    const link = container.querySelector("a");
    expect(link?.getAttribute("href")).toBe("/pricing?from=plan_usage");
  });

  it("records pricing_opened when the plans link is clicked", () => {
    render(
      <DashboardUpgradeOffer
        copy={saleCopy}
        onDismiss={() => undefined}
        placement="codes"
      />,
    );
    const link = container.querySelector("a");
    act(() => {
      link?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(state.events).toContainEqual([
      "pricing_opened",
      { surface: "codes_meter" },
    ]);
    expect(state.events).toContainEqual([
      "upgrade_offer_clicked",
      { placement: "codes" },
    ]);
  });

  it("records a click when Compare plans is pressed", () => {
    render(
      <DashboardUpgradeOffer
        copy={saleCopy}
        onDismiss={() => undefined}
        placement="usage"
      />,
    );
    const compare = [...container.querySelectorAll("a")].find((link) =>
      link.textContent?.includes("Compare plans"),
    );
    act(() => {
      compare?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(state.events).toContainEqual([
      "upgrade_offer_clicked",
      { placement: "usage" },
    ]);
  });

  it("waves off when Dismiss is pressed", () => {
    const onDismiss = vi.fn();
    render(
      <DashboardUpgradeOffer
        copy={saleCopy}
        onDismiss={onDismiss}
        placement="codes"
      />,
    );
    const dismiss = container.querySelector('button[aria-label="Dismiss"]');
    act(() => {
      dismiss?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});

describe("DashboardUpgradeOfferHost", () => {
  it("shows for a signed-in Free account on the codes page", () => {
    render(
      <DashboardUpgradeOfferHost
        canUpgrade
        now={new Date("2026-12-24T12:00:00Z")}
        placement="codes"
        plan="free"
      />,
    );
    expect(container.textContent).toContain("WINTER30");
    expect(
      container.querySelector("[data-testid=dashboard-upgrade-offer]"),
    ).toBeTruthy();
    expect(state.events).toEqual([
      ["upgrade_offer_shown", { placement: "codes" }],
    ]);
  });

  it("uses the standard offer after WINTER30 ends", () => {
    state.billing = false;
    render(
      <DashboardUpgradeOfferHost
        canUpgrade
        now={new Date("2027-01-01T00:00:00Z")}
        placement="usage"
        plan="free"
      />,
    );
    const text = container.textContent ?? "";
    expect(text).toContain("Upgrade to Pro");
    expect(text).not.toContain("WINTER30");
  });

  it("stays hidden for a paying Pro account", () => {
    state.plan = "pro";
    render(
      <DashboardUpgradeOfferHost
        canUpgrade
        now={new Date("2026-12-24T12:00:00Z")}
        placement="codes"
        plan="pro"
      />,
    );
    expect(
      container.querySelector("[data-testid=dashboard-upgrade-offer]"),
    ).toBe(null);
  });

  it("hides after dismiss and stays gone", () => {
    render(
      <DashboardUpgradeOfferHost
        canUpgrade
        now={new Date("2026-12-24T12:00:00Z")}
        placement="codes"
        plan="free"
      />,
    );
    const dismiss = container.querySelector('button[aria-label="Dismiss"]');
    act(() => {
      dismiss?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(
      container.querySelector("[data-testid=dashboard-upgrade-offer]"),
    ).toBe(null);
    expect(state.events).toContainEqual([
      "upgrade_offer_dismissed",
      { placement: "codes" },
    ]);
    act(() => {
      root.render(
        <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
          <DashboardUpgradeOfferHost
            canUpgrade
            now={new Date("2026-12-24T12:00:00Z")}
            placement="codes"
            plan="free"
          />
        </NextIntlClientProvider>,
      );
    });
    expect(
      container.querySelector("[data-testid=dashboard-upgrade-offer]"),
    ).toBe(null);
  });
});
