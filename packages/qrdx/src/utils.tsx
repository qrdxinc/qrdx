/** @jsxImportSource ./jsx */
import type {
  AngularGradient,
  BodyPattern,
  ColorConfig,
  ErrorLevel,
  Excavation,
  GradientStop,
  ImagePaint,
  ImageSettings,
  LinearGradient,
  ModuleFinish,
  Modules,
  PalettePaint,
  QRSVGOptions,
  RadialGradient,
  TemplateConfig,
} from "../types";
import {
  isGradient,
  isImagePaint,
  normalizeColorConfig,
} from "../types/color-helpers";
import {
  AUTO_LEVEL_LOGO_COVERAGE,
  WITHDRAWN_BODY_PATTERNS,
  WITHDRAWN_CORNER_EYE_DOT_PATTERNS,
  WITHDRAWN_CORNER_EYE_PATTERNS,
  withdrawnFallback,
} from "../types/constants";
import type { EyePosition, QRCodeShape } from "../types/qr";
import { getQRArtEyeColors, isQRArtActive, renderQRArt } from "./art";
import {
  alignmentMask,
  clampModuleScale,
  isShapedBodyPattern,
  renderShapedBody,
} from "./body-patterns";
import {
  DEFAULT_BGCOLOR,
  DEFAULT_FGCOLOR,
  DEFAULT_IMG_SCALE,
  DEFAULT_LEVEL,
  DEFAULT_MARGIN,
  DEFAULT_SIZE,
} from "./constants";
import { generateCornerDotPath } from "./corner-dot";
import { generateCornerSquarePath } from "./corner-eye";
import {
  eyeFinishPaints,
  finishedEyeShape,
  renderFinishedEye,
} from "./eye-finish";
import { isFrameActive, wrapWithFrame } from "./frame";
import { cloneElement, type QRNode } from "./jsx/runtime";
import { LOGO_PLATE_INSET, LOGO_ROUNDED_RADIUS, renderLogo } from "./logo";
import { capImageSettings } from "./logo-budget";
import { clampBgRadius, eyeShapeOf, resolveHalo, resolveShadow } from "./looks";
import {
  type FinishFills,
  finishDrawnOn,
  finishDrawnOnPaint,
  finishEyePair,
  finishPaints,
  renderFinishedBody,
} from "./module-finish";
import {
  paletteColorsOf,
  paletteIndexMap,
  paletteModuleScale,
} from "./palette";
import { paletteBodyPaths } from "./palette-body";
import { partMarker, type QRPart, type QRPartEye } from "./part-markers";
import { getLayoutMargin, shapeBackground, shapeDecoration } from "./qr-shape";
import { hashString } from "./shapes";
import { encodeSymbol } from "./symbol";
import { getSolidColor } from "./utils/color";
import { compact, fmt, SCALE_DECIMALS } from "./utils/fmt";
import { conicWedges, splitAlpha } from "./utils/paint";
import { parseColor } from "./utils/parse-color";
import { withoutWithdrawnProps } from "./withdrawn-props";

// We could just do this in generatePath, except that we want to support
// non-Path2D canvas, so we need to keep it an explicit step.
export function excavateModules(
  modules: Modules,
  excavation: Excavation
): Modules {
  return modules.slice().map((row, y) => {
    if (y < excavation.y || y >= excavation.y + excavation.h) {
      return row;
    }
    return row.map((cell, x) => {
      if (x < excavation.x || x >= excavation.x + excavation.w) {
        return cell;
      }
      return false;
    });
  });
}

export function generatePath(modules: Modules, margin = 0): string {
  const ops: string[] = [];
  modules.forEach((row, y) => {
    let start: number | null = null;
    row.forEach((cell, x) => {
      if (!cell && start !== null) {
        // M0 0h7v1H0z injects the space with the move and drops the comma,
        // saving a char per operation
        ops.push(
          compact`M${start + margin} ${y + margin}h${x - start}v1H${start + margin}z`
        );
        start = null;
        return;
      }

      // end of row, clean up or skip
      if (x === row.length - 1) {
        if (!cell) {
          // We would have closed the op above already so this can only mean
          // 2+ light modules in a row.
          return;
        }
        if (start === null) {
          // Just a single dark module.
          ops.push(compact`M${x + margin},${y + margin} h1v1H${x + margin}z`);
        } else {
          // Otherwise finish the current line.
          ops.push(
            compact`M${start + margin},${y + margin} h${x + 1 - start}v1H${
              start + margin
            }z`
          );
        }
        return;
      }

      if (cell && start === null) {
        start = x;
      }
    });
  });
  return ops.join("");
}

// Helper function to check if a module is part of a position detection pattern (corner)
function isCornerModule(x: number, y: number, size: number): boolean {
  // Top-left corner (0,0 to 6,6)
  if (x < 7 && y < 7) {
    return true;
  }
  // Top-right corner (size-7,0 to size-1,6)
  if (x >= size - 7 && y < 7) {
    return true;
  }
  // Bottom-left corner (0,size-7 to 6,size-1)
  if (x < 7 && y >= size - 7) {
    return true;
  }
  return false;
}

// Radius factor of circle-mixed's smallest dots (× 0.45 modules). It was 0.5
// (0.225 modules), which camera blur erased; 0.8 still fails with some eyes.
const CIRCLE_MIXED_SMALL = 0.9;

