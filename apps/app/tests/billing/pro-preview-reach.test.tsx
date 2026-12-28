// @vitest-environment jsdom
// Pro where Free users already are. Home's "Your code is live" card
// (home_card) opens checkout and offers no preview: the server only starts
// one at the code limit. The playground's dynamic-code limit card
// (inline_limit) leads with checkout and offers "Try Pro free" under it, by
// the same rule as the other places (components/billing/pro-preview-offer.ts). What the button
// does depends on where it is. Everywhere but the wall (since 13 Dec 2026):
// Pro's free trial through Polar's checkout, by the call the upgrade
// buttons make (startCheckout, POST /api/subscription/checkout with
// trial: true), never POST /api/pro-preview. At the wall, the playground's
// limit card among it (since 17 Dec 2026): the free, no-card Pro preview,
// by POST /api/pro-preview, never a checkout. What it records:
// pro_preview_offer_shown when it renders, once per page view
// (trackOncePerPageview), and pro_preview_clicked on press, before the
// request, each with which offer it was; and its note, which states every
// term of what it starts. Rendered with the English catalog; analytics,
// checkout, the preview route and the subscription read are fakes.
import { PRO_PREVIEW_DAYS, PRO_TRIAL_REMINDER_DAYS } from "@repo/config";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ShellLimits } from "@/components/limits/plan-limits-provider";
import en from "@/messages/en.json";

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_QRDX_PRO_MONTHLY_PRODUCT_ID = "prod_pro_month";
  process.env.NEXT_PUBLIC_QRDX_PRO_YEARLY_PRODUCT_ID = "prod_pro_year";
});
const state = vi.hoisted(() => ({
  calls: [] as string[],
  gate: { buttons: true, waiting: false, askOwner: false, canLift: true },
  proPreview: { eligible: true, endsAt: null } as
    | { eligible: boolean; endsAt: string | null }
    | undefined,
  currency: "USD" as "USD" | "INR" | "EUR" | undefined,
  answer: { url: "https://polar.example/checkout/chk_1" } as
    | { url: string }
    | { error: string; reason?: string },
  /** Where the button sent the browser (jsdom can't navigate) */
  visited: [] as string[],
  /** Every fetch the page made */
  fetched: [] as string[],
  /** What POST /api/pro-preview answers, and what it was sent */
  previewAnswer: { status: 201, body: {} as Record<string, unknown> },
  previewBodies: [] as unknown[],
}));
const analytics = vi.hoisted(() => ({
  track: vi.fn((event: string) => {
    state.calls.push(`track:${event}`);
  }),
  trackOncePerPageview: vi.fn(),
  trackAdsConversion: vi.fn((name: string) => {
    state.calls.push(`ads:${name}`);
  }),
}));
const request = vi.hoisted(() => ({
  startCheckout: vi.fn(async (_input: Record<string, unknown>) => {
    state.calls.push("request");
    return state.answer;
  }),
}));
const toasts = vi.hoisted(() => ({
  error: [] as string[],
  success: [] as string[],
}));

