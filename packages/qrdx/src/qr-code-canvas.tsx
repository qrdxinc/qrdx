/** biome-ignore-all lint/style/noMagicNumbers: false positive */
/** biome-ignore-all lint/correctness/useImageSize: false positive */
/** biome-ignore-all lint/performance/noImgElement: false positive */
/** biome-ignore-all lint/a11y/noNoninteractiveElementInteractions: hidden loader image */

"use client";

/**
 * @license qrcode.react
 * Copyright (c) Paul O'Shannessy
 * SPDX-License-Identifier: ISC
 */
// createElement rather than JSX: compiled JSX would import
// react/jsx-runtime, which React has had only since 16.14.
import {
  createElement,
  Fragment,
  type ReactElement,
  useEffect,
  useRef,
  useState,
} from "react";
import { isPalettePaint } from "../types/color-helpers";
import type { Modules } from "../types/common";
import type { QRPropsCanvas, ReactQRElement } from "../types/react";
import {
  DEFAULT_BGCOLOR,
  DEFAULT_FGCOLOR,
  DEFAULT_LEVEL,
  DEFAULT_MARGIN,
  DEFAULT_SIZE,
} from "./constants";
import { drawFrameOnCanvas, getFrameLayout, isFrameActive } from "./frame";
import { logoImageBox, traceLogoShape } from "./logo";
import { capImageSettings } from "./logo-budget";
import { clampBgRadius } from "./looks";
import {
  finderModules,
  paletteColorsOf,
  paletteIndexMap,
  paletteMasks,
} from "./palette";
import { paletteCanvasOverlaps } from "./palette-body";
import { getLayoutMargin, shapeBackground, shapeDecoration } from "./qr-shape";
import { encodeSymbol } from "./symbol";
import {
  excavateModules,
  generatePath,
  getImageSettings,
  resolveErrorLevel,
  SUPPORTS_PATH2D,
} from "./utils";
import { getSolidColor } from "./utils/color";
import { withoutWithdrawnProps } from "./withdrawn-props";

