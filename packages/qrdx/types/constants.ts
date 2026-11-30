// Option lists and limits, without zod: the engine draws with these, so an
// app that only renders codes never loads zod. The zod schemas built from
// them (and their inferred types) live in the domain modules next to this
// one (art.ts, corner-dot.ts, frame.ts, qr.ts…), which re-export them.

// ── Art (art.ts) ───────────────────────────────────────────────────────────

/**
 * Art modes blend a picture into the code itself (vector output, no AI):
 * - "logo" (Logo QR): the logo, traced into crisp vector shapes, either fills
 *   the code under a fine dot screen ("blend") or sits on a rounded plate in
 *   the middle of a code tinted with its colors ("badge").
 * - "halftone" (Image QR): the photo shows through every module around a
 *   small center dot that keeps the module's dark/light value, in full color
 *   ("color") or as an error-diffused black-and-white halftone ("mono").
 * Finder, alignment and format patterns always stay crisp.
 */
export const QR_ART_MODES = ["logo", "halftone"] as const;

/** Looks within each mode; the first one is the mode's default. */
export const QR_ART_VARIANTS = {
  logo: ["blend", "badge"],
  halftone: ["color", "mono"],
} as const satisfies Record<(typeof QR_ART_MODES)[number], readonly string[]>;

/** Largest side of an art sample grid, in pixels. */
export const QR_ART_MAX_SAMPLE_SIZE = 192;

// ── Eyes (corner-dot.ts, corner-eye.ts) ────────────────────────────────────

/**
 * Eye centres to offer: every one decodes with jsQR and ZXing through a
 * phone-camera model and in sharp renders (tests/catalog-*.test.ts).
 */
export const CORNER_EYE_DOT_PATTERNS = [
  "square",
  "rounded",
  "circle",
  "message",
  "message-reverse",
  "diya",
  "diya-reverse",
  "rounded-triangle",
  // Added after 0.0.46
  "leaf",
  "drop",
  "plus",
  "cross-rounded",
  "hexagon",
  "octagon",
  "flower",
  "heart",
  "squircle",
  "dots",
  "extra-rounded",
  "leaf-reverse",
  "drop-reverse",
  // Added after 0.0.57
  "cushion",
] as const;

/**
 * @deprecated Retired eye centres: they don't decode reliably (`diamond`
 * and `star` fail ZXing at phone distances, `banner` fails jsQR in every
 * sharp render). The renderer still draws them so saved designs keep
 * working, but nothing offers them any more.
 */
export const RETIRED_CORNER_EYE_DOT_PATTERNS = [
  "diamond",
  "star",
  "banner",
] as const;

/**
 * Eye frames to offer: every one decodes with jsQR and ZXing through a
 * phone-camera model and in sharp renders (tests/catalog-*.test.ts).
 */
export const CORNER_EYE_PATTERNS = [
  "square",
  "rounded",
  "gear",
  "circle",
  "diya",
  "extra-rounded",
  "message",
  "pointy",
  // Added after 0.0.46
  "leaf",
  "drop",
  "octagon",
  "bevel",
  "squircle",
  "cushion",
  "shield",
  "petal",
  "leaf-reverse",
  // Added after 0.0.57
  "porthole",
  "notch",
  "plus",
  "bud",
  "bowl",
] as const;

/**
 * @deprecated Retired eye frames: `curly` fails ZXing (most Android
 * scanners) at 4–6 px per module and in sharp renders. The renderer still
 * draws it so saved designs keep working, but nothing offers it any more.
 */
export const RETIRED_CORNER_EYE_PATTERNS = ["curly"] as const;

// ── Body (image-pattern.ts) ────────────────────────────────────────────────

export const BODY_PATTERN = [
  "circle",
  "circle-large",
  "square",
  "diamond",
  "circle-mixed",
  "pacman",
  "rounded",
  "small-square",
  "vertical-line",
  // Added after 0.0.46 (drawn by src/body-patterns.tsx)
  "horizontal-line",
  "liquid",
  "liquid-horizontal",
  "liquid-vertical",
  "classy",
  "classy-rounded",
  "leaf",
  "plus",
  "hexagon",
  "star",
  "heart",
  "random-dots",
  "mosaic",
  "octagon",
  // Added after 0.0.67 (drawn by src/texture-patterns.ts)
  "stitch",
  "pixel",
] as const;

