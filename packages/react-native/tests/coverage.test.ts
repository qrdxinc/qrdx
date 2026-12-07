// Every style the engine draws, through the mapping: each SVG tag must
// become a react-native-svg component, each attribute a prop it reads (or
// one listed below as having no effect), and text must only sit inside
// <Text>, where React Native allows it. A tag or attribute the engine starts
// writing fails here until it's checked against react-native-svg.

import { resolveQRCodeProps } from "qrdx/core";
import { isValidElement, type ReactElement } from "react";
import { describe, expect, it as test } from "vitest";
import { type SVGNode, toElement, toSVGNodes } from "../src/svg-tree";
import { DESIGNS, type Design } from "./designs";

/** Attributes react-native-svg draws, by the name the engine writes. */
const DRAWN = new Set([
  "clip-path",
  "clip-rule",
  "cx",
  "cy",
  "d",
  "fill",
  "fill-opacity",
  "fill-rule",
  "font-family",
  "font-size",
  "font-weight",
  "fx",
  "fy",
  "gradientUnits",
  "height",
  "href",
  "id",
  "offset",
  "opacity",
  "patternUnits",
  "points",
  "preserveAspectRatio",
  "r",
  "rx",
  "ry",
  "stop-color",
  "stop-opacity",
  "stroke",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-width",
  "text-anchor",
  "transform",
  "viewBox",
  "width",
  "x",
  "x1",
  "x2",
  "y",
  "y1",
  "y2",
]);

/**
 * Attributes react-native-svg takes without an effect. The angular
 * gradient's wedges ask for crisp edges; React Native smooths them, which
 * can leave faint seams between wedges.
 */
const NO_EFFECT = new Set(["shape-rendering"]);

/** Attributes the mapping leaves out on purpose (svg-tree.ts). */
const LEFT_OUT = /^(?:xmlns(?::.*)?|class|data-.*|filter)$/;

const TEXT_COMPONENTS = new Set(["Text", "TSpan", "TextPath"]);

interface Seen {
  tags: Set<string>;
  attributes: Set<string>;
}

function collect(nodes: (SVGNode | string)[], seen: Seen) {
  for (const node of nodes) {
    if (typeof node !== "string") {
      seen.tags.add(node.tag);
      for (const name of Object.keys(node.attributes)) {
        seen.attributes.add(name);
      }
      collect(node.children, seen);
    }
  }
}

/** Components used, and any string that isn't inside a text component. */
function walk(
  element: ReactElement,
  components: Set<string>,
  strays: string[]
) {
  const type = element.type as string;
  components.add(type);
  const { children } = element.props as { children?: unknown };
  const list =
    children === undefined
      ? []
      : Array.isArray(children)
        ? children.flat()
        : [children];
  for (const child of list) {
    if (isValidElement(child)) {
      walk(child, components, strays);
    } else if (typeof child === "string" && !TEXT_COMPONENTS.has(type)) {
      strays.push(`${type}: ${child}`);
    }
  }
}

/**
 * Designs per test: the official frames run in batches, so no one test is
 * slow on a busy CI runner.
 */
const BATCH = 100;

const CASES = Object.entries(DESIGNS).flatMap(([category, designs]) => {
  const entries = Object.entries(designs);
  if (entries.length <= BATCH) {
    return [[category, designs] as const];
  }
  const batches: (readonly [string, Record<string, Design>])[] = [];
  for (let start = 0; start < entries.length; start += BATCH) {
    const batch = entries.slice(start, start + BATCH);
    batches.push([
      `${category} ${start + 1}–${start + batch.length}`,
      Object.fromEntries(batch),
    ]);
  }
  return batches;
});

describe.each(CASES)("%s", (category, designs) => {
  test(`draws every design (${Object.keys(designs).length})`, () => {
    const seen: Seen = { tags: new Set(), attributes: new Set() };
    const components = new Set<string>();
    const strays: string[] = [];
    let texts = 0;
    for (const [name, design] of Object.entries(designs)) {
      const options = resolveQRCodeProps({
        value: "https://qrdx.dev",
        size: 256,
        ...design,
      });
      const nodes = toSVGNodes(options);
      expect(nodes, name).toHaveLength(1);
      collect(nodes, seen);
      const root = nodes[0] as SVGNode;
      expect(root.tag, name).toBe("svg");
      const element = toElement(root);
      walk(element, components, strays);
      texts += JSON.stringify(nodes).split('"tag":"text"').length - 1;
    }
    const unknownTags = [...seen.tags].filter(
      (tag) =>
        ![
          "svg",
          "g",
          "defs",
          "path",
          "rect",
          "circle",
          "clipPath",
          "polygon",
          "image",
          "linearGradient",
          "radialGradient",
          "stop",
          "pattern",
          "text",
        ].includes(tag)
    );
    expect(unknownTags, "tags the mapping hasn't been checked with").toEqual(
      []
    );
    const unknownAttributes = [...seen.attributes].filter(
      (name) => !(DRAWN.has(name) || NO_EFFECT.has(name) || LEFT_OUT.test(name))
    );
    expect(
      unknownAttributes,
      "attributes not checked against react-native-svg"
    ).toEqual([]);
    expect(strays, "text outside a text component").toEqual([]);
    expect([...components].every((type) => typeof type === "string")).toBe(
      true
    );
    // Frames write their label as <text>, and only frames do
    if (category === "frames" || category.startsWith("official frames")) {
      expect(texts).toBeGreaterThan(0);
    }
  });
});

test("covers every category the engine has", () => {
  expect(Object.keys(DESIGNS)).toEqual([
    "default",
    "dot patterns",
    "eye shapes",
    "eye centres",
    "colours",
    "gradients",
    "image fills",
    "palettes",
    "finishes",
    "shapes",
    "looks",
    "logos",
    "art",
    "frames",
    "official frames",
  ]);
  expect(Object.keys(DESIGNS["dot patterns"] ?? {})).toHaveLength(25);
  expect(Object.keys(DESIGNS["eye shapes"] ?? {})).toHaveLength(22);
  expect(Object.keys(DESIGNS["eye centres"] ?? {})).toHaveLength(22);
  expect(Object.keys(DESIGNS.frames ?? {})).toHaveLength(25);
  expect(Object.keys(DESIGNS["official frames"] ?? {})).toHaveLength(1114);
});
