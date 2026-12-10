import { cn } from "@repo/design-system/lib/utils";
import {
  Doto,
  Fragment_Mono,
  Funnel_Display,
  Funnel_Sans,
} from "next/font/google";

// The clean look's four faces (styles/clean.css, the public pages' .qx-clean
// scope), with the weights and subsets of the marketing site's own
// lib/fonts.ts. Its own module rather than lib/fonts.ts: importing that one
// runs its Geist calls, and every page under a clean layout would preload
// two faces it never uses.
//
// Each face is a CSS variable only. A layout in the clean look puts
// `cleanFonts` on its root beside .qx-clean, so only the routes under it
// preload them. clean.css also names each face directly ("Funnel Sans" and
// next/font's metric-matched "Funnel Sans Fallback"), so what a public page
// portals outside its root (menus, tooltips, dialogs, the cookie banner)
// gets the same faces.

/** Headings: weight 500, tight tracking. */
export const funnelDisplay = Funnel_Display({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-funnel-display",
});

/** Body text and UI. */
export const funnelSans = Funnel_Sans({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-funnel-sans",
});

/** Buttons, eyebrows, table heads, small captions and code. */
export const fragmentMono = Fragment_Mono({
  subsets: ["latin", "latin-ext"],
  weight: "400",
  display: "swap",
  variable: "--font-fragment-mono",
});

/**
 * Big numbers only (40 px and up): a dot-matrix face, like a code's modules.
 * Few pages have a numbers row, so it isn't preloaded.
 */
export const doto = Doto({
  subsets: ["latin"],
  weight: "700",
  display: "swap",
  preload: false,
  variable: "--font-doto",
});

/** The four faces' variables, for the root element of a clean layout. */
export const cleanFonts = cn(
  funnelDisplay.variable,
  funnelSans.variable,
  fragmentMono.variable,
  doto.variable,
);
