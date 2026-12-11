// @vitest-environment jsdom
// Where the season's chips and corner character go on the playground
// (components/seasonal/playground-layer.tsx, findCanvas). The editor marks
// its live canvas with data-season-canvas: the canvas column, on desktop and
// on phones (components/editor.tsx).
// The first HTML's snapshot of the editor is an inert copy and is never the
// canvas. The markup the layer read before stays as a fallback.
import { afterEach, describe, expect, it } from "vitest";
import {
  cornerFloor,
  findCanvas,
} from "@/components/seasonal/playground-layer";

function mount(html: string) {
  const main = document.createElement("main");
  main.innerHTML = html;
  document.body.append(main);
  return main;
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("the season layer's canvas on the playground", () => {
  it("takes the element the editor marks", () => {
    const main = mount(`
      <div class="qx-pg-canvas-col">
        <div class="qx-pg-canvas">
          <div class="qx-pg-stage" data-season-canvas id="stage"></div>
        </div>
      </div>`);
    expect(findCanvas(main)?.id).toBe("stage");
  });

  it("skips the inert snapshot for the live editor's canvas", () => {
    const main = mount(`
      <div class="contents" inert>
        <div class="qx-pg-stage" data-season-canvas id="snapshot"></div>
      </div>
      <div class="qx-pg-canvas-col" data-season-canvas id="live"></div>`);
    expect(findCanvas(main)?.id).toBe("live");
  });

  it("finds nothing while only the snapshot is there", () => {
    const main = mount(`
      <div class="contents" inert>
        <div class="qx-pg-stage" data-season-canvas></div>
      </div>`);
    expect(findCanvas(main)).toBeNull();
  });

  it("falls back to the last resizable panel's first positioned element", () => {
    const main = mount(`
      <div data-slot="resizable-panel-group">
        <div data-slot="resizable-panel"></div>
        <div data-slot="resizable-panel">
          <div style="position: relative" id="preview"></div>
        </div>
      </div>`);
    expect(findCanvas(main)?.id).toBe("preview");
  });

  it("falls back to the phone's active Preview tab", () => {
    const main = mount(`
      <div data-slot="tabs-content" data-state="active" id="x-content-preview">
        <div><div style="position: relative" id="preview"></div></div>
      </div>`);
    expect(findCanvas(main)?.id).toBe("preview");
  });
});

// A corner piece stands ON a drawn line (cornerFloor): the score box's top
// border when there is one under it, else the phone canvas's bottom rule
// over the tabs, else (desktop, no drawn line) the layer's own bottom edge,
// the window's. jsdom has no layout, so the boxes are given.
function boxed(
  el: Element,
  left: number,
  top: number,
  right: number,
  bottom: number,
) {
  el.getBoundingClientRect = () =>
    new DOMRect(left, top, right - left, bottom - top);
}

describe("where the corner piece stands", () => {
  const snowman = { width: 38, right: 18 };

  function phone({ score }: { score: boolean }) {
    const main = mount(`
      <div data-season-canvas data-season-floor="bottom" style="border-bottom: 1px solid #333">
        <div class="qx-pg-stage"></div>
        ${score ? '<div class="qx-pg-score" data-season-floor="top" style="border: 1px solid #333"></div>' : ""}
      </div>`);
    const canvas = main.querySelector<HTMLElement>("[data-season-canvas]")!;
    // The 390 px phone canvas: 53 to 390, its rule the last pixel.
    boxed(canvas, 0, 53, 390, 390);
    const box = main.querySelector(".qx-pg-score");
    if (box) boxed(box, 12, 326, 378, 378);
    // The layer covers the canvas inside its border.
    return { canvas, layer: new DOMRect(0, 53, 390, 336) };
  }

  it("stands on the canvas's bottom rule, its end 12 px in", () => {
    const { canvas, layer } = phone({ score: false });
    expect(cornerFloor(canvas, layer, snowman)).toEqual({
      bottom: 0,
      right: 12,
      line: canvas,
    });
  });

  it("stands on the score box's top border, its end on the box's end", () => {
    const { canvas, layer } = phone({ score: true });
    const floor = cornerFloor(canvas, layer, snowman);
    expect(floor.line).toBe(canvas.querySelector(".qx-pg-score"));
    // Its base on the box's top border (326), from the layer's bottom (389).
    expect(floor.bottom).toBe(63);
    expect(floor.right).toBe(12);
  });

  it("keeps the window's edge where no drawn line runs under it (desktop)", () => {
    const main = mount(`
      <div data-season-canvas data-season-floor="bottom">
        <div class="qx-pg-score" data-season-floor="top" style="border: 1px solid #333"></div>
      </div>`);
    const canvas = main.querySelector<HTMLElement>("[data-season-canvas]")!;
    boxed(canvas, 489, 57, 1440, 900);
    // The score box sits in the middle, nowhere near the corner.
    boxed(main.querySelector(".qx-pg-score")!, 744, 816, 1184, 880);
    expect(
      cornerFloor(canvas, new DOMRect(489, 57, 951, 843), snowman),
    ).toEqual({ bottom: 0, right: 18, line: null });
  });
});
