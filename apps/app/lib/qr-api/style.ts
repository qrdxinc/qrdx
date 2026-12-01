// The editor's style as the REST API and the MCP server accept it: the same
// fields and names as a saved theme (ThemeStyles), validated strictly, with
// two API-only ways to add a logo. Shared by GET /v1/qr (`style`), the MCP
// tools (`style`) and save_template. Safe to import anywhere.
//
// - Colours are hex, rgb()/hsl() or a colour name, solid or a gradient
//   (linear with an angle, or radial) of 2 to GRADIENT_STOPS_MAX stops, or
//   a palette (2 to 8 colors across the dots), so a value can't point a
//   renderer at a remote resource.
// - Frames are a built-in style, or `{ style: "custom", spec }` validated
//   by the engine's frame-spec schema (types/frame-spec.ts: no markup, no
//   URL, no image, hard limits). The image API's `style` (parseStyleQuery)
//   also takes an official frame's name as the style (its id, with a
//   version or `.latest`, lib/frames/versions/names.ts), and puts its spec in.
// - Logos: `logoIcon` (one of the editor's quick icons, drawn by QRdx) or
//   `logoFileId` (an image the caller uploaded, resolved by lib/qr-api/
//   logo.ts against the caller's workspace). A logo address (`customLogo`)
//   is refused: QRdx never fetches a remote image for a caller.
// - Art (Logo QR, Image QR) is refused: it's built in the browser from the
//   picture (see apps/docs/content/docs/developers/image-api.mdx#limits).
//
// Engine options (per-eye colors, `moduleScale`, `autoLevel`, the logo's
// size, clear space, position, crop and plate, the circle shape) are fields
// here with the engine's own ranges, and reach the engine through
// lib/qr-design/engine-options.ts in designQRProps, which every server
// render uses. A new engine option is added the same way: a field in
// `apiStyleFields`, mapped in engine-options.ts. The OpenAPI document and
// the MCP tool descriptions are generated from this schema.

import {
  BG_RADIUS_MAX,
  bodyPatternSchema,
  cornerEyeDotPatternSchema,
  cornerEyePatternSchema,
  customFrameSchema,
  EYE_POSITIONS,
  errorLevelSchema,
  eyeGradientSpanSchema,
  FRAME_STYLES,
  frameSchema,
  HALO_COLOR_DEFAULT,
  HALO_LIGHT_MIN,
  HALO_WIDTH_MAX,
  HALO_WIDTH_MIN,
  LOGO_PADDING_MAX,
  LOGO_SIZE_MAX,
  LOGO_SIZE_MIN,
  logoShapeSchema,
  MODULE_SCALE_MAX,
  MODULE_SCALE_MIN,
  moduleFinishSchema,
  PALETTE_COLORS_MAX,
  PALETTE_COLORS_MIN,
  PALETTE_SEED_MAX,
  paletteModeSchema,
  qrShapeSchema,
  SHADOW_BLOCKS_OFFSET_MAX,
  SHADOW_OFFSET_MAX,
  SHADOW_OPACITY_MAX,
  SHADOW_OPACITY_MIN,
  SHADOW_OPACITY_PLAIN,
} from "qrdx/types";
import { z } from "zod";
import {
  OFFICIAL_FRAME_NAME,
  parseFrameName,
} from "@/lib/frames/versions/names";
import {
  decodeStyleParam,
  type OfficialFrameResolver,
  officialFrameNameOfStyleParam,
} from "@/lib/playground-style";
import { logoIconSchema } from "@/lib/qr-design/logo-icon";
import type { ThemeStyles } from "@/types/theme";

/** Largest `style` JSON, in UTF-8 bytes (a custom frame spec is up to 32 KB). */
export const API_STYLE_MAX_BYTES = 40_000;

/** Most stops a gradient may have. */
export const GRADIENT_STOPS_MAX = 8;

/** Largest quiet zone, in modules (the editor's slider). */
export const API_MARGIN_MAX = 16;

