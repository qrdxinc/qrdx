/**
 * Drawing SVG files as PNGs with macOS's built-in `sips`. sips is started
 * directly with a list of arguments, never through a shell, so a path with
 * spaces, quotes or `$(…)` in it reaches sips as one argument, unchanged.
 */

import { execFile, execFileSync } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

/**
 * sips's arguments for drawing `svgPath` as a `width` × `height` PNG at
 * `pngPath`. `--resampleHeightWidth` takes the height first, and resizes after
 * sips has drawn the SVG, so the PNG is always exactly that size.
 */
export function sipsArgs(svgPath: string, pngPath: string, width: number, height: number = width): string[] {
  return ["-s", "format", "png", svgPath, "--out", pngPath, "--resampleHeightWidth", String(height), String(width)];
}

/** Draws `svgPath` as a `width` × `height` PNG at `pngPath`. */
export function sipsSync(svgPath: string, pngPath: string, width: number, height: number = width): void {
  execFileSync("sips", sipsArgs(svgPath, pngPath, width, height), { stdio: "pipe" });
}

/** {@link sipsSync} without blocking while sips runs. */
export async function sips(svgPath: string, pngPath: string, width: number, height: number = width): Promise<void> {
  await execFileAsync("sips", sipsArgs(svgPath, pngPath, width, height));
}
