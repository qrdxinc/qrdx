// @vitest-environment jsdom
// The top bar's Create split button: an outlined pill whose two halves are
// never the filled (default) button, so a page header's own filled "New …"
// stays the screen's one filled button. People who can't create get none.
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/messages/en.json";

const calls = vi.hoisted(() => ({ created: [] as unknown[] }));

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

const { CreateMenu } = await import("@/components/app-shell/create-menu");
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

  it("is outlined, with no filled half", async () => {
    await render();
    expect(buttons().map((b) => b.getAttribute("aria-label"))).toEqual([
      copy.newDynamicQrCode,
      copy.moreToCreate,
    ]);
    for (const button of buttons()) {
      expect(button.dataset.variant).toBe("ghost");
      expect(button.className).not.toMatch(/\bbg-primary\b/);
    }
    expect(container.querySelector("[data-variant='default']")).toBeNull();
    // The hairline is the wrapper's, round both halves (styles/clean-app.css
    // .qa-split draws it).
    expect(buttons()[0]?.parentElement?.className).toMatch(/\bqa-split\b/);
    expect(container.textContent).toContain(copy.newCode);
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
