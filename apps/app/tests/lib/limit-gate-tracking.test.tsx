// @vitest-environment jsdom
// limit_gate_shown from the shared limit answer (components/limits/
// limit-dialog.tsx useShowLimit), which every dashboard limit goes through:
// one event per wall shown, named in snake case like the playground's own
// gates, with the workspace's plan. Before this, only the playground's
// dynamic toggle and the AI chat guard sent it, so limits hit in the
// dashboard never showed up. Analytics, toasts and the upgrade dialog are
// faked; nothing is sent.
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  MeterCaps,
  MeterId,
} from "@/app/(app)/settings/usage/_lib/meters";
import {
  useLimitDialogStore,
  useShowLimit,
} from "@/components/limits/limit-dialog";
import { limitGateName } from "@/components/limits/limit-request";
import {
  PlanLimitsProvider,
  type ShellLimits,
} from "@/components/limits/plan-limits-provider";

const state = vi.hoisted(() => ({
  events: [] as [string, Record<string, unknown>][],
  toasts: [] as string[],
  upgrades: [] as string[],
}));

vi.mock("@repo/analytics", () => ({
  track: (event: string, props: Record<string, unknown>) => {
    state.events.push([event, props]);
  },
}));
vi.mock("@repo/design-system", () => ({
  toast: { error: (message: string) => state.toasts.push(message) },
}));
vi.mock("@/store/get-pro-dialog-store", () => {
  const store = {
    openUpgradeDialog: (plan: string) => state.upgrades.push(plan),
    setShellCanUpgrade: () => undefined,
  };
  const useGetProDialogStore = <T,>(selector: (s: typeof store) => T): T =>
    selector(store);
  useGetProDialogStore.getState = () => store;
  return { useGetProDialogStore };
});

// Caps by hand: lib/plans.ts opens the database client, which jsdom refuses.
// Free has 10 dynamic codes lifted by Pro; Business has them unlimited.
const CAPS: Record<"free" | "business", MeterCaps> = {
  free: { dynamicCodes: { limit: 10, lift: { plan: "pro", limit: null } } },
  business: { dynamicCodes: { limit: null, lift: null } },
};

const shell = (plan: "free" | "business"): ShellLimits => ({
  plan,
  canUpgrade: true,
  checkoutOpen: { pro: true, business: true },
  caps: CAPS[plan],
  isTeam: false,
  usageHref: "/settings/usage",
});

type Show = ReturnType<typeof useShowLimit>;

let container: HTMLDivElement;
let root: Root;
let unmountHost: (() => void) | null = null;
let captured: Show | null = null;

function Probe() {
  captured = useShowLimit();
  return null;
}

/** Renders a probe under `limits` and hands back its showLimit. */
function render(limits: ShellLimits | null): Show {
  captured = null;
  const wrap = (children: ReactNode) =>
    limits ? (
      <PlanLimitsProvider value={limits}>{children}</PlanLimitsProvider>
    ) : (
      children
    );
  act(() => root.render(wrap(<Probe />)));
  if (!captured) throw new Error("probe did not render");
  return captured;
}

beforeEach(() => {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  state.events.length = 0;
  state.toasts.length = 0;
  state.upgrades.length = 0;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  unmountHost?.();
  unmountHost = null;
  useLimitDialogStore.setState({ request: null, open: false });
});

describe("limitGateName", () => {
  it("names each meter in snake case, like the playground's gates", () => {
    const names: [MeterId, string][] = [
      ["dynamicCodes", "dynamic_codes"],
      ["landingPages", "landing_pages"],
      ["aiArt", "ai_art"],
      ["oauthApps", "oauth_apps"],
      ["storage", "storage"],
    ];
    for (const [id, name] of names) expect(limitGateName(id)).toBe(name);
  });
});

describe("useShowLimit sends limit_gate_shown", () => {
  it("Free at its code cap in the app shell: the card, and one event", () => {
    unmountHost = useLimitDialogStore.getState().mountHost();
    const show = render(shell("free"));
    act(() => show("dynamicCodes", { used: 10 }));

    expect(useLimitDialogStore.getState().open).toBe(true);
    expect(state.events).toEqual([
      ["limit_gate_shown", { limit: "dynamic_codes", plan: "free" }],
    ]);
  });

  it("outside the shell: the upgrade dialog, with the plan unknown", () => {
    const show = render(null);
    act(() => show("landingPages"));

    expect(state.upgrades).toEqual(["pro"]);
    expect(state.events).toEqual([
      ["limit_gate_shown", { limit: "landing_pages", plan: "unknown" }],
    ]);
  });

  it("a cap no plan lifts: counted when its message shows, not when nothing does", () => {
    unmountHost = useLimitDialogStore.getState().mountHost();
    // Business has unlimited dynamic codes, so there's no card to show.
    const show = render(shell("business"));

    act(() => show("dynamicCodes"));
    expect(state.toasts).toEqual([]);
    expect(state.events).toEqual([]);

    act(() => show("dynamicCodes", { message: "Too many codes at once." }));
    expect(state.toasts).toEqual(["Too many codes at once."]);
    expect(state.events).toEqual([
      ["limit_gate_shown", { limit: "dynamic_codes", plan: "business" }],
    ]);
  });
});
