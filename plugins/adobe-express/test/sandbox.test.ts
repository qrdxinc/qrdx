// The document sandbox (src/sandbox) against a fake of Adobe Express's
// document API (fakes/express-document-sdk.ts, wired in by vitest.config.ts).

import { beforeEach, describe, expect, it } from "vitest";
import { svgToVector, type VectorArt } from "../src/core/vector";
import { sandboxApi } from "../src/sandbox/api";
import { exposed } from "./fakes/add-on-sdk-document-sandbox";
import {
  type FakeArtboard,
  FakeGroup,
  FakeImage,
  FakePath,
  FillRule,
  resetFakeDocument,
  state,
} from "./fakes/express-document-sdk";

const BLACK = { red: 0, green: 0, blue: 0, alpha: 1 };
const WHITE = { red: 1, green: 1, blue: 1, alpha: 1 };

function art(
  layers: VectorArt["layers"],
  width = 200,
  height = 200
): VectorArt {
  return { width, height, layers };
}

function children(): unknown[] {
  return state.insertionParent.children.items;
}

beforeEach(() => resetFakeDocument(1080, 1080));

describe("the sandbox entry", () => {
  it("hands the panel the insert functions", async () => {
    await import("../src/sandbox/code");
    expect(exposed.api).toBe(sandboxApi);
    expect(Object.keys(exposed.api as object).sort()).toEqual([
      "insertImage",
      "insertVector",
    ]);
  });
});

describe("insertVector", () => {
  it("draws one filled path per layer in a group, centered and selected", () => {
    const drawing = art([
      {
        d: "M0 0L200 0L200 200L0 200Z",
        color: WHITE,
        bounds: { x: 0, y: 0, width: 200, height: 200 },
      },
      {
        d: "M20 20L60 20L60 60L20 60Z",
        color: BLACK,
        bounds: { x: 20, y: 20, width: 40, height: 40 },
      },
    ]);
    sandboxApi.insertVector(drawing);

    expect(children()).toHaveLength(1);
    const group = children()[0] as FakeGroup;
    expect(group).toBeInstanceOf(FakeGroup);
    expect(state.selection).toBe(group);
    const paths = group.children.items as FakePath[];
    expect(paths.map((path) => path.path)).toEqual(
      drawing.layers.map((layer) => layer.d)
    );
    for (const [index, path] of paths.entries()) {
      expect(path.fill).toEqual({
        type: "Color",
        color: drawing.layers[index]?.color,
      });
      // createPath's default stroke would outline every module.
      expect(path.stroke).toBeUndefined();
      expect(path.fillRule).toBe(FillRule.nonZero);
      // Paths keep the code's coordinates, so they line up inside the group.
      expect(path.translation).toEqual({ x: 0, y: 0 });
    }
    // The 200 × 200 code sits in the middle of the 1080 × 1080 page.
    expect(group.boundsInParent).toEqual({
      x: 440,
      y: 440,
      width: 200,
      height: 200,
    });
  });

  it("places the code's box, not just what's drawn, when the corners are empty", () => {
    // A transparent background: only the modules are drawn, 20 px in.
    sandboxApi.insertVector(
      art([
        {
          d: "M20 20L180 20L180 180L20 180Z",
          color: BLACK,
          bounds: { x: 20, y: 20, width: 160, height: 160 },
        },
      ])
    );
    const path = children()[0] as FakePath;
    expect(path).toBeInstanceOf(FakePath);
    // One layer goes in as the path itself, without a group.
    expect(state.log).not.toContain("createGroup");
    expect(path.boundsInParent.x).toBe(460);
    expect(path.boundsInParent.y).toBe(460);
    expect(state.selection).toBe(path);
  });

  it("goes in at the corner of a parent without a size", () => {
    const parent = new FakeGroup();
    state.insertionParent = parent as unknown as FakeArtboard;
    sandboxApi.insertVector(
      art([
        {
          d: "M0 0L10 0L10 10Z",
          color: BLACK,
          bounds: { x: 0, y: 0, width: 10, height: 10 },
        },
      ])
    );
    const path = parent.children.items[0] as FakePath;
    expect(path.boundsInParent.x).toBe(0);
    expect(path.boundsInParent.y).toBe(0);
  });

  it("refuses a drawing with nothing in it", () => {
    expect(() => sandboxApi.insertVector(art([]))).toThrow(/nothing to draw/);
    expect(children()).toHaveLength(0);
  });

  it("draws a real code: every layer of the flattened SVG", () => {
    const markup =
      '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><rect width="100" height="100" fill="#FFFFFF"/><g fill="#123456"><rect x="10" y="10" width="20" height="20"/><circle cx="70" cy="70" r="10"/></g></svg>';
    const result = svgToVector(markup);
    if (!result.ok) throw new Error(result.detail);
    sandboxApi.insertVector(result.art);
    const group = children()[0] as FakeGroup;
    const fills = (group.children.items as FakePath[]).map(
      (path) => (path.fill as { color: unknown }).color
    );
    expect(fills).toEqual([
      WHITE,
      { red: 0x12 / 255, green: 0x34 / 255, blue: 0x56 / 255, alpha: 1 },
    ]);
  });
});

describe("insertImage", () => {
  it("adds the PNG at the given size, centered, from inside keepContentActiveDuringAsync", async () => {
    const png = new Blob([new Uint8Array([137, 80, 78, 71])], {
      type: "image/png",
    });
    await sandboxApi.insertImage(png, 400, 400);
    expect(state.log).toEqual([
      "loadBitmapImage",
      "createImageContainer:active",
    ]);
    const image = children()[0] as FakeImage;
    expect(image).toBeInstanceOf(FakeImage);
    expect(image.bitmap.blob).toBe(png);
    expect(image.boundsInParent).toEqual({
      x: 340,
      y: 340,
      width: 400,
      height: 400,
    });
    expect(state.selection).toBe(image);
  });

  it("keeps a frame's taller shape", async () => {
    resetFakeDocument(1080, 1920);
    const png = new Blob([new Uint8Array([1])], { type: "image/png" });
    await sandboxApi.insertImage(png, 400, 458);
    const image = children()[0] as FakeImage;
    expect(image.boundsInParent).toEqual({
      x: 340,
      y: 731,
      width: 400,
      height: 458,
    });
  });
});