/** Uploaded file ids (lib/files/types.ts FILE_ID_PATTERN). */
export const FILE_ID = /^[a-z0-9]{20,40}$/;

const HEX =
  /^#?(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const FUNCTIONAL = /^(?:rgba?|hsla?)\([\d\s.,%/+-]{1,64}\)$/i;
const NAMED = /^[a-zA-Z]{3,24}$/;

/** A colour that can't load anything: hex, rgb()/hsl() or a colour name. */
export function isSafeColor(value: string): boolean {
  return HEX.test(value) || FUNCTIONAL.test(value) || NAMED.test(value);
}

/** "155dfc" → "#155dfc" (URLs often leave the # out); other values as they are. */
const withHash = (value: string) =>
  HEX.test(value) && !value.startsWith("#") ? `#${value}` : value;

const colorString = z
  .string()
  .trim()
  .max(64)
  .refine(isSafeColor, {
    message: "Must be a hex colour (#155dfc), rgb()/hsl() or a colour name",
  })
  .transform(withHash)
  .describe("A color: hex (#155dfc), rgb()/hsl() or a color name");

const stopSchema = z
  .object({
    color: colorString,
    offset: z.number().min(0).max(100).describe("Position, 0 to 100"),
  })
  .strict();

const stopsSchema = z
  .array(stopSchema)
  .min(2)
  .max(GRADIENT_STOPS_MAX)
  .describe(`2 to ${GRADIENT_STOPS_MAX} color stops`);

/**
 * A palette: several colors across the dots (the engine draws it on
 * `fgColor` only; anywhere else it stands for its first colour).
 */
const paletteSchema = z
  .object({
    type: z.literal("palette"),
    colors: z
      .array(colorString)
      .min(PALETTE_COLORS_MIN)
      .max(PALETTE_COLORS_MAX)
      .describe(`${PALETTE_COLORS_MIN} to ${PALETTE_COLORS_MAX} colors`),
    mode: paletteModeSchema
      .optional()
      .describe(
        "How the colors are handed out: groups (each run of joined dots takes one color, the default), modules (each dot its own), rows (bands top to bottom) or tones (soft patches)",
      ),
    seed: z
      .number()
      .int()
      .min(0)
      .max(PALETTE_SEED_MAX)
      .optional()
      .describe("Reshuffles where the colors land (0 when unset)"),
  })
  .strict();

/** A solid colour, a gradient or a palette, in the engine's ColorConfig shape. */
export const apiColorSchema = z
  .union(
    [
      colorString,
      z.object({ type: z.literal("solid"), color: colorString }).strict(),
      z
        .object({
          type: z.literal("linear"),
          stops: stopsSchema,
          angle: z
            .number()
            .min(-360)
            .max(360)
            .optional()
            .describe("Degrees: 0 left to right, 90 top to bottom"),
        })
        .strict(),
      z.object({ type: z.literal("radial"), stops: stopsSchema }).strict(),
      paletteSchema,
    ],
    {
      error: `Must be a colour (hex, rgb()/hsl() or a colour name), a linear or radial gradient with 2 to ${GRADIENT_STOPS_MAX} stops, or a palette of ${PALETTE_COLORS_MIN} to ${PALETTE_COLORS_MAX} colors`,
    },
  )
  .describe(
    'A color, a gradient: { "type": "linear", "angle": 45, "stops": [{ "color": "#155dfc", "offset": 0 }, { "color": "#7c3aed", "offset": 100 }] } or { "type": "radial", "stops": [...] }, or, on fgColor, a palette: { "type": "palette", "colors": ["#1d4ed8", "#b91c1c", "#065f46"], "mode": "groups", "seed": 0 }',
  );

const frameColor = colorString.optional();

/** A built-in call-to-action frame (frame text up to 24 characters). */
const builtInFrameSchema = frameSchema
  .extend({
    color: frameColor,
    textColor: frameColor,
    secondaryColor: frameColor,
  })
  .strict();

