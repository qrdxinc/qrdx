// Saved QRdx themes: the designs a person saved in QRdx, read with an API key
// from the REST API (GET /v1/themes, https://qrdx.dev/docs/developers/rest-api),
// the same way the n8n node and the Raycast extension reach a QRdx account.
// Nothing here touches the add-on SDK: the key and fetch are passed in, so the
// tests run these functions with a fake fetch.
//
// themeProps is the editor's mapping from a saved design to the props qrdx
// draws with (apps/app/lib/qr-design/props.ts editorCodeProps), copied from
// plugins/raycast/src/code-style.ts because add-ons can't import the app.
// apps/app/tests/plugins/adobe-express.test.ts holds this copy to the app's.

import type { QRCodeProps, QRProps } from "qrdx";
import { resolveShadow } from "qrdx";

export const API_URL = "https://api.qrdx.dev/v1";
/** Settings → API keys & apps, with the Create API key form open. */
export const CREATE_API_KEY_URL =
  "https://qrdx.dev/dashboard?to=settings/developers&new=1";
export const API_KEYS_DOCS_URL = "https://qrdx.dev/docs/developers/api-keys";

/** QRdx API keys: `qrdx_` and 40 letters and digits (apps/app/lib/api-keys/shared.ts). */
const API_KEY_PATTERN = /^qrdx_[0-9A-Za-z]{40}$/;

/** The logo QRdx draws when a design shows one without its own. */
export const QRDX_LOGO = "https://qrdx.dev/logo.png";

/** The fields of a saved design this add-on draws (others are ignored). */
export interface ThemeStyle {
  bgColor?: QRProps["bgColor"];
  fgColor?: QRProps["fgColor"];
  eyeColor?: QRProps["eyeColor"];
  dotColor?: QRProps["dotColor"];
  bodyPattern?: QRProps["bodyPattern"];
  cornerEyePattern?: QRProps["cornerEyePattern"];
  cornerEyeDotPattern?: QRProps["cornerEyeDotPattern"];
  level?: QRProps["level"];
  margin?: number;
  frame?: QRProps["frame"];
  art?: QRProps["art"];
  showLogo?: boolean;
  customLogo?: string;
  logoOptions?: QRCodeProps["logoOptions"];
  eyeColors?: QRProps["eyeColors"];
  moduleScale?: number;
  autoLevel?: boolean;
  /** A named outline: `circle` or `heart` (square is the default) */
  shape?: string;
  /** An outline of the user's own; wins over `shape` */
  silhouette?: QRProps["shape"];
  eyeShapes?: QRProps["eyeShapes"];
  eyeGradient?: QRProps["eyeGradient"];
  bgRadius?: number;
  backdrop?: string;
  halo?: QRProps["halo"];
  shadow?: QRProps["shadow"];
  /** How each module is surfaced; "flat" is the plain look */
  finish?: QRProps["finish"];
}

export interface SavedTheme {
  id: string;
  name: string;
  style: ThemeStyle;
}

/** The outline the code is drawn in, as engine-options.ts codeShape. */
function codeShape(style: ThemeStyle): QRProps["shape"] | undefined {
  if (style.silhouette) return style.silhouette;
  return style.shape === "circle" || style.shape === "heart"
    ? style.shape
    : undefined;
}

/** Whether any eye of `eyes` sets an outer or inner value. */
function anyEye(
  eyes:
    | Record<string, { outer?: unknown; inner?: unknown } | undefined>
    | undefined
): boolean {
  return (
    eyes !== undefined &&
    Object.values(eyes).some((eye) => eye?.outer || eye?.inner)
  );
}

/**
 * The engine options a design sets beyond colors, shapes and the frame, each
 * only when it draws something (engine-options.ts styleEngineOptions and
 * styleLooks).
 */
