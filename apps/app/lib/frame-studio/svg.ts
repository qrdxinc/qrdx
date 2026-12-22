// Custom SVG frames: convert on the client with the engine's importer,
// which drops scripts, event handlers and external references. The SVG
// itself is never stored.

import { type FrameImportResult, importFrameSvg } from "qrdx";

export const FRAME_STUDIO_SVG_MAX_BYTES = 200_000;

const UNSAFE =
  /<\s*script\b|<\s*foreignObject\b|on[a-z]+\s*=|javascript:|<\s*iframe\b/i;

/** True when the markup still carries something the importer must drop. */
export function svgLooksUnsafe(svg: string): boolean {
  return UNSAFE.test(svg);
}

export function importStudioSvg(svg: string): FrameImportResult {
  if (svg.length > FRAME_STUDIO_SVG_MAX_BYTES) {
    return {
      ok: false,
      error: "SVG files can be up to 200 KB.",
      warnings: [],
    };
  }
  return importFrameSvg(svg);
}