// ── Withdrawn before release ───────────────────────────────────────────────

/**
 * Shapes that staging builds offered after 0.0.57 and that were withdrawn
 * before any release: they missed strict decoders in sharp renders, or
 * looked like a shape the catalogue already has. A saved design, link or
 * API call that still names one draws the shape it maps to.
 */
export const WITHDRAWN_BODY_PATTERNS = {
  x: "plus",
  pebble: "rounded",
  flower: "circle",
  beads: "circle",
  bubble: "circle",
  chain: "circle",
  petal: "leaf",
  drop: "rounded",
  squircle: "rounded",
} as const satisfies Record<string, (typeof BODY_PATTERN)[number]>;

export const WITHDRAWN_CORNER_EYE_PATTERNS = {
  pebble: "squircle",
  tag: "rounded",
  crest: "shield",
  doodle: "squircle",
  stamp: "notch",
} as const satisfies Record<string, (typeof CORNER_EYE_PATTERNS)[number]>;

export const WITHDRAWN_CORNER_EYE_DOT_PATTERNS = {
  bevel: "square",
  notch: "square",
} as const satisfies Record<string, (typeof CORNER_EYE_DOT_PATTERNS)[number]>;

/**
 * The shape to draw for `value`: its replacement when it was withdrawn,
 * otherwise `value` itself (anything else, valid or not, passes through).
 */
export function withdrawnFallback<T>(
  withdrawn: Readonly<Record<string, string>>,
  value: T
): T {
  return typeof value === "string" && Object.hasOwn(withdrawn, value)
    ? (withdrawn[value] as T)
    : value;
}

// ── Frames (frame.ts) ──────────────────────────────────────────────────────

export const FRAME_STYLES = [
  "none",
  "banner-bottom",
  "banner-top",
  "border",
  "rounded-border",
  "speech-bubble",
  // Added after 0.0.46
  "banner-top-bottom",
  "speech-bubble-top",
  "chat-bubble",
  "circle",
  "polaroid",
  "phone",
  "ticket",
  "badge",
  "envelope",
  "tag",
  "menu-card",
  "sticker",
  "gradient-border",
  "focus",
  // Added in 0.0.64: the engine's former templates, now frames
  "arrow",
  "standard-box",
  "square-border",
  "striked-box",
  "pumpkin",
  "dot-ring",
] as const;

/** Longest call-to-action label a frame renders. */
export const FRAME_TEXT_MAX_LENGTH = 24;

/** Label used when a frame has no `text`. Pass `""` to hide the label. */
export const DEFAULT_FRAME_TEXT = "Scan me";

/** Smallest and largest `fontScale` (label size relative to the default). */
export const FRAME_FONT_SCALE_MIN = 0.5;
export const FRAME_FONT_SCALE_MAX = 1.5;

// ── The code (qr.ts) ───────────────────────────────────────────────────────

/**
 * How a logo is cropped: "square" (as uploaded), "rounded" corners or a
 * "circle". A plate behind the logo takes the same shape.
 */
export const LOGO_SHAPES = ["square", "rounded", "circle"] as const;

/**
 * Smallest and largest logo width, as a share of the code's width. Above
 * 25% even level H stops reading in our decode tests (tests/engine-options).
 */
export const LOGO_SIZE_MIN = 0.1;
export const LOGO_SIZE_MAX = 0.3;
/** Logo width `getQRData` uses when no size is given (25%). */
export const LOGO_SIZE_DEFAULT = 0.25;
/** Most clear space around a logo, in modules. */
export const LOGO_PADDING_MAX = 2;

/** Smallest and largest `moduleScale` (size of each data module). */
export const MODULE_SCALE_MIN = 0.5;
export const MODULE_SCALE_MAX = 1;

