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
  type ReactElement,
  type Ref,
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
    Omit<ViewProps, "children"> {
  /** Gets `toPNG()`, `toDataURL()` and `toSVG()` (React 19 passes refs as props) */
  ref?: Ref<QRCodeHandle>;
}

/** What a ref to `<QRCode>` holds. */
export interface QRCodeHandle {
  /**
   * The code as a PNG, base64 without a `data:` prefix, drawn by
   * react-native-svg's `toDataURL` at the size the code has on screen, in
   * device pixels (`size` 240 on a 3× screen gives 720 × 720). For a bigger
   * PNG, draw the code bigger.
   */
  toPNG(): Promise<string>;
  /** The same PNG as a `data:image/png;base64,…` URL */
  toDataURL(): Promise<string>;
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

/**
 * The methods a ref holds, reading the `Svg` and the options the code was
 * last drawn with.
 */
export function createHandle(
  svg: { readonly current: Pick<Svg, "toDataURL"> | null },
  options: { readonly current: QRSVGOptions }
): QRCodeHandle {
  // react-native-svg's toDataURL also takes a width and height, but they
  // only size the canvas: the drawing stays at its on-screen size, cropped
  // or in a corner (iOS and Android alike), so they aren't offered here
  const toPNG = () =>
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
        view.toDataURL((base64) => {
          // react-native-svg calls back without a value when drawing fails
          if (base64) {
            resolve(base64);
          } else {
            reject(
              new Error("@qrdx/react-native: react-native-svg drew no PNG")
            );
          }
        });
      } catch (error) {
        reject(error);
      }
    });
  return {
    toPNG,
    toDataURL: () =>
      toPNG().then((base64) => `data:image/png;base64,${base64}`),
    toSVG: () => toSVGString(options.current),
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
export function QRCode({ ref, ...props }: QRCodeProps): ReactElement | null {
  const { design, view } = splitProps(props);
  const options = resolveQRCodeProps(design);
  const root = toSVGNodes(options)[0];
  const svg = useRef<Svg>(null);
  // No dependencies: the handle is set again after each render, so it
  // always reads the code that's on screen
  useImperativeHandle(ref, () => createHandle(svg, { current: options }));
  return root ? toElement(root, view, svg) : null;
}
