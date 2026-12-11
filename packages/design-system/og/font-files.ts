import { join } from "node:path";

// The fonts for images drawn on the server, all SIL OFL 1.1: the clean
// look's faces for the Open Graph cards (./brand.tsx): Funnel Display,
// Funnel Sans (./fonts/OFL-Funnel.txt) and Fragment Mono
// (./fonts/OFL-Fragment-Mono.txt); and Geist (./fonts/OFL.txt), which draws
// the cards' Cyrillic (the Funnel faces have Latin only), the frame labels
// the main app outlines into server PNGs, and the client portal's card.
// Server code reads the files with fs at run time. An app runs from its own
// folder (apps/<app>) under `next dev`, `next start`, on Vercel and in the
// standalone server, so the files are found from there, and each app's
// next.config lists OG_FONT_GLOB in outputFileTracingIncludes so its build
// ships them with every function.

/** The fonts folder, from an app's folder (apps/<app>). */
export const OG_FONTS_DIR = "../../packages/design-system/og/fonts";

/** For next.config's outputFileTracingIncludes. */
export const OG_FONT_GLOB = `${OG_FONTS_DIR}/*.ttf`;

export type OgFontFile =
  | "FunnelDisplay-Medium.ttf"
  | "FunnelSans-Regular.ttf"
  | "FragmentMono-Regular.ttf"
  | "Geist-Regular.ttf"
  | "Geist-SemiBold.ttf"
  | "Geist-Bold.ttf";

/** Where a font file is at run time (`appDir`: the app's folder, the working directory). */
export function ogFontPath(file: OgFontFile, appDir = process.cwd()): string {
  return join(appDir, OG_FONTS_DIR, file);
}

/** One face a card loads: its file, and the name and weight it's drawn as. */
export interface OgFontFace {
  file: OgFontFile;
  name: string;
  weight: 400 | 500 | 600;
}

/**
 * The faces the Open Graph cards load (./brand.tsx), in order: the clean
 * look's three, then Geist, which next/og falls back to for the letters
 * those lack (Cyrillic). An app that keeps the files elsewhere (the private
 * site reads them under its core/ submodule) loads this same list.
 */
export const OG_FONT_FACES: readonly OgFontFace[] = [
  { file: "FunnelDisplay-Medium.ttf", name: "Funnel Display", weight: 500 },
  { file: "FunnelSans-Regular.ttf", name: "Funnel Sans", weight: 400 },
  { file: "FragmentMono-Regular.ttf", name: "Fragment Mono", weight: 400 },
  { file: "Geist-Regular.ttf", name: "Geist", weight: 400 },
  { file: "Geist-SemiBold.ttf", name: "Geist", weight: 600 },
];