// Generate circles for data modules with different patterns
function generateDataCircles(
  modules: Modules,
  options: {
    margin: number;
    pixelSize: number;
    pattern?: BodyPattern;
    /** Size of each module, 0.5 to 1 (see `moduleScale`) */
    scale?: number;
    /** Decorative modules (a circle code's ring): no finders or alignment */
    plain?: boolean;
    /** Draws only the modules this passes (a palette paint, one color at a time) */
    only?: (x: number, y: number) => boolean;
  }
): QRNode[] {
  const { margin, pixelSize, pattern = "circle", plain = false } = options;
  if (isShapedBodyPattern(pattern)) {
    return renderShapedBody(modules, {
      margin,
      pixelSize,
      pattern,
      scale: options.scale,
      plain,
      ...(options.only && { only: options.only }),
    });
  }
  const only = options.only ?? (() => true);
  const scale = clampModuleScale(options.scale, pattern);
  const shapes: QRNode[] = [];
  const qrSize = modules.length;
  const radius = pixelSize * 0.45; // radius for circles (≥0.45 needed for reliable scanning)
  const isAlignmentModule = plain ? () => false : alignmentMask(qrSize);

  modules.forEach((row, y) => {
    row.forEach((cell, x) => {
      if (cell && (plain || !isCornerModule(x, y, qrSize)) && only(x, y)) {
        const cx = (x + 0.5 + margin) * pixelSize;
        const cy = (y + 0.5 + margin) * pixelSize;
        const key = `${x}-${y}`;
        const start = shapes.length;

        // Alignment patterns stay solid in every style: jsQR and ZXing find
        // them by their 1:1:1 dark/light rings, which dots and gaps break.
        if (isAlignmentModule(x, y)) {
          shapes.push(
            <rect
              height={fmt(pixelSize)}
              key={key}
              width={fmt(pixelSize)}
              x={fmt(cx - pixelSize / 2)}
              y={fmt(cy - pixelSize / 2)}
            />
          );
          return;
        }

        switch (pattern) {
          case "circle":
            // Pattern 1: Standard circles with gaps
            shapes.push(
              <circle
                cx={fmt(cx)}
                cy={fmt(cy)}
                key={key}
                r={fmt(radius)}
                transform={compact`rotate(0,${cx},${cy})`}
              />
            );
            break;

          case "circle-large":
            // Pattern: Large circles with no gaps (overlapping slightly)
            {
              const largeRadius = pixelSize * 0.5; // 50% of pixel size for overlapping circles
              shapes.push(
                <circle
                  cx={fmt(cx)}
                  cy={fmt(cy)}
                  key={key}
                  r={fmt(largeRadius)}
                  transform={compact`rotate(0,${cx},${cy})`}
                />
              );
            }
            break;

          case "small-square":
            // Pattern 2: Squares
            {
              const halfSize = pixelSize * 0.357_143; // half of 71.4% pixel size
              shapes.push(
                <path
                  d={compact`M ${cx - halfSize} ${cy - halfSize}v ${pixelSize * 0.714_286}h ${pixelSize * 0.714_286}v -${pixelSize * 0.714_286}z`}
                  key={key}
                  transform={compact`rotate(0,${cx},${cy})`}
                />
              );
            }
            break;

          case "diamond":
            // Pattern 3: Squares rotated 45 degrees (diamond shape)
            {
              const halfSize = pixelSize * 0.357_143;
              shapes.push(
                <path
                  d={compact`M ${cx - halfSize} ${cy - halfSize}v ${pixelSize * 0.714_286}h ${pixelSize * 0.714_286}v -${pixelSize * 0.714_286}z`}
                  key={key}
                  transform={compact`rotate(45,${cx},${cy})`}
                />
              );
            }
            break;

          case "circle-mixed":
            // Pattern 4: Circles with varying sizes
            {
              const randomFactor =
                (x + y) % 3 === 0
                  ? CIRCLE_MIXED_SMALL
                  : (x + y) % 2 === 0
                    ? 1
                    : 1.25;
              const variedRadius = radius * randomFactor;
              shapes.push(
                <circle
                  cx={fmt(cx)}
                  cy={fmt(cy)}
                  key={key}
                  r={fmt(variedRadius)}
                  transform={compact`rotate(0,${cx},${cy})`}
                />
              );
            }
            break;

          case "pacman":
            // Pattern 5: Rounded rectangles (pill shapes)
            {
              const halfWidth = pixelSize * 0.5;
              const halfHeight = pixelSize * 0.357_143;
              shapes.push(
                <path
                  d={compact`M ${cx - halfWidth} ${cy - halfHeight}v ${pixelSize * 0.714_286}h ${halfWidth}a ${halfWidth * 0.5} ${halfWidth * 0.5}, 0, 0, 0, 0 -${pixelSize * 0.714_286}h -${halfWidth}v -${pixelSize * 0.714_286}z`}
                  key={key}
                  transform={compact`rotate(${((x + y) % 2) === 0 ? 0 : 90},${cx},${cy})`}
                />
              );
            }
            break;

          case "rounded":
            // Pattern: Clean squares with rounded corners
            {
              const halfSize = pixelSize * 0.5;
              const cornerRadius = pixelSize * 0.2; // 20% radius for smooth corners
              shapes.push(
                <rect
                  height={fmt(pixelSize)}
                  key={key}
                  rx={fmt(cornerRadius)}
                  ry={fmt(cornerRadius)}
                  transform={compact`rotate(0,${cx},${cy})`}
                  width={fmt(pixelSize)}
                  x={fmt(cx - halfSize)}
                  y={fmt(cy - halfSize)}
                />
              );
            }
            break;

          case "square":
            // Pattern 12: Clean rectangles only
            {
              const halfSize = pixelSize * 0.5;
              shapes.push(
                <rect
                  height={fmt(pixelSize)}
                  key={key}
                  transform={compact`rotate(0,${cx},${cy})`}
                  width={fmt(pixelSize)}
                  x={fmt(cx - halfSize)}
                  y={fmt(cy - halfSize)}
                />
              );
            }
            break;

          case "vertical-line":
            // Pattern: Horizontal lines
            {
              const lineHeight = pixelSize * 0.714_286; // ~71.4% height
              const lineWidth = pixelSize; // full width
              shapes.push(
                <path
                  d={compact`M ${cx - pixelSize * 0.5} ${cy - lineHeight * 0.5}v ${lineHeight}h ${lineWidth}v -${lineHeight}z`}
                  key={key}
                  transform={compact`rotate(90,${cx},${cy})`}
                />
              );
            }
            break;

          default:
            // Default to circle
            shapes.push(
              <circle
                cx={fmt(cx)}
                cy={fmt(cy)}
                key={key}
                r={fmt(radius)}
                transform={compact`rotate(0,${cx},${cy})`}
              />
            );
        }

        // A smaller moduleScale shrinks the shape around its center
        if (scale !== 1 && shapes.length > start) {
          const shape = shapes.pop() as QRNode;
          shapes.push(
            <g
              key={key}
              transform={compact`translate(${cx},${cy}) scale(${fmt(scale, SCALE_DECIMALS)}) translate(${-cx},${-cy})`}
            >
              {shape}
            </g>
          );
        }
      }
    });
  });

  return shapes;
}

// Helper to calculate gradient coordinates based on angle
function calculateGradientCoordinates(
  angle: number,
  size: number
): { x1: number; y1: number; x2: number; y2: number } {
  // Convert angle to radians
  const radians = (angle * Math.PI) / 180;

  // Calculate center point
  const centerX = size / 2;
  const centerY = size / 2;

  // Calculate vector length (half diagonal for maximum coverage)
  const length = Math.sqrt(size * size + size * size) / 2;

  // Calculate start and end points
  const x1 = centerX - length * Math.cos(radians);
  const y1 = centerY - length * Math.sin(radians);
  const x2 = centerX + length * Math.cos(radians);
  const y2 = centerY + length * Math.sin(radians);

  return { x1, y1, x2, y2 };
}

// Gradient ids are derived from the gradient itself, so the server and the
// client render identical markup (hydration-safe). Two codes on one page
// that share an id also share an identical gradient.
function generateGradientId(prefix: string, seed: unknown): string {
  return `${prefix}-${hashString(JSON.stringify(seed))}`;
}

// Helper to calculate gradient coordinates for a corner based on corner position
function calculateCornerGradientCoordinates(
  angle: number,
  cornerX: number,
  cornerY: number,
  cornerSize: number,
  cornerType: "top-left" | "top-right" | "bottom-left"
): { x1: number; y1: number; x2: number; y2: number } {
  // Default angles for each corner if angle is 0
  let effectiveAngle = angle;
  if (angle === 0) {
    switch (cornerType) {
      case "top-left":
        effectiveAngle = 0; // horizontal
        break;
      case "top-right":
        effectiveAngle = 90; // vertical
        break;
      case "bottom-left":
        effectiveAngle = 270; // vertical (bottom to top)
        break;
      default:
        effectiveAngle = 0;
    }
  }

  // Convert angle to radians
  const radians = (effectiveAngle * Math.PI) / 180;

  // Calculate center point of the corner
  const centerX = cornerX + cornerSize / 2;
  const centerY = cornerY + cornerSize / 2;

  // Calculate vector length (half diagonal for maximum coverage)
  const length =
    Math.sqrt(cornerSize * cornerSize + cornerSize * cornerSize) / 2;

  // Calculate start and end points relative to corner position
  const x1 = centerX - length * Math.cos(radians);
  const y1 = centerY - length * Math.sin(radians);
  const x2 = centerX + length * Math.cos(radians);
  const y2 = centerY + length * Math.sin(radians);

  return { x1, y1, x2, y2 };
}

/** `<stop>`s for a gradient; a stop with alpha gets a `stop-opacity`. */
function renderStops(id: string, stops: GradientStop[]) {
  return stops.map((stop, index) => {
    const { color, opacity } = splitAlpha(stop.color);
    return (
      <stop
        key={`${id}-stop-${index}`}
        offset={`${stop.offset}%`}
        stopColor={color}
        stopOpacity={opacity}
      />
    );
  });
}

/**
 * An angular (conic) gradient as a `<pattern>`: SVG has no conic gradient,
 * so the sweep is a fan of thin wedges around (`cx`, `cy`) reaching
 * `radius` (see conicWedges). The tile covers the whole code (0 to `size`),
 * so shapes see one tile. `data-qrdx-conic` and each wedge's `data-arc` let
 * the PDF and EPS exporters paint only the wedges a shape needs.
 */
function renderConicPattern(
  id: string,
  gradient: AngularGradient,
  cx: number,
  cy: number,
  radius: number,
  size: number
): QRNode {
  const fan = conicWedges(gradient.stops, gradient.angle ?? 0, cx, cy, radius);
  const wedges = fan.wedges.map((wedge, index) => (
    <path
      d={wedge.d}
      data-arc={`${wedge.from} ${wedge.sweep}`}
      fill={wedge.color}
      fillOpacity={wedge.opacity}
      key={`${id}-w-${index}`}
      shapeRendering={wedge.opacity === undefined ? undefined : "crispEdges"}
    />
  ));
  return (
    <pattern
      data-qrdx-conic={`${fmt(cx)} ${fmt(cy)}`}
      height={fmt(size)}
      id={id}
      key={id}
      patternUnits="userSpaceOnUse"
      width={fmt(size)}
      x={0}
      y={0}
    >
      {/* One alpha for the whole fan: a group, so overlaps don't add up */}
      {fan.opacity === undefined ? (
        wedges
      ) : (
        <g opacity={fan.opacity}>{wedges}</g>
      )}
    </pattern>
  );
}

