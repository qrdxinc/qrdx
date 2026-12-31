// @vitest-environment jsdom
// The post-download upgrade prompt: WINTER30 copy while the sale is on,
// a plain Pro offer after it ends, hidden for paid plans, and dismissible.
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
  usePathname: () => "/playground",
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

const { PostDownloadUpgrade, PostDownloadUpgradeHost } = await import(
  "@/components/billing/post-download-upgrade"
);
const { __resetPostDownloadUpgradeForTests } = await import(
  "@/lib/post-download-upgrade"
);
const { usePostDownloadUpgradeStore } = await import(
  "@/store/post-download-upgrade-store"
);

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
  __resetPostDownloadUpgradeForTests();
  usePostDownloadUpgradeStore.setState({ wanted: false });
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

describe("PostDownloadUpgrade", () => {
  it("opens checkout from the card, as post_download", async () => {
    render(<PostDownloadUpgrade copy={saleCopy} onDismiss={() => undefined} />);
    const pro = [...container.querySelectorAll("button")].filter((button) =>
      button.textContent?.startsWith("Pro · "),
    );
    expect(pro).toHaveLength(2);
    expect(container.querySelector("a")).toBe(null);
    await act(async () => pro[0]?.click());
    expect(startCheckout).toHaveBeenCalledWith({
      plan: "pro",
      interval: "month",
      surface: "post_download",
    });
  });
});

describe("PostDownloadUpgrade where checkout can't open", () => {
  beforeEach(() => {
    state.billing = false;
  });

  it("highlights WINTER30 while the sale is on", () => {
    render(<PostDownloadUpgrade copy={saleCopy} onDismiss={() => undefined} />);
    const text = container.textContent ?? "";
    expect(text).toContain("WINTER30");
    expect(text).toContain("30%");
    expect(text).toContain("$4.90");
    expect(text).toContain("$48.30");
    expect(text).toContain("Unlimited dynamic QR codes");
    const link = container.querySelector("a");
    expect(link?.getAttribute("href")).toBe("/pricing?from=post_download");
  });

  it("falls back to a standard Pro offer after the sale ends", () => {
    render(<PostDownloadUpgrade copy={listCopy} onDismiss={() => undefined} />);
    const text = container.textContent ?? "";
    expect(text).not.toContain("WINTER30");
    expect(text).toContain("$7");
    expect(text).toContain("$69");
    expect(text).toContain("Upgrade to Pro");
  });

  it("records pricing_opened when the plans link is clicked", () => {
    render(<PostDownloadUpgrade copy={saleCopy} onDismiss={() => undefined} />);
    const link = container.querySelector("a");
    act(() => {
      link?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(state.events).toContainEqual([
      "pricing_opened",
      { surface: "post_download" },
    ]);
  });

  it("waves off when Dismiss is pressed", () => {
    const onDismiss = vi.fn();
    render(<PostDownloadUpgrade copy={saleCopy} onDismiss={onDismiss} />);
    const dismiss = container.querySelector('button[aria-label="Dismiss"]');
    act(() => {
      dismiss?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});

describe("PostDownloadUpgradeHost", () => {
  it("shows for a signed-in Free account after a download", () => {
    render(<PostDownloadUpgradeHost now={new Date("2026-12-24T12:00:00Z")} />);
    act(() => {
      usePostDownloadUpgradeStore.getState().offer();
    });
    expect(container.textContent).toContain("WINTER30");
    expect(
      container.querySelector("[data-testid=post-download-upgrade]"),
    ).toBeTruthy();
    expect(state.events).toEqual([
      ["post_download_upgrade_shown", { surface: "post_download" }],
    ]);
  });

  it("uses the standard offer after WINTER30 ends", () => {
    state.billing = false;
    render(<PostDownloadUpgradeHost now={new Date("2027-01-01T00:00:00Z")} />);
    act(() => {
      usePostDownloadUpgradeStore.getState().offer();
    });
    const text = container.textContent ?? "";
    expect(text).toContain("Upgrade to Pro");
    expect(text).not.toContain("WINTER30");
  });

  it("stays hidden for a paying Pro account", () => {
    state.plan = "pro";
    render(<PostDownloadUpgradeHost now={new Date("2026-12-24T12:00:00Z")} />);
    act(() => {
      usePostDownloadUpgradeStore.getState().offer();
    });
    expect(container.querySelector("[data-testid=post-download-upgrade]")).toBe(
      null,
    );
  });

  it("hides after dismiss and stays gone", () => {
    render(<PostDownloadUpgradeHost now={new Date("2026-12-24T12:00:00Z")} />);
    act(() => {
      usePostDownloadUpgradeStore.getState().offer();
    });
    const dismiss = container.querySelector('button[aria-label="Dismiss"]');
    act(() => {
      dismiss?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(container.querySelector("[data-testid=post-download-upgrade]")).toBe(
      null,
    );
    act(() => {
      usePostDownloadUpgradeStore.getState().offer();
    });
    expect(container.querySelector("[data-testid=post-download-upgrade]")).toBe(
      null,
    );
  });
});
