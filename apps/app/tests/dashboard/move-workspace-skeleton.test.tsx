// @vitest-environment jsdom
// "Move to another workspace" while its list loads (codes/_components/
// move-workspace-dialog.tsx): the list is drawn as a skeleton of sample
// workspaces (components/clean/skeleton.tsx), which sit in an aria-hidden,
// inert copy that nobody can pick, and the dialog says what's loading. Once
// the workspaces arrive they're the radios; none at all says so instead.
// jsdom has no layout, so reveals are instant (tests/clean/skeleton.test.tsx).
import { NextIntlClientProvider } from "next-intl";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MoveTarget } from "@/app/(app)/dashboard/codes/_lib/move-workspace";
import en from "@/messages/en.json";

const actions = vi.hoisted(() => ({
  listCodeMoveTargets: vi.fn(),
  moveQrCodeToWorkspace: vi.fn(),
}));
vi.mock("@/actions/move-code", () => actions);
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

const { MoveToWorkspaceDialog } = await import(
  "@/app/(app)/dashboard/codes/_components/move-workspace-dialog"
);

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const copy = en.app.dashboard.codes.moveWorkspaceDialog;
const TARGETS: MoveTarget[] = [
  { id: "org_1", name: "Northside Bakery", slug: "northside", logo: null },
];

class NoopResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", NoopResizeObserver);
  actions.listCodeMoveTargets.mockReset();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

async function open() {
  await act(async () => {
    root.render(
      <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
        <MoveToWorkspaceDialog
          code={{
            id: "code_1",
            title: "Table menu",
            shortLink: "qrdx.dev/q/k2Pm9Qa",
          }}
          onOpenChange={() => undefined}
          open
        />
      </NextIntlClientProvider>,
    );
  });
  // The list's promise settles (when it does)
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

/** The radios a person can reach (the skeleton's copy is aria-hidden). */
const radios = () =>
  [...document.querySelectorAll('[role="radio"]')].filter(
    (radio) => !radio.closest("[aria-hidden='true']"),
  );

describe("move to another workspace, loading", () => {
  it("draws sample workspaces as a skeleton nobody can pick, and says what's loading", async () => {
    actions.listCodeMoveTargets.mockReturnValue(new Promise(() => undefined));
    await open();
    expect(document.querySelector("[aria-busy='true']")).not.toBeNull();
    expect(document.body.textContent).toContain(copy.loadingWorkspaces);
    const hidden = [...document.querySelectorAll('[role="radio"]')];
    expect(hidden.length).toBeGreaterThan(0);
    for (const radio of hidden) {
      expect(radio.closest("[aria-hidden='true']")).not.toBeNull();
      expect(radio.closest("[inert]")).not.toBeNull();
    }
    expect(radios()).toEqual([]);
  });

  it("shows the workspaces as radios once they arrive", async () => {
    actions.listCodeMoveTargets.mockResolvedValue({
      success: true,
      data: TARGETS,
    });
    await open();
    expect(document.querySelector("[aria-busy='true']")).toBeNull();
    expect(radios()).toHaveLength(1);
    expect(document.body.textContent).toContain("Northside Bakery");
  });

  it("says so when there's no other workspace", async () => {
    actions.listCodeMoveTargets.mockResolvedValue({ success: true, data: [] });
    await open();
    expect(document.body.textContent).toContain(
      copy.youreNotInAnotherWorkspace,
    );
    expect(document.querySelectorAll('[role="radio"]')).toHaveLength(0);
  });
});
