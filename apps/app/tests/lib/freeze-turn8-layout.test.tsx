// @vitest-environment jsdom
// The third render's leftovers (freeze-render-3-result.md), pinned in the
// markup: on the keep page a row's scans and its cooldown note go under the
// title on phones instead of crushing it; a refused save puts the boxes and
// the counter back to what is kept; Upgrade shows only for a role that may;
// in the codes rows the scans pill goes under the title on phones so a
// three-digit count no longer narrows it; and the at-limit copy no longer
// says codes "keep working". Rendered with the English catalog.
import { NextIntlClientProvider } from "next-intl";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ListSelectionApi } from "@/app/(app)/dashboard/_components/list-selection";
import type { QrCodeListItem } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import type { KeepableCode } from "@/lib/freeze/server";
import en from "@/messages/en.json";
import { EN_METERS } from "../support/meter-intl";

const state = vi.hoisted(() => ({
  answer: { success: true } as
    | { success: true }
    | { success: false; error: { message: string } },
  saves: [] as unknown[],
  refreshes: 0,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: () => {
      state.refreshes += 1;
    },
    push: () => {},
  }),
  usePathname: () => "/dashboard/acme/codes/keep",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/actions/kept-codes", () => ({
  saveKeptCodes: async (input: unknown) => {
    state.saves.push(input);
    return state.answer;
  },
}));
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

const { KeepCodesForm } = await import(
  "@/app/(app)/dashboard/codes/_components/keep-codes-form"
);
const { CodesCards } = await import(
  "@/app/(app)/dashboard/codes/_components/codes-cards"
);
const { limitCopy } = await import(
  "@/app/(app)/settings/usage/_lib/limit-copy"
);

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

// jsdom has no layout: the Radix checkbox observes its size.
class NoopResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
let container: HTMLDivElement;
let root: Root;
beforeEach(() => {
  vi.stubGlobal("ResizeObserver", NoopResizeObserver);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  state.answer = { success: true };
  state.saves = [];
  state.refreshes = 0;
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});
const render = (node: React.ReactNode) =>
  act(async () => {
    root.render(
      <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
        {node}
      </NextIntlClientProvider>,
    );
  });
const text = (el: Element | null) => el?.textContent?.trim() ?? "";
const hasClass = (el: Element | null, name: string) =>
  Boolean(el?.classList.contains(name));
const buttons = () =>
  [...container.querySelectorAll("button:not([role=checkbox]), a")].map(text);

describe("the keep page's rows and form (2, 3, 5)", () => {
  const code = (
    over: Partial<KeepableCode> & { id: string; scanCount: number },
  ): KeepableCode => ({
    title: `F code ${over.id.slice(-2)}`,
    destinationUrl: `https://example.com/fza/${over.id}`,
    shortSlug: over.id,
    frozen: false,
    chosen: false,
    canKeepAgainAt: null,
    ...over,
  });
  const codes = [
    code({ id: "fza01", scanCount: 301 }),
    code({ id: "fza02", scanCount: 291 }),
    code({
      id: "fza10",
      scanCount: 210,
      frozen: true,
      canKeepAgainAt: "2026-12-06T00:00:00.000Z",
    }),
    code({ id: "fza12", scanCount: 190, frozen: true }),
  ];
  const paging = {
    page: 1,
    pageCount: 1,
    total: 4,
    previousHref: null,
    nextHref: null,
  };
  const form = (
    over: { readOnly?: boolean; upgradeHref?: string | null } = {},
  ) =>
    render(
      <KeepCodesForm
        codes={codes}
        keptTotal={2}
        limit={2}
        paging={paging}
        readOnly={over.readOnly ?? false}
        upgradeHref={
          over.upgradeHref === undefined
            ? "/dashboard/acme/settings/usage"
            : over.upgradeHref
        }
      />,
    );
  const row = (id: string) =>
    container.querySelector(`#keep-${id}`)?.closest("li") ?? null;
  const counter = () => text(container.querySelector("form > div > p")) || "";

  it("puts the scans and the cooldown note under the title on phones", async () => {
    await form();
    const cooling = row("fza10");
    const label = cooling?.querySelector("label") ?? null;
    const block = label?.parentElement ?? null;
    // The title and link, then the scans and the note, stacked on phones
    // and side by side from sm.
    expect(hasClass(block, "flex-col")).toBe(true);
    expect(hasClass(block, "sm:flex-row")).toBe(true);
    const meta = label?.nextElementSibling ?? null;
    const parts = (el: Element | null) => [...(el?.children ?? [])].map(text);
    expect(parts(meta)).toEqual([
      "210 scans",
      "Can be kept again on Dec 6, 2026",
    ]);
    expect(hasClass(meta, "flex-wrap")).toBe(true);
    // A frozen row's chip sits in the same place.
    expect(parts(row("fza12")?.querySelector("label + span") ?? null)).toEqual([
      "190 scans",
      "Frozen",
    ]);
    expect(parts(row("fza01")?.querySelector("label + span") ?? null)).toEqual([
      "301 scans",
    ]);
  });

  it("puts the boxes and the counter back after a refused save", async () => {
    await form();
    expect(counter()).toBe("2 of 2 kept");
    const box = container.querySelector<HTMLButtonElement>("#keep-fza01");
    expect(box?.getAttribute("aria-checked")).toBe("true");
    await act(async () => box?.click());
    expect(box?.getAttribute("aria-checked")).toBe("false");
    expect(counter()).toBe("1 of 2 kept");
    state.answer = {
      success: false,
      error: {
        message:
          "You can drop at most 2 codes from the kept set every 7 days, and 2 have left it in the last 7 days. Try again on Dec 4, 2026.",
      },
    };
    await act(async () => {
      container.querySelector("form")?.requestSubmit();
    });
    expect(state.saves).toHaveLength(1);
    expect(text(container.querySelector("[role=alert]"))).toContain(
      "Try again on Dec 4, 2026.",
    );
    expect(counter()).toBe("2 of 2 kept");
    expect(
      container.querySelector("#keep-fza01")?.getAttribute("aria-checked"),
    ).toBe("true");
    expect(state.refreshes).toBe(0);
  });

  it("offers Save to a member and Upgrade only to a role that may", async () => {
    await form({ upgradeHref: null });
    expect(buttons()).toEqual(["Save"]);
    await form({ readOnly: true, upgradeHref: null });
    expect(buttons()).toEqual([]);
    expect(container.textContent).toContain(
      "You have view-only access, so this can't be changed.",
    );
    await form({ readOnly: true });
    expect(buttons()).toEqual(["Upgrade"]);
    await form();
    expect(buttons()).toEqual(["Save", "Upgrade"]);
  });
});