/**
 * Share of the code a logo may cover before `autoLevel` raises error
 * correction to H (level L recovers about 7%).
 */
export const AUTO_LEVEL_LOGO_COVERAGE = 0.07;

/**
 * Outline of the whole code: "square" (the QR symbol as is), "circle" or
 * "heart": the symbol sits in a disc or a heart filled with decorative
 * modules. Decoders read only the symbol, which keeps its quiet ring
 * (`margin`, at least QR_CIRCLE_QUIET_MIN modules) before the decoration
 * starts. `shape` also takes a `QRSilhouette`, an outline of your own.
 */
export const QR_SHAPES = ["square", "circle", "heart"] as const;
/** Smallest light ring between a shaped code's symbol and its decoration. */
export const QR_CIRCLE_QUIET_MIN = 3;

/** Most cells along a silhouette's longer side. */
export const QR_SILHOUETTE_MAX_CELLS = 64;
/** Fewest cells along each side of a silhouette. */
export const QR_SILHOUETTE_MIN_CELLS = 8;
/**
 * Smallest share of the artwork's width the symbol and its quiet ring may
 * take inside a silhouette (a circle code's is about 0.7, a heart's 0.6).
 * Thinner silhouettes are refused: the code would be a small square in a
 * large field of decoration.
 */
export const QR_SILHOUETTE_MIN_SHARE = 0.42;

/** The three finder patterns, for per-eye colors. */
export const EYE_POSITIONS = ["topLeft", "topRight", "bottomLeft"] as const;

// ── Looks around the code (qr.ts: bgRadius, backdrop, halo, shadow) ────────

/**
 * Largest `bgRadius`: the background's corner radius as a share of the
 * code's width (0.5 rounds it into a disc). The engine also caps it so the
 * symbol keeps its quiet zone: at most BG_RADIUS_QUIET_RATIO × `margin`
 * modules (the arc then never reaches the finder rows), so a code with no
 * margin keeps square corners.
 */
export const BG_RADIUS_MAX = 0.5;
export const BG_RADIUS_QUIET_RATIO = 2;

/**
 * A halo is a light rim around every dark module and eye (`halo`); its
 * width is in modules. It is a look, not a quiet zone: decoders still need
 * `margin`. It is drawn only on an opaque background at least as light as
 * HALO_LIGHT_MIN, in a rim at least as light as HALO_LIGHT_MIN and no
 * lighter than the background: any other rim color is drawn in the
 * closest one inside that range (looks.ts fitHaloColor). The default rim
 * is a light grey, so it shows on white.
 */
export const HALO_WIDTH_MIN = 0.1;
export const HALO_WIDTH_MAX = 0.5;
export const HALO_WIDTH_DEFAULT = 0.25;
export const HALO_COLOR_DEFAULT = "#e5e7eb";
/** The darkest rim (and so background) a halo is drawn with. */
export const HALO_LIGHT_MIN = "#d1d5db";

/**
 * A shadow is a copy of the dark modules and eyes drawn under them,
 * shifted by `dx` and `dy` modules (`shadow`): see-through at a low
 * opacity, a second ink at full opacity. Shifts are capped where every
 * body shape still decodes, sharp and through the camera model
 * (tests/customize-options.test.ts, tests/shadow-ink.test.ts).
 */
export const SHADOW_OFFSET_MAX = 0.3;
export const SHADOW_OFFSET_DEFAULT = 0.2;
export const SHADOW_OPACITY_MIN = 0.1;
export const SHADOW_OPACITY_MAX = 1;
export const SHADOW_OPACITY_DEFAULT = 0.3;
export const SHADOW_COLOR_DEFAULT = "#000000";
/**
 * Up to this opacity a shadow is drawn as picked, in any color (the range
 * every body shape was measured to decode in). Above it the copy is an
 * ink, as a two-color print laid slightly out of register: it is drawn as
 * opaque as the ink's lightness allows (looks.ts resolveShadow), so a
 * light ink prints solid and a dark one is lowered toward this opacity.
 */
