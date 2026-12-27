// @vitest-environment jsdom
// A generated scene's opening light on the scenes page
// (components/scene/qr-scenes-tool.tsx): a link that names no light opens
// the scene in its spec's (`lighting`, components/scene/generated/spec.ts),
// a link that names one keeps it, and a spec without one opens in day as
// before. The stored spec, the stage and the local scan check are
// stand-ins (no server, no WebGL in jsdom).
import { pickMessages } from "@repo/i18n/messages";
import { NextIntlClientProvider } from "next-intl";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sanitizeSceneSpec } from "@/components/scene/generated/sanitize";
import type { SceneSpec } from "@/components/scene/generated/spec";
import { SCENES_PAGE_MESSAGES } from "@/components/scene/page-messages";
import { SCENE_EXAMPLES } from "@/lib/scenes/generate-prompt";
import en from "@/messages/en.json";

vi.mock("@repo/availability/releases", () => ({
  SCENE_GENERATE_RELEASED: true,
}));
vi.mock(
  "@repo/design-system/lib/clean-fonts",
  () => import("../support/clean-fonts"),
);
vi.mock("@/components/scene/scenes", () => ({
  SCENES: { castle: { id: "castle" }, pizza: { id: "pizza" } },
}));
vi.mock("@/components/scene/stage", () => ({ createStage: () => ({}) }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push() {}, replace() {}, prefetch() {} }),
  usePathname: () => "/sekai",
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
}));

const NIGHT_ID = "n1G2h3T4n5I6";
const DAY_ID = "d1A2y3D4a5Y6";
const specs = new Map<string, SceneSpec>();
vi.mock("@/components/scene/generate/generated-scenes", async (original) => ({
  ...(await original<
    typeof import("@/components/scene/generate/generated-scenes")
  >()),
  useGeneratedScene: (id: string | undefined) => {
    const spec = id ? specs.get(id) : undefined;
    if (!(id && spec)) return id ? { status: "loading" } : null;
    return {
      status: "ready",
      scene: { id, name: spec.name, line: spec.line, spec },
    };
  },
}));
const checks: string[] = [];
vi.mock("@/components/scene/generate/local-check", () => ({
  checkSceneLocally: ({ light }: { light: string }) => {
    checks.push(light);
    return Promise.resolve({ safety: 0 });
  },
}));

const { QrScenesTool } = await import("@/components/scene/qr-scenes-tool");

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const spec = (index: number) => {
  const example = SCENE_EXAMPLES[index];
  const made = example
    ? sanitizeSceneSpec(example.answer, { seed: example.description })
    : null;
  if (!made) throw new Error(`no spec from example ${index}`);
  return made;
};

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  specs.set(NIGHT_ID, spec(1));
  specs.set(DAY_ID, spec(0));
  checks.length = 0;
  vi.stubGlobal("fetch", () =>
    Promise.reject(new Error("no network in this test")),
  );
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

async function openPage(address: string) {
  window.history.replaceState(null, "", address);
  await act(async () => {
    root.render(
      <NextIntlClientProvider
        locale="en"
        messages={pickMessages(en, SCENES_PAGE_MESSAGES)}
        onError={() => {}}
      >
        <QrScenesTool heading="QR Sekai" />
      </NextIntlClientProvider>,
    );
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
  return new URLSearchParams(window.location.search);
}

describe("a generated scene's opening light", () => {
  it("is the spec's when the link names no light", async () => {
    expect(specs.get(NIGHT_ID)?.lighting).toBe("night");
    const query = await openPage(`/sekai?gen=${NIGHT_ID}&s=0`);
    expect(query.get("gen")).toBe(NIGHT_ID);
    expect(query.get("light")).toBe("night");
    // Checked in the light it opens in
    expect(checks).toEqual(["night"]);
  });

  it("is the link's when the link names one", async () => {
    const query = await openPage(`/sekai?gen=${NIGHT_ID}&s=0&light=golden`);
    expect(query.get("light")).toBe("golden");
    const day = await openPage(`/sekai?gen=${NIGHT_ID}&s=0&light=day`);
    expect(day.get("light")).toBe("day");
  });

  it("is day for a spec without one, as before", async () => {
    expect(specs.get(DAY_ID)?.lighting).toBeUndefined();
    const query = await openPage(`/sekai?gen=${DAY_ID}`);
    expect(query.get("light")).toBe("day");
  });
});