vi.mock("@repo/analytics", () => analytics);
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
  usePathname: () => "/dashboard/acme",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@repo/design-system", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@repo/design-system")>()),
  toast: Object.assign(vi.fn(), {
    success: vi.fn((message: string) => {
      toasts.success.push(message);
    }),
    error: vi.fn((message: string) => {
      toasts.error.push(message);
    }),
  }),
}));
vi.mock("@/lib/widget-routes/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/widget-routes/client")>()),
  ...request,
}));
vi.mock("@repo/auth/client", () => ({
  authClient: {
    useSession: () => ({ data: { user: { id: "u_ana" } }, isPending: false }),
  },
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
    subscriptionStatus: {
      plan: "free",
      proPreview: state.proPreview,
      currency: state.currency,
    },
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
const { AvailabilityProvider } = await import(
  "@/components/availability-provider"
);
const { PlaygroundLimitCard } = await import(
  "@/components/editor/dynamic-link-toggle"
);
const { WallOffer } = await import("@/components/billing/wall-preview");
const { BuilderFormBanner } = await import(
  "@/components/code-builder/form-banner"
);

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const OFFER = `Try Pro free for ${PRO_PREVIEW_DAYS} days`;
const NOTE = `A card is needed. After the trial, Pro is $7 a month unless you cancel in Manage billing before it ends, and you get a reminder email ${PRO_TRIAL_REMINDER_DAYS} days before.`;
const PREVIEW_NOTE = "No card needed, and nothing is charged when it ends.";
const realLocation = window.location;
const realFetch = globalThis.fetch;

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
/** The monthly and yearly checkout buttons, whatever they cost today. */
const checkoutButtons = () =>
  [...container.querySelectorAll("button")].filter((button) =>
    button.textContent?.startsWith("Pro · "),
  );
/** Every other button and link. */
const otherButtons = () =>
  buttons().filter((text) => !text.startsWith("Pro · "));

/** Pressed, the monthly button asked for a paid checkout, without a trial. */
async function expectPaidCheckout(surface: string) {
  expect(checkoutButtons()).toHaveLength(2);
  await act(async () => checkoutButtons()[0]?.click());
  expect(request.startCheckout).toHaveBeenCalledWith({
    plan: "pro",
    interval: "month",
    surface,
  });
  expect(state.visited).toEqual(["https://polar.example/checkout/chk_1"]);
  expect(state.fetched).toEqual([]);
}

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
  state.currency = "USD";
  state.answer = { url: "https://polar.example/checkout/chk_1" };
  state.visited = [];
  state.fetched = [];
  toasts.error = [];
  toasts.success = [];
  state.previewAnswer = {
    status: 201,
    body: { ok: true, endsAt: "2026-12-31T10:00:00.000Z" },
  };
  state.previewBodies = [];
  analytics.track.mockClear();
  analytics.trackOncePerPageview.mockClear();
  request.startCheckout.mockClear();
  Object.defineProperty(window, "location", {
    configurable: true,
    value: {
      ...realLocation,
      assign: (url: string) => {
        state.visited.push(url);
      },
    },
  });
  // Only the no-card preview may reach POST /api/pro-preview; nothing on
  // the page reaches anything else.
  globalThis.fetch = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      state.fetched.push(String(input));
      if (String(input) === "/api/pro-preview") {
        state.calls.push("preview-request");
        state.previewBodies.push(JSON.parse(String(init?.body)));
        return new Response(JSON.stringify(state.previewAnswer.body), {
          status: state.previewAnswer.status,
        });
      }
      return new Response("{}", { status: 503 });
    },
  ) as typeof fetch;
  window.localStorage.clear();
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
  globalThis.fetch = realFetch;
});

/** Pressed, it asked checkout for Pro's trial from `source`, and went to Polar. */
function expectTrialCheckout(source: string, interval = "month") {
  expect(request.startCheckout).toHaveBeenCalledWith({
    plan: "pro",
    interval,
    surface: source,
    trial: true,
  });
  expect(state.visited).toEqual(["https://polar.example/checkout/chk_1"]);
  expect(state.fetched.filter((url) => url.includes("pro-preview"))).toEqual(
    [],
  );
}

/** Pressed, it asked POST /api/pro-preview from `source`, and no checkout. */
function expectPreviewStarted(source: string) {
  expect(state.fetched).toEqual(["/api/pro-preview"]);
  expect(state.previewBodies).toEqual([{ source }]);
  expect(request.startCheckout).not.toHaveBeenCalled();
  expect(state.visited).toEqual([]);
}

