import { createElement, isValidElement, type ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  nativeFontFamily,
  type SVGNode,
  toElement,
  toProps,
  viewportTransform,
} from "../src/svg-tree";

type Props = Record<string, unknown> & { children?: unknown };

const node = (
  tag: string,
  attributes: Record<string, string> = {},
  children: (SVGNode | string)[] = []
): SVGNode => ({ tag, attributes, children });

/** An element's children, flattened, as createElement stored them. */
const kids = (element: ReactElement): unknown[] => {
  const { children } = element.props as Props;
  if (children === undefined) {
    return [];
  }
  return Array.isArray(children) ? children.flat() : [children];
};

const elementAt = (element: ReactElement, ...path: number[]) => {
  let current: unknown = element;
  for (const index of path) {
    current = kids(current as ReactElement)[index];
  }
  if (!isValidElement(current)) {
    throw new Error(`No element at ${path.join(".")}`);
  }
  return current as ReactElement<Props>;
};

describe("attribute names", () => {
  it("camel-cases dashed and namespaced SVG attributes", () => {
    expect(
      toProps({
        "fill-rule": "evenodd",
        "clip-rule": "evenodd",
        "stop-color": "#000",
        "stop-opacity": "0.5",
        "stroke-linejoin": "round",
        "font-size": "12",
        "text-anchor": "middle",
        viewBox: "0 0 10 10",
        preserveAspectRatio: "none",
        gradientUnits: "userSpaceOnUse",
      })
    ).toEqual({
      fillRule: "evenodd",
      clipRule: "evenodd",
      stopColor: "#000",
      stopOpacity: "0.5",
      strokeLinejoin: "round",
      fontSize: "12",
      textAnchor: "middle",
      viewBox: "0 0 10 10",
      preserveAspectRatio: "none",
      gradientUnits: "userSpaceOnUse",
    });
  });

  it("reads xlink:href as href", () => {
    expect(toProps({ "xlink:href": "https://qrdx.dev/a.png" })).toEqual({
      href: "https://qrdx.dev/a.png",
    });
  });

  it("leaves out namespaces, classes, data- markers and filters", () => {
    expect(
      toProps({
        xmlns: "http://www.w3.org/2000/svg",
        "xmlns:xlink": "http://www.w3.org/1999/xlink",
        class: "qr",
        "data-qrdx-frame": "banner-bottom",
        "data-arc": "300 4",
        filter: "url(#blur)",
        fill: "#000",
      })
    ).toEqual({ fill: "#000" });
  });

  it("turns CSS text into props, CSS winning over attributes", () => {
    expect(
      toProps({ fill: "#000", style: "fill: #f00; stroke-width:2;;" })
    ).toEqual({ fill: "#f00", strokeWidth: "2" });
  });
});

describe("font families", () => {
  it("draws the engine's system stack in the system font", () => {
    expect(
      nativeFontFamily(
        "system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif"
      )
    ).toBeUndefined();
    expect(
      toProps({ "font-family": "system-ui, sans-serif", "font-weight": "700" })
    ).toEqual({ fontWeight: "700" });
  });

  it("keeps the first family of any other stack, unquoted", () => {
    expect(nativeFontFamily("Georgia, serif")).toBe("Georgia");
    expect(nativeFontFamily("'Helvetica Neue', Arial")).toBe("Helvetica Neue");
    expect(nativeFontFamily('"Avenir Next"')).toBe("Avenir Next");
  });
});

