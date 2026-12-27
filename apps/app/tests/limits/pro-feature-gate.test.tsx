// @vitest-environment jsdom
// An option the plan lacks opens the Get Pro dialog and counts as a
// "pro_feature" limit; every panel with one goes through the same hook.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, test, vi } from "vitest";

const track = vi.hoisted(() => vi.fn());
vi.mock("@repo/analytics", () => ({ track }));
vi.mock("@/components/limits/plan-limits-provider", () => ({
  usePlanLimits: () => ({ plan: "free" }),
}));
const { useProFeatureGate } = await import(
  "@/components/limits/use-pro-feature-gate"
);
const { useGetProDialogStore } = await import("@/store/get-pro-dialog-store");

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function Locked() {
  const openGate = useProFeatureGate();
  return (
    <button
      onClick={() => openGate("business", { surface: "code_options" })}
      type="button"
    >
      Unlock
    </button>
  );
}

test("opens the dialog on the plan it needs, and counts the gate", () => {
  const openUpgradeDialog = vi.fn();
  useGetProDialogStore.setState({ openUpgradeDialog });
  const container = document.createElement("div");
  const root = createRoot(container);
  act(() => root.render(<Locked />));
  act(() => container.querySelector("button")?.click());
  expect(track).toHaveBeenCalledWith("limit_gate_shown", {
    limit: "pro_feature",
    plan: "free",
  });
  expect(openUpgradeDialog).toHaveBeenCalledWith("business", {
    surface: "code_options",
  });
  act(() => root.unmount());
});

test.each([
  "codes/[id]/_components/routing-panel.tsx",
  "codes/[id]/_components/lifecycle-panel-form.tsx",
  "codes/[id]/_components/age-gate-panel.tsx",
  "codes/_components/code-options.tsx",
  "domains/_components/domains-manager.tsx",
])("%s uses it", (file) => {
  const source = readFileSync(
    join(process.cwd(), "app/(app)/dashboard", file),
    "utf8",
  );
  expect(source).toContain("useProFeatureGate()");
});

test("the page editor's Remove footer uses it, as page_branding", () => {
  const source = readFileSync(
    join(process.cwd(), "components/landing/editor/branding-section.tsx"),
    "utf8",
  );
  expect(source).toContain('openGate("pro", { surface: "page_branding" })');
});
