// Where "Try Pro free for 14 days" shows, and which of its two offers it
// is there (components/billing/pro-preview-offer.ts): only to someone who
// may start one (no subscription or Pro preview before, lib/pro-preview.ts),
// at a gate their plan lifts, where Pro is what lifts it, and never for AI
// allowances (a trial or a preview leaves those at Free's). At the wall (a
// dynamic-code limit, reached; owner decision, 17 Dec 2026) it is the free,
// no-card Pro preview; at every other gate, Pro's free trial, a card taken
// through Polar's checkout. Covers the rule, the limit card, the AI art
// card's words during a preview, and the email before a running preview
// ends. Rendered on the server with the real English catalog; nothing is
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

const { isDynamicCodeWall, offersProPreview, proOfferAt } = await import(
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

describe("isDynamicCodeWall", () => {
  it.each([
    ["dynamic codes at the limit", "dynamicCodes", 10, 10, true],
    ["dynamic codes over it", "dynamicCodes", 14, 10, true],
    ["dynamic codes at an invite-raised limit", "dynamicCodes", 15, 15, true],
    [
      "dynamic codes near it (the card only warns)",
      "dynamicCodes",
      9,
      10,
      false,
    ],
    ["unlimited dynamic codes", "dynamicCodes", 40, null, false],
    ["dynamic codes not on the plan", "dynamicCodes", 0, 0, false],
    ["landing pages at their limit", "landingPages", 3, 3, false],
    ["custom domains at their limit", "customDomains", 1, 1, false],
    ["AI art at its limit", "aiArt", 5, 5, false],
  ] as const)("%s", (_name, id, used, limit, expected) => {
    expect(isDynamicCodeWall({ id, used, limit })).toBe(expected);
  });
});

describe("proOfferAt: which Try Pro free", () => {
  const gate = { preview: eligible, canLift: true, plan: "pro" } as const;

  it("at the wall: the no-card preview", () => {
    expect(proOfferAt({ ...gate, wall: true })).toBe("preview");
  });

  it("everywhere else: also the no-card preview", () => {
    expect(proOfferAt({ ...gate, wall: false })).toBe("preview");
  });

  it.each([
    ["not eligible (had one, or a subscription)", { preview: used }],
    ["unknown (signed out, or not read)", { preview: undefined }],
    ["someone else's workspace", { canLift: false }],
    ["a Business gate", { plan: "business" }],
    ["no plan lifts it", { plan: null }],
    ["an AI allowance", { ai: true }],
  ] as const)("neither for %s, at the wall or not", (_name, change) => {
    for (const wall of [true, false]) {
      expect(proOfferAt({ ...gate, ...change, wall })).toBeNull();
    }
  });
});

describe("the limit card", () => {
  type CardMeter = "dynamicCodes" | "landingPages" | "aiArt";
  const LABELS: Record<CardMeter, string> = {
    dynamicCodes: "Dynamic QR codes",
    landingPages: "Landing pages",
    aiArt: "AI art images this month",
  };
  const meter = (id: CardMeter, used = 10) => ({
    id,
    label: LABELS[id],
    used,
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
    used,
  }: {
    proPreview?: { eligible: boolean; endsAt: string | null };
    canUpgrade?: boolean;
    id?: CardMeter;
    plan?: "pro" | "business";
    used?: number;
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
            meter={meter(id, used)}
            source="limit_dialog"
            surface="limit_dialog"
          />
        </PlanLimitsProvider>
      </QueryClientProvider>,
    );

  it("at the dynamic-code limit: the no-card preview under the upgrade, with what it is", () => {
    const html = card({ proPreview: eligible });
    expect(html).toContain("Upgrade to Pro");
    expect(html).toContain(OFFER);
    expect(html.indexOf("Upgrade to Pro")).toBeLessThan(html.indexOf(OFFER));
    // No card, nothing charged; how it ends; AI at Free's allowance.
    expect(html).toContain("No card needed, and nothing is charged");
    expect(html).toContain("When the preview ends you move to Free");
    expect(html).toContain("your codes keep redirecting");
    expect(html).toContain("frozen until you upgrade or choose which to keep");
    expect(html).toContain("AI art and AI chat stay at Free&#x27;s allowance");
    // Never the card trial's terms there.
    expect(html).not.toContain("A card is needed");
    expect(html).not.toContain("Manage billing");
  });

  it("at any other limit Pro lifts: the no-card preview, with its terms", () => {
    const html = card({ proPreview: eligible, id: "landingPages" });
    expect(html).toContain("Upgrade to Pro");
    expect(html).toContain(OFFER);
    expect(html.indexOf("Upgrade to Pro")).toBeLessThan(html.indexOf(OFFER));
    expect(html).toContain("No card needed, and nothing is charged");
    expect(html).toContain("AI art and AI chat stay at Free&#x27;s allowance");
    expect(html).not.toContain("A card is needed");
  });

  it("dynamic codes only near the limit: also the no-card preview", () => {
    const html = card({ proPreview: eligible, used: 9 });
    expect(html).toContain(OFFER);
    expect(html).toContain("No card needed, and nothing is charged");
    expect(html).not.toContain("A card is needed");
  });

  it("leaves it out for anyone not eligible, or when nobody said", () => {
    for (const id of ["dynamicCodes", "landingPages"] as const) {
      expect(card({ proPreview: used, id })).not.toContain(OFFER);
      expect(card({ id })).not.toContain(OFFER);
    }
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
    expect(html).toContain(
      "the rest keep redirecting and recording scans but are frozen",
    );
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
    // Split in two (the terms under the button, then, quieter, AI and
    // cancelling), every fact kept: a card, the price after the trial,
    // cancelling in Manage billing before it ends, the reminder email, AI at
    // Free's allowance, cancelling moves to Free with codes redirecting, the
    // freeze and its date, choosing which codes to keep.
    for (const note of [
      en.nav.proPreview.note,
      en.nav.proPreview.noteNoPrice,
    ]) {
      expect(note).toContain("A card is needed");
      expect(note).toContain("cancel in Manage billing before it ends");
      expect(note).toContain("reminder email {reminderDays, number} days");
      expect(note).not.toMatch(/no card|nothing is charged/i);
    }
    expect(en.nav.proPreview.note).toContain("{price}");
    expect(en.nav.proPreview.whenItEnds).toContain("you move to Free");
    expect(en.nav.proPreview.whenItEnds).toContain("codes keep redirecting");
    expect(en.nav.proPreview.whenItEnds).not.toContain("{freezeFromDate}");
    expect(en.nav.proPreview.whenItEnds).toContain("frozen");
    expect(en.nav.proPreview.whenItEnds).toContain("choose which to keep");
    expect(en.nav.proPreview.whenItEnds).toContain("stay at Free's allowance");
    expect(
      en.app.dashboard.settings.usage.page.proPreview.whenItEnds,
    ).toContain("stay at Free's allowance");
  });

  it("the preview at the wall says what it is and promises nothing else", () => {
    const { note, noteNoPrice, whenItEnds, started, errors } =
      en.nav.proPreview.preview;
    // No card, nothing charged during the preview; the price after it is named.
    expect(note).toContain(
      "No card needed, and nothing is charged when it ends.",
    );
    expect(note).toContain("{month}");
    expect(note).toContain("{year}");
    expect(noteNoPrice).toContain("$12 a month or $96 a year");
    for (const text of [note, whenItEnds, started]) {
      expect(text).not.toMatch(/Manage billing|reminder|trial/i);
    }
    // How it ends: Free again, codes keep redirecting and recording scans,
    // the ones over Free's limit frozen until an upgrade or a choice.
    expect(whenItEnds).toContain("you move to Free");
    expect(whenItEnds).toContain("codes keep redirecting");
    expect(whenItEnds).not.toContain("{freezeFromDate}");
    expect(whenItEnds).toContain("codes over Free's limit are frozen");
    expect(whenItEnds).toContain("until you upgrade or choose which to keep");
    expect(whenItEnds).toContain("keep recording scans");
    expect(whenItEnds).toContain("stay at Free's allowance");
    // The days are the button's, from PRO_PREVIEW_DAYS.
    expect(en.nav.proPreview.start).toContain("{days, number} days");
    expect(errors.notAtLimit).toContain("dynamic QR code limit");
  });
});
