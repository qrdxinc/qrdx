import { vi } from "vitest";

// react-native-svg's components need React Native, which doesn't run in
// Node. Each is replaced by a host element of the same name, so tests see
// which component every SVG tag became and with which props.
vi.mock("react-native-svg", () => {
  const names = [
    "Circle",
    "ClipPath",
    "Defs",
    "Ellipse",
    "G",
    "Image",
    "Line",
    "LinearGradient",
    "Marker",
    "Mask",
    "Path",
    "Pattern",
    "Polygon",
    "Polyline",
    "RadialGradient",
    "Rect",
    "Stop",
    "Svg",
    "Symbol",
    "Text",
    "TextPath",
    "TSpan",
    "Use",
  ];
  return {
    ...Object.fromEntries(names.map((name) => [name, name])),
    default: "Svg",
  };
});

// React 19 wants this set wherever tests render through act()
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;
