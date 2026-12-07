// Where "Try Pro free for 14 days" shows (lib/pro-preview.ts): only to
// someone who may start a Pro preview, at a gate their plan lifts, where Pro
// is what lifts it, and never for AI allowances (a preview leaves those at
// Free's). Covers the rule (components/billing/pro-preview-offer.ts), the
// limit card, the AI art card's words during a preview, and the preview's
// email. Rendered on the server with the real English catalog; nothing is
// fetched.
import { render } from "@react-email/render";
import { PRO_PREVIEW_DAYS } from "@repo/config";
import { ProPreviewEndingEmail } from "@repo/email/templates/pro-preview-ending";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import en from "@/messages/en.json";
import { renderIntl } from "../support/intl";
import { EN_METERS } from "../support/meter-intl";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
  usePathname: () => "/dashboard/acme/codes",
  useSearchParams: () => new URLSearchParams(),
}));

const { offersProPreview } = await import(
  "@/components/billing/pro-preview-offer"
);
const { LimitCard } = await import("@/components/limits/limit-card");
const { PlanLimitsProvider } = await import(
  "@/components/limits/plan-limits-provider"
);
const { limitCopy } = await import(
  "@/app/(app)/settings/usage/_lib/limit-copy"
);
const { resolveMeterCaps } = await import(
  "@/app/(app)/settings/usage/_lib/meters"
);
const { ENGLISH_EMAIL } = await import("@/lib/i18n/email");
const { AI_ART_PER_MONTH } = await import("@/lib/plan-allowances");

const OFFER = `Try Pro free for ${PRO_PREVIEW_DAYS} days`;
const eligible = { eligible: true, endsAt: null };
const used = { eligible: false, endsAt: null };

describe("offersProPreview", () => {
  it("offers it to someone eligible whose plan lifts a Pro gate", () => {
    expect(
      offersProPreview({ preview: eligible, canLift: true, plan: "pro" }),
    ).toBe(true);
  });

  it.each([
    ["not eligible (had one, or a subscription)", used, true, "pro", false],
    ["unknown (signed out, or not read)", undefined, true, "pro", false],
    ["someone else's workspace", eligible, false, "pro", false],
    ["a Business gate", eligible, true, "business", false],
    ["no plan lifts it", eligible, true, null, false],
    ["an AI allowance", eligible, true, "pro", true],
  ] as const)("not for %s", (_name, preview, canLift, plan, ai) => {
    expect(offersProPreview({ preview, canLift, plan, ai })).toBe(false);
  });
});

describe("the limit card", () => {
  const meter = (id: "dynamicCodes" | "aiArt") => ({
    id,
    label: id === "aiArt" ? "AI art images this month" : "Dynamic QR codes",
    used: 10,
    limit: 10,
    unit: "count" as const,
  });
  const copy = (plan: "pro" | "business") => ({
    level: "full" as const,
    value: "10 of 10",
    status: "Limit reached",
    statusSentence: "Limit reached.",
    reason: "Free includes 10 active dynamic codes.",
    upgrade: {
      href: "/pricing",
      plan,
    },
    blocked: true,
  });
  const card = ({
    proPreview,
    canUpgrade = true,
    id = "dynamicCodes",
    plan = "pro",
  }: {
    proPreview?: { eligible: boolean; endsAt: string | null };
    canUpgrade?: boolean;
    id?: "dynamicCodes" | "aiArt";
    plan?: "pro" | "business";
  }) =>
    renderIntl(
      <QueryClientProvider client={new QueryClient()}>
        <PlanLimitsProvider
          value={{
            plan: "free",
            canUpgrade,
            checkoutOpen: { pro: true, business: true },
            caps: {},
            isTeam: false,
            usageHref: "/dashboard/acme/settings/usage",
            proPreview,
          }}
        >
          <LimitCard
            copy={copy(plan)}
            meter={meter(id)}
            source="limit_dialog"
            surface="limit_dialog"
          />
        </PlanLimitsProvider>
      </QueryClientProvider>,
    );

  it("offers the preview under the upgrade, with what it does and doesn't do", () => {
    const html = card({ proPreview: eligible });
    expect(html).toContain("Upgrade to Pro");
    expect(html).toContain(OFFER);
    expect(html.indexOf("Upgrade to Pro")).toBeLessThan(html.indexOf(OFFER));
    expect(html).toContain("No card needed");
    expect(html).toContain("AI art and AI chat stay at Free&#x27;s allowance");
  });

  it("leaves it out for anyone not eligible, or when nobody said", () => {
    expect(card({ proPreview: used })).not.toContain(OFFER);
    expect(card({})).not.toContain(OFFER);
  });

  it("leaves it out in a workspace their plan doesn't lift", () => {
    expect(card({ proPreview: eligible, canUpgrade: false })).not.toContain(
      OFFER,
    );
  });

  it("leaves it out for AI art and for limits only Business lifts", () => {
    expect(card({ proPreview: eligible, id: "aiArt" })).not.toContain(OFFER);
    expect(card({ proPreview: eligible, plan: "business" })).not.toContain(
      OFFER,
    );
  });
});

