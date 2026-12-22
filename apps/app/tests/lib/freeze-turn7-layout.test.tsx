// @vitest-environment jsdom
// What the second real render showed (freeze-render-2-result.md), pinned
// in the markup since jsdom lays nothing out: on Plan & usage the Free plan
// card keeps its heading and sentence in its head and its two buttons at
// their own width at the right of the footer strip, with the preview's
// note the strip's note at the left (never inside the buttons' row, where
// it stretched everything): the card and the price first, then, quieter,
// how it ends;
// in the codes rows a frozen or paused code's badges stay beside the title
// on wide screens and go under it, with the short link, on phones; and an
// exempt workspace's codes meter says what the keep page says. Rendered
// with the English catalog; nothing is fetched.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createTranslator, NextIntlClientProvider } from "next-intl";
import { act, Suspense } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ListSelectionApi } from "@/app/(app)/dashboard/_components/list-selection";
import type { QrCodeListItem } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import en from "@/messages/en.json";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
  usePathname: () => "/dashboard/acme/settings/usage",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@repo/design-system", () => ({
  toast: { success: () => {}, error: () => {} },
}));
vi.mock(
  "@/lib/i18n/app-locale",
  async () => (await import("../support/intl")).appLocale,
);
vi.mock("@/components/workspace-provider", () => ({
  useCan: () => true,
  useWorkspaceHref: () => (path: string) => `/dashboard/acme${path}`,
}));
vi.mock("@/actions/bulk-codes", () => ({
  setQrCodesFavorite: async () => ({ ok: true }),
}));
vi.mock("@/app/(app)/dashboard/codes/_components/use-organize-action", () => ({
  useOrganizeAction: () => ({ run: () => {}, isPending: false }),
}));
// The row's heavier parts, as boxes of their real size: the menu, the copy
// button and the code's preview.
vi.mock("@/app/(app)/dashboard/codes/_components/code-actions-menu", () => ({
  CodeActionsMenu: () => (
    <button aria-label="Actions" className="size-8 shrink-0" type="button" />
  ),
}));
vi.mock("@/components/copy-button", () => ({
  CopyButton: ({ className }: { className?: string }) => (
    <button aria-label="Copy" className={className} type="button" />
  ),
}));
vi.mock("@/app/(app)/dashboard/codes/_components/code-qr", () => ({
  CodeQr: ({ className }: { className?: string }) => (
    <span className={className} />
  ),
}));

const { SettingsSection } = await import(
  "@/app/(app)/settings/account/_components/settings-section"
);
const { PlanActions, PlanTrialNote } = await import(
  "@/app/(app)/settings/usage/_components/plan-actions"
);
const { UsageMeters } = await import(
  "@/app/(app)/settings/usage/_components/usage-meters"
);
const { CodesCards } = await import(
  "@/app/(app)/dashboard/codes/_components/codes-cards"
);

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

const render = (node: React.ReactNode) =>
  act(async () => {
    root.render(
      <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
        <QueryClientProvider client={new QueryClient()}>
          <Suspense fallback={null}>{node}</Suspense>
        </QueryClientProvider>
      </NextIntlClientProvider>,
    );
  });

const text = (el: Element | null) => el?.textContent?.trim() ?? "";
const hasClass = (el: Element | null, name: string) =>
  Boolean(el?.classList.contains(name));

const t = createTranslator({ locale: "en", messages: en });
const NOTE = t("nav.proPreview.note", {
  price: "$7",
  interval: "month",
  reminderDays: 3,
});
const WHEN_IT_ENDS = t("nav.proPreview.whenItEnds");