/** Horizontal and vertical anchors (0, ½, 1) of an image fill's position. */
function imageAnchor(position: ImagePaint["position"] = "center") {
  const [first, second] = position.split("-") as [string, string | undefined];
  const vertical = position === "center" ? "center" : first;
  const horizontal =
    second ?? (first === "left" || first === "right" ? first : "center");
  const x = horizontal === "left" ? 0 : horizontal === "right" ? 1 : 0.5;
  const y = vertical === "top" ? 0 : vertical === "bottom" ? 1 : 0.5;
  return { x, y };
}

const ALIGN_X = ["xMin", "xMid", "xMax"] as const;
const ALIGN_Y = ["YMin", "YMid", "YMax"] as const;

/**
 * An image fill as a `<pattern>` over the whole code (0 to `size`), so the
 * dots, the eyes and the background that share a picture show one picture
 * (and one copy of it). Cover and contain draw the image once, `scale` times
 * the code's size around `position`; tile repeats it in squares a quarter of
 * the code wide at scale 1. The underlay is a rect under the image; opacity
 * is the image's. PDF export paints the same pattern inside each shape.
 */
function renderImagePattern(
  id: string,
  paint: ImagePaint,
  size: number
): QRNode {
  const scale = paint.scale ?? 1;
  const tile = paint.fit === "tile";
  const side = tile ? (size / 4) * scale : size;
  const underlay = paint.underlay ? splitAlpha(paint.underlay) : null;
  const width = tile ? side : size * scale;
  const anchor = imageAnchor(paint.position);
  const x = tile ? 0 : anchor.x * (size - width);
  const y = tile ? 0 : anchor.y * (size - width);
  const align = tile
    ? "xMidYMid slice"
    : `${ALIGN_X[anchor.x * 2] ?? "xMid"}${ALIGN_Y[anchor.y * 2] ?? "YMid"} ${paint.fit === "contain" ? "meet" : "slice"}`;
  return (
    <pattern
      height={fmt(side)}
      id={id}
      key={id}
      patternUnits="userSpaceOnUse"
      width={fmt(side)}
      x={0}
      y={0}
    >
      {underlay && (
        <rect
          fill={underlay.color}
          fillOpacity={underlay.opacity}
          height={fmt(side)}
          width={fmt(side)}
          x={0}
          y={0}
        />
      )}
      <image
        height={fmt(width)}
        href={paint.src}
        opacity={(paint.opacity ?? 1) < 1 ? paint.opacity : undefined}
        preserveAspectRatio={align}
        width={fmt(width)}
        x={fmt(x)}
        y={fmt(y)}
      />
    </pattern>
  );
}

/** Pattern id of an image fill: the same picture shares one pattern. */
const imagePatternId = (paint: ImagePaint, size: number) =>
  generateGradientId("img", [paint, size]);

// Generate gradient definition elements for corners
function generateCornerGradientDef(
  colorConfig: ColorConfig,
  cornerX: number,
  cornerY: number,
  cornerSize: number,
  cornerType: "top-left" | "top-right" | "bottom-left",
  idPrefix: string,
  size: number
): { id: string; element: QRNode } | null {
  const normalized = normalizeColorConfig(colorConfig);

  if (normalized.type === "solid") {
    return null;
  }

  if (normalized.type === "image") {
    // Laid over the whole code, like the dots, so eyes and dots that share
    // a picture show one picture
    const id = imagePatternId(normalized, size);
    return { id, element: renderImagePattern(id, normalized, size) };
  }

  const id = generateGradientId(idPrefix, [
    normalized,
    cornerX,
    cornerY,
    cornerSize,
    cornerType,
    ...(normalized.type === "angular" ? [size] : []),
  ]);

  if (normalized.type === "linear") {
    const gradient = normalized as LinearGradient;
    const angle = gradient.angle ?? 0;
    const { x1, y1, x2, y2 } = calculateCornerGradientCoordinates(
      angle,
      cornerX,
      cornerY,
      cornerSize,
      cornerType
    );

    return {
      id,
      element: (
        <linearGradient
          gradientUnits="userSpaceOnUse"
          id={id}
          key={id}
          x1={fmt(x1)}
          x2={fmt(x2)}
          y1={fmt(y1)}
          y2={fmt(y2)}
        >
          {renderStops(id, gradient.stops)}
        </linearGradient>
      ),
    };
  }

  if (normalized.type === "radial") {
    const gradient = normalized as RadialGradient;
    const centerX = cornerX + cornerSize / 2;
    const centerY = cornerY + cornerSize / 2;
    const radius = (cornerSize / 2) * 0.97; // Slightly less than half to ensure full coverage

    return {
      id,
      element: (
        <radialGradient
          cx={fmt(centerX)}
          cy={fmt(centerY)}
          fx={fmt(centerX)}
          fy={fmt(centerY)}
          gradientUnits="userSpaceOnUse"
          id={id}
          key={id}
          r={fmt(radius)}
        >
          {renderStops(id, gradient.stops)}
        </radialGradient>
      ),
    };
  }

  if (normalized.type === "angular") {
    // Swept around the eye's own centre; the fan reaches the eye's corners.
    return {
      id,
      element: renderConicPattern(
        id,
        normalized,
        cornerX + cornerSize / 2,
        cornerY + cornerSize / 2,
        cornerSize * 0.75,
        size
      ),
    };
  }

  return null;
}

// Generate gradient definition elements
function generateGradientDef(
  colorConfig: ColorConfig,
  size: number,
  idPrefix: string
): { id: string; element: QRNode } | null {
  const normalized = normalizeColorConfig(colorConfig);

  if (normalized.type === "solid") {
    return null;
  }

  if (normalized.type === "image") {
    const id = imagePatternId(normalized, size);
    return { id, element: renderImagePattern(id, normalized, size) };
  }

  const id = generateGradientId(idPrefix, [normalized, size]);

  if (normalized.type === "linear") {
    const gradient = normalized as LinearGradient;
    const angle = gradient.angle ?? 0;
    const { x1, y1, x2, y2 } = calculateGradientCoordinates(angle, size);

    return {
      id,
      element: (
        <linearGradient
          gradientUnits="userSpaceOnUse"
          id={id}
          key={id}
          x1={fmt(x1)}
          x2={fmt(x2)}
          y1={fmt(y1)}
          y2={fmt(y2)}
        >
          {renderStops(id, gradient.stops)}
        </linearGradient>
      ),
    };
  }

  if (normalized.type === "radial") {
    const gradient = normalized as RadialGradient;
    const centerX = size / 2;
    const centerY = size / 2;
    const radius = (size / 2) * 0.97; // Slightly less than half to ensure full coverage

    return {
      id,
      element: (
        <radialGradient
          cx={fmt(centerX)}
          cy={fmt(centerY)}
          fx={fmt(centerX)}
          fy={fmt(centerY)}
          gradientUnits="userSpaceOnUse"
          id={id}
          key={id}
          r={fmt(radius)}
        >
          {renderStops(id, gradient.stops)}
        </radialGradient>
      ),
    };
  }

  if (normalized.type === "angular") {
    // The fan reaches the code's corners (half the diagonal is 0.707 size).
    return {
      id,
      element: renderConicPattern(
        id,
        normalized,
        size / 2,
        size / 2,
        size * 0.75,
        size
      ),
    };
  }

  return null;
}

/** Paints drawn from a definition: gradients and image fills. */
const hasPaintDef = (color: ColorConfig) =>
  isGradient(color) || isImagePaint(color);

/** Definitions once each: image fills that share a picture share an id. */
function uniqueDefs(
  defs: ({ id: string; element: QRNode } | null | undefined)[]
): QRNode[] {
  const seen = new Set<string>();
  const out: QRNode[] = [];
  for (const def of defs) {
    if (def && !seen.has(def.id)) {
      seen.add(def.id);
      out.push(def.element);
    }
  }
  return out;
}

interface FillProps {
  fill: string;
  /** Set when the solid color is see-through */
  fillOpacity?: number;
}

/**
 * `fill` (and `fill-opacity`) for a color config: `url(#id)` for a
 * gradient, otherwise the solid color, with its alpha split out so SVG
 * consumers that don't read 8-digit hex (Illustrator) keep it.
 */
function getFillProps(
  colorConfig: ColorConfig | undefined,
  gradientId: string | null,
  fallback: string
): FillProps {
  if (gradientId) {
    return { fill: `url(#${gradientId})` };
  }

  const normalized = normalizeColorConfig(colorConfig, fallback);
  const color =
    normalized.type === "solid"
      ? normalized.color
      : normalized.type === "image"
        ? (normalized.underlay ?? fallback)
        : normalized.type === "palette"
          ? (normalized.colors[0] ?? fallback)
          : fallback;
  const { color: fill, opacity } = splitAlpha(color);
  return opacity === undefined ? { fill } : { fill, fillOpacity: opacity };
}