describe("AI art during a Pro preview", () => {
  it("the card names Free's allowance and offers Pro's, not a preview", async () => {
    const { PLAN_LIMITS } =
      await vi.importActual<typeof import("@/lib/plans")>("@/lib/plans");
    // The workspace is on Pro through the preview; AI art's cap is Free's
    // (plan-usage.ts meterCapsFor gives it the paid plan's).
    const cap = {
      ...resolveMeterCaps(PLAN_LIMITS, "free", { isTeam: false }).aiArt,
      plan: "free" as const,
    } as const;
    const words = limitCopy(
      {
        id: "aiArt",
        label: "AI art images this month",
        used: AI_ART_PER_MONTH.free,
        limit: AI_ART_PER_MONTH.free,
        unit: "count",
      },
      {
        plan: "pro",
        canUpgrade: true,
        checkoutOpen: { pro: true, business: true },
        cap: cap as never,
      },
      EN_METERS,
    );
    expect(words?.reason).toContain(
      `Free includes ${AI_ART_PER_MONTH.free} AI art images a month.`,
    );
    expect(words?.reason).toContain(
      `upgrade to Pro for ${AI_ART_PER_MONTH.pro} images a month`.replace(
        /^u/,
        "U",
      ),
    );
    expect(words?.upgrade?.plan).toBe("pro");
    expect(words?.value).toBe(
      `${AI_ART_PER_MONTH.free} of ${AI_ART_PER_MONTH.free}`,
    );
  });
});

describe("the email before it ends", () => {
  it("gives the date, says nothing is charged or stops, and links to prices", async () => {
    const html = await render(
      createElement(ProPreviewEndingEmail, {
        ...ProPreviewEndingEmail.PreviewProps,
        intl: ENGLISH_EMAIL,
      }),
    );
    expect(html).toContain("Your QRdx Pro preview ends on December 20, 2026");
    expect(html).toContain("Nothing is charged.");
    expect(html).toContain("your dynamic codes keep redirecting");
    // The sample ends after the freeze's effective date, so the preview
    // app shows the sentence about codes over the limit too.
    expect(html).toContain("the rest keep redirecting but are frozen");
    expect(html).toContain(
      'href="https://qrdx.dev/pricing?interval=month&amp;from=pro_preview_email"',
    );
    expect(html).toContain("Unsubscribe");
  });
});

describe("the copy", () => {
  const strings = (value: unknown): string[] =>
    typeof value === "string"
      ? [value]
      : Object.values(value as Record<string, unknown>).flatMap(strings);

  it("is plain: no exclamation marks, and it says AI stays at Free's", () => {
    const copy = [
      en.nav.proPreview,
      en.app.dashboard.settings.usage.page.proPreview,
      en.emails.proPreviewEnding,
    ].flatMap(strings);
    expect(copy.length).toBeGreaterThan(10);
    for (const text of copy) expect(text).not.toContain("!");
    // Split in two (the short line under the button, then how it ends),
    // every fact kept: no card, nothing charged, the freeze and its date,
    // choosing which codes to keep, AI at Free's allowance.
    expect(en.nav.proPreview.note).toContain("No card needed");
    expect(en.nav.proPreview.note).toContain("nothing is charged");
    expect(en.nav.proPreview.whenItEnds).toContain("{freezeFromDate}");
    expect(en.nav.proPreview.whenItEnds).toContain("frozen");
    expect(en.nav.proPreview.whenItEnds).toContain("choose which to keep");
    expect(en.nav.proPreview.whenItEnds).toContain("stay at Free's allowance");
    expect(
      en.app.dashboard.settings.usage.page.proPreview.whenItEnds,
    ).toContain("stay at Free's allowance");
  });
});