describe("the Free plan card on Plan & usage (1)", () => {
  // As the page composes it for a Free workspace that may start a preview:
  // the plan line in the head; Upgrade and the preview at the right of the
  // footer strip, the trial's terms its note at the left.
  const block = () =>
    render(
      <SettingsSection
        className="qs-plan"
        description="Your static codes are free and never expire."
        footer={
          <PlanActions
            manageBilling={null}
            preview={{ source: "plan_usage" }}
            upgrade={{
              label: "Upgrade to Pro",
              href: "/pricing",
              primary: true,
            }}
          />
        }
        id="plan"
        note={<PlanTrialNote note={NOTE} whenItEnds={WHEN_IT_ENDS} />}
        title="Free plan"
      >
        <p>Codes you already have keep redirecting on every plan.</p>
      </SettingsSection>,
    );

  it("keeps the two buttons in one row and the note beside them, once", async () => {
    await block();
    const foot = container.querySelector("section .qs-card-foot");
    expect(foot).not.toBeNull();
    // The strip holds the note first (the left), then the buttons' row.
    const [note, row, ...rest] = [...(foot?.children ?? [])];
    expect(rest).toEqual([]);
    expect(hasClass(note, "qs-card-note")).toBe(true);
    expect(hasClass(row, "qs-card-acts")).toBe(true);
    // The row holds exactly the two buttons, each a flex item of its own.
    expect([...(row?.children ?? [])].map(text)).toEqual([
      "Upgrade to Pro",
      "Try Pro free for 14 days",
    ]);
    expect(row?.querySelector("p, span.block")).toBeNull();
    // The note is outside the row, and the button itself no longer
    // carries one: the card and the price first, then how it ends in a
    // quieter line.
    const [first, second, ...more] = [...(note?.children ?? [])];
    expect(more).toEqual([]);
    expect(text(first)).toBe(NOTE);
    expect(hasClass(first, "block")).toBe(true);
    expect(text(second)).toBe(WHEN_IT_ENDS);
    expect(hasClass(second, "block")).toBe(true);
    expect(hasClass(second, "text-muted-foreground/80")).toBe(true);
    expect(container.innerHTML.split("A card is needed").length - 1).toBe(1);
    // The plan's sentence stays in the card's body, not in the strip.
    expect(foot?.textContent).not.toContain("Codes you already have");
  });

  it("says the trial's terms: card, price, cancelling, reminder, AI, no past date", async () => {
    await block();
    expect(text(container.querySelector("h2"))).toBe("Free plan");
    expect(container.textContent).toContain(
      "Your static codes are free and never expire.",
    );
    expect(NOTE).toContain("A card is needed");
    expect(NOTE).toContain("$7 a month");
    expect(NOTE).toContain("cancel in Manage billing before it ends");
    expect(NOTE).toContain("reminder email 3 days before");
    expect(NOTE).not.toMatch(/no card|nothing is charged/i);
    expect(WHEN_IT_ENDS).not.toMatch(/from \d+ December/);
    expect(WHEN_IT_ENDS).toContain("choose which to keep");
    expect(WHEN_IT_ENDS).toContain("stay at Free's allowance");
    expect(container.textContent).toContain(NOTE);
    expect(container.textContent).toContain(WHEN_IT_ENDS);
  });

  it("shows Manage billing and nothing else for a paid workspace", async () => {
    await render(
      <PlanActions
        manageBilling={{ label: "Manage billing", primary: true }}
        preview={null}
        upgrade={null}
      />,
    );
    expect([...container.querySelectorAll("a, button")].map(text)).toEqual([
      "Manage billing",
    ]);
    expect(container.querySelector("p")).toBeNull();
  });
});