export function QRCodeCanvas(props: QRPropsCanvas): ReactQRElement {
  const {
    value,
    size = DEFAULT_SIZE,
    level = DEFAULT_LEVEL,
    bgColor = DEFAULT_BGCOLOR,
    fgColor = DEFAULT_FGCOLOR,
    margin = DEFAULT_MARGIN,
    style,
    imageSettings: requestedImageSettings,
    // SVG-only styling props: the canvas renderer draws plain square modules,
    // so keep these off the <canvas> element.
    eyeColor: _eyeColor,
    dotColor: _dotColor,
    bodyPattern: _bodyPattern,
    cornerEyePattern: _cornerEyePattern,
    cornerEyeDotPattern: _cornerEyeDotPattern,
    isOGContext: _isOGContext,
    customTemplate: _customTemplate,
    customProps: _customProps,
    frame,
    art: _art,
    eyeColors: _eyeColors,
    moduleScale: _moduleScale,
    eyeShapes: _eyeShapes,
    eyeGradient: _eyeGradient,
    halo: _halo,
    shadow: _shadow,
    finish: _finish,
    autoLevel,
    exactLevel,
    shape,
    bgRadius,
    backdrop,
    frameLabelMarkers: _frameLabelMarkers,
    partMarkers: _partMarkers,
    ...otherProps
  } = withoutWithdrawnProps(props);
  // A logo no bigger than the code can repair (logo-budget.ts)
  const imageSettings = capImageSettings(
    { value, size, margin, level, shape, autoLevel, exactLevel },
    requestedImageSettings
  );
  const effectiveLevel = resolveErrorLevel({
    value,
    size,
    level,
    margin,
    imageSettings,
    autoLevel,
    exactLevel,
    shape,
  });
  const imgSrc = imageSettings?.src;
  const frameLayout = isFrameActive(frame)
    ? getFrameLayout(size, frame, bgColor)
    : null;
  const outputWidth = frameLayout?.width ?? size;
  const outputHeight = frameLayout?.height ?? size;
  const _canvas = useRef<HTMLCanvasElement>(null);
  const _image = useRef<HTMLImageElement>(null);

  // We're just using this state to trigger rerenders when images load. We
  // Don't actually read the value anywhere. A smarter use of useEffect would
  // depend on this value.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [_isImgLoaded, setIsImageLoaded] = useState(false);

  useEffect(() => {
    // Always update the canvas. It's cheap enough and we want to be correct
    // with the current state.
    if (_canvas.current != null) {
      const canvas = _canvas.current;

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        return;
      }

      let cells = encodeSymbol(value, effectiveLevel, exactLevel).getModules();

      // A shaped code (circle, heart, silhouette) sits further in, inside
      // its outline, with decorative modules around its quiet ring
      const layoutMargin = getLayoutMargin(cells.length, margin, shape);
      const decoration = shapeDecoration(value, cells.length, margin, shape);
      const numCells = cells.length + layoutMargin * 2;
      const calculatedImageSettings = getImageSettings(
        cells,
        size,
        layoutMargin,
        imageSettings
      );

      const image = _image.current;
      const haveImageToRender =
        calculatedImageSettings != null &&
        image?.complete &&
        image.naturalHeight !== 0 &&
        image.naturalWidth !== 0;

      if (haveImageToRender && calculatedImageSettings.excavation != null) {
        cells = excavateModules(cells, calculatedImageSettings.excavation);
      }

      // We're going to scale this so that the number of drawable units
      // matches the number of cells. This avoids rounding issues, but does
      // result in some potentially unwanted single pixel issues between
      // blocks, only in environments that don't support Path2D.
      const pixelRatio = window.devicePixelRatio || 1;
      canvas.width = outputWidth * pixelRatio;
      canvas.height = outputHeight * pixelRatio;
      ctx.scale(pixelRatio, pixelRatio);
      if (frameLayout) {
        drawFrameOnCanvas(ctx, frameLayout);
        ctx.translate(frameLayout.qrX, frameLayout.qrY);
      }
      const scale = size / numCells;
      ctx.scale(scale, scale);

      // Draw solid background, only paint dark modules. This canvas draws
      // solid colors only: a gradient uses its first stop, an image fill its
      // underlay (QRCodeSVG and the exports draw them in full).
      ctx.fillStyle = getSolidColor(bgColor, DEFAULT_BGCOLOR);
      const background = shapeBackground(shape, numCells);
      // Rounded corners, capped by the quiet zone (looks.ts), with the
      // backdrop color showing outside them
      const radius =
        clampBgRadius(bgRadius, cells.length, layoutMargin, shape) * numCells;
      if (background && "circle" in background) {
        ctx.beginPath();
        ctx.arc(numCells / 2, numCells / 2, background.circle, 0, 2 * Math.PI);
        ctx.fill();
      } else if (background && SUPPORTS_PATH2D) {
        ctx.fill(new Path2D(background.path), "evenodd");
      } else if (radius > 0 && typeof ctx.roundRect === "function") {
        if (backdrop) {
          ctx.save();
          ctx.fillStyle = backdrop;
          ctx.fillRect(0, 0, numCells, numCells);
          ctx.restore();
        }
        ctx.beginPath();
        ctx.roundRect(0, 0, numCells, numCells, radius);
        ctx.fill();
      } else {
        ctx.fillRect(0, 0, numCells, numCells);
      }

      // A palette paints the dots a color at a time (palette.ts), the eyes
      // in its first color; the finders are left to the first pass
      const palette = isPalettePaint(fgColor) ? fgColor : null;
      // (each color reaching under the next where they meet, so no seam
      // shows between them: palette-body.ts)
      const overlapsOf = (grid: Modules, plain: boolean, offset: number) => {
        if (!palette) {
          return () => "";
        }
        const map = paletteIndexMap(grid, palette, { plain });
        return (mask: Modules, index: number) =>
          paletteCanvasOverlaps(mask, map, index, offset);
      };
      const bodyOverlaps = overlapsOf(cells, false, layoutMargin);
      const ringOverlaps = decoration
        ? overlapsOf(decoration, true, 0)
        : () => "";
      const passes: [Modules, number, string, string][] = palette
        ? [
            ...paletteMasks(cells, palette).map(
              (mask, index): [Modules, number, string, string] => [
                mask,
                layoutMargin,
                paletteColorsOf(palette)[index] as string,
                bodyOverlaps(mask, index),
              ]
            ),
            ...(decoration
              ? paletteMasks(decoration, palette, { plain: true }).map(
                  (mask, index): [Modules, number, string, string] => [
                    mask,
                    0,
                    paletteColorsOf(palette)[index] as string,
                    ringOverlaps(mask, index),
                  ]
                )
              : []),
            [
              finderModules(cells),
              layoutMargin,
              paletteColorsOf(palette)[0] as string,
              "",
            ],
          ]
        : [
            [cells, layoutMargin, getSolidColor(fgColor, DEFAULT_FGCOLOR), ""],
            ...(decoration
              ? [
                  [
                    decoration,
                    0,
                    getSolidColor(fgColor, DEFAULT_FGCOLOR),
                    "",
                  ] as [Modules, number, string, string],
                ]
              : []),
          ];
      for (const [grid, offset, color, overlap] of passes) {
        ctx.fillStyle = color;
        if (SUPPORTS_PATH2D) {
          // $FlowFixMe: Path2D c'tor doesn't support args yet.
          ctx.fill(new Path2D(generatePath(grid, offset) + overlap));
        } else {
          grid.forEach((row, rdx) => {
            row.forEach((cell, cdx) => {
              if (cell) {
                ctx.fillRect(cdx + offset, rdx + offset, 1, 1);
              }
            });
          });
        }
      }

      if (haveImageToRender) {
        const box = {
          x: calculatedImageSettings.x + layoutMargin,
          y: calculatedImageSettings.y + layoutMargin,
          w: calculatedImageSettings.w,
          h: calculatedImageSettings.h,
        };
        const shape = imageSettings?.shape ?? "square";
        const plate = imageSettings?.plate;
        const imageBox = logoImageBox(box, plate);
        ctx.save();
        if (plate) {
          traceLogoShape(ctx, shape, box);
          ctx.fillStyle = plate;
          ctx.fill();
        }
        if (shape !== "square") {
          traceLogoShape(ctx, shape, imageBox);
          ctx.clip();
        }
        ctx.drawImage(image, imageBox.x, imageBox.y, imageBox.w, imageBox.h);
        ctx.restore();
      }
    }
  });

  const canvasStyle = { height: outputHeight, width: outputWidth, ...style };
  let img: ReactElement | null = null;
  if (imgSrc != null) {
    img = createElement("img", {
      alt: "QR code",
      key: imgSrc,
      onLoad: () => {
        setIsImageLoaded(true);
      },
      ref: _image,
      src: imgSrc,
      style: { display: "none" },
    });
  }
  return createElement(
    Fragment,
    null,
    createElement("canvas", {
      height: outputHeight,
      ref: _canvas,
      style: canvasStyle,
      width: outputWidth,
      ...otherProps,
    }),
    img
  );
}
