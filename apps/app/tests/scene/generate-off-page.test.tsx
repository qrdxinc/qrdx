// @vitest-environment jsdom
// The scenes page with Generate switched back off, the rollback
// (components/scene/qr-scenes-tool.tsx with the copy the page sends,
// components/scene/page-messages.ts): the release switch forced off
// (SCENE_GENERATE_RELEASED, packages/availability/releases.ts; it ships on),
// so the page asks the server nothing about it, names it nowhere, and the
// picker holds only the released scenes (catalog.ts RELEASED_SCENES). A
// link to a hidden scene or to a generated one opens the default scene, with
// no missing-copy error. The stage is a stand-in (no WebGL in jsdom).
import { pickMessages } from "@repo/i18n/messages";
import { NextIntlClientProvider } from "next-intl";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isReleasedScene, RELEASED_SCENES } from "@/components/scene/catalog";
import { SCENES_PAGE_MESSAGES } from "@/components/scene/page-messages";
import en from "@/messages/en.json";

vi.mock("@repo/availability/releases", () => ({
  SCENE_GENERATE_RELEASED: false,
}));
vi.mock(
  "@repo/design-system/lib/clean-fonts",
  () => import("../support/clean-fonts"),
);
vi.mock("@/components/scene/scenes", () => ({
  SCENES: {
    castle: { id: "castle" },
    pizza: { id: "pizza" },
    diwali: { id: "diwali" },
  },
}));
vi.mock("@/components/scene/stage", () => ({ createStage: () => ({}) }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push() {}, replace() {}, prefetch() {} }),
  usePathname: () => "/sekai",
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
}));

const { QrScenesTool } = await import("@/components/scene/qr-scenes-tool");

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const SCENE_NAMES = en.qrScenes.scenes as unknown as Record<
  string,
  { name: string }
>;
const HIDDEN_NAMES = Object.entries(SCENE_NAMES)
  .filter(([id]) => !isReleasedScene(id))
  .map(([, scene]) => scene.name);

let host: HTMLDivElement;
let root: Root;
let fetches: string[];
let missing: string[];

beforeEach(() => {
  fetches = [];
  missing = [];
  vi.stubGlobal("fetch", (url: unknown) => {
    fetches.push(String(url));
    return Promise.reject(new Error("no network in this test"));
  });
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
        onError={(error) => {
          missing.push(error.message);
        }}
      >
        <QrScenesTool heading="QR Sekai" />
      </NextIntlClientProvider>,
    );
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
}

async function openSceneTab() {
  const tab = [...host.querySelectorAll<HTMLElement>('[role="tab"]')].find(
    (item) => item.textContent === "Scene",
  );
  expect(tab, "the Scene tab").toBeTruthy();
  await act(async () => {
    tab?.dispatchEvent(
      new PointerEvent("pointerdown", { bubbles: true, button: 0 }),
    );
    tab?.dispatchEvent(
      new MouseEvent("mousedown", { bubbles: true, button: 0 }),
    );
    tab?.click();
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
}

/**
 * What the page asked for besides "From the community" in the Scene tab
 * (/api/sekai/community: members' looks of the released scenes, the only
 * ones it lists while Generate is off).
 */
const generateFetches = () =>
  fetches.filter((url) => url !== "/api/sekai/community");

const picker = () =>
  [...host.querySelectorAll("button[aria-pressed]")].map(
    (button) => button.textContent ?? "",
  );

describe("the scenes page with Generate off", () => {
  it("sends the browser no Generate copy", () => {
    expect(SCENES_PAGE_MESSAGES).not.toContain("qrScenes.generate");
    expect(SCENES_PAGE_MESSAGES).not.toContain("limits.upgradeGate");
    expect(SCENES_PAGE_MESSAGES).not.toContain("limits.meters");
  });

  it("asks the server nothing, names Generate nowhere and offers only the released scenes", async () => {
    await openPage("/sekai");
    expect(fetches).toEqual([]);
    await openSceneTab();
    expect(generateFetches()).toEqual([]);
    const text = host.textContent ?? "";
    expect(text).not.toMatch(/generat/i);
    expect(picker()).toEqual(
      RELEASED_SCENES.map((id) =>
        expect.stringContaining(SCENE_NAMES[id]?.name ?? id),
      ),
    );
    for (const name of HIDDEN_NAMES) expect(text, name).not.toContain(name);
    expect(missing).toEqual([]);
  });

  it("opens the default scene for a hidden scene's link or a generated scene's, asking nothing", async () => {
    await openPage("/sekai?scene=bonsai&gen=a1B2c3D4e5F6&s=2");
    await openSceneTab();
    expect(generateFetches()).toEqual([]);
    const pressed = [...host.querySelectorAll("button[aria-pressed='true']")];
    expect(pressed.map((button) => button.textContent)).toEqual([
      expect.stringContaining(SCENE_NAMES.castle?.name ?? "castle"),
    ]);
    expect(host.textContent ?? "").not.toMatch(/generat/i);
    expect(missing).toEqual([]);
  });
});