/** A frame drawn from a frame spec (the engine validates every limit). */
const customApiFrameSchema = customFrameSchema
  .extend({
    color: frameColor,
    textColor: frameColor,
    secondaryColor: frameColor,
  })
  .strict();

export const apiFrameSchema = z
  .discriminatedUnion("style", [builtInFrameSchema, customApiFrameSchema])
  .describe(
    'A call-to-action frame: a built-in style with its text ({ "style": "banner-bottom", "text": "Scan me" }), or { "style": "custom", "spec": <frame spec> } from the community or a custom frame made in the playground',
  );

/** Longest official frame name the image API reads. */
export const OFFICIAL_FRAME_ID_MAX_LENGTH = 80;

const SPEC_FREE_FRAME_STYLES = new Set<string>([...FRAME_STYLES, "custom"]);

/**
 * Whether `style` could name an official frame (qrdx OFFICIAL_FRAMES): an
 * id such as autumn-maple, with a version (autumn-maple.v1) or `.latest`,
 * and not a built-in frame style or "custom" (no official id is one of
 * those). The image API takes one wherever it takes a frame style.
 */
export const isOfficialFrameName = (style: string) =>
  style.length <= OFFICIAL_FRAME_ID_MAX_LENGTH &&
  OFFICIAL_FRAME_NAME.test(style) &&
  !SPEC_FREE_FRAME_STYLES.has(style);

/**
 * What the image API says about a frame name it has no frame for: no such
 * frame, or a version the frame doesn't have, with the ones it has.
 */
export function unknownOfficialFrame(
  name: string,
  officialFrames?: OfficialFrameResolver,
): string {
  const parsed = parseFrameName(name);
  const versions = parsed
    ? (officialFrames?.versionCount?.(parsed.id) ?? 0)
    : 0;
  if (parsed && typeof parsed.version === "number" && versions > 0) {
    const names = Array.from(
      { length: versions },
      (_, index) => `${parsed.id}.v${index + 1}`,
    );
    return `Frame ${parsed.id} has no version ${parsed.version}. Its versions: ${names.join(", ")}; ${parsed.id}.latest follows the newest`;
  }
  return `No frame "${name}": use a built-in frame such as banner-bottom, or one of QRdx's official frames by id, such as autumn-maple (its page is /community/frames/<id>)`;
}

const eyeOverrideSchema = z
  .object({
    outer: apiColorSchema.optional().describe("The eye's frame"),
    inner: apiColorSchema.optional().describe("The eye's center"),
  })
  .strict();

/** Per-eye colors: each eye's frame and centre, over eyeColor and dotColor. */
const eyeColorsSchema = z
  .object(
    Object.fromEntries(
      EYE_POSITIONS.map((position) => [position, eyeOverrideSchema.optional()]),
    ) as Record<
      (typeof EYE_POSITIONS)[number],
      z.ZodOptional<typeof eyeOverrideSchema>
    >,
  )
  .strict()
  .describe(
    "Per-eye colors: { topLeft, topRight, bottomLeft }, each { outer, inner }",
  );

const eyeShapeOverrideSchema = z
  .object({
    outer: cornerEyePatternSchema.optional().describe("The eye's frame shape"),
    inner: cornerEyeDotPatternSchema
      .optional()
      .describe("The eye's center shape"),
  })
  .strict();

/** Per-eye shapes: each eye's frame and centre, over the code's shapes. */
const eyeShapesSchema = z
  .object(
    Object.fromEntries(
      EYE_POSITIONS.map((position) => [
        position,
        eyeShapeOverrideSchema.optional(),
      ]),
    ) as Record<
      (typeof EYE_POSITIONS)[number],
      z.ZodOptional<typeof eyeShapeOverrideSchema>
    >,
  )
  .strict()
  .describe(
    "Per-eye shapes: { topLeft, topRight, bottomLeft }, each { outer, inner } (an eye frame and an eye center shape)",
  );

