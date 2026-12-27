// @vitest-environment jsdom
// Plan & usage on Free: Pro's checkout opens from the plan card, recorded as
// "plan_usage", with the plans' link where checkout can't open.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";

const checkout = vi.hoisted(() => ({
  open: true,
  props: null as Record<string, unknown> | null,
}));
vi.mock("@/components/billing/checkout-buttons", () => ({
  CheckoutButtons: (props: { fallback?: ReactNode }) => {
    checkout.props = props;
    return checkout.open ? (
      <button type="button">Checkout</button>
    ) : (
      props.fallback
    );
  },
}));
vi.mock("@/components/billing/pro-preview-button", () => ({
  ProPreviewButton: () => null,
}));
vi.mock("@/components/i18n/locale-link", () => ({
  LocaleLink: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
const { PlanCheckout } = await import(
  "@/app/(app)/settings/usage/_components/plan-actions"
);

const HREF = "/pricing?from=plan_usage";
const html = () =>
  renderToStaticMarkup(<PlanCheckout href={HREF} label="Upgrade to Pro" />);

beforeEach(() => {
  checkout.open = true;
  checkout.props = null;
});

test("sells Pro from the card, recorded as plan_usage", () => {
  expect(html()).toContain("Checkout");
  expect(html()).not.toContain(HREF);
  expect(checkout.props).toMatchObject({ plan: "pro", surface: "plan_usage" });
});

test("links to the plans where checkout can't open", () => {
  checkout.open = false;
  expect(html()).toContain(`href="${HREF}"`);
  expect(html()).toContain("Upgrade to Pro");
});

test("the page shows it once: the footer drops its own upgrade link", () => {
  const page = readFileSync(
    join(
      process.cwd(),
      "app/(app)/dashboard/[workspace]/settings/usage/page.tsx",
    ),
    "utf8",
  );
  expect(page).toContain("{checkoutHere && upgradeLink && <PlanCheckout");
  expect(page).toContain("upgradeLink && !checkoutHere");
});
