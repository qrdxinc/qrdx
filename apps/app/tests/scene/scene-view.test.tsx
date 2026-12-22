// @vitest-environment jsdom
// The 3D scenes' view (components/scene/qr-scenes-view.tsx) keeps one
// stage on one canvas for as long as it's on the page (owner, 16 Dec 2026:
// "switch between things also reloads the entire canvas"). Before, the
// stage effect depended on the link, the scene and the frame, so each of
// those changes disposed the renderer and built a new one on a blank canvas
// behind a "Drawing the scene" line. Here the stage is a stand-in (no
// WebGL in jsdom): what's checked is that the canvas element and the stage
// stay the same, and that each change goes to the stage as a swap
// (stage.show) or an in-place change (stage.setOptions).
import { NextIntlClientProvider } from "next-intl";
import { act, createRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defaultChoice, type SceneChoice } from "@/components/scene/catalog";
import type { SceneViewHandle } from "@/components/scene/qr-scenes-view";
import en from "@/messages/en.json";

const calls = vi.hoisted(() => ({
  created: 0,
  disposed: 0,
  shown: [] as { link: string; scene: string; frame?: string }[],
  options: [] as Record<string, string>[],
}));

vi.mock("@/components/scene/scenes", () => ({
  SCENES: {
    flowers: { id: "flowers" },
    village: { id: "village" },
    cake: { id: "cake" },
    lighthouse: { id: "lighthouse" },
  },
}));

vi.mock("@/components/scene/stage", () => ({
  createStage: (canvas: HTMLCanvasElement) => {
    calls.created += 1;
    canvas.dataset.stage = String(calls.created);
    return {
      animated: false,
      blockCount: 1,
      busy: false,
      codePixels: () => null,
      dispose: () => {
        calls.disposed += 1;
      },
      fixSize: () => undefined,
      info: () => ({ cached: 1, geometries: 1, programs: 1, textures: 1 }),
      prebuild: () => undefined,
      render: () => undefined,
      resize: () => undefined,
      setFrame: () => undefined,
      setOptions: (options: Record<string, string>) => {
        calls.options.push(options);
      },
      setTurn: () => undefined,
      show: (content: {
        choice?: { frame?: string };
        link: string;
        scene: { id: string };
      }) => {
        calls.shown.push({
          link: content.link,
          scene: content.scene.id,
          frame: content.choice?.frame,
        });
        return Promise.resolve(true);
      },
      snapshot: () => "",
    };
  },
}));

const { SceneView } = await import("@/components/scene/qr-scenes-view");

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

class Observer {
  observe() {}
  disconnect() {}
  unobserve() {}
}

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  calls.created = 0;
  calls.disposed = 0;
  calls.shown = [];
  calls.options = [];
  vi.stubGlobal("ResizeObserver", Observer);
  vi.stubGlobal("IntersectionObserver", Observer);
  vi.stubGlobal("requestAnimationFrame", () => 1);
  vi.stubGlobal("cancelAnimationFrame", () => undefined);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

const handle = createRef<SceneViewHandle | null>();

async function draw(choice: SceneChoice, link: string) {
  await act(async () => {
    root.render(
      <NextIntlClientProvider locale="en" messages={en}>
        <SceneView
          choice={choice}
          faced={null}
          frame={null}
          handleRef={handle}
          hintId="hint"
          link={link}
          onPhase={() => undefined}
          onUnavailable={() => undefined}
          reduced={false}
          sceneName="Flower dome"
        />
      </NextIntlClientProvider>,
    );
    // The stage and the scenes load through dynamic imports
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

describe("the scene view", () => {
  it("keeps one canvas and one stage through every kind of change", async () => {
    const first = defaultChoice("flowers");
    await draw(first, "https://qrdx.dev");
    const canvas = container.querySelector("canvas");
    expect(canvas).not.toBeNull();
    expect(calls.created).toBe(1);
    expect(canvas?.dataset.stage).toBe("1");
    expect(container.querySelector("[data-scene-loading]")).toBeNull();

    // Colour, light, sky and backdrop: in place
    await draw({ ...first, colour: "rose" }, "https://qrdx.dev");
    await draw(
      { ...first, colour: "rose", light: "night" },
      "https://qrdx.dev",
    );
    await draw(
      { ...first, colour: "rose", light: "night", backdrop: "sage" },
      "https://qrdx.dev",
    );
    // A frame, a scene and a link: swapped in on the same stage. The pixel
    // scenes list one frame each, so the second frame here is a made-up
    // name: the view hands any name to the stage
    await draw({ ...first, frame: "second" }, "https://qrdx.dev");
    await draw(defaultChoice("cake"), "https://qrdx.dev");
    await draw(defaultChoice("cake"), "https://qrdx.dev/menu");

    expect(container.querySelector("canvas")).toBe(canvas);
    expect(canvas?.dataset.stage).toBe("1");
    expect(calls.created).toBe(1);
    expect(calls.disposed).toBe(0);
    expect(container.querySelector("[data-scene-loading]")).toBeNull();
    expect(calls.options).toContainEqual(
      expect.objectContaining({ backdrop: "sage", light: "night" }),
    );
    expect(calls.shown.map((shown) => `${shown.scene}:${shown.frame}`)).toEqual(
      expect.arrayContaining(["flowers:second", "cake:plain"]),
    );
    expect(calls.shown.at(-1)).toMatchObject({
      scene: "cake",
      link: "https://qrdx.dev/menu",
    });
  });
});
