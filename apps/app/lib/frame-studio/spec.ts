// Frame Studio spec helpers: clone a spec, round numbers to the engine's
// precision, and refuse a spec the engine would not draw. Pure; no React.

import {
  type FrameSpec,
  getFrameSpecIssues,
  type QRCustomFrame,
  sanitizeFrameText,
} from "qrdx";

export const FRAME_STUDIO_KIND = "qrdx.frame" as const;
export const FRAME_STUDIO_VERSION = 1 as const;

/** Spec numbers may have at most 3 decimals. */
export function roundSpec(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function cloneSpec(spec: FrameSpec): FrameSpec {
  return structuredClone(spec);
}

/** The engine's problems with `spec` (empty when it is valid). */
export function specIssues(spec: unknown): string[] {
  return getFrameSpecIssues(spec);
}

export function isValidSpec(spec: unknown): spec is FrameSpec {
  return specIssues(spec).length === 0;
}

/** A custom frame the playground, Image API and MCP accept. */
export function customFrameOf(
  spec: FrameSpec,
  extras: Partial<Omit<QRCustomFrame, "style" | "spec">> = {},
): QRCustomFrame {
  return { style: "custom", spec, ...extras };
}

export function cleanCta(text: string): string {
  return sanitizeFrameText(text);
}

/** Pretty JSON of a spec, the file Frame Studio exports. */
export function specJson(spec: FrameSpec): string {
  return `${JSON.stringify(spec, null, 2)}\n`;
}
