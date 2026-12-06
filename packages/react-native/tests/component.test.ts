import { toSVGString } from "qrdx/core";
import { createElement, createRef, type Ref } from "react";
import {
  act,
  create,
  type ReactTestInstance,
  type ReactTestRenderer,
} from "react-test-renderer";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
  createHandle,
  QRCode,
  type QRCodeHandle,
  type QRCodeProps,
} from "../src/index";
import { pngSize, splitProps } from "../src/qr-code";
import { PNG_DATA_URL } from "./designs";

// react-test-renderer 19 says once that it's deprecated; nothing else
// React logs is expected, so anything else fails the test
let errors: unknown[][] = [];
beforeAll(() => {
  vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
    if (!String(args[0]).includes("react-test-renderer is deprecated")) {
      errors.push(args);
    }
  });
});
afterEach(() => {
  expect(errors).toEqual([]);
  errors = [];
});

/** A stand-in for react-native-svg's Svg instance: what toDataURL gets. */
function fakeSvg(base64 = "iVBORw0KGgo=") {
  const calls: unknown[] = [];
  return {
    calls,
    toDataURL(callback: (base64: string) => void, options?: object) {
      calls.push(options);
      callback(base64);
    },
  };
}

function render(
  props: QRCodeProps,
  ref?: Ref<QRCodeHandle>,
  svg = fakeSvg()
): { renderer: ReactTestRenderer; svg: ReturnType<typeof fakeSvg> } {
  let renderer: ReactTestRenderer | undefined;
  act(() => {
    renderer = create(createElement(QRCode, { ...props, ref }), {
      // Refs to the host "Svg" get the stand-in, as React Native's would
      // get react-native-svg's instance
      createNodeMock: (element: { type: unknown }) =>
        element.type === "Svg" ? svg : null,
    });
  });
  if (!renderer) {
    throw new Error("Nothing rendered");
  }
  return { renderer, svg };
}

describe("<QRCode>", () => {
  it("draws the default code", () => {
    const { renderer } = render({ value: "hi", size: 64 });
    expect(renderer.toJSON()).toMatchSnapshot();
  });

  it("draws a gradient with a logo", () => {
    const { renderer } = render({
      value: "hi",
      size: 64,
      bodyPattern: "rounded",
      cornerEyePattern: "leaf",
      fgColor: {
        type: "linear",
        angle: 45,
        stops: [
          { color: "#1d4ed8", offset: 0 },
          { color: "#9333ea", offset: 100 },
        ],
      },
      logo: PNG_DATA_URL,
      logoOptions: { shape: "circle" },
    });
    expect(renderer.toJSON()).toMatchSnapshot();
  });

  it("draws a frame with its label", () => {
    const { renderer } = render({
      value: "hi",
      size: 64,
      bodyPattern: "square",
      frame: { style: "banner-bottom", text: "Scan me" },
    });
    expect(renderer.toJSON()).toMatchSnapshot();
  });

  it("puts view props on the Svg and design props in the drawing", () => {
    const { renderer } = render({
      value: "https://qrdx.dev",
      size: 120,
      style: { margin: 12 },
      testID: "code",
      accessibilityLabel: "QR code for qrdx.dev",
    });
    const svg = renderer.root.findByType("Svg" as never);
    expect(svg.props).toMatchObject({
      width: "120",
      height: "120",
      viewBox: "0 0 120 120",
      style: { margin: 12 },
      testID: "code",
      accessibilityLabel: "QR code for qrdx.dev",
    });
    expect(svg.props).not.toHaveProperty("value");
    expect(svg.props).not.toHaveProperty("size");
  });

  it("draws the elements toSVGString writes, in the same order", () => {
    const props = {
      value: "https://qrdx.dev",
      bodyPattern: "diamond",
    } as const;
    const { renderer } = render(props);
    const written = (toSVGString(props).match(/<[a-zA-Z]+/g) ?? []).map((tag) =>
      tag.slice(1)
    );
    const drawn = renderer.root
      .findAll(
        (instance: ReactTestInstance) => typeof instance.type === "string"
      )
      .map((instance: ReactTestInstance) => {
        const name = instance.type as string;
        return name.charAt(0).toLowerCase() + name.slice(1);
      });
    expect(drawn).toEqual(written);
  });

  it("splits props by the engine's design props", () => {
    expect(
      splitProps({
        value: "x",
        logo: PNG_DATA_URL,
        scale: 2,
        style: { flex: 1 },
        testID: "t",
      })
    ).toEqual({
      design: { value: "x", logo: PNG_DATA_URL, scale: 2 },
      view: { style: { flex: 1 }, testID: "t" },
    });
  });
});

describe("toPNG", () => {
  it("resolves react-native-svg's base64 PNG", async () => {
    const ref = createRef<QRCodeHandle>();
    const { svg } = render({ value: "hi", size: 100 }, ref, fakeSvg("AAAA"));
    await expect(ref.current?.toPNG()).resolves.toBe("AAAA");
    expect(svg.calls).toEqual([undefined]);
  });

  it("asks for the PNG width, the height following the frame", async () => {
    const ref = createRef<QRCodeHandle>();
    const { svg } = render(
      { value: "hi", size: 100, frame: { style: "banner-bottom" } },
      ref
    );
    await ref.current?.toPNG({ width: 1024 });
    const [options] = svg.calls as { width: number; height: number }[];
    expect(options?.width).toBe(1024);
    expect(options?.height).toBeGreaterThan(1024);
  });

  it("gives a data URL", async () => {
    const ref = createRef<QRCodeHandle>();
    render({ value: "hi" }, ref, fakeSvg("QUJD"));
    await expect(ref.current?.toDataURL()).resolves.toBe(
      "data:image/png;base64,QUJD"
    );
  });

  it("gives the SVG markup for the props on screen", () => {
    const ref = createRef<QRCodeHandle>();
    const { renderer } = render({ value: "first" }, ref);
    act(() => {
      renderer.update(
        createElement(QRCode, { value: "second", size: 80, ref })
      );
    });
    expect(ref.current?.toSVG()).toBe(
      toSVGString({ value: "second", size: 80 })
    );
  });

  it("refuses a width that isn't a positive number", async () => {
    const ref = createRef<QRCodeHandle>();
    render({ value: "hi" }, ref);
    await expect(ref.current?.toPNG({ width: 0 })).rejects.toThrow(
      "the PNG width must be a positive number, not 0"
    );
  });

  it("rejects when the code isn't mounted", async () => {
    const handle = createHandle(
      { current: null },
      { current: { options: { value: "x" }, width: 1, height: 1 } }
    );
    await expect(handle.toPNG()).rejects.toThrow("the code isn't mounted");
  });

  it("keeps a square PNG square", () => {
    expect(pngSize({ width: 256, height: 256 }, { width: 300.4 })).toEqual({
      width: 300,
      height: 300,
    });
    expect(pngSize({ width: 256, height: 256 })).toBeUndefined();
  });
});
