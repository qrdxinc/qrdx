// @vitest-environment jsdom
// "Try Pro free" where Free users already are: Home's "Your code is live"
// card (home_card) and, without the extra dialog, the playground's
// dynamic-code limit card (inline_limit), each by the same rule as the
// other places (components/billing/pro-preview-offer.ts); and what the
// button records: pro_preview_offer_shown when it renders, once per page
// view (trackOncePerPageview), and pro_preview_clicked on press, before the
// request. Rendered with the English catalog; analytics, the preview's
// request and the subscription read are fakes.
import { PRO_PREVIEW_DAYS } from "@repo/config";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ShellLimits } from "@/components/limits/plan-limits-provider";
import en from "@/messages/en.json";

const state = vi.hoisted(() => ({
  calls: [] as string[],
  gate: { buttons: true, waiting: false, askOwner: false, canLift: true },
  proPreview: { eligible: true, endsAt: null } as
    | { eligible: boolean; endsAt: string | null }
    | undefined,
}));
const analytics = vi.hoisted(() => ({
  track: vi.fn((event: string) => {
    state.calls.push(`track:${event}`);
  }),
  trackOncePerPageview: vi.fn(),
}));
const request = vi.hoisted(() => ({
  requestProPreview: vi.fn(async () => {
    state.calls.push("request");
    return { ok: true as const, endsAt: "2026-12-21T00:00:00.000Z" };
  }),
}));

vi.mock("@repo/analytics", () => analytics);
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
  usePathname: () => "/dashboard/acme",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@repo/design-system", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@repo/design-system")>()),
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }),
}));
vi.mock("@/lib/pro-preview-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/pro-preview-client")>()),
  ...request,
}));
vi.mock("@/components/billing/checkout-buttons", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@/components/billing/checkout-buttons")
  >()),
  useGateCheckout: () => state.gate,
}));
vi.mock("@/lib/hooks/use-subscription", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/hooks/use-subscription")>()),
  useSubscription: () => ({
    subscriptionStatus: { proPreview: state.proPreview },
  }),
}));
vi.mock("@/actions/qr-codes", () => ({
  createQrCode: vi.fn(),
  updateQrCode: vi.fn(),
}));
vi.mock("@/actions/qr-themes", () => ({ getThemes: vi.fn() }));

const { CodeLiveCard } = await import(
  "@/app/(app)/dashboard/_components/home/code-live-card"
);
const { PlanLimitsProvider } = await import(
  "@/components/limits/plan-limits-provider"
);
const { ProPreviewButton } = await import(
  "@/components/billing/pro-preview-button"
);
const { PlaygroundLimitCard } = await import(
  "@/components/editor/dynamic-link-toggle"
);

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const OFFER = `Try Pro free for ${PRO_PREVIEW_DAYS} days`;
const NOTE = en.nav.proPreview.note;

let container: HTMLDivElement;
let root: Root;

async function render(node: ReactNode) {
  await act(async () => {
    root.render(
      <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
        <QueryClientProvider client={new QueryClient()}>
          {node}
        </QueryClientProvider>
      </NextIntlClientProvider>,
    );
  });
}

const buttons = () =>
  [...container.querySelectorAll("button, a")].map(
    (el) => el.textContent?.trim() ?? "",
  );
const offerButton = () =>
  [...container.querySelectorAll("button")].find((button) =>
    button.textContent?.includes(OFFER),
  ) ?? null;