describe("the codes rows' scans on a phone (4)", () => {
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
    title: "F code 01",
    contentType: "url",
    style: null,
    status: "active",
    scanCount: 200,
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
        codes={[code({ id: "kept", scanCount: 200 })]}
        properties={properties}
        selection={selection}
        sparklines={{}}
      />,
    );
  const titleLine = () =>
    container.querySelector('a[href="/dashboard/acme/codes/kept"]')
      ?.parentElement ?? null;
  const scansLinks = (el: Element | null) => [
    ...(el?.querySelectorAll('a[href$="?tab=analytics"]') ?? []),
  ];

  it("sits at the right from sm and under the title on phones", async () => {
    await rows(["shortLink", "destination", "scans"]);
    const li = container.querySelector("li");
    const [under, right] = scansLinks(li);
    expect(scansLinks(titleLine())).toEqual([]);
    // The phone copy sits on the short link's line, after its copy button.
    expect(under?.closest("span")?.className).toBe(
      "inline-flex ps-1 sm:hidden",
    );
    expect(
      under
        ?.closest("span")
        ?.previousElementSibling?.getAttribute("aria-label"),
    ).toBe("Copy");
    expect(under?.closest("div")).toBe(titleLine()?.nextElementSibling);
    expect(right?.closest("span")?.className).toBe("hidden sm:contents");
    // The right-hand copy is the row's own child, after the title block.
    expect(right?.closest("span")?.parentElement).toBe(li);
    expect(
      [...(li?.children ?? [])].indexOf(right?.closest("span") as Element),
    ).toBeGreaterThan(
      [...(li?.children ?? [])].indexOf(
        li?.querySelector("div.min-w-0") as Element,
      ),
    );
  });

  it("still gets a line of its own when the short link is hidden", async () => {
    await rows(["scans"]);
    const line = titleLine()?.nextElementSibling ?? null;
    expect(scansLinks(line)).toHaveLength(1);
    expect(scansLinks(line)[0]?.closest("span")?.className).toBe(
      "contents sm:hidden",
    );
    expect(hasClass(line, "sm:hidden")).toBe(true);
    await rows([]);
    expect(titleLine()?.nextElementSibling).toBeNull();
  });
});

describe("the at-limit copy (1)", () => {
  it("says existing codes keep redirecting, not working", () => {
    const copy = limitCopy(
      {
        id: "dynamicCodes",
        label: "Dynamic QR codes",
        used: 10,
        limit: 10,
        unit: "count",
      },
      {
        plan: "free",
        canUpgrade: true,
        checkoutOpen: { pro: true, business: true },
        cap: { limit: 10, lift: { plan: "pro", limit: null } },
      },
      EN_METERS,
    );
    expect(copy?.reason).toMatch(/Existing codes keep redirecting\.$/);
    expect(copy?.reason).not.toContain("keep working");
  });
});