describe("the preview button's events", () => {
  it("records the offer when it renders, once per page view, by its source", async () => {
    await render(<ProPreviewButton offer="trial" source="plan_usage" />);
    expect(analytics.trackOncePerPageview).toHaveBeenCalledWith(
      "pro_preview_offer_shown",
      { source: "plan_usage", offer: "trial" },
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
    await render(<ProPreviewButton offer="trial" source="get_pro_dialog" />);
    await act(async () => offerButton()?.click());
    expect(analytics.track).toHaveBeenCalledWith("pro_preview_clicked", {
      source: "get_pro_dialog",
      offer: "trial",
    });
    expectTrialCheckout("get_pro_dialog");
    expect(state.calls.slice(0, 3)).toEqual([
      "track:pro_preview_clicked",
      "request",
      // Google Ads' "checkout started", before the browser leaves for checkout.
      "ads:checkout",
    ]);
  });

  it("passes the surface's billing period", async () => {
    await render(
      <ProPreviewButton interval="year" offer="trial" source="site_pricing" />,
    );
    // The note prices the year, too.
    expect(container.textContent).toContain("Pro is $69 a year unless");
    await act(async () => offerButton()?.click());
    expectTrialCheckout("site_pricing", "year");
  });

  it("states every term: the card, the price, cancelling, the reminder; then AI and what cancelling means", async () => {
    await render(<ProPreviewButton offer="trial" source="limit_dialog" />);
    const lines = [...container.querySelectorAll("p")];
    expect(lines.map((line) => line.textContent)).toEqual([
      NOTE,
      expect.stringContaining("choose which to keep"),
    ]);
    const [first, second] = lines.map((line) => line.textContent ?? "");
    expect(first).toContain("A card is needed");
    expect(first).toContain("$7 a month");
    expect(first).toContain("cancel in Manage billing before it ends");
    expect(first).toContain(
      `reminder email ${PRO_TRIAL_REMINDER_DAYS} days before`,
    );
    expect(second).toContain("AI art and AI chat stay at Free's allowance");
    // Generate has no allowance until the first payment
    // (lib/scenes/allowance.ts).
    expect(second).toContain(
      "AI art and AI chat stay at Free's allowance during the trial, and generated 3D scenes start with your first payment.",
    );
    expect(second).toContain("If you cancel, you move to Free");
    expect(second).toContain("codes keep redirecting");
    expect(second).not.toMatch(/from \d+ December/);
    expect(`${first} ${second}`).not.toMatch(/no card|nothing is charged/i);
    expect(lines[1]?.classList.contains("text-muted-foreground/80")).toBe(true);
  });

  it("names generated 3D scenes only where Generate is offered", async () => {
    for (const offer of ["trial", "preview"] as const) {
      await render(
        <AvailabilityProvider
          value={{
            unavailable: ["sceneGenerate"],
            hiddenPaths: [],
            hiddenIntegrations: [],
          }}
        >
          <ProPreviewButton offer={offer} source="limit_dialog" />
        </AvailabilityProvider>,
      );
      expect(container.textContent).toContain(
        `AI art and AI chat stay at Free's allowance during the ${offer}.`,
      );
      expect(container.textContent).not.toMatch(/3D scene/);
    }
  });

  it("prices it in the currency checkout charges, as the upgrade buttons do", async () => {
    state.currency = "INR";
    await render(<ProPreviewButton offer="trial" source="limit_dialog" />);
    expect(container.textContent).toContain("Pro is ₹299 a month unless");
    // Not known yet: the same terms, without a number.
    state.currency = undefined;
    await render(<ProPreviewButton offer="trial" source="limit_dialog" />);
    expect(container.textContent).toContain(
      "After the trial, Pro's price is charged unless you cancel",
    );
  });

  it("an account that had a trial, a preview or a subscription is told so, and goes nowhere", async () => {
    state.answer = { error: "…", reason: "trial_used" };
    await render(<ProPreviewButton offer="trial" source="plan_usage" />);
    await act(async () => offerButton()?.click());
    expect(toasts.error).toEqual([en.nav.proPreview.errors.alreadyUsed]);
    expect(state.visited).toEqual([]);
  });

  it("signed out meanwhile: asks to sign in, never opens a paid checkout", async () => {
    state.answer = { error: "Sign in to upgrade.", reason: "sign_in" };
    await render(<ProPreviewButton offer="trial" source="plan_usage" />);
    await act(async () => offerButton()?.click());
    expect(toasts.error).toEqual([en.nav.proPreview.errors.signIn]);
    expect(state.visited).toEqual([]);
    expect(request.startCheckout).toHaveBeenCalledTimes(1);
  });
});

describe("the button at the wall (the no-card preview)", () => {
  it("says no card and how it ends, never the trial's terms", async () => {
    await render(<ProPreviewButton offer="preview" source="limit_dialog" />);
    expect(container.textContent).toContain(PREVIEW_NOTE);
    expect(container.textContent).toContain(
      "codes over Free's limit are frozen until you upgrade or choose which to keep",
    );
    expect(container.textContent).toContain(
      "AI art and AI chat stay at Free's allowance during the preview, and generated 3D scenes come with your first payment.",
    );
    expect(container.textContent).not.toContain("A card is needed");
    expect(container.textContent).toContain("$7");
    expect(container.textContent).toContain("$69");
    expect(analytics.trackOncePerPageview).toHaveBeenCalledWith(
      "pro_preview_offer_shown",
      { source: "limit_dialog", offer: "preview" },
    );
  });

  it("pressed: asks POST /api/pro-preview, never checkout, and says until when", async () => {
    const started = vi.fn();
    await render(
      <ProPreviewButton
        offer="preview"
        onStarted={started}
        source="limit_dialog"
      />,
    );
    await act(async () => offerButton()?.click());
    expect(analytics.track).toHaveBeenCalledWith("pro_preview_clicked", {
      source: "limit_dialog",
      offer: "preview",
    });
    expect(state.calls.slice(0, 2)).toEqual([
      "track:pro_preview_clicked",
      "preview-request",
    ]);
    expectPreviewStarted("limit_dialog");
    expect(toasts.success).toEqual([
      "Your Pro preview is on until December 31, 2026.",
    ]);
    expect(started).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["NOT_AT_LIMIT", 409, en.nav.proPreview.preview.errors.notAtLimit],
    ["ALREADY_USED", 409, en.nav.proPreview.preview.errors.alreadyUsed],
    ["NOT_ELIGIBLE", 409, en.nav.proPreview.preview.errors.notEligible],
    ["SIGN_IN", 401, en.nav.proPreview.preview.errors.signIn],
    ["RATE_LIMITED", 429, en.nav.proPreview.preview.errors.rateLimited],
    ["UNAVAILABLE", 503, en.nav.proPreview.preview.errors.unavailable],
  ] as const)(
    "the server refuses (%s): says so, starts nothing",
    async (code, status, words) => {
      state.previewAnswer = {
        status,
        body: { ok: false, code, error: "The server's English." },
      };
      const started = vi.fn();
      await render(
        <ProPreviewButton
          offer="preview"
          onStarted={started}
          source="limit_dialog"
        />,
      );
      await act(async () => offerButton()?.click());
      expect(toasts.error).toEqual([words]);
      expect(toasts.success).toEqual([]);
      expect(started).not.toHaveBeenCalled();
      expect(request.startCheckout).not.toHaveBeenCalled();
      expect(state.visited).toEqual([]);
    },
  );

  it("an answer that isn't one (a proxy's page): didn't start", async () => {
    state.previewAnswer = { status: 502, body: {} };
    await render(<ProPreviewButton offer="preview" source="limit_dialog" />);
    await act(async () => offerButton()?.click());
    expect(toasts.error).toEqual([en.nav.proPreview.preview.errors.failed]);
    expect(toasts.success).toEqual([]);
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
            freeHistoryMonths: 6,
            month: "$7",
            year: "$69",
          }}
          organizationId="org_acme"
        />
      </PlanLimitsProvider>,
    );

  it("opens checkout, and offers no preview", async () => {
    await card({});
    expect(otherButtons()).toEqual(["Hide"]);
    expect(container.textContent).not.toMatch(/no card|try pro free/i);
    expect(analytics.trackOncePerPageview).not.toHaveBeenCalled();
    await expectPaidCheckout("home_card");
  });

  it("links to the plans for someone who can't change this one", async () => {
    await card({ canUpgrade: false });
    expect(buttons()).toEqual(["Hide", "See Pro"]);
    expect(container.querySelector("a")?.getAttribute("href")).toBe(
      "/pricing?from=home_card",
    );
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

  it("leads with checkout, as inline_limit", async () => {
    await limitCard();
    expect(buttons()[0]).toMatch(/^Pro · /);
    await expectPaidCheckout("inline_limit");
  });

  it("offers the no-card preview itself, under the buttons, as inline_limit", async () => {
    const started = vi.fn();
    await limitCard(started);
    expect(checkoutButtons()).toHaveLength(2);
    expect(otherButtons()).toEqual(["Manage codes", OFFER]);
    expect(container.textContent).toContain(PREVIEW_NOTE);
    expect(container.textContent).not.toContain("A card is needed");
    expect(analytics.trackOncePerPageview).toHaveBeenCalledWith(
      "pro_preview_offer_shown",
      { source: "inline_limit", offer: "preview" },
    );
    await act(async () => offerButton()?.click());
    expectPreviewStarted("inline_limit");
    // The limit no longer applies: the toggle clears its message.
    expect(started).toHaveBeenCalledTimes(1);
  });

  it("no preview for someone not eligible, or whose plan isn't read yet", async () => {
    for (const preview of [{ eligible: false, endsAt: null }, undefined]) {
      state.proPreview = preview;
      await limitCard();
      expect(checkoutButtons()).toHaveLength(2);
      expect(otherButtons()).toEqual(["Manage codes"]);
    }
    expect(analytics.trackOncePerPageview).not.toHaveBeenCalled();
  });

  it("waits while the right to buy is confirmed", async () => {
    state.gate = { ...state.gate, waiting: true, canLift: false };
    await limitCard();
    expect(checkoutButtons().every((button) => button.disabled)).toBe(true);
    expect(otherButtons()).toEqual(["Manage codes"]);
  });

  it("opens the dialog where checkout can't open from here", async () => {
    // Someone else's workspace, or a deployment that sells no plans.
    state.gate = { ...state.gate, buttons: false, canLift: false };
    await limitCard();
    expect(buttons()).toEqual(["Upgrade to Pro", "Manage codes"]);
  });
});

describe("the code builder's banner when the code cap stops a save", () => {
  const LIMIT = {
    code: "LIMIT_REACHED",
    message: "Your plan includes 10 active dynamic QR codes.",
  };
  const banner = ({
    error = LIMIT,
    unlimitedCodesPlan = "pro" as "pro" | "business" | null,
    onStarted = () => {},
  } = {}) =>
    render(
      <BuilderFormBanner
        error={error}
        onUpgrade={() => {}}
        unlimitedCodesPlan={unlimitedCodesPlan}
        wallOffer={(upgrade) => (
          <WallOffer onStarted={onStarted} upgrade={upgrade} />
        )}
      />,
    );

  it("opens checkout from the banner", async () => {
    await banner();
    await expectPaidCheckout("inline_limit");
  });

  it("offers the no-card preview under checkout, and clears on start", async () => {
    const started = vi.fn();
    await banner({ onStarted: started });
    expect(checkoutButtons()).toHaveLength(2);
    expect(otherButtons()).toEqual([OFFER]);
    expect(buttons().at(-1)).toBe(OFFER);
    expect(container.textContent).toContain(PREVIEW_NOTE);
    expect(analytics.trackOncePerPageview).toHaveBeenCalledWith(
      "pro_preview_offer_shown",
      { source: "inline_limit", offer: "preview" },
    );
    await act(async () => offerButton()?.click());
    expectPreviewStarted("inline_limit");
    expect(started).toHaveBeenCalledTimes(1);
  });

  it("not for another error, a plan gate, or a cap only Business lifts", async () => {
    await banner({ error: { code: "PLAN_REQUIRED", message: "Needs Pro." } });
    expect(buttons()).toEqual(["Upgrade"]);
    await banner({ error: { code: "UNKNOWN_ERROR", message: "Try again." } });
    expect(buttons()).toEqual([]);
    await banner({ unlimitedCodesPlan: "business" });
    expect(buttons()).toEqual(["Upgrade to Business"]);
    await banner({ unlimitedCodesPlan: null });
    expect(buttons()).toEqual(["Upgrade"]);
    expect(analytics.trackOncePerPageview).not.toHaveBeenCalled();
  });

  it("no preview for someone who can't have it", async () => {
    state.proPreview = { eligible: false, endsAt: null };
    await banner();
    expect(checkoutButtons()).toHaveLength(2);
    expect(otherButtons()).toEqual([]);
    // Someone else's workspace: the dialog says who can upgrade.
    state.proPreview = { eligible: true, endsAt: null };
    state.gate = { ...state.gate, buttons: false, canLift: false };
    await banner();
    expect(buttons()).toEqual(["Upgrade to Pro"]);
  });
});