beforeEach(() => {
  state.calls.length = 0;
  state.gate = {
    buttons: true,
    waiting: false,
    askOwner: false,
    canLift: true,
  };
  state.proPreview = { eligible: true, endsAt: null };
  analytics.track.mockClear();
  analytics.trackOncePerPageview.mockClear();
  request.requestProPreview.mockClear();
  window.localStorage.clear();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("the preview button's events", () => {
  it("records the offer when it renders, once per page view, by its source", async () => {
    await render(<ProPreviewButton source="plan_usage" />);
    expect(analytics.trackOncePerPageview).toHaveBeenCalledWith(
      "pro_preview_offer_shown",
      { source: "plan_usage" },
    );
    // Through trackOncePerPageview, never track() itself: that is what
    // keeps it to once per page view (tests/lib/analytics.test.ts).
    expect(
      analytics.track.mock.calls.filter(
        ([event]) => event === "pro_preview_offer_shown",
      ),
    ).toEqual([]);
  });

  it("records the press before the request", async () => {
    await render(<ProPreviewButton source="get_pro_dialog" />);
    await act(async () => offerButton()?.click());
    expect(analytics.track).toHaveBeenCalledWith("pro_preview_clicked", {
      source: "get_pro_dialog",
    });
    expect(request.requestProPreview).toHaveBeenCalledWith("get_pro_dialog");
    expect(state.calls.slice(0, 2)).toEqual([
      "track:pro_preview_clicked",
      "request",
    ]);
  });

  it("says no card first, then, quieter, how it ends", async () => {
    await render(<ProPreviewButton source="limit_dialog" />);
    const lines = [...container.querySelectorAll("p")];
    expect(lines.map((line) => line.textContent)).toEqual([
      NOTE,
      expect.stringContaining("choose which to keep"),
    ]);
    expect(lines[1]?.textContent).toContain(
      "AI art and AI chat stay at Free's allowance",
    );
    expect(lines[1]?.classList.contains("text-muted-foreground/80")).toBe(true);
  });
});

describe('Home\'s "Your code is live" card', () => {
  const card = (limits: Partial<ShellLimits>) =>
    render(
      <PlanLimitsProvider
        value={{
          plan: "free",
          canUpgrade: true,
          checkoutOpen: { pro: true, business: true },
          caps: {},
          isTeam: false,
          usageHref: "/dashboard/acme/settings/usage",
          proPreview: { eligible: true, endsAt: null },
          ...limits,
        }}
      >
        <CodeLiveCard
          card={{
            features: ["customDomain", "customSlug"],
            freeHistoryYears: 1,
            month: "$5",
            year: "$48",
          }}
          organizationId="org_acme"
        />
      </PlanLimitsProvider>,
    );

  it("offers the preview beside See Pro, with the note under the row", async () => {
    await card({});
    // Hide sits at the top right, so the row is See Pro and the offer only
    // (one line on a 390 px phone).
    expect(buttons()).toEqual(["Hide", "See Pro", OFFER]);
    expect(
      [...(offerButton()?.closest(".flex-wrap")?.children ?? [])].map(
        (el) => el.textContent?.trim(),
      ),
    ).toEqual(["See Pro", OFFER]);
    expect(container.textContent).toContain(NOTE);
    expect(container.textContent).toContain("choose which to keep");
    expect(analytics.trackOncePerPageview).toHaveBeenCalledWith(
      "pro_preview_offer_shown",
      { source: "home_card" },
    );
    await act(async () => offerButton()?.click());
    expect(request.requestProPreview).toHaveBeenCalledWith("home_card");
  });

  it("leaves it out for someone not eligible, or who can't change the plan", async () => {
    for (const limits of [
      { proPreview: { eligible: false, endsAt: null } },
      { proPreview: undefined },
      { canUpgrade: false },
    ]) {
      await card(limits);
      expect(buttons()).toEqual(["Hide", "See Pro"]);
      expect(container.textContent).not.toContain(NOTE);
    }
    expect(analytics.trackOncePerPageview).not.toHaveBeenCalled();
  });

  it("shows no offer while the card is hidden in this browser", async () => {
    window.localStorage.setItem("qrdx:code-live-card-hidden:org_acme", "1");
    await card({});
    expect(container.textContent).toBe("");
    expect(analytics.trackOncePerPageview).not.toHaveBeenCalled();
  });
});

describe("the playground's dynamic-code limit card", () => {
  const MESSAGE = "Your plan includes 10 active dynamic QR codes.";
  const limitCard = (onPreviewStarted = () => {}) =>
    render(
      <PlaygroundLimitCard
        message={MESSAGE}
        onPreviewStarted={onPreviewStarted}
        onUpgrade={() => {}}
      />,
    );

  it("offers the preview itself, under the buttons, as inline_limit", async () => {
    const started = vi.fn();
    await limitCard(started);
    expect(buttons()).toEqual(["Upgrade to Pro", "Manage codes", OFFER]);
    expect(analytics.trackOncePerPageview).toHaveBeenCalledWith(
      "pro_preview_offer_shown",
      { source: "inline_limit" },
    );
    await act(async () => offerButton()?.click());
    expect(request.requestProPreview).toHaveBeenCalledWith("inline_limit");
    // The limit no longer applies: the toggle clears its message.
    expect(started).toHaveBeenCalledTimes(1);
  });

  it("follows the Get Pro dialog's rule", async () => {
    for (const [name, setup] of [
      [
        "not eligible",
        () => (state.proPreview = { eligible: false, endsAt: null }),
      ],
      ["not read yet", () => (state.proPreview = undefined)],
      [
        "someone else's workspace",
        () => (state.gate = { ...state.gate, canLift: false }),
      ],
      [
        "no checkout here",
        () => (state.gate = { ...state.gate, buttons: false }),
      ],
    ] as const) {
      state.proPreview = { eligible: true, endsAt: null };
      state.gate = {
        buttons: true,
        waiting: false,
        askOwner: false,
        canLift: true,
      };
      setup();
      await limitCard();
      expect(buttons(), name).toEqual(["Upgrade to Pro", "Manage codes"]);
    }
    expect(analytics.trackOncePerPageview).not.toHaveBeenCalled();
  });
});