/** A halo: a light rim around the dark modules and eyes. */
const haloSchema = z
  .object({
    color: colorString
      .optional()
      .describe(
        `The rim's color (default ${HALO_COLOR_DEFAULT}), any solid color: one darker than ${HALO_LIGHT_MIN} or lighter than the background is drawn in the closest color that stays scannable, its hue kept and its lightness moved (the scan score's halo check names the color drawn); drawn opaque (alpha is dropped)`,
      ),
    width: z
      .number()
      .min(HALO_WIDTH_MIN)
      .max(HALO_WIDTH_MAX)
      .optional()
      .describe(
        `Width in modules, ${HALO_WIDTH_MIN} to ${HALO_WIDTH_MAX} (default 0.25)`,
      ),
  })
  .strict()
  .describe(
    `A light rim around the dark modules and eyes. Drawn only on an opaque bgColor (no picture) at least as light as ${HALO_LIGHT_MIN}; otherwise the code is drawn without it (the scan score's halo check says why). Its color is adjusted to stay scannable, never refused: a rim must read at least as light as ${HALO_LIGHT_MIN} and no lighter than any background color, so a color outside that range is drawn in the closest one inside it`,
  );

/** A shadow: a copy of the dark shapes, shifted; see-through or an ink. */
const shadowSchema = z
  .object({
    color: colorString
      .optional()
      .describe("The shadow's color (default black)"),
    opacity: z
      .number()
      .min(SHADOW_OPACITY_MIN)
      .max(SHADOW_OPACITY_MAX)
      .optional()
      .describe(
        `${SHADOW_OPACITY_MIN} to ${SHADOW_OPACITY_MAX} (default 0.3). Up to ${SHADOW_OPACITY_PLAIN} the copy is drawn as picked; above it the copy is a second ink, drawn as opaque as its lightness allows (a light ink prints solid, a dark one is lowered toward ${SHADOW_OPACITY_PLAIN}; light modules on a dark background take a lighter ink still) so the code still scans, and the scan score's shadow check names the opacity drawn`,
      ),
    dx: z
      .number()
      .min(-SHADOW_OFFSET_MAX)
      .max(SHADOW_OFFSET_MAX)
      .optional()
      .describe(
        `Shift across, in modules, -${SHADOW_OFFSET_MAX} to ${SHADOW_OFFSET_MAX} (default 0.2)`,
      ),
    dy: z
      .number()
      .min(-SHADOW_OFFSET_MAX)
      .max(SHADOW_OFFSET_MAX)
      .optional()
      .describe(
        `Shift down, in modules, -${SHADOW_OFFSET_MAX} to ${SHADOW_OFFSET_MAX} (default 0.2)`,
      ),
  })
  .strict()
  .describe(
    `A copy of the dark modules and eyes drawn under them, shifted a fraction of a module: see-through at a low opacity, a second ink at full opacity (a two-color print laid slightly out of register). Under the blocks finish it is drawn closer and lighter so the code still scans: at most ${SHADOW_BLOCKS_OFFSET_MAX} modules away and as light as the rule there needs at any opacity, and not at all with circle-mixed or star dots`,
  );

/** The logo's layout, in the engine's ranges. */
const logoOptionsSchema = z
  .object({
    size: z
      .number()
      .min(LOGO_SIZE_MIN)
      .max(LOGO_SIZE_MAX)
      .optional()
      .describe(
        `Share of the code's width, ${LOGO_SIZE_MIN} to ${LOGO_SIZE_MAX} (the engine shrinks it when the code can't spare the modules)`,
      ),
    padding: z
      .number()
      .min(0)
      .max(LOGO_PADDING_MAX)
      .optional()
      .describe(
        `Clear space around the logo, 0 to ${LOGO_PADDING_MAX} modules`,
      ),
    x: z.number().min(0).max(1).optional().describe("Position across, 0 to 1"),
    y: z.number().min(0).max(1).optional().describe("Position down, 0 to 1"),
    shape: logoShapeSchema
      .optional()
      .describe("Crop: square, rounded or circle"),
    plate: colorString
      .optional()
      .describe("A solid plate behind the logo, in its shape"),
  })
  .strict()
  .describe("The logo's size, clear space, position, crop and plate");