export const SHADOW_OPACITY_PLAIN = 0.4;
/**
 * The share of the contrast between the dots and the background that an
 * ink may take on the light modules it covers, to every decoder's grey:
 * the copy over the background must read closer to the background than
 * this share of the way to the dots (measured on every body shape, sharp
 * and through the camera model, jsQR and ZXing: tests/shadow-ink.test.ts).
 * Light modules on a dark background take less: a light sliver on a dark
 * cell is read sooner than a grey one on white, so SHADOW_INK_SHARE_DARK
 * applies wherever the background reads darker than the dots.
 */
export const SHADOW_INK_SHARE = 0.4;
export const SHADOW_INK_SHARE_DARK = 0.2;
/**
 * Under the blocks finish the side faces already reach BLOCK_DEPTH (0.2)
 * of a module into the gaps, so a shadow there is drawn closer and
 * lighter, at every opacity: shifted at most SHADOW_BLOCKS_OFFSET_MAX on
 * each axis, its sliver within SHADOW_BLOCKS_INK_SHARE of the contrast
 * (SHADOW_BLOCKS_INK_SHARE_DARK where the background is darker than the
 * dots). Measured on every body shape, sharp and through the camera
 * model, jsQR and ZXing (tests/shadow-blocks.test.ts); circle-mixed,
 * pacman and star dots take no shadow under blocks.
 */
export const SHADOW_BLOCKS_OFFSET_MAX = 0.15;
export const SHADOW_BLOCKS_INK_SHARE = 0.2;
export const SHADOW_BLOCKS_INK_SHARE_DARK = 0.1;

/**
 * Where an eye's gradient runs (`eyeGradient`): "corner" sweeps each eye on
 * its own (the default, as before); "code" lays the eyes' gradients over
 * the whole code, like the dots', so eyes that share the dots' gradient
 * continue it.
 */
export const EYE_GRADIENT_SPANS = ["corner", "code"] as const;

// ── Module finishes (module-finish.ts) ─────────────────────────────────────

/**
 * How each dark module is surfaced (`finish`), on top of any body pattern
 * and colour: "flat" (the default, drawn as before), "gloss" (a shiny tile
 * with a light spot and a darker lower edge), "clay" (a soft pillow with a
 * lighter centre and a drop shadow), "keycap" (a smaller lighter top face
 * on the module), "studs" (a round raised stud on each module) or "blocks"
 * (an extruded block with darker side faces down and to the right). Every
 * finish is drawn in flat vector shapes from shades of the module colour
 * (src/module-finish.tsx), so every output paints the same, and every one
 * decodes with jsQR and ZXing through the phone-camera model and in sharp
 * renders (tests/catalog-finish.test.ts).
 */
export const MODULE_FINISHES = [
  "flat",
  "gloss",
  "clay",
  "keycap",
  "studs",
  "blocks",
] as const;

// ── Palette paint (color.ts, src/palette.ts) ───────────────────────────────

/**
 * How a palette paint (`{ type: "palette" }`) hands its colors to the dots:
 * - "groups": every connected run of dark modules gets one color, and
 *   touching runs get different colors where the palette allows it. Big
 *   runs are split into pieces of PALETTE_GROUP_MAX modules.
 * - "modules": each module takes a color, scattered by the seed.
 * - "rows": the colors run top to bottom as bands, mixed module by module
 *   where one band meets the next (an ordered dither, never a blend).
 * - "tones": soft patches of color across the code, meant for shades of
 *   one hue (the editor builds those with one click).
 * The first one is the default.
 */
export const PALETTE_MODES = ["groups", "modules", "rows", "tones"] as const;

/** Fewest and most colors a palette paint holds. */
export const PALETTE_COLORS_MIN = 2;
export const PALETTE_COLORS_MAX = 8;

/** Largest `seed` a palette paint takes (the editor's shuffle picks one). */
export const PALETTE_SEED_MAX = 999_999;

/**
 * Most modules one color group holds in "groups" mode: a run of dark
 * modules longer than this is split into pieces, so one large blob of a
 * connected body (liquid, classy) doesn't take a single color.
 */
export const PALETTE_GROUP_MAX = 9;
