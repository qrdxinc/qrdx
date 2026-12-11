// @vitest-environment jsdom
// Where the season's chips and corner character go on the playground
// (components/seasonal/playground-layer.tsx, findCanvas). The editor marks
// its live canvas with data-season-canvas: desktop's canvas column, the
// phone's stage (components/editor.tsx, components/qr-preview-panel.tsx).
// The first HTML's snapshot of the editor is an inert copy and is never the
// canvas. The markup the layer read before stays as a fallback.
import { afterEach, describe, expect, it } from "vitest";
import { findCanvas } from "@/components/seasonal/playground-layer";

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
