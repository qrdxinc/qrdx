// The engine's drawing as react-native-svg elements. `createQRCodeTree`
// builds the code as plain nodes and `toHyperscript` names and values their
// attributes the way the web markup writes them (`fill-rule`, `stop-color`,
// CSS text). This module turns that into react-native-svg's components and
// prop names, so React Native draws the same SVG the web does.

import { createQRCodeTree, type QRSVGOptions, toHyperscript } from "qrdx/core";
import {
  type ComponentType,
  createElement,
  type ReactElement,
  type ReactNode,
  type Ref,
} from "react";
import {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  Image,
  Line,
  LinearGradient,
  Marker,
  Mask,
  Path,
  Pattern,
  Polygon,
  Polyline,
  RadialGradient,
  Rect,
  Stop,
  Svg,
  Symbol as SvgSymbol,
  Text,
  TextPath,
  TSpan,
  Use,
} from "react-native-svg";

/** One SVG element as the engine writes it: tag, attributes, children. */
export interface SVGNode {
  tag: string;
  /** Attribute names and values as they appear in the SVG markup */
  attributes: Record<string, string>;
  children: (SVGNode | string)[];
}

/** The code as SVG nodes: the same elements `toSVGString` writes. */
export function toSVGNodes(options: QRSVGOptions): SVGNode[] {
  return toHyperscript<SVGNode>(
    createQRCodeTree(options),
    (tag, attributes, children) => ({ tag, attributes, children })
  ).filter((node): node is SVGNode => typeof node !== "string");
}

/**
 * react-native-svg's component for each SVG tag. The engine draws with the
 * first twelve (plus `svg`: the root, and nested ones, which become a `G`);
 * the rest are here so a tag the engine starts writing later still draws.
 * The engine draws no filters, and react-native-svg draws only some, so
 * `<filter>` isn't listed: it's left out, and so is `filter` on elements.
 */
export const SVG_COMPONENTS: Readonly<Record<string, ComponentType<any>>> = {
  circle: Circle,
  defs: Defs,
  g: G,
  image: Image,
  linearGradient: LinearGradient,
  path: Path,
  pattern: Pattern,
  polygon: Polygon,
  radialGradient: RadialGradient,
  rect: Rect,
  stop: Stop,
  text: Text,
  clipPath: ClipPath,
  ellipse: Ellipse,
  line: Line,
  marker: Marker,
  mask: Mask,
  polyline: Polyline,
  symbol: SvgSymbol,
  textPath: TextPath,
  tspan: TSpan,
  use: Use,
};

/** Elements whose string children are text to draw. */
const TEXT_TAGS = new Set(["text", "tspan", "textPath"]);

/**
 * Attributes left out: namespaces, classes and the engine's `data-` markers
 * mean nothing to react-native-svg, and `filter` points at a `<filter>`,
 * which isn't drawn (see SVG_COMPONENTS).
 */
const DROPPED_ATTRIBUTE = /^(?:xmlns(?::.*)?|class|data-.*|filter)$/;

/**
 * CSS names for the system font. React Native has no font stacks, and
 * react-native-svg draws text without `fontFamily` in the system font.
 */
const SYSTEM_FONTS = new Set([
  "system-ui",
  "-apple-system",
  "blinkmacsystemfont",
  "ui-sans-serif",
  "sans-serif",
]);

/**
 * A CSS font stack as one family React Native can look up: the first in
 * the list, or none (the system font) when that's a name for the system
 * font.
 */
