// @vitest-environment jsdom
// The upgrade gate (components/limits/upgrade-gate.tsx): the copy, one
// button that opens the Get Pro dialog for the gate's plan with its checkout
// surface, "Learn more" to the docs, and a preview that is only a picture:
// hidden from assistive tech, inert, never focusable or selectable.
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/messages/en.json";

// The figures load as their own chunks (next/dynamic); the name is enough here.
vi.mock("@repo/design-system/components/hairline/hairline", () => ({
  HairlineFigure: ({ figure }: { figure: string }) => (
    <span data-figure={figure} />
  ),
}));

import { UpgradeGate } from "@/components/limits/upgrade-gate";
import { useGetProDialogStore } from "@/store/get-pro-dialog-store";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

function render(node: ReactNode) {
  act(() => {
    root.render(
      <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
        {node}
      </NextIntlClientProvider>,
    );
  });
}

const gate = (props: Partial<Parameters<typeof UpgradeGate>[0]> = {}) => (
  <UpgradeGate
    action="Upgrade to view"
    body="Every scan is still recorded."
    figure="Chart"
    learnMoreHref="/docs/help/account-and-billing/never-hostage#what-changes"
    preview={
      <div>
        <a href="/somewhere">A link in the sample</a>
        <button type="button">A button in the sample</button>
      </div>
    }
    surface="analytics_lock"
    title="This code's analytics need an upgrade"
    {...props}
  />
);

const preview = () =>
  container.querySelector("[data-upgrade-gate-preview]") as HTMLElement;

beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  useGetProDialogStore.setState({
    isOpen: false,
    plan: "pro",
    surface: "get_pro_dialog",
  });
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("UpgradeGate", () => {
  it("shows the figure, the title, the body, Learn more and one button", () => {
    render(gate());
    const section = container.querySelector("section") as HTMLElement;
    const heading = section.querySelector("h2") as HTMLElement;
    expect(heading.textContent).toBe("This code's analytics need an upgrade");
    // The section is named by its title.
    expect(section.getAttribute("aria-labelledby")).toBe(heading.id);
    expect(
      container.querySelector("[data-figure]")?.getAttribute("data-figure"),
    ).toBe("Chart");
    expect(section.textContent).toContain("Every scan is still recorded.");
    const learnMore = [...section.querySelectorAll("a")].find(
      (a) => a.textContent === "Learn more",
    );
    expect(learnMore?.getAttribute("href")).toBe(
      "/docs/help/account-and-billing/never-hostage#what-changes",
    );
    expect(learnMore?.getAttribute("target")).toBe("_blank");
    // One button outside the preview: the upgrade.
    const buttons = [...section.querySelectorAll("button")].filter(
      (button) => !preview().contains(button),
    );
    expect(buttons.map((button) => button.textContent)).toEqual([
      "Upgrade to view",
    ]);
  });

  it("opens the Get Pro dialog for its plan, with its surface", () => {
    render(gate({ plan: "business", surface: "analytics_locked" }));
    const button = [...container.querySelectorAll("button")].find(
      (b) => b.textContent === "Upgrade to view",
    ) as HTMLButtonElement;
    act(() => button.click());
    const state = useGetProDialogStore.getState();
    expect(state.isOpen).toBe(true);
    expect(state.plan).toBe("business");
    expect(state.surface).toBe("analytics_locked");
  });

  it("carries the scenes page's Generate surface to the dialog", () => {
    render(
      gate({
        action: "Upgrade to generate",
        surface: "scenes_generate",
        title: "Generate your own 3D scenes",
      }),
    );
    const button = [...container.querySelectorAll("button")].find(
      (b) => b.textContent === "Upgrade to generate",
    ) as HTMLButtonElement;
    act(() => button.click());
    const state = useGetProDialogStore.getState();
    expect(state.isOpen).toBe(true);
    expect(state.plan).toBe("pro");
    expect(state.surface).toBe("scenes_generate");
  });

  it("draws the preview as a picture: hidden, inert, not selectable", () => {
    render(gate());
    const picture = preview();
    expect(picture.textContent).toContain("A link in the sample");
    expect(picture.getAttribute("aria-hidden")).toBe("true");
    expect(picture.hasAttribute("inert")).toBe(true);
    expect(picture.hasAttribute("tabindex")).toBe(false);
    expect(picture.className).toContain("select-none");
    expect(picture.className).toContain("pointer-events-none");
    // Faded toward the bottom.
    expect(picture.className).toContain("mask-image:linear-gradient");
    // Nothing in the title or the button is inside it.
    expect(picture.querySelector("h2")).toBeNull();
    expect(picture.textContent).not.toContain("Upgrade to view");
  });

  it("offers no button where the plan can't be bought here", () => {
    render(gate({ canUpgrade: false }));
    const buttons = [...container.querySelectorAll("button")].filter(
      (button) => !preview().contains(button),
    );
    expect(buttons).toEqual([]);
    expect(container.textContent).toContain("Learn more");
  });
});
