import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  ProPreviewBanner,
  proPreviewDaysLeft,
} from "@/components/app-shell/pro-preview-banner";
import en from "@/messages/en.json";

const NOW = new Date("2026-12-19T00:00:00.000Z");
const DAY = 24 * 60 * 60 * 1000;

function renderBanner(
  props: Partial<Parameters<typeof ProPreviewBanner>[0]> = {},
) {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <ProPreviewBanner
        canUpgrade={true}
        checkoutOpen={{ pro: true, business: true }}
        endsAt={new Date(NOW.getTime() + 14 * DAY).toISOString()}
        now={NOW}
        paidPlan="free"
        usageHref="/dashboard/acme/settings/usage"
        {...props}
      />
    </NextIntlClientProvider>,
  );
}

describe("proPreviewDaysLeft", () => {
  it("rounds up partial days remaining and clamps expired previews to 0", () => {
    expect(proPreviewDaysLeft(new Date(NOW.getTime() + 14 * DAY), NOW)).toBe(
      14,
    );
    expect(
      proPreviewDaysLeft(new Date(NOW.getTime() + 12 * 3600_000), NOW),
    ).toBe(1);
    expect(proPreviewDaysLeft(NOW, NOW)).toBe(0);
    expect(proPreviewDaysLeft(new Date(NOW.getTime() - DAY), NOW)).toBe(0);
  });
});

describe("ProPreviewBanner", () => {
  it("shows days remaining, end date, no-card copy, and upgrade link while active", () => {
    const html = renderBanner();
    expect(html).toContain("Pro trial: 14 days left");
    expect(html).toContain("January 2, 2027");
    expect(html).toContain("No card was needed");
    expect(html).toContain("Upgrade to Pro");
    expect(html).toContain("/dashboard/acme/settings/usage");
  });

  it("shows last-day copy when 1 day or less remains", () => {
    const html = renderBanner({
      endsAt: new Date(NOW.getTime() + 6 * 3600_000).toISOString(),
    });
    expect(html).toContain("Pro trial: ends today");
  });

  it("hides when expired, already on a paid plan, cannot upgrade, or Pro checkout is closed", () => {
    expect(
      renderBanner({ endsAt: new Date(NOW.getTime() - DAY).toISOString() }),
    ).toBe("");
    expect(renderBanner({ endsAt: null })).toBe("");
    expect(renderBanner({ paidPlan: "pro" })).toBe("");
    expect(renderBanner({ canUpgrade: false })).toBe("");
    expect(renderBanner({ checkoutOpen: { pro: false, business: true } })).toBe(
      "",
    );
  });
});