/** Every field the API accepts (ThemeStyles names, plus the logo fields). */
export const apiStyleFields = {
  bgColor: apiColorSchema.optional().describe("Background"),
  fgColor: apiColorSchema
    .optional()
    .describe("Dots (data modules); the one place a palette draws as one"),
  eyeColor: apiColorSchema
    .optional()
    .describe("The three corner eye frames (defaults to fgColor)"),
  dotColor: apiColorSchema
    .optional()
    .describe("The center of each corner eye (defaults to fgColor)"),
  bodyPattern: bodyPatternSchema.optional().describe("Shape of the dots"),
  cornerEyePattern: cornerEyePatternSchema
    .optional()
    .describe("Shape of the corner eye frames"),
  cornerEyeDotPattern: cornerEyeDotPatternSchema
    .optional()
    .describe("Shape of the corner eye centers"),
  level: errorLevelSchema
    .optional()
    .describe("Error correction: L 7%, M 15%, Q 25%, H 30%"),
  margin: z
    .number()
    .min(0)
    .max(API_MARGIN_MAX)
    .optional()
    .describe(`Quiet zone, in modules (0 to ${API_MARGIN_MAX}; 4 is ideal)`),
  frame: apiFrameSchema.optional(),
  eyeColors: eyeColorsSchema.optional(),
  moduleScale: z
    .number()
    .min(MODULE_SCALE_MIN)
    .max(MODULE_SCALE_MAX)
    .optional()
    .describe(
      `Size of each dot, ${MODULE_SCALE_MIN} to ${MODULE_SCALE_MAX} (default 1)`,
    ),
  autoLevel: z
    .boolean()
    .optional()
    .describe(
      "Raise error correction to H when the logo covers more than 7% of the code (always on for API renders with a logo)",
    ),
  shape: qrShapeSchema
    .optional()
    .describe(
      "square (default), or circle: the code in a disc of decorative dots",
    ),
  logoOptions: logoOptionsSchema.optional(),
  eyeShapes: eyeShapesSchema.optional(),
  eyeGradient: eyeGradientSpanSchema
    .optional()
    .describe(
      "Where the eyes' gradients run: corner (each eye on its own, the default) or code (across the whole code, so eyes continue the dots' gradient)",
    ),
  bgRadius: z
    .number()
    .min(0)
    .max(BG_RADIUS_MAX)
    .optional()
    .describe(
      `Corner radius of the background as a share of the code's width, 0 to ${BG_RADIUS_MAX} (0.5 is a disc); capped so the quiet zone (margin) keeps the code's corners, so it needs a margin`,
    ),
  backdrop: colorString
    .optional()
    .describe(
      "Solid color outside the rounded background (see-through by default); drawn only with bgRadius",
    ),
  halo: haloSchema.optional(),
  shadow: shadowSchema.optional(),
  finish: moduleFinishSchema
    .optional()
    .describe(
      "How the dots and eyes are surfaced: flat (default), gloss, clay, keycap, studs or blocks, drawn in shades of their colors. A picture fill stays flat, and so do the few dot shapes and palettes a finish can't read on",
    ),
  showLogo: z
    .boolean()
    .optional()
    .describe(
      "Show a logo in the center. With logoIcon or logoFileId it's that logo; alone it's the QRdx mark, which only the editor draws",
    ),
  logoIcon: logoIconSchema.optional(),
  logoFileId: z
    .string()
    .regex(FILE_ID, "Must be an uploaded file id")
    .optional()
    .describe(
      "An image you uploaded to QRdx (PNG or JPEG, up to 1 MB), by its file id. Needs an API key of the workspace that owns the file",
    ),
  size: z
    .number()
    .optional()
    .describe("Ignored: saved themes carry it; use the size parameter"),
} as const;

