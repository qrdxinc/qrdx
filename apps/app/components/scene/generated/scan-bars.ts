import type { LightId } from "../catalog";

// The links, bars and lights every generated scene is checked against: the
// server's scan check (./scan-check.ts) and the page's own check share them.
// Plain constants with no imports at run time, so client code can import
// them without three.js or anything that only runs on a server.

/** The short link the built-in scenes are held to. */
export const SHORT_LINK = "https://qrdx.dev";
/** The 105-character link the built-in scenes' tests use. */
export const LONG_LINK =
  "https://qrdx.dev/scan?ref=holiday-card&utm_source=social&utm_medium=share&utm_campaign=winter-026&lang=fr";

/**
 * The scores a generated scene must reach on each link: the live QR Sekai
 * scenes' bar, parity with a plain black-on-white code of the same link at
 * the same error-correction level (H) and quiet zone (4), scored the same
 * way (92 and 65; lanes r7a/r7b measured it). The live scenes score 92 on
 * the short link and 75 or 65 on the long one.
 */
export const SCAN_BARS = { short: 92, long: 65 } as const;

/** Every light a generated scene offers, each checked (catalog.ts LIGHT_IDS, in its order). */
export const SCAN_LIGHTS: readonly LightId[] = ["day", "golden", "night"];