/**
 * The body painted with a palette and a module finish: each color's modules
 * drawn with `renderFinishedBody` in that color's own shades (finishPaints
 * on the color against the background), inside a group filled with the
 * color. A color the finish can't shade (none readable against the
 * background) is drawn flat. The geometry is the one `renderFinishedBody`
 * draws for the whole body, filtered per color, so the dark footprint is
 * unchanged.
 */
function generatePaletteFinishedBody(
  modules: Modules,
  paint: PalettePaint,
  finish: ModuleFinish,
  bgColor: ColorConfig | undefined,
  options: {
    margin: number;
    pixelSize: number;
    pattern: BodyPattern;
    scale?: number;
    plain?: boolean;
  }
): QRNode[] {
  const size = modules.length;
  const map = paletteIndexMap(modules, paint, { plain: options.plain });
  const order = (x: number, y: number) => map[y * size + x] as number;
  // Where two colors meet, the one drawn first reaches under the other
  // (palette-body.ts), on the base layer
  const flat = new Map(
    paletteBodyPaths(modules, paint, options).map((path) => [path.index, path])
  );
  // Every color's layers in the light gaps (gloss's lower edge, clay's drop
  // shadow, the blocks' side faces) go under every color's dots: drawn
  // with their own color, one color's depth landed on the dots of a color
  // drawn before it, and jsQR lost large sharp renders there
  const under: QRNode[] = [];
  const over = paletteColorsOf(paint).flatMap((color, index) => {
    if (!map.includes(index)) {
      return [];
    }
    const only = (x: number, y: number) => map[y * size + x] === index;
    const paints = finishPaints(finish, color, bgColor);
    const fills: FinishFills | null = paints
      ? {
          light: getFillProps(paints.light, null, DEFAULT_FGCOLOR),
          dark: getFillProps(paints.dark, null, DEFAULT_FGCOLOR),
          side: getFillProps(paints.side, null, DEFAULT_FGCOLOR),
          shadow: getFillProps(paints.shadow, null, DEFAULT_FGCOLOR),
        }
      : null;
    const finished = fills
      ? renderFinishedBody(modules, {
          ...options,
          finish,
          fills,
          only,
          order,
          overlap: flat.get(index)?.overlap,
        })
      : null;
    if (finished && finished.under.length > 0) {
      under.push(
        <g key={`palette-${finish}-under-${index}`}>{finished.under}</g>
      );
    }
    const shapes = finished
      ? finished.over
      : [<path d={flat.get(index)?.d} key="flat" />];
    if (shapes.length === 0) {
      return [];
    }
    const { color: fill, opacity } = splitAlpha(color);
    return [
      <g
        data-qrdx-palette={index}
        fill={fill}
        fillOpacity={opacity}
        key={`palette-${finish}-${index}`}
      >
        {shapes}
      </g>,
    ];
  });
  return [...under, ...over];
}

/**
 * The body painted with a palette: the same shapes as `generateDataCircles`
 * draws (so the halo, the shadow and every export see one outline), drawn
 * once per color inside a group filled with it. `plain` grids (a shaped
 * code's decoration) get their own run of the same palette.
 */
function generatePaletteBody(
  modules: Modules,
  paint: PalettePaint,
  options: {
    margin: number;
    pixelSize: number;
    pattern?: BodyPattern;
    scale?: number;
    plain?: boolean;
  }
): QRNode[] {
  return paletteBodyPaths(modules, paint, {
    ...options,
    pattern: options.pattern ?? "circle",
  }).map(({ index, color, d }) => {
    const { color: fill, opacity } = splitAlpha(color);
    return (
      <g
        data-qrdx-palette={index}
        fill={fill}
        fillOpacity={opacity}
        key={`palette-${index}`}
      >
        <path d={d} />
      </g>
    );
  });
}

// Re-export getSolidColor from color utils
export { getSolidColor } from "./utils/color";

export function getImageSettings(
  cells: Modules,
  size: number,
  margin: number,
  imageSettings?: ImageSettings
): null | {
  x: number;
  y: number;
  h: number;
  w: number;
  excavation: Excavation | null;
} {
  if (imageSettings == null) {
    return null;
  }

  const qrCodeSize = cells.length;
  const defaultSize = Math.floor(size * DEFAULT_IMG_SCALE);
  // Pixels → modules across the whole artwork (margin included), so a logo
  // keeps its pixel size whatever the margin
  const scale = (qrCodeSize + 2 * margin) / size;
  const w = (imageSettings.width || defaultSize) * scale;
  const h = (imageSettings.height || defaultSize) * scale;

  // Center the image in the QR code area (without margins)
  const x =
    imageSettings.x == null ? qrCodeSize / 2 - w / 2 : imageSettings.x * scale;
  const y =
    imageSettings.y == null ? qrCodeSize / 2 - h / 2 : imageSettings.y * scale;

  let excavation: Excavation | null = null;
  if (imageSettings.excavate) {
    // Optional clear space around the logo (pixels → modules)
    const pad = Math.max(0, imageSettings.padding ?? 0) * scale;
    const floorX = Math.floor(x - pad);
    const floorY = Math.floor(y - pad);
    const ceilW = Math.ceil(w + x + pad - floorX);
    const ceilH = Math.ceil(h + y + pad - floorY);
    excavation = { x: floorX, y: floorY, w: ceilW, h: ceilH };
  }

  return { x, y, h, w, excavation };
}

/**
 * Error correction level a code is drawn at. With `autoLevel`, a logo that
 * covers more than `AUTO_LEVEL_LOGO_COVERAGE` (7%) of the code raises the
 * level to H. `isOGContext` with an excavated logo raises L/M to Q (as before).
 */
export function resolveErrorLevel(props: {
  value: string;
  size?: number;
  level?: ErrorLevel;
  margin?: number;
  imageSettings?: ImageSettings;
  isOGContext?: boolean;
  autoLevel?: boolean;
  exactLevel?: boolean;
  shape?: QRCodeShape;
}): ErrorLevel {
  const level = props.level ?? DEFAULT_LEVEL;
  const { imageSettings } = props;
  let effective: ErrorLevel =
    props.isOGContext &&
    imageSettings?.excavate &&
    (level === "L" || level === "M")
      ? "Q"
      : level;
  if (props.autoLevel && imageSettings && effective !== "H") {
    const cells = encodeSymbol(
      props.value,
      effective,
      props.exactLevel
    ).getModules();
    const settings = getImageSettings(
      cells,
      props.size ?? DEFAULT_SIZE,
      getLayoutMargin(
        cells.length,
        props.margin ?? DEFAULT_MARGIN,
        props.shape
      ),
      imageSettings
    );
    if (settings) {
      const area = settings.excavation
        ? settings.excavation.w * settings.excavation.h
        : settings.w * settings.h;
      if (area / (cells.length * cells.length) > AUTO_LEVEL_LOGO_COVERAGE) {
        effective = "H";
      }
    }
  }
  return effective;
}

export function convertImageSettingsToPixels(
  calculatedImageSettings: {
    x: number;
    y: number;
    w: number;
    h: number;
    excavation: Excavation | null;
  },
  size: number,
  numCells: number,
  margin: number
) {
  const pixelRatio = size / numCells;
  const imgWidth = calculatedImageSettings.w * pixelRatio;
  const imgHeight = calculatedImageSettings.h * pixelRatio;
  const imgLeft = (calculatedImageSettings.x + margin) * pixelRatio;
  const imgTop = (calculatedImageSettings.y + margin) * pixelRatio;

  return { imgWidth, imgHeight, imgLeft, imgTop };
}

/**
 * The code as a tree of plain nodes (`QRNode`): what `QRCodeSVG` draws, with
 * no framework. `renderToString` turns it into the same markup React writes,
 * `renderToDOM` into DOM nodes. Every styling option is supported.
 */