/** The style, strict: unknown keys are refused. */
export const apiStyleSchema = z
  .object(apiStyleFields)
  .strict()
  .describe(
    "The editor's style, as a saved theme stores it (GET /v1/themes returns the same shape)",
  );

export type ApiStyle = z.output<typeof apiStyleSchema>;

/**
 * The same style for MCP tool inputs, as an open object: the full JSON
 * Schema (four colour unions and the frame spec) would fill every client's
 * tool list. Handlers validate it with parseApiStyle, which is just as
 * strict.
 */
export const apiStyleToolSchema = z
  .record(z.string(), z.unknown())
  .describe(
    'The editor\'s style JSON, as design_qr returns it in qrdxStyle and a saved theme stores it. Fields: bgColor, fgColor, eyeColor, dotColor (a color such as #155dfc, or a gradient { type: linear | radial, angle, stops: [{ color, offset 0-100 }] } with 2 to 8 stops; fgColor also takes a palette { type: "palette", colors: [2 to 8 colors], mode: groups | modules | rows | tones, seed }), bodyPattern, cornerEyePattern, cornerEyeDotPattern, level (L, M, Q, H), margin (0-16), frame (a built-in style with text, or { style: "custom", spec }), eyeColors ({ topLeft, topRight, bottomLeft: { outer, inner } }), moduleScale (0.5-1), autoLevel, shape (square or circle), logoOptions ({ size 0.1-0.3, padding 0-2, x and y 0-1, shape square, rounded or circle, plate }), eyeShapes ({ topLeft, topRight, bottomLeft: { outer, inner } shapes }), eyeGradient (corner or code), bgRadius (0-0.5, needs a margin), backdrop (a color outside the rounded background), halo ({ color, width 0.1-0.5 }), shadow ({ color, opacity 0.1-1, dx and dy -0.3 to 0.3 modules; above 0.4 the copy is an ink drawn as opaque as its lightness allows }), finish (flat, gloss, clay, keycap, studs or blocks), showLogo, logoIcon, logoFileId. Unknown fields are refused.',
  );

export interface StyleIssue {
  path: string;
  message: string;
}

export type ParsedStyle =
  | { ok: true; style: ApiStyle }
  | { ok: false; issues: StyleIssue[] };

/** Clear words for the two style fields the API refuses on purpose. */
const REFUSED: Record<string, string> = {
  customLogo:
    "Logo images by address aren't accepted: upload the image to QRdx and pass its file id as logoFileId, or pick a logoIcon.",
  art: "Logo QR and Image QR art aren't available over the API: they're built from your picture in the editor.",
};

/** Validates a style object (already parsed JSON). */
export function parseApiStyle(input: unknown): ParsedStyle {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return {
      ok: false,
      issues: [{ path: "style", message: "Must be a JSON object" }],
    };
  }
  const refused = Object.keys(REFUSED).filter((key) =>
    Object.hasOwn(input, key),
  );
  if (refused.length > 0) {
    return {
      ok: false,
      issues: refused.map((key) => ({
        path: `style.${key}`,
        message: REFUSED[key] as string,
      })),
    };
  }
  const bytes = new TextEncoder().encode(JSON.stringify(input)).length;
  if (bytes > API_STYLE_MAX_BYTES) {
    return {
      ok: false,
      issues: [
        {
          path: "style",
          message: `Must be at most ${API_STYLE_MAX_BYTES} bytes of JSON`,
        },
      ],
    };
  }
  // Templates are frames since qrdx 0.0.64: a style that still names one
  // (`templateId`, with Dot Ring's `customProps`) is drawn without it
  const {
    templateId: _templateId,
    customProps: _customProps,
    ...current
  } = input as Record<string, unknown>;
  const result = apiStyleSchema.safeParse(current);
  if (!result.success) {
    return {
      ok: false,
      issues: result.error.issues.map((issue) => ({
        path: ["style", ...issue.path].join("."),
        message: issue.message,
      })),
    };
  }
  return { ok: true, style: result.data };
}

