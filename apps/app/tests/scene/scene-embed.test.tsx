// @vitest-environment jsdom
// The framed scene (components/scene/qr-scenes-embed.tsx) and reduced
// motion in the view. Two things found on 16 Dec 2026 and held here:
// Space with the focus on the embed's canvas turned the scene twice (the
// canvas's own key handler, then the frame's), so it never moved; and with
// reduced motion the stage must be made without motion (no blur pass, no
// snow or twinkle) and a turn must jump, not swing. The stage is a stand-in
// (no WebGL in jsdom).
import { NextIntlClientProvider } from "next-intl";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/messages/en.json";

const calls = vi.hoisted(() => ({
  created: [] as { motion?: boolean }[],
  turns: [] as number[],
}));

vi.mock("@/components/scene/scenes", () => ({
  SCENES: {
    castle: { id: "castle" },
    pizza: { id: "pizza" },
    diwali: { id: "diwali" },
    flowers: { id: "flowers" },
    tree: { id: "tree" },
    village: { id: "village" },
    cake: { id: "cake" },
    lighthouse: { id: "lighthouse" },
    bonsai: { id: "bonsai" },
  },
}));

vi.mock("@/components/scene/stage", () => ({
  createStage: (_canvas: HTMLCanvasElement, options: { motion?: boolean }) => {
    calls.created.push({ motion: options.motion });
    return {
      animated: false,
      blockCount: 1,
      busy: false,
      codePixels: () => null,
      dispose: () => undefined,
      fixSize: () => undefined,
      info: () => ({ cached: 1, geometries: 1, programs: 1, textures: 1 }),
      prebuild: () => undefined,
      render: () => undefined,
      resize: () => undefined,
      setFrame: () => undefined,
      setOptions: () => undefined,
      setTurn: (turn: number) => {
        calls.turns.push(turn);
      },
      show: () => Promise.resolve(true),
      snapshot: () => "",
    };
  },
}));

const { SceneEmbed } = await import("@/components/scene/qr-scenes-embed");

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
let reduce = false;

beforeEach(() => {
  calls.created = [];
  calls.turns = [];
  reduce = false;
  vi.stubGlobal("ResizeObserver", Observer);
  vi.stubGlobal("IntersectionObserver", Observer);
  vi.stubGlobal("requestAnimationFrame", () => 1);
  vi.stubGlobal("cancelAnimationFrame", () => undefined);
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduce && query.includes("prefers-reduced-motion"),
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

async function draw() {
  await act(async () => {
    root.render(
      <NextIntlClientProvider locale="en" messages={en}>
        <SceneEmbed />
      </NextIntlClientProvider>,
    );
    // The stage and the scenes load through dynamic imports
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  const canvas = container.querySelector("canvas");
  if (!canvas) throw new Error("no canvas");
  return canvas;
}

const press = (target: EventTarget, key: string) =>
  act(() => {
    target.dispatchEvent(
      new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
    );
  });

describe("the framed scene", () => {
  it("turns once on Space when the focus is on its canvas", async () => {
    const canvas = await draw();
    expect(canvas.getAttribute("aria-pressed")).toBe("false");
    canvas.focus();
    press(canvas, " ");
    // Heading for the code; it used to be turned straight back
    expect(canvas.getAttribute("aria-pressed")).toBe("true");
    press(canvas, " ");
    expect(canvas.getAttribute("aria-pressed")).toBe("false");
    press(canvas, "Enter");
    expect(canvas.getAttribute("aria-pressed")).toBe("true");
  });

  it("turns on Space when the focus is elsewhere in the frame", async () => {
    const canvas = await draw();
    press(document.body, " ");
    expect(canvas.getAttribute("aria-pressed")).toBe("true");
    const link = container.querySelector("a");
    if (!link) throw new Error("no link back");
    press(link, " ");
    expect(canvas.getAttribute("aria-pressed")).toBe("false");
  });

  it("opens the default scene for a scene that isn't on the page, with no error", async () => {
    const errors = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    window.history.replaceState(
      null,
      "",
      "/sekai/embed?scene=bonsai&colour=maple&light=night#link=https%3A%2F%2Fexample.com%2Fmenu",
    );
    try {
      const canvas = await draw();
      expect(canvas.getAttribute("aria-label")).toContain("Castle");
      const back = container.querySelector("a")?.getAttribute("href") ?? "";
      expect(back).toContain("?scene=castle&");
      expect(back).not.toContain("bonsai");
      // The link still comes through
      expect(back).toContain("#link=https%3A%2F%2Fexample.com%2Fmenu");
      expect(errors).not.toHaveBeenCalled();
    } finally {
      window.history.replaceState(null, "", "/");
      errors.mockRestore();
    }
  });

  it("opens a released scene as its link says", async () => {
    window.history.replaceState(
      null,
      "",
      "/sekai/embed?scene=diwali&colour=peacock&light=night",
    );
    try {
      const canvas = await draw();
      expect(canvas.getAttribute("aria-label")).toContain("Diwali");
      const back = container.querySelector("a")?.getAttribute("href") ?? "";
      expect(back).toContain("?scene=diwali&colour=peacock&light=night");
    } finally {
      window.history.replaceState(null, "", "/");
    }
  });

  it("has nothing but the scene and the link back", async () => {
    await draw();
    expect(container.querySelectorAll("header, nav, footer")).toHaveLength(0);
    const links = [...container.querySelectorAll("a")];
    expect(links).toHaveLength(1);
    expect(links[0]?.getAttribute("href")).toContain("https://qrdx.dev/sekai?");
    expect(links[0]?.getAttribute("target")).toBe("_blank");
  });
});

describe("reduced motion", () => {
  it("makes the stage with motion as usual, and a turn swings", async () => {
    const canvas = await draw();
    expect(calls.created).toEqual([{ motion: true }]);
    calls.turns = [];
    press(canvas, " ");
    // A tween: nothing has moved yet (frames are stubbed out here)
    expect(calls.turns.filter((turn) => turn === 1)).toHaveLength(0);
  });

  it("makes the stage without motion, and a turn jumps to its end", async () => {
    reduce = true;
    const canvas = await draw();
    // One stage, made still: no blur pass, no snow, smoke or twinkle
    expect(calls.created).toEqual([{ motion: false }]);
    calls.turns = [];
    press(canvas, " ");
    expect(calls.turns).toEqual([1]);
    expect(canvas.dataset.turnPhase).toBe("facing");
    press(canvas, " ");
    expect(calls.turns).toEqual([1, 0]);
    expect(canvas.dataset.turnPhase).toBe("angle");
  });
});
