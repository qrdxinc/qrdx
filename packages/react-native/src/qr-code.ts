// <QRCode> for React Native: the engine's `QRCode` props resolved with
// `resolveQRCodeProps` (the logo API), drawn by `createQRCodeTree` and turned
// into react-native-svg elements (svg-tree.ts). Every other prop is a React
// Native view prop and goes on the `Svg`.

import {
  type QRCodeProps as EngineQRCodeProps,
  type QRSVGOptions,
  resolveQRCodeProps,
  toSVGString,
} from "qrdx/core";
import {
  type ForwardRefExoticComponent,
  forwardRef,
  type RefAttributes,
  useImperativeHandle,
  useRef,
} from "react";
import type { ViewProps } from "react-native";
import type Svg from "react-native-svg";
import { toElement, toSVGNodes } from "./svg-tree";

/** The design props: the web `QRCode`'s props, without its CSS `style`. */
export type QRCodeDesignProps = Omit<EngineQRCodeProps, "style">;

/**
 * `<QRCode>`'s props: the web `QRCode`'s design props (`value`, `size`,
 * colours, `bodyPattern`, eyes, `logo`, `frame`…) plus React Native view
 * props (`style`, `testID`, `accessibilityLabel`…), which go on the `Svg`.
 */
export interface QRCodeProps
  extends QRCodeDesignProps,
    Omit<ViewProps, "children"> {}

/** Options for `toPNG` and `toDataURL`. */
export interface QRCodePNGOptions {
  /**
   * Width of the PNG in pixels. The height follows the drawing's shape (a
   * frame makes it taller). Without it, react-native-svg draws the PNG at
   * the size the code has on screen.
   */
  width?: number;
}

/** What a ref to `<QRCode>` holds. */
export interface QRCodeHandle {
  /** The code as a PNG, base64 without a `data:` prefix (react-native-svg's `toDataURL`) */
  toPNG(options?: QRCodePNGOptions): Promise<string>;
  /** The code as a `data:image/png;base64,…` URL */
  toDataURL(options?: QRCodePNGOptions): Promise<string>;
  /** The code's SVG markup, as the engine's `toSVGString` writes it for these props */
  toSVG(): string;
}

/**
 * Every prop the engine draws with. `satisfies` keeps the list complete: a
 * design prop the engine adds fails to compile until it's listed here, so it
 * can't end up on the `Svg` as a view prop.
 */
const DESIGN_KEYS = {
  value: true,
  size: true,
  level: true,
  bgColor: true,
  fgColor: true,
  eyeColor: true,
  dotColor: true,
  bodyPattern: true,
  cornerEyePattern: true,
  cornerEyeDotPattern: true,
  margin: true,
  imageSettings: true,
  isOGContext: true,
  customTemplate: true,
  customProps: true,
  frame: true,
  art: true,
  eyeColors: true,
  moduleScale: true,
  autoLevel: true,
  exactLevel: true,
  shape: true,
  eyeShapes: true,
  eyeGradient: true,
  bgRadius: true,
  backdrop: true,
  halo: true,
  shadow: true,
  finish: true,
  frameLabelMarkers: true,
  partMarkers: true,
  hideLogo: true,
  logo: true,
  logoOptions: true,
  scale: true,
} as const satisfies Record<keyof QRCodeDesignProps, true>;

/** The props split into the design and the `Svg`'s view props. */
export function splitProps(props: QRCodeProps): {
  design: QRCodeDesignProps;
  view: Record<string, unknown>;
} {
  const design: Record<string, unknown> = {};
  const view: Record<string, unknown> = {};
  for (const key of Object.keys(props)) {
    const value = (props as unknown as Record<string, unknown>)[key];
    if (Object.hasOwn(DESIGN_KEYS, key)) {
      design[key] = value;
    } else {
      view[key] = value;
    }
  }
  return { design: design as unknown as QRCodeDesignProps, view };
}

/** What the ref reads: the options the code was last drawn with, its size. */
export interface DrawnCode {
  options: QRSVGOptions;
  /** Width and height of the drawing (a frame makes it taller than wide) */
  width: number;
  height: number;
}

/** The PNG size react-native-svg is asked for: `width`, height to match. */
export function pngSize(
  drawn: Pick<DrawnCode, "width" | "height">,
  png: QRCodePNGOptions = {}
): { width: number; height: number } | undefined {
  const { width } = png;
  if (width === undefined) {
    return;
  }
  if (!(Number.isFinite(width) && width > 0)) {
    throw new RangeError(
      `@qrdx/react-native: the PNG width must be a positive number, not ${width}`
    );
  }
  const ratio =
    drawn.width > 0 && drawn.height > 0 ? drawn.height / drawn.width : 1;
  return { width: Math.round(width), height: Math.round(width * ratio) };
}

/** The methods a ref holds, reading the `Svg` and the code last drawn. */
export function createHandle(
  svg: { readonly current: Pick<Svg, "toDataURL"> | null },
  drawn: { readonly current: DrawnCode }
): QRCodeHandle {
  const toPNG = (png?: QRCodePNGOptions) =>
    new Promise<string>((resolve, reject) => {
      const view = svg.current;
      if (!view) {
        reject(
          new Error(
            "@qrdx/react-native: the code isn't mounted, so there's nothing to draw a PNG from"
          )
        );
        return;
      }
      try {
        view.toDataURL(
          (base64) => resolve(base64),
          pngSize(drawn.current, png)
        );
      } catch (error) {
        reject(error);
      }
    });
  return {
    toPNG,
    toDataURL: (png) =>
      toPNG(png).then((base64) => `data:image/png;base64,${base64}`),
    toSVG: () => toSVGString(drawn.current.options),
  };
}

/**
 * A QR code drawn with react-native-svg, with every style the web draws:
 * the web `QRCode`'s props, plus view props such as `style` and `testID`. A
 * ref gives `toPNG()`, `toDataURL()` and `toSVG()`.
 *
 * @example
 * <QRCode value="https://qrdx.dev" size={240} bodyPattern="rounded" />
 */
export const QRCode: ForwardRefExoticComponent<
  QRCodeProps & RefAttributes<QRCodeHandle>
> = forwardRef<QRCodeHandle, QRCodeProps>(function QRCode(props, ref) {
  const { design, view } = splitProps(props);
  const options = resolveQRCodeProps(design);
  const root = toSVGNodes(options)[0];
  const svg = useRef<Svg>(null);
  const drawn: DrawnCode = {
    options,
    width: Number.parseFloat(root?.attributes.width ?? ""),
    height: Number.parseFloat(root?.attributes.height ?? ""),
  };
  // No dependencies: the handle is set again after each render, so it
  // always reads the code that's on screen
  useImperativeHandle(ref, () => createHandle(svg, { current: drawn }));
  return root ? toElement(root, view, svg) : null;
});

QRCode.displayName = "QRCode";