/**
 * `json` with a frame that names an official frame as its style
 * (`{ "frame": { "style": "autumn-maple.v1", "text": "Hello" } }`) turned
 * into the custom frame it names: the spec from `officialFrames`, the
 * labels, colors and label size as given. Anything else is returned as it
 * is, for the schema to check; a name with no frame is an issue.
 */
function withOfficialFrame(
  json: unknown,
  officialFrames: OfficialFrameResolver | undefined,
): { ok: true; json: unknown } | { ok: false; issues: StyleIssue[] } {
  if (!(officialFrames && json && typeof json === "object")) {
    return { ok: true, json };
  }
  const frame = (json as { frame?: unknown }).frame;
  if (!frame || typeof frame !== "object" || Array.isArray(frame)) {
    return { ok: true, json };
  }
  const { style } = frame as { style?: unknown };
  if (
    typeof style !== "string" ||
    !isOfficialFrameName(style) ||
    Object.hasOwn(frame, "spec")
  ) {
    return { ok: true, json };
  }
  const spec = officialFrames.specOf(style);
  if (!spec) {
    return {
      ok: false,
      issues: [
        {
          path: "style.frame.style",
          message: unknownOfficialFrame(style, officialFrames),
        },
      ],
    };
  }
  return {
    ok: true,
    json: { ...json, frame: { ...frame, style: "custom", spec } },
  };
}

/**
 * A `style` query value: URL-decoded JSON (`{"fgColor":"#155dfc",…}`), or
 * the `style` value of a playground link ("1." + base64url, see
 * lib/playground-style.ts). Either way the strict schema checks it. Both
 * can name an official frame (JSON as the frame's style, a link under its
 * own key): `officialFrames` finds its spec (the image API passes every
 * version ever published, FRAME_VERSION_RESOLVER in lib/frames/versions/
 * record.ts).
 */
export function parseStyleQuery(
  raw: string,
  officialFrames?: OfficialFrameResolver,
): ParsedStyle {
  const value = raw.trim();
  if (value.startsWith("{")) {
    let json: unknown;
    try {
      json = JSON.parse(value);
    } catch {
      return {
        ok: false,
        issues: [
          {
            path: "style",
            message:
              "Must be JSON (URL-encode it) or a playground style value (1.…)",
          },
        ],
      };
    }
    const named = withOfficialFrame(json, officialFrames);
    return named.ok ? parseApiStyle(named.json) : named;
  }
  const decoded = decodeStyleParam(value, officialFrames);
  if (!decoded) {
    // A link naming a frame (or a frame's version) there's no spec for
    const frame = officialFrameNameOfStyleParam(value);
    return {
      ok: false,
      issues: [
        {
          path: "style",
          message:
            frame !== null && officialFrames && !officialFrames.specOf(frame)
              ? unknownOfficialFrame(frame, officialFrames)
              : "Must be JSON (URL-encode it) or a playground style value (1.…)",
        },
      ],
    };
  }
  return parseApiStyle(decoded.styles);
}

/** The style without the API-only logo fields, as ThemeStyles. */
export function themeFieldsOf(style: ApiStyle): ThemeStyles {
  const { logoIcon: _icon, logoFileId: _file, size: _size, ...rest } = style;
  return rest as ThemeStyles;
}

/** The logo a style asks for, if any. */
export function logoRequestOf(
  style: Pick<ApiStyle, "logoIcon" | "logoFileId">,
): { kind: "icon"; icon: string } | { kind: "file"; fileId: string } | null {
  if (style.logoFileId) return { kind: "file", fileId: style.logoFileId };
  if (style.logoIcon) return { kind: "icon", icon: style.logoIcon };
  return null;
}