export function nativeFontFamily(stack: string): string | undefined {
  const first = stack
    .split(",")[0]
    ?.trim()
    .replace(/^["']|["']$/g, "");
  return first && !SYSTEM_FONTS.has(first.toLowerCase()) ? first : undefined;
}

/** An attribute name as react-native-svg's prop (`fill-rule` → `fillRule`). */
export function propName(attribute: string): string {
  if (attribute === "xlink:href") {
    return "href";
  }
  return attribute.replace(/[:-]([a-z])/g, (_, letter: string) =>
    letter.toUpperCase()
  );
}

/** CSS text (`fill:#000;stroke-width:2`) as props; CSS wins over attributes. */
function styleProps(css: string, props: Record<string, string>) {
  for (const declaration of css.split(";")) {
    const colon = declaration.indexOf(":");
    if (colon > 0) {
      const name = declaration.slice(0, colon).trim();
      const value = declaration.slice(colon + 1).trim();
      if (name && value) {
        props[propName(name)] = value;
      }
    }
  }
}

/** react-native-svg's props for an element's attributes. */
export function toProps(
  attributes: Record<string, string>
): Record<string, string> {
  const props: Record<string, string> = {};
  let css: string | undefined;
  for (const [name, value] of Object.entries(attributes)) {
    if (DROPPED_ATTRIBUTE.test(name)) {
      continue;
    }
    if (name === "style") {
      css = value;
    } else if (name === "font-family") {
      const family = nativeFontFamily(value);
      if (family) {
        props.fontFamily = family;
      }
    } else {
      props[propName(name)] = value;
    }
  }
  if (css) {
    styleProps(css, props);
  }
  return props;
}

const number = (value: string | undefined, fallback: number) => {
  const parsed = value === undefined ? Number.NaN : Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const ALIGN = /^x(Min|Mid|Max)Y(Min|Mid|Max)$/;
const SHARE = { Min: 0, Mid: 0.5, Max: 1 } as const;

/**
 * The transform that places a nested `<svg>`'s drawing in its parent, from
 * its `x`, `y`, `width`, `height`, `viewBox` and `preserveAspectRatio`, as
 * SVG lays out a nested viewport. react-native-svg's `Svg` takes no `x` or
 * `y`, so a nested one would draw at the parent's top-left corner.
 */
export function viewportTransform(attributes: Record<string, string>): string {
  const x = number(attributes.x, 0);
  const y = number(attributes.y, 0);
  const box = (attributes.viewBox ?? "")
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  const [minX = 0, minY = 0, boxWidth = 0, boxHeight = 0] = box;
  if (box.length !== 4 || box.some((n) => !Number.isFinite(n))) {
    return `translate(${x} ${y})`;
  }
  const width = number(attributes.width, boxWidth);
  const height = number(attributes.height, boxHeight);
  if (!(boxWidth > 0 && boxHeight > 0)) {
    return `translate(${x} ${y})`;
  }
  let scaleX = width / boxWidth;
  let scaleY = height / boxHeight;
  let left = x;
  let top = y;
  const [align = "xMidYMid", meetOrSlice = "meet"] = (
    attributes.preserveAspectRatio ?? ""
  )
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const match = ALIGN.exec(align);
  if (align !== "none") {
    const scale =
      meetOrSlice === "slice"
        ? Math.max(scaleX, scaleY)
        : Math.min(scaleX, scaleY);
    const shareX = match ? SHARE[match[1] as keyof typeof SHARE] : 0.5;
    const shareY = match ? SHARE[match[2] as keyof typeof SHARE] : 0.5;
    left += (width - boxWidth * scale) * shareX;
    top += (height - boxHeight * scale) * shareY;
    scaleX = scale;
    scaleY = scale;
  }
  return `translate(${left - minX * scaleX} ${top - minY * scaleY}) scale(${scaleX} ${scaleY})`;
}

const VIEWPORT_ATTRIBUTES = new Set([
  "x",
  "y",
  "width",
  "height",
  "viewBox",
  "preserveAspectRatio",
]);

declare const __DEV__: boolean | undefined;

const warned = new Set<string>();
/** A tag react-native-svg can't draw is left out, with one warning in dev. */
function warnUnsupported(tag: string) {
  if (
    warned.has(tag) ||
    typeof __DEV__ === "undefined" ||
    !__DEV__ ||
    typeof console === "undefined"
  ) {
    return;
  }
  warned.add(tag);
  console.warn(
    `@qrdx/react-native: <${tag}> isn't drawn in React Native; the code is drawn without it.`
  );
}

/** Converts nodes into elements, with a counter for the clip ids it adds. */
class ElementBuilder {
  private clips = 0;

  children(node: SVGNode): ReactNode[] {
    const text = TEXT_TAGS.has(node.tag);
    const out: ReactNode[] = [];
    for (const child of node.children) {
      if (typeof child === "string") {
        // A string outside <Text> crashes React Native
        if (text) {
          out.push(child);
        }
      } else {
        const element = this.element(child);
        if (element) {
          out.push(element);
        }
      }
    }
    return out;
  }

  element(node: SVGNode): ReactElement | null {
    if (node.tag === "svg") {
      return this.viewport(node);
    }
    const component = SVG_COMPONENTS[node.tag];
    if (!component) {
      warnUnsupported(node.tag);
      return null;
    }
    return createElement(
      component,
      toProps(node.attributes),
      ...this.children(node)
    );
  }

  /** A nested <svg> as a group, moved and clipped to its viewport. */
  private viewport(node: SVGNode): ReactElement {
    const own: Record<string, string> = {};
    for (const [name, value] of Object.entries(node.attributes)) {
      if (!VIEWPORT_ATTRIBUTES.has(name)) {
        own[name] = value;
      }
    }
    const x = number(node.attributes.x, 0);
    const y = number(node.attributes.y, 0);
    const width = node.attributes.width;
    const height = node.attributes.height;
    const children = this.children(node);
    const content = createElement(
      G,
      { transform: viewportTransform(node.attributes) },
      ...children
    );
    if (width === undefined || height === undefined) {
      return createElement(G, toProps(own), content);
    }
    // A nested viewport hides what's drawn outside it, as the web's does
    const id = `qrdx-rn-viewport-${this.clips++}`;
    return createElement(
      G,
      toProps(own),
      createElement(
        Defs,
        null,
        createElement(
          ClipPath,
          { id },
          createElement(Rect, { x, y, width, height })
        )
      ),
      createElement(G, { clipPath: `url(#${id})` }, content)
    );
  }
}

/**
 * The root `<svg>` node as a react-native-svg `Svg`, its drawing inside.
 * `props` (React Native view props: `style`, `testID`…) go on the `Svg`.
 */
export function toElement(
  root: SVGNode,
  props: Record<string, unknown> = {},
  ref?: Ref<Svg>
): ReactElement {
  const builder = new ElementBuilder();
  const { width, height, viewBox, preserveAspectRatio } = root.attributes;
  return createElement(
    Svg,
    {
      ...toProps(root.attributes),
      width,
      height,
      viewBox,
      ...(preserveAspectRatio && { preserveAspectRatio }),
      ...props,
      ...(ref && { ref }),
    },
    ...builder.children(root)
  );
}