describe("nested <svg> viewports", () => {
  it("moves a viewport the size of its viewBox", () => {
    expect(
      viewportTransform({
        x: "30.72",
        y: "30.72",
        width: "256",
        height: "256",
        viewBox: "0 0 256 256",
      })
    ).toBe("translate(30.72 30.72) scale(1 1)");
  });

  it("scales the viewBox to the viewport, centred when it meets", () => {
    expect(
      viewportTransform({ width: "200", height: "100", viewBox: "0 0 50 50" })
    ).toBe("translate(50 0) scale(2 2)");
    expect(
      viewportTransform({
        width: "200",
        height: "100",
        viewBox: "0 0 50 50",
        preserveAspectRatio: "xMinYMin meet",
      })
    ).toBe("translate(0 0) scale(2 2)");
    expect(
      viewportTransform({
        width: "200",
        height: "100",
        viewBox: "0 0 50 50",
        preserveAspectRatio: "xMidYMid slice",
      })
    ).toBe("translate(0 -50) scale(4 4)");
    expect(
      viewportTransform({
        width: "200",
        height: "100",
        viewBox: "10 10 50 50",
        preserveAspectRatio: "none",
      })
    ).toBe("translate(-40 -20) scale(4 2)");
  });

  it("only moves a viewport without a usable viewBox", () => {
    expect(viewportTransform({ x: "5", y: "6" })).toBe("translate(5 6)");
    expect(viewportTransform({ x: "5", viewBox: "0 0 0 10" })).toBe(
      "translate(5 0)"
    );
  });

  it("draws a nested <svg> as a group clipped to its viewport", () => {
    const root = node(
      "svg",
      { width: "100", height: "120", viewBox: "0 0 100 120" },
      [
        node(
          "svg",
          {
            x: "10",
            y: "10",
            width: "80",
            height: "80",
            viewBox: "0 0 80 80",
            xmlns: "http://www.w3.org/2000/svg",
          },
          [node("rect", { width: "80", height: "80", fill: "#fff" })]
        ),
      ]
    );
    const svg = toElement(root);
    expect(svg.type).toBe("Svg");
    const group = elementAt(svg, 0);
    expect(group.type).toBe("G");
    expect(group.props).not.toHaveProperty("x");
    const defs = elementAt(group, 0);
    expect(defs.type).toBe("Defs");
    const clip = elementAt(defs, 0);
    expect(clip.type).toBe("ClipPath");
    expect(elementAt(clip, 0).props).toMatchObject({
      x: 10,
      y: 10,
      width: "80",
      height: "80",
    });
    const clipped = elementAt(group, 1);
    expect(clipped.props.clipPath).toBe(`url(#${clip.props.id})`);
    const moved = elementAt(clipped, 0);
    expect(moved.props.transform).toBe("translate(10 10) scale(1 1)");
    expect(elementAt(moved, 0).type).toBe("Rect");
  });

  it("gives each nested viewport its own clip id", () => {
    const inner = () =>
      node("svg", { width: "10", height: "10", viewBox: "0 0 10 10" });
    const svg = toElement(
      node("svg", { width: "20", height: "20" }, [inner(), inner()])
    );
    const ids = [0, 1].map(
      (index) => elementAt(svg, index, 0, 0).props.id as string
    );
    expect(new Set(ids).size).toBe(2);
  });
});

describe("elements", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    (globalThis as { __DEV__?: boolean }).__DEV__ = undefined;
  });

  it("puts the root's size and viewBox on the Svg, view props after them", () => {
    const ref = { current: null };
    const svg = toElement(
      node("svg", {
        width: "256",
        height: "256",
        viewBox: "0 0 256 256",
        xmlns: "http://www.w3.org/2000/svg",
      }),
      { style: { margin: 8 }, testID: "qr" },
      ref
    );
    expect(svg.type).toBe("Svg");
    expect(svg.props).toEqual({
      width: "256",
      height: "256",
      viewBox: "0 0 256 256",
      style: { margin: 8 },
      testID: "qr",
      // React 19 keeps ref among the props
      ref,
    });
  });

  it("keeps text only inside text elements", () => {
    const svg = toElement(
      node("svg", {}, [
        "stray",
        node("g", {}, ["also stray", node("text", { x: "1" }, ["Scan me"])]),
      ])
    );
    expect(kids(svg)).toHaveLength(1);
    const group = elementAt(svg, 0);
    expect(kids(group)).toHaveLength(1);
    const text = elementAt(group, 0);
    expect(text.type).toBe("Text");
    expect(kids(text)).toEqual(["Scan me"]);
  });

  it("leaves out a tag react-native-svg can't draw, warning once in dev", () => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = true;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const root = node("svg", {}, [
      node("defs", {}, [node("filter", { id: "f" }, [node("feGaussianBlur")])]),
      node("rect", { width: "1", height: "1", filter: "url(#f)" }),
      node("foreignObject"),
      node("foreignObject"),
    ]);
    const svg = toElement(root);
    expect(kids(elementAt(svg, 0))).toEqual([]);
    expect(elementAt(svg, 1).props).toEqual({ width: "1", height: "1" });
    expect(kids(svg)).toHaveLength(2);
    expect(warn.mock.calls.map(([message]) => message)).toEqual([
      "@qrdx/react-native: <filter> isn't drawn in React Native; the code is drawn without it.",
      "@qrdx/react-native: <foreignObject> isn't drawn in React Native; the code is drawn without it.",
    ]);
  });

  it("stays quiet outside dev", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    toElement(node("svg", {}, [node("marquee")]));
    expect(warn).not.toHaveBeenCalled();
  });

  it("builds plain elements with createElement", () => {
    const svg = toElement(node("svg", {}, [node("path", { d: "M0 0h1" })]));
    expect(elementAt(svg, 0)).toEqual(createElement("Path", { d: "M0 0h1" }));
  });
});