function engineOptions(style: ThemeStyle): Partial<QRCodeProps> {
  const rounded = (style.bgRadius ?? 0) > 0;
  const shape = codeShape(style);
  return {
    ...(anyEye(style.eyeColors) && { eyeColors: style.eyeColors }),
    ...(style.moduleScale !== undefined &&
      style.moduleScale < 1 && { moduleScale: style.moduleScale }),
    ...(style.autoLevel && { autoLevel: true }),
    ...(style.logoOptions &&
      Object.keys(style.logoOptions).length > 0 && {
        logoOptions: style.logoOptions,
      }),
    ...(shape && { shape }),
    ...(anyEye(style.eyeShapes) && { eyeShapes: style.eyeShapes }),
    ...(style.eyeGradient === "code" && { eyeGradient: "code" as const }),
    ...(rounded && { bgRadius: style.bgRadius }),
    ...(rounded && style.backdrop && { backdrop: style.backdrop }),
    ...(style.halo && { halo: style.halo }),
    ...(style.shadow &&
      resolveShadow(style.shadow) && { shadow: style.shadow }),
    ...(style.finish && style.finish !== "flat" && { finish: style.finish }),
  };
}

/**
 * `<QRCode>`'s props for `value` in a saved design, as the editor's preview
 * draws it. `defaultLogo` is the logo a design that shows one without its
 * own gets: QRdx's, from qrdx.dev unless the caller has a copy.
 */
export function themeProps(
  value: string,
  style: ThemeStyle | null | undefined,
  defaultLogo: string = QRDX_LOGO
): QRCodeProps {
  const s = style ?? {};
  return {
    value,
    art: s.art,
    bgColor: s.bgColor,
    fgColor: s.fgColor,
    eyeColor: s.eyeColor,
    dotColor: s.dotColor,
    bodyPattern: s.bodyPattern,
    cornerEyePattern: s.cornerEyePattern,
    cornerEyeDotPattern: s.cornerEyeDotPattern,
    level: s.level,
    margin: s.margin,
    frame: s.frame,
    hideLogo: !s.showLogo,
    logo: s.customLogo ?? defaultLogo,
    ...engineOptions(s),
  };
}

/** Why the themes couldn't be read, with what to tell the person. */
export type ThemesErrorKind = "format" | "key" | "scope" | "network" | "api";

export class ThemesError extends Error {
  readonly kind: ThemesErrorKind;

  constructor(kind: ThemesErrorKind, message: string) {
    super(message);
    this.name = "ThemesError";
    this.kind = kind;
  }
}

/** Whether `key` looks like a QRdx API key (checked before it's sent anywhere). */
export function isApiKeyFormat(key: string): boolean {
  return API_KEY_PATTERN.test(key.trim());
}

function readThemes(body: unknown): SavedTheme[] {
  const data =
    body && typeof body === "object"
      ? (body as { data?: unknown }).data
      : undefined;
  if (!Array.isArray(data)) {
    throw new ThemesError("api", "QRdx sent an answer this add-on can't read.");
  }
  return data.flatMap((item): SavedTheme[] => {
    if (!item || typeof item !== "object") return [];
    const { id, name, style } = item as Record<string, unknown>;
    if (typeof id !== "string" || typeof name !== "string") return [];
    if (!style || typeof style !== "object" || Array.isArray(style)) return [];
    return [{ id, name, style: style as ThemeStyle }];
  });
}

function errorFrom(status: number, body: unknown): ThemesError {
  const fields =
    body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  if (status === 401) {
    return new ThemesError(
      "key",
      "QRdx didn't accept this API key. Check that you copied all of it, or create a new one."
    );
  }
  if (status === 403 && fields.error === "insufficient_scope") {
    return new ThemesError(
      "scope",
      "This API key can't read saved themes. Create a Read only key, or a custom key with the Themes scope."
    );
  }
  const message =
    typeof fields.message === "string" && fields.message
      ? fields.message
      : `QRdx answered with HTTP ${status}. Try again in a moment.`;
  return new ThemesError("api", message);
}

/** The saved themes the key can read (its owner's, or its team's), A to Z. */
export async function listThemes(
  apiKey: string,
  fetchImpl: typeof fetch = fetch
): Promise<SavedTheme[]> {
  const key = apiKey.trim();
  if (!isApiKeyFormat(key)) {
    throw new ThemesError(
      "format",
      "That doesn't look like a QRdx API key. Keys start with qrdx_ and have 45 characters."
    );
  }
  let response: Response;
  try {
    response = await fetchImpl(`${API_URL}/themes`, {
      headers: { Accept: "application/json", Authorization: `Bearer ${key}` },
    });
  } catch {
    throw new ThemesError(
      "network",
      "Couldn't reach QRdx. Check your connection and try again."
    );
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) throw errorFrom(response.status, body);
  return readThemes(body).sort((a, b) =>
    a.name.localeCompare(b.name, "en", { sensitivity: "base" })
  );
}