export function createQRCodeTree(props: QRSVGOptions): QRNode {
  // templateId, withdrawn in qrdx 0.0.64, is dropped (withdrawn-props.ts)
  const {
    value,
    size = DEFAULT_SIZE,
    level = DEFAULT_LEVEL,
    bgColor = DEFAULT_BGCOLOR,
    fgColor = DEFAULT_FGCOLOR,
    eyeColor,
    dotColor,
    bodyPattern: requestedBody = "circle",
    cornerEyePattern: requestedEye = "gear",
    cornerEyeDotPattern: requestedDot = "circle",
    margin = DEFAULT_MARGIN,
    isOGContext = false,
    imageSettings: requestedImageSettings,
    customTemplate,
    customProps,
    frame,
    art,
    eyeColors,
    moduleScale,
    autoLevel,
    exactLevel,
    shape,
    eyeShapes,
    eyeGradient,
    bgRadius,
    backdrop,
    halo,
    shadow,
    finish,
    frameLabelMarkers,
    partMarkers,
    ...otherProps
  } = withoutWithdrawnProps(props);
  // A shape withdrawn before release draws as the one it maps to
  const bodyPattern = withdrawnFallback(WITHDRAWN_BODY_PATTERNS, requestedBody);
  const cornerEyePattern = withdrawnFallback(
    WITHDRAWN_CORNER_EYE_PATTERNS,
    requestedEye
  );
  const cornerEyeDotPattern = withdrawnFallback(
    WITHDRAWN_CORNER_EYE_DOT_PATTERNS,
    requestedDot
  );
  // A logo no bigger than the code can repair (logo-budget.ts)
  const imageSettings = capImageSettings(
    { value, size, margin, level, shape, autoLevel, exactLevel, isOGContext },
    requestedImageSettings
  );

  // With a frame, the caller's SVG attributes belong on the outer frame <svg>.
  const framed = isFrameActive(frame);
  const rootProps: typeof otherProps = framed ? {} : otherProps;
  const withFrame = (element: QRNode) =>
    framed
      ? wrapWithFrame(element, {
          size,
          frame,
          bgColor,
          svgProps: otherProps,
          markLabels: frameLabelMarkers,
        })
      : element;

  // An excavated logo in OG images raises L/M to Q; with autoLevel, a logo
  // covering more than 7% of the code raises the level to H.
  const effectiveLevel = resolveErrorLevel({
    value,
    size,
    level,
    margin,
    imageSettings,
    isOGContext,
    autoLevel,
    exactLevel,
    shape,
  });

  const qrCode = encodeSymbol(value, effectiveLevel, exactLevel);
  let cells = qrCode.getModules();
  // A shaped code draws the symbol further in, inside its disc, heart or
  // silhouette (a silhouette that can't hold the code draws square)
  const layoutMargin = getLayoutMargin(cells.length, margin, shape);
  const decoration = shapeDecoration(value, cells.length, margin, shape);
  // Editors find each part by its marker (partMarkers, part-markers.ts)
  const part = (name: QRPart, eye?: QRPartEye) =>
    partMarker(partMarkers, name, eye);
  // Rounded corners on a square code's background, capped by its quiet zone
  // (looks.ts); the backdrop shows outside them
  const radiusShare = clampBgRadius(
    bgRadius,
    cells.length,
    layoutMargin,
    shape
  );
  const outline = (px: number, fill: FillProps) => {
    const background = shapeBackground(shape, px);
    if (!background) {
      if (radiusShare > 0) {
        const radius = fmt(radiusShare * px);
        const backdropFill = backdrop ? splitAlpha(backdrop) : null;
        return (
          <>
            {backdropFill && (
              <rect
                data-qrdx-look="backdrop"
                fill={backdropFill.color}
                fillOpacity={backdropFill.opacity}
                height={px}
                width={px}
                x={0}
                y={0}
              />
            )}
            <rect
              {...fill}
              height={px}
              rx={radius}
              ry={radius}
              width={px}
              x={0}
              y={0}
              {...part("background")}
            />
          </>
        );
      }
      return (
        <rect
          {...fill}
          height={px}
          width={px}
          x={0}
          y={0}
          {...part("background")}
        />
      );
    }
    return "circle" in background ? (
      <circle
        cx={fmt(px / 2)}
        cy={fmt(px / 2)}
        {...fill}
        r={fmt(px / 2)}
        {...part("background")}
      />
    ) : (
      <path d={background.path} {...fill} {...part("background")} />
    );
  };

  const numCells = cells.length + layoutMargin * 2;
  const calculatedImageSettings = getImageSettings(
    cells,
    size,
    layoutMargin,
    imageSettings
  );

  let image: null | QRNode = null;
  if (imageSettings != null && calculatedImageSettings != null) {
    if (calculatedImageSettings.excavation != null) {
      cells = excavateModules(cells, calculatedImageSettings.excavation);
    }

    // Convert image settings from module coordinates to pixel coordinates
    const { imgWidth, imgHeight, imgLeft, imgTop } =
      convertImageSettingsToPixels(
        calculatedImageSettings,
        size,
        numCells,
        layoutMargin
      );

    if (isOGContext) {
      const shape = imageSettings.shape ?? "square";
      image = (
        <img
          alt="Logo"
          src={imageSettings.src}
          style={{
            position: "absolute",
            left: `${fmt(imgLeft)}px`,
            top: `${fmt(imgTop)}px`,
            width: `${fmt(imgWidth)}px`,
            height: `${fmt(imgHeight)}px`,
            ...(shape !== "square" && {
              borderRadius:
                shape === "circle"
                  ? "50%"
                  : `${fmt(Math.min(imgWidth, imgHeight) * LOGO_ROUNDED_RADIUS)}px`,
            }),
            ...(imageSettings.plate && {
              backgroundColor: imageSettings.plate,
              padding: `${fmt(imgWidth * LOGO_PLATE_INSET)}px`,
              boxSizing: "border-box",
            }),
          }}
        />
      );
    } else {
      // Cropped to imageSettings.shape, on its plate (see logo.tsx)
      image = renderLogo(imageSettings, {
        x: imgLeft,
        y: imgTop,
        w: imgWidth,
        h: imgHeight,
      });
      if (partMarkers) {
        image = cloneElement(image, part("logo"));
      }
    }
  }

  // Calculate pixel size for positioning
  const pixelSize = size / numCells;
  const qrSize = cells.length;
  const cornerSize = 7 * pixelSize; // Corner patterns are 7x7 modules
  const cornerDotRadius = 1.5 * pixelSize; // Inner dot radius

  // Art modes replace the body pattern; finder eyes keep their own styles
  // (Logo QR can tint them from the logo, see getQRArtEyeColors).
  const artColors = {
    fgColor: getSolidColor(fgColor, DEFAULT_FGCOLOR),
    bgColor: getSolidColor(bgColor, DEFAULT_BGCOLOR),
  };
  // A palette body keeps its dots no smaller than the pattern reads at
  // with several colors (palette.ts); the halo, shadow and decoration copy
  // the same outline
  const bodyScale =
    normalizeColorConfig(fgColor, DEFAULT_FGCOLOR).type === "palette"
      ? paletteModuleScale(moduleScale, bodyPattern)
      : moduleScale;
  const artLayer = isQRArtActive(art)
    ? renderQRArt({
        art,
        modules: cells,
        version: qrCode.version,
        margin: layoutMargin,
        pixelSize,
        ...artColors,
        body: (artModules) =>
          generateDataCircles(artModules, {
            margin: layoutMargin,
            pixelSize,
            pattern: bodyPattern,
            scale: bodyScale,
          }),
      })
    : null;
  const markedArtLayer =
    artLayer && partMarkers ? cloneElement(artLayer, part("body")) : artLayer;
  const artEyes =
    artLayer && art
      ? getQRArtEyeColors({ art, version: qrCode.version, ...artColors })
      : null;

  // A module finish (module-finish.tsx) draws the body in layers of shades
  // of the dots' colour; without one (or on a picture fill, in an art mode,
  // which draws its own body, or with an eye pair, a body pattern or a
  // palette the finish cost reads with) the body is drawn flat, as always.
  const paints =
    artLayer ||
    finishEyePair(finish, {
      cornerEyePattern,
      cornerEyeDotPattern,
      eyeShapes,
    }) ||
    !finishDrawnOn(finish, bodyPattern) ||
    !finishDrawnOnPaint(fgColor)
      ? null
      : finishPaints(finish, fgColor, bgColor);
  const finished = paints && finish && finish !== "flat" ? finish : null;

  // Generate data circles with selected pattern
  const dataCircles =
    artLayer || finished
      ? null
      : generateDataCircles(cells, {
          margin: layoutMargin,
          pixelSize,
          pattern: bodyPattern,
          scale: bodyScale,
        });
  const decorationShapes =
    decoration && !finished
      ? generateDataCircles(decoration, {
          margin: 0,
          pixelSize,
          pattern: bodyPattern,
          scale: bodyScale,
          plain: true,
        })
      : null;

  // Normalize bgColor and fgColor first to ensure proper structure
  const normalizedBgColor = normalizeColorConfig(bgColor, DEFAULT_BGCOLOR);
  const normalizedFgColor = normalizeColorConfig(fgColor, DEFAULT_FGCOLOR);

  // Generate gradient definitions if needed
  const bgColorGradient = hasPaintDef(normalizedBgColor)
    ? generateGradientDef(normalizedBgColor, size, "bg-color")
    : null;

  const fgColorGradient = hasPaintDef(normalizedFgColor)
    ? generateGradientDef(normalizedFgColor, size, "fg-color")
    : null;

  // Get fill values - use normalized color for gradient detection
  const bgFillValue = getFillProps(
    bgColor, // Pass original for getFillProps to handle normalization internally
    bgColorGradient?.id ?? null,
    DEFAULT_BGCOLOR
  );

  const fgFillValue = getFillProps(
    fgColor, // Pass original for getFillProps to handle normalization internally
    fgColorGradient?.id ?? null,
    DEFAULT_FGCOLOR
  );

  // The finish's shades: a gradient's shades are gradients of their own,
  // laid over the code like the dots' (defined once each, below)
  const finishDef = (paint: ColorConfig, prefix: string) => {
    const normalized = normalizeColorConfig(paint, DEFAULT_FGCOLOR);
    return hasPaintDef(normalized)
      ? generateGradientDef(normalized, size, prefix)
      : null;
  };
  // Blocks draw their side faces only; every other finish draws the
  // highlight and the darker shade
  const sided = finished === "blocks";
  const finishLightDef =
    paints && !sided ? finishDef(paints.light, "fg-light") : null;
  const finishDarkDef =
    paints && !sided ? finishDef(paints.dark, "fg-dark") : null;
  const finishSideDef =
    paints && sided ? finishDef(paints.side, "fg-side") : null;
  const finishFills: FinishFills | null = paints
    ? {
        light: getFillProps(
          paints.light,
          finishLightDef?.id ?? null,
          DEFAULT_FGCOLOR
        ),
        dark: getFillProps(
          paints.dark,
          finishDarkDef?.id ?? null,
          DEFAULT_FGCOLOR
        ),
        side: getFillProps(
          paints.side,
          finishSideDef?.id ?? null,
          DEFAULT_FGCOLOR
        ),
        shadow: getFillProps(paints.shadow, null, DEFAULT_FGCOLOR),
      }
    : null;
  const finishedBody =
    finished && finishFills
      ? renderFinishedBody(cells, {
          margin: layoutMargin,
          pixelSize,
          pattern: bodyPattern,
          scale: bodyScale,
          finish: finished,
          fills: finishFills,
        })
      : null;
  const finishedDecoration =
    finished && finishFills && decoration
      ? renderFinishedBody(decoration, {
          margin: 0,
          pixelSize,
          pattern: bodyPattern,
          scale: bodyScale,
          plain: true,
          finish: finished,
          fills: finishFills,
        })
      : null;
  const bodyShapes = finishedBody?.layers ?? dataCircles;
  const decorationBody = finishedDecoration?.layers ?? decorationShapes;

  // A palette paint draws the body once per color (palette.ts), each color
  // with its own finish shades when a finish is on; art modes draw their
  // own body in the palette's first color
  const palette =
    normalizedFgColor.type === "palette" ? normalizedFgColor : null;
  const paletteOptions = {
    margin: layoutMargin,
    pixelSize,
    pattern: bodyPattern,
    scale: bodyScale,
  };
  const paletteCircles =
    palette && !artLayer
      ? finished
        ? generatePaletteFinishedBody(
            cells,
            palette,
            finished,
            bgColor,
            paletteOptions
          )
        : generatePaletteBody(cells, palette, paletteOptions)
      : null;
  const paletteDecoration =
    palette && decoration
      ? finished
        ? generatePaletteFinishedBody(decoration, palette, finished, bgColor, {
            ...paletteOptions,
            margin: 0,
            plain: true,
          })
        : generatePaletteBody(decoration, palette, {
            ...paletteOptions,
            margin: 0,
            plain: true,
          })
      : null;

  // Data modules, plus a shaped code's decoration around them
  const dataLayer = markedArtLayer ? (
    <>
      {markedArtLayer}
      {decorationBody && (
        <g {...fgFillValue} {...part("body")}>
          {paletteDecoration ?? decorationBody}
        </g>
      )}
    </>
  ) : (
    <g {...fgFillValue} {...part("body")}>
      {paletteCircles ?? bodyShapes}
      {paletteDecoration ?? decorationBody}
    </g>
  );

  // Calculate corner positions with margin
  const topLeftX = layoutMargin * pixelSize;
  const topLeftY = layoutMargin * pixelSize;
  const topRightX = (qrSize - 7 + layoutMargin) * pixelSize;
  const topRightY = layoutMargin * pixelSize;
  const bottomLeftX = layoutMargin * pixelSize;
  const bottomLeftY = (qrSize - 7 + layoutMargin) * pixelSize;

  // Eye colors: a per-eye override (eyeColors) wins over Logo QR's matched
  // colors, then eyeColor (outer frame) and dotColor (inner dot), which fall
  // back to the foreground.
  const fgSolid = getSolidColor(fgColor, DEFAULT_FGCOLOR);
  const outerColor = (position: EyePosition) =>
    eyeColors?.[position]?.outer ?? artEyes?.[position]?.outer ?? eyeColor;
  const innerColor = (position: EyePosition) =>
    eyeColors?.[position]?.inner ?? artEyes?.[position]?.inner ?? dotColor;
  const cornerGradient = (
    color: ColorConfig | undefined,
    cornerX: number,
    cornerY: number,
    cornerType: "top-left" | "top-right" | "bottom-left",
    idPrefix: string
  ) => {
    const normalized = normalizeColorConfig(color, fgSolid);
    if (!hasPaintDef(normalized)) {
      return null;
    }
    // eyeGradient "code": the eye's gradient is laid over the whole code,
    // like the dots' (an eye painted with the dots' gradient shares its
    // definition, so it continues it)
    if (eyeGradient === "code" && isGradient(normalized)) {
      const sameAsDots =
        JSON.stringify(normalized) === JSON.stringify(normalizedFgColor);
      return generateGradientDef(
        normalized,
        size,
        sameAsDots ? "fg-color" : idPrefix
      );
    }
    return generateCornerGradientDef(
      normalized,
      cornerX,
      cornerY,
      cornerSize,
      cornerType,
      idPrefix,
      size
    );
  };

  // Gradient definitions for the corner squares and dots, per corner
  const topLeftEyeGradient = cornerGradient(
    outerColor("topLeft"),
    topLeftX,
    topLeftY,
    "top-left",
    "corners-square-color-0-0"
  );
  const topRightEyeGradient = cornerGradient(
    outerColor("topRight"),
    topRightX,
    topRightY,
    "top-right",
    "corners-square-color-1-0"
  );
  const bottomLeftEyeGradient = cornerGradient(
    outerColor("bottomLeft"),
    bottomLeftX,
    bottomLeftY,
    "bottom-left",
    "corners-square-color-0-1"
  );
  const topLeftDotGradient = cornerGradient(
    innerColor("topLeft"),
    topLeftX,
    topLeftY,
    "top-left",
    "corners-dot-color-0-0"
  );
  const topRightDotGradient = cornerGradient(
    innerColor("topRight"),
    topRightX,
    topRightY,
    "top-right",
    "corners-dot-color-1-0"
  );
  const bottomLeftDotGradient = cornerGradient(
    innerColor("bottomLeft"),
    bottomLeftX,
    bottomLeftY,
    "bottom-left",
    "corners-dot-color-0-1"
  );

  // Get fill values for the corner squares and dots
  const topLeftEyeFillValue = getFillProps(
    outerColor("topLeft"),
    topLeftEyeGradient?.id ?? null,
    fgSolid
  );
  const topRightEyeFillValue = getFillProps(
    outerColor("topRight"),
    topRightEyeGradient?.id ?? null,
    fgSolid
  );
  const bottomLeftEyeFillValue = getFillProps(
    outerColor("bottomLeft"),
    bottomLeftEyeGradient?.id ?? null,
    fgSolid
  );

  const topLeftDotFillValue = getFillProps(
    innerColor("topLeft"),
    topLeftDotGradient?.id ?? null,
    fgSolid
  );
  const topRightDotFillValue = getFillProps(
    innerColor("topRight"),
    topRightDotGradient?.id ?? null,
    fgSolid
  );
  const bottomLeftDotFillValue = getFillProps(
    innerColor("bottomLeft"),
    bottomLeftDotGradient?.id ?? null,
    fgSolid
  );

  // Each eye's frame and centre: its own shapes, else the code's
  const eyeShapeProps = { cornerEyePattern, cornerEyeDotPattern, eyeShapes };
  const topLeftEye = generateCornerSquarePath(
    topLeftX,
    topLeftY,
    cornerSize,
    eyeShapeOf(eyeShapeProps, "topLeft").outer,
    "top-left"
  );

  const topLeftDot = generateCornerDotPath(
    topLeftX + cornerSize / 2,
    topLeftY + cornerSize / 2,
    cornerDotRadius,
    eyeShapeOf(eyeShapeProps, "topLeft").inner,
    "top-left"
  );

  const topRightEye = generateCornerSquarePath(
    topRightX,
    topRightY,
    cornerSize,
    eyeShapeOf(eyeShapeProps, "topRight").outer,
    "top-right"
  );

  const topRightDot = generateCornerDotPath(
    topRightX + cornerSize / 2,
    topRightY + cornerSize / 2,
    cornerDotRadius,
    eyeShapeOf(eyeShapeProps, "topRight").inner,
    "top-right"
  );

  const bottomLeftEye = generateCornerSquarePath(
    bottomLeftX,
    bottomLeftY,
    cornerSize,
    eyeShapeOf(eyeShapeProps, "bottomLeft").outer,
    "bottom-left"
  );

  const bottomLeftDot = generateCornerDotPath(
    bottomLeftX + cornerSize / 2,
    bottomLeftY + cornerSize / 2,
    cornerDotRadius,
    eyeShapeOf(eyeShapeProps, "bottomLeft").inner,
    "bottom-left"
  );

  // Each eye frame as drawn flat, drawn the same in both layouts below
  const eyeFramePath = (d: string, x: number, y: number) => (
    <path
      d={d}
      fillRule="evenodd"
      transform={compact`rotate(0,${x + cornerSize / 2},${y + cornerSize / 2})`}
    />
  );
  const topLeftEyePath = eyeFramePath(topLeftEye, topLeftX, topLeftY);
  const topRightEyePath = eyeFramePath(topRightEye, topRightX, topRightY);
  const bottomLeftEyePath = eyeFramePath(
    bottomLeftEye,
    bottomLeftX,
    bottomLeftY
  );

  // The finish covers the eyes too (eye-finish.tsx): each frame and centre
  // in layers of shades of its own color, whenever it is drawn on the dots.
  // Eye shapes it doesn't read on stay flat, as does everything without one.
  const eyeFinishDefs: ({ id: string; element: QRNode } | null)[] = [];
  const finishEyePart = (
    part: "frame" | "centre",
    base: QRNode,
    position: EyePosition,
    corner: {
      x: number;
      y: number;
      type: "top-left" | "top-right" | "bottom-left";
      id: string;
    }
  ): QRNode | QRNode[] => {
    const shapes = eyeShapeOf(eyeShapeProps, position);
    const drawn =
      finished &&
      (part === "frame"
        ? finishedEyeShape(finished, "frame", shapes.outer)
        : finishedEyeShape(finished, "centre", shapes.inner));
    const color =
      (part === "frame" ? outerColor(position) : innerColor(position)) ??
      fgSolid;
    const partPaints =
      finished && drawn ? eyeFinishPaints(finished, color, bgColor) : null;
    if (!(finished && partPaints)) {
      return base;
    }
    const kind = part === "frame" ? "square" : "dot";
    const shadeDef = (paint: ColorConfig, shade: string) =>
      cornerGradient(
        paint,
        corner.x,
        corner.y,
        corner.type,
        `corners-${kind}-${shade}-${corner.id}`
      );
    const lightDef = sided ? null : shadeDef(partPaints.light, "light");
    const darkDef = sided ? null : shadeDef(partPaints.dark, "dark");
    const sideDef = sided ? shadeDef(partPaints.side, "side") : null;
    const layers = renderFinishedEye({
      part,
      base,
      finish: finished,
      fills: {
        light: getFillProps(partPaints.light, lightDef?.id ?? null, fgSolid),
        dark: getFillProps(partPaints.dark, darkDef?.id ?? null, fgSolid),
        side: getFillProps(partPaints.side, sideDef?.id ?? null, fgSolid),
        shadow: getFillProps(partPaints.shadow, null, fgSolid),
      },
      module: pixelSize,
      key: `eye-${part}-${corner.id}`,
    });
    if (!layers) {
      return base;
    }
    eyeFinishDefs.push(lightDef, darkDef, sideDef);
    return layers;
  };
  const topLeftCorner = {
    x: topLeftX,
    y: topLeftY,
    type: "top-left",
    id: "0-0",
  } as const;
  const topRightCorner = {
    x: topRightX,
    y: topRightY,
    type: "top-right",
    id: "1-0",
  } as const;
  const bottomLeftCorner = {
    x: bottomLeftX,
    y: bottomLeftY,
    type: "bottom-left",
    id: "0-1",
  } as const;
  const topLeftFrame = finishEyePart(
    "frame",
    topLeftEyePath,
    "topLeft",
    topLeftCorner
  );
  const topLeftCentre = finishEyePart(
    "centre",
    topLeftDot,
    "topLeft",
    topLeftCorner
  );
  const topRightFrame = finishEyePart(
    "frame",
    topRightEyePath,
    "topRight",
    topRightCorner
  );
  const topRightCentre = finishEyePart(
    "centre",
    topRightDot,
    "topRight",
    topRightCorner
  );
  const bottomLeftFrame = finishEyePart(
    "frame",
    bottomLeftEyePath,
    "bottomLeft",
    bottomLeftCorner
  );
  const bottomLeftCentre = finishEyePart(
    "centre",
    bottomLeftDot,
    "bottomLeft",
    bottomLeftCorner
  );

  // The halo and the shadow (looks.ts): the dark shapes drawn once more
  // under themselves. Art modes draw their own body, so only the eyes (and
  // a shaped code's decoration) get them there. Neither carries a part
  // marker: a click lands on the shape above it.
  const resolvedHalo = resolveHalo(halo, { bgColor });
  const resolvedShadow = resolveShadow(shadow, {
    bgColor,
    fgColor,
    eyeColor,
    dotColor,
    eyeColors,
    finish,
    bodyPattern,
  });
  const darkShapes = (eyeFillRule: "evenodd" | "nonzero") => (
    <>
      {artLayer ? null : (finishedBody?.silhouette ?? dataCircles)}
      {finishedDecoration?.silhouette ?? decorationShapes}
      <path d={topLeftEye} fillRule={eyeFillRule} />
      {topLeftDot}
      <path d={topRightEye} fillRule={eyeFillRule} />
      {topRightDot}
      <path d={bottomLeftEye} fillRule={eyeFillRule} />
      {bottomLeftDot}
    </>
  );
  let haloLayer: QRNode | null = null;
  if (resolvedHalo) {
    // A rim of the halo color: the shapes filled and stroked with it, the
    // stroke twice the width since half of it lies under the shape. The eye
    // frames fill their hole too, so the ring's light gap is halo-colored.
    const { color } = resolvedHalo;
    haloLayer = (
      <g
        data-qrdx-look="halo"
        fill={color}
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={fmt(2 * resolvedHalo.width * pixelSize)}
      >
        {darkShapes("nonzero")}
      </g>
    );
  }
  let shadowLayer: QRNode | null = null;
  if (resolvedShadow) {
    // One see-through group, so overlapping shadows don't darken twice
    const { color } = splitAlpha(resolvedShadow.color);
    shadowLayer = (
      <g
        data-qrdx-look="shadow"
        fill={color}
        opacity={fmt(resolvedShadow.opacity)}
        transform={compact`translate(${resolvedShadow.dx * pixelSize},${resolvedShadow.dy * pixelSize})`}
      >
        {darkShapes("evenodd")}
      </g>
    );
  }

  // QR Code content (can be used standalone or inside wrapper)
  const qrContent = (
    <>
      {/* Gradient definitions */}
      <defs>
        {uniqueDefs([
          bgColorGradient,
          fgColorGradient,
          topLeftEyeGradient,
          topRightEyeGradient,
          bottomLeftEyeGradient,
          topLeftDotGradient,
          topRightDotGradient,
          bottomLeftDotGradient,
          finishLightDef,
          finishDarkDef,
          finishSideDef,
          ...eyeFinishDefs,
        ])}
      </defs>

      {/* Background: the square, or a shaped code's outline */}
      {outline(size, bgFillValue)}

      {/* The halo and the shadow, under the shapes they copy */}
      {haloLayer}
      {shadowLayer}

      {/* Data module circles */}
      {dataLayer}

      {/* Top-left corner square */}
      <g {...topLeftEyeFillValue} {...part("eye-outer", "top-left")}>
        {topLeftFrame}
      </g>

      {/* Top-left corner dot */}
      <g {...topLeftDotFillValue} {...part("eye-centre", "top-left")}>
        {topLeftCentre}
      </g>

      {/* Top-right corner square */}
      <g {...topRightEyeFillValue} {...part("eye-outer", "top-right")}>
        {topRightFrame}
      </g>

      {/* Top-right corner dot */}
      <g {...topRightDotFillValue} {...part("eye-centre", "top-right")}>
        {topRightCentre}
      </g>

      {/* Bottom-left corner square */}
      <g {...bottomLeftEyeFillValue} {...part("eye-outer", "bottom-left")}>
        {bottomLeftFrame}
      </g>

      {/* Bottom-left corner dot */}
      <g {...bottomLeftDotFillValue} {...part("eye-centre", "bottom-left")}>
        {bottomLeftCentre}
      </g>

      {image}
    </>
  );

  // A template you draw in code (customTemplate) wraps the code in its
  // artwork. The built-in templates and templateId became frames in 0.0.64.
  const template = customTemplate;
  if (template) {
    // For templates, we need to create a properly sized SVG that fits the template coordinate system
    // Templates expect the QR content to be in a coordinate system that matches their transforms
    const templateSize = 300; // All templates use 300x300 base coordinate system

    // Generate background gradient for template size (gradients use userSpaceOnUse, so coordinates must match)
    const templateBgColorGradient = hasPaintDef(normalizedBgColor)
      ? generateGradientDef(
          normalizedBgColor,
          templateSize,
          "bg-color-template"
        )
      : null;

    const templateBgFillValue = getFillProps(
      bgColor,
      templateBgColorGradient?.id ?? null,
      DEFAULT_BGCOLOR
    );

    // Create QR content as a complete SVG for templates
    const templateQrContent = (
      <svg
        height={templateSize}
        viewBox={`0 0 ${templateSize} ${templateSize}`}
        width={templateSize}
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Gradient definitions */}
        <defs>
          {uniqueDefs([
            templateBgColorGradient,
            fgColorGradient,
            topLeftEyeGradient,
            topRightEyeGradient,
            bottomLeftEyeGradient,
            topLeftDotGradient,
            topRightDotGradient,
            bottomLeftDotGradient,
            finishLightDef,
            finishDarkDef,
            finishSideDef,
            ...eyeFinishDefs,
          ])}
        </defs>

        {/* Background */}
        {outline(templateSize, templateBgFillValue)}

        {/* Scale all QR elements to fit template coordinate system */}
        <g transform={`scale(${fmt(templateSize / size, SCALE_DECIMALS)})`}>
          {haloLayer}
          {shadowLayer}

          {/* Data module circles */}
          {dataLayer}

          {/* Top-left corner square */}
          <g {...topLeftEyeFillValue} {...part("eye-outer", "top-left")}>
            {topLeftFrame}
          </g>

          {/* Top-left corner dot */}
          <g {...topLeftDotFillValue} {...part("eye-centre", "top-left")}>
            {topLeftCentre}
          </g>

          {/* Top-right corner square */}
          <g {...topRightEyeFillValue} {...part("eye-outer", "top-right")}>
            {topRightFrame}
          </g>

          {/* Top-right corner dot */}
          <g {...topRightDotFillValue} {...part("eye-centre", "top-right")}>
            {topRightCentre}
          </g>

          {/* Bottom-left corner square */}
          <g {...bottomLeftEyeFillValue} {...part("eye-outer", "bottom-left")}>
            {bottomLeftFrame}
          </g>

          {/* Bottom-left corner dot */}
          <g {...bottomLeftDotFillValue} {...part("eye-centre", "bottom-left")}>
            {bottomLeftCentre}
          </g>

          {image}
        </g>
      </svg>
    );

    // Scale pixelSize to match the template coordinate system
    // Since QR content is scaled to templateSize, pixelSize should also be scaled
    const scaleFactor = templateSize / size;
    const scaledPixelSize = pixelSize * scaleFactor;

    const templateConfig: TemplateConfig = {
      pixelSize: scaledPixelSize,
      url: value,
    };

    // Use template wrapper with the QR content and pass the size
    // Spread customProps so templates can access their custom properties directly
    const wrappedSvg = template.wrapper(
      templateQrContent,
      {
        fgColor,
        bgColor,
        ...(customProps || {}),
        ...otherProps,
      },
      templateConfig
    );

    // Clone the wrapped SVG element and override width/height to match requested size
    // This ensures downloads get the proper size while keeping viewBox for scaling
    // Remove percentage-based styles that would interfere with absolute sizing
    const originalStyle = wrappedSvg?.props?.style || {};
    const newStyle = {
      ...originalStyle,
      width: undefined,
      height: undefined,
      ...rootProps.style,
    };

    // Forward the caller's SVG attributes (className, aria-*, etc.) to the
    // root element, same as the non-template path below.
    return withFrame(
      cloneElement(wrappedSvg, {
        ...rootProps,
        width: size,
        height: size,
        style: newStyle,
      })
    );
  }

  // Standard QR code without wrapper (backward compatibility)
  return withFrame(
    <svg
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      width={size}
      xmlns="http://www.w3.org/2000/svg"
      {...rootProps}
    >
      {qrContent}
    </svg>
  );
}

