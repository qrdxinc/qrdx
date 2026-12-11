// @vitest-environment jsdom
// The top bar's Create split button: the screen's one filled button on Home,
// the codes list, analytics and files; outlined where a page's own filled
// button leads (the pages, barcodes and themes lists, one code's page); left
// out of settings and for people who can't create.
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/messages/en.json";

const calls = vi.hoisted(() => ({
  created: [] as unknown[],
  pathname: "/dashboard/acme" as string | null,
}));

vi.mock("next/navigation", () => ({ usePathname: () => calls.pathname }));

vi.mock("@/components/app-shell/create-actions", () => ({
  useCreate: () => (kind: unknown) => calls.created.push(kind),
}));
vi.mock("@/components/i18n/locale-link", () => ({
  LocaleLink: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: ReactNode;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const { CreateMenu, hasOwnPrimary } = await import(
  "@/components/app-shell/create-menu"
);
const { WorkspaceProvider } = await import("@/components/workspace-provider");

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const copy = en.app.shell.createMenu;

describe("the Create split button", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    calls.created.length = 0;
    calls.pathname = "/dashboard/acme";
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  const render = (role: "owner" | "viewer" = "owner") =>
    act(async () =>
      root.render(
        <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
          <WorkspaceProvider
            workspace={{
              id: "ws_1",
              name: "Acme",
              slug: "acme",
              role,
              own: true,
            }}
          >
            <CreateMenu />
          </WorkspaceProvider>
        </NextIntlClientProvider>,
      ),
    );
  const buttons = () =>
    Array.from(container.querySelectorAll<HTMLButtonElement>("button"));

  it("is the filled primary on Home, its two halves in one split", async () => {
    await render();
    expect(buttons().map((b) => b.getAttribute("aria-label"))).toEqual([
      copy.newDynamicQrCode,
      copy.moreToCreate,
    ]);
    for (const button of buttons()) {
      expect(button.dataset.variant).toBe("default");
    }
    const split = buttons()[0]?.parentElement;
    // styles/clean-calm.css .qa-split draws the blue round both halves.
    expect(split?.className).toMatch(/\bqa-split\b/);
    expect(split?.hasAttribute("data-quiet")).toBe(false);
    expect(container.textContent).toContain(copy.newCode);
  });

  it("steps back where a page's own filled button leads", async () => {
    calls.pathname = "/dashboard/acme/pages";
    await render();
    expect(buttons()[0]?.parentElement?.hasAttribute("data-quiet")).toBe(true);
  });

  it("is left out of settings", async () => {
    calls.pathname = "/dashboard/acme/settings/team";
    await render();
    expect(container.innerHTML).toBe("");
    calls.pathname = "/settings/account";
    await render();
    expect(container.innerHTML).toBe("");
  });

  it("starts a dynamic code from its main half", async () => {
    await render();
    await act(async () => buttons()[0]?.click());
    expect(calls.created).toEqual(["code"]);
  });

  it("is left out for people who can't create", async () => {
    await render("viewer");
    expect(buttons()).toEqual([]);
    expect(container.innerHTML).toBe("");
  });
});

describe("hasOwnPrimary", () => {
  it("is true on the lists with their own New and on one thing's page", () => {
    for (const path of [
      "/dashboard/acme/pages",
      "/dashboard/acme/pages/p_1",
      "/dashboard/acme/barcodes",
      "/dashboard/acme/barcodes/new",
      "/dashboard/acme/themes",
      "/dashboard/acme/codes/c_1",
      "/dashboard/acme/codes/c_1/nfc",
    ]) {
      expect(hasOwnPrimary(path, "acme")).toBe(true);
    }
  });

  it("is false on Home, the codes list, import, analytics and files", () => {
    for (const path of [
      "/dashboard/acme",
      "/dashboard/acme/codes",
      "/dashboard/acme/codes/import",
      "/dashboard/acme/codes/keep",
      "/dashboard/acme/analytics",
      "/dashboard/acme/files",
    ]) {
      expect(hasOwnPrimary(path, "acme")).toBe(false);
    }
    expect(hasOwnPrimary(null, "acme")).toBe(false);
    expect(hasOwnPrimary("/dashboard/acme/pages", null)).toBe(false);
  });
});
