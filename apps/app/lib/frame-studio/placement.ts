// Quiet-zone placement for Frame Studio: keep the code and its padding
// inside the artboard, at least 4% padding, and at least half the shorter
// side. Handles write through these clamps so modules stay uncovered.

import { FRAME_SPEC_LIMITS, type FrameSpec, frameSpecPadding } from "qrdx";
import { cloneSpec, isValidSpec, roundSpec } from "./spec";

export interface QrPlacement {
  x: number;
  y: number;
  size: number;
  padding: number;
}

export function placementOf(spec: FrameSpec): QrPlacement {
  return {
    x: spec.qr.x,
    y: spec.qr.y,
    size: spec.qr.size,
    padding: frameSpecPadding(spec),
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * `placement` forced into the artboard with the engine's quiet-zone rules.
 * Size stays at least `minQrShare` of the shorter side.
 */
export function clampPlacement(
  spec: FrameSpec,
  placement: QrPlacement,
): QrPlacement {
  const { width, height } = spec.artboard;
  const shorter = Math.min(width, height);
  const minSize = shorter * FRAME_SPEC_LIMITS.minQrShare;
  const maxSize = Math.max(minSize, shorter - 2);
  const size = roundSpec(clamp(placement.size, minSize, maxSize));
  const minPad =
    spec.qr.plate === "none" ? 0 : size * FRAME_SPEC_LIMITS.minPadding;
  // Padding cannot exceed the room left on the artboard, or the plate
  // would hang off the edge even after x/y are clamped.
  const fitPad = Math.min((width - size) / 2, (height - size) / 2);
  const maxPad = Math.max(minPad, Math.min(size * 0.2, fitPad));
  const padding = roundSpec(clamp(placement.padding, minPad, maxPad));
  const x = roundSpec(clamp(placement.x, padding, width - size - padding));
  const y = roundSpec(clamp(placement.y, padding, height - size - padding));
  return { x, y, size, padding };
}

/**
 * The spec with `placement` applied and clamped. Labels stay where they
 * are. If the new plate would cover a label or otherwise fail the spec
 * rules, the previous spec is kept so modules stay uncovered.
 */
export function withPlacement(
  spec: FrameSpec,
  placement: QrPlacement,
): FrameSpec {
  const next = clampPlacement(spec, placement);
  const copy = cloneSpec(spec);
  copy.qr = {
    ...copy.qr,
    x: next.x,
    y: next.y,
    size: next.size,
    padding: next.padding,
  };
  if (!isValidSpec(copy)) return spec;
  return copy;
}

/** Move the code by `(dx, dy)` in spec units. */
export function movePlacement(
  spec: FrameSpec,
  dx: number,
  dy: number,
): FrameSpec {
  const current = placementOf(spec);
  return withPlacement(spec, {
    ...current,
    x: current.x + dx,
    y: current.y + dy,
  });
}

/** Resize the code from the bottom-right handle. */
export function resizePlacement(spec: FrameSpec, size: number): FrameSpec {
  return withPlacement(spec, { ...placementOf(spec), size });
}
