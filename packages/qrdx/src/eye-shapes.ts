// The shapes drawn at each finder eye, resolved the way the renderer draws
// them. A leaf module (types only), so the finish (module-finish.tsx) can
// ask which eyes a code has without importing the renderer.
import type {
  CornerEyeDotPattern,
  CornerEyePattern,
  EyePosition,
  QRProps,
} from "../types";
import {
  WITHDRAWN_CORNER_EYE_DOT_PATTERNS,
  WITHDRAWN_CORNER_EYE_PATTERNS,
  withdrawnFallback,
} from "../types/constants";

export type EyeShapeProps = Pick<
  QRProps,
  "cornerEyePattern" | "cornerEyeDotPattern" | "eyeShapes"
>;

/** QRCodeSVG's defaults: gear eyes with circle centres. */
export const DEFAULT_EYE: CornerEyePattern = "gear";
export const DEFAULT_DOT: CornerEyeDotPattern = "circle";

/**
 * The frame (`outer`) and centre (`inner`) drawn at one eye: its own
 * shapes from `eyeShapes`, else the code's `cornerEyePattern` and
 * `cornerEyeDotPattern` (QRCodeSVG's defaults when neither is set).
 */
export function eyeShapeOf(
  props: EyeShapeProps,
  position: EyePosition
): { outer: CornerEyePattern; inner: CornerEyeDotPattern } {
  const own = props.eyeShapes?.[position];
  // A shape withdrawn before release draws as the one it maps to
  return {
    outer: withdrawnFallback(
      WITHDRAWN_CORNER_EYE_PATTERNS,
      own?.outer ?? props.cornerEyePattern ?? DEFAULT_EYE
    ),
    inner: withdrawnFallback(
      WITHDRAWN_CORNER_EYE_DOT_PATTERNS,
      own?.inner ?? props.cornerEyeDotPattern ?? DEFAULT_DOT
    ),
  };
}