describe("the codes rows on a phone (2)", () => {
  const code = (
    over: Partial<QrCodeListItem> & { id: string },
  ): QrCodeListItem => ({
    slug: over.id,
    shortLink: `https://qrdx.dev/q/${over.id}`,
    defaultShortLink: null,
    domain: null,
    destinationUrl: "https://example.com/menu",
    kind: "redirect",
    pageId: null,
    title: "Front window poster, spring menu",
    contentType: "url",
    style: null,
    status: "active",
    scanCount: 0,
    lastScannedAt: null,
    archivedAt: null,
    createdAt: new Date("2026-11-20T00:00:00Z"),
    updatedAt: new Date("2026-11-20T00:00:00Z"),
    organizationId: "org_acme",
    createdBy: "u_ana",
    folderId: null,
    isFavorite: false,
    notes: null,
    pausedAt: null,
    deletedAt: null,
    tags: [],
    ...over,
  });
  const selection = {
    selected: new Set<string>(),
    selectedIds: [],
    count: 0,
    activeRow: null,
    isSelected: () => false,
    setMany: () => {},
    clear: () => {},
    rowProps: () => ({
      "data-list-row": "row",
      tabIndex: -1,
      onFocus: () => {},
      onBlur: () => {},
      onMouseEnter: () => {},
      onMouseLeave: () => {},
    }),
    checkboxProps: () => ({
      checked: false,
      onClick: () => {},
      onMouseDown: () => {},
    }),
  } as unknown as ListSelectionApi;

  const rows = (properties: ("shortLink" | "destination" | "scans")[]) =>
    render(
      <CodesCards
        codes={[
          code({ id: "plain" }),
          code({ id: "frozen", frozen: true }),
          code({
            id: "paused",
            frozen: true,
            pausedAt: new Date("2026-11-25T00:00:00Z"),
          }),
        ]}
        properties={properties}
        selection={selection}
        sparklines={{}}
      />,
    );
  const row = (id: string) =>
    container
      .querySelector(`a[href="/dashboard/acme/codes/${id}"]`)
      ?.closest("li") ?? null;
  const titleLine = (id: string) =>
    row(id)?.querySelector(`a[href="/dashboard/acme/codes/${id}"]`)
      ?.parentElement ?? null;
  // The statuses are the clean look's square-and-word marks (.qa-status).
  const badgeTexts = (el: Element | null) =>
    [...(el?.querySelectorAll(".qa-status") ?? [])].map(text);

  it("keeps the badges beside the title on wide screens", async () => {
    await rows(["shortLink", "destination", "scans"]);
    const wide = titleLine("paused")?.querySelector("span.sm\\:flex") ?? null;
    expect(badgeTexts(wide)).toEqual(["Frozen", "Paused"]);
    expect(hasClass(wide, "hidden")).toBe(true);
    expect(hasClass(wide, "shrink-0")).toBe(true);
    expect(badgeTexts(titleLine("frozen"))).toEqual(["Frozen"]);
  });

  it("puts them under the title, with the short link, on phones", async () => {
    await rows(["shortLink", "destination", "scans"]);
    const line = titleLine("paused")?.nextElementSibling ?? null;
    expect(line?.textContent).toContain("qrdx.dev/q/paused");
    const phone = line?.querySelector("span.flex.sm\\:hidden") ?? null;
    expect(badgeTexts(phone)).toEqual(["Frozen", "Paused"]);
    expect(hasClass(line, "max-sm:flex-wrap")).toBe(true);
    // The title line itself shows no badge there.
    expect(
      hasClass(
        titleLine("paused")?.querySelector("span.sm\\:flex") ?? null,
        "hidden",
      ),
    ).toBe(true);
    // A plain active code has no badge anywhere.
    expect(badgeTexts(row("plain"))).toEqual([]);
  });

  it("still gives the badges a line when the short link is hidden", async () => {
    await rows([]);
    const line = titleLine("frozen")?.nextElementSibling ?? null;
    expect(badgeTexts(line)).toEqual(["Frozen"]);
    expect(hasClass(line, "sm:hidden")).toBe(true);
    expect(titleLine("plain")?.nextElementSibling).toBeNull();
  });
});

describe("an exempt workspace's codes meter (3)", () => {
  const tp = createTranslator({
    locale: "en",
    messages: en,
    namespace: "app.dashboard.settings.usage.page",
  });

  it("says the same as the keep page, under the meter's line", async () => {
    const detail = tp("exemptCodes", {
      always: 30,
      counted: 15,
      date: "Dec 15, 2026",
    });
    expect(detail).toBe(
      "The 30 codes made before Dec 15, 2026 are always kept; only the 15 made since can be frozen.",
    );
    await render(
      <UsageMeters
        context={{
          plan: "free",
          canUpgrade: true,
          checkoutOpen: { pro: true, business: true },
          caps: {
            dynamicCodes: {
              limit: 10,
              lift: { plan: "pro", limit: null },
            },
          },
        }}
        meters={[
          {
            id: "dynamicCodes",
            label: "Dynamic QR codes",
            used: 45,
            limit: 10,
            unit: "count",
            note: "Archived codes don't count.",
            detail,
          },
        ]}
      />,
    );
    const lines = [...container.querySelectorAll("p")].map(text);
    expect(lines[0]).toBe("Limit reached · Archived codes don't count.");
    expect(lines[1]).toBe(detail);
    expect(container.textContent).toContain("45 of 10");
  });

  it("reads right for one code too", () => {
    expect(
      tp("exemptCodes", { always: 1, counted: 12, date: "Dec 15, 2026" }),
    ).toBe(
      "The 1 code made before Dec 15, 2026 is always kept; only the 12 made since can be frozen.",
    );
  });
});