// For canvas we're going to switch our drawing mode based on whether or not
// the environment supports Path2D. We only need the constructor to be
// supported, but Edge doesn't actually support the path (string) type
// argument. Luckily it also doesn't support the addPath() method. We can
// treat that as the same thing.
export const SUPPORTS_PATH2D = (() => {
  try {
    new Path2D().addPath(new Path2D());
  } catch {
    return false;
  }
  return true;
})();

// Utility functions for contrast calculation
export const hexToRgb = (
  hex: string
): { r: number; g: number; b: number } | null => {
  // Expand shorthand (#rgb / #rgba) and drop any alpha channel so "#fff" and
  // "#ffffff80" are read as colors instead of failing the contrast check.
  let normalized = hex.trim().replace(/^#/, "");
  if (normalized.length === 3 || normalized.length === 4) {
    normalized = normalized
      .slice(0, 3)
      .split("")
      .map((c) => c + c)
      .join("");
  } else if (normalized.length === 8) {
    normalized = normalized.slice(0, 6);
  }
  const result = /^([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(normalized);
  return result
    ? {
        r: Number.parseInt(result[1], 16),
        g: Number.parseInt(result[2], 16),
        b: Number.parseInt(result[3], 16),
      }
    : null;
};

export const getLuminance = (r: number, g: number, b: number): number => {
  const [rs, gs, bs] = [r, g, b].map((c) => {
    c /= 255;
    return c <= 0.039_28 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
};

/** Any CSS color parseColor reads, composited over white (the paper). */
const toOpaqueRgb = (
  color: string
): { r: number; g: number; b: number } | null => {
  const parsed = parseColor(color);
  if (!parsed) {
    return null;
  }
  const over = (channel: number) => channel * parsed.a + 255 * (1 - parsed.a);
  return { r: over(parsed.r), g: over(parsed.g), b: over(parsed.b) };
};

export const getContrastRatio = (color1: string, color2: string): number => {
  const rgb1 = toOpaqueRgb(color1);
  const rgb2 = toOpaqueRgb(color2);

  if (!(rgb1 && rgb2)) {
    return 1;
  }

  const lum1 = getLuminance(rgb1.r, rgb1.g, rgb1.b);
  const lum2 = getLuminance(rgb2.r, rgb2.g, rgb2.b);

  const brightest = Math.max(lum1, lum2);
  const darkest = Math.min(lum1, lum2);

  return (brightest + 0.05) / (darkest + 0.05);
};

export const getContrastLevel = (
  ratio: number
): { level: string; warning: boolean; message: string } => {
  if (ratio >= 7) {
    return { level: "AAA", warning: false, message: "Excellent contrast" };
  }
  if (ratio >= 4.5) {
    return { level: "AA", warning: false, message: "Good contrast" };
  }
  if (ratio >= 3) {
    return {
      level: "AA Large",
      warning: true,
      message: "Low contrast - may be difficult to scan",
    };
  }
  return {
    level: "Fail",
    warning: true,
    message: "Poor contrast - QR code may not scan properly",
  };
};
