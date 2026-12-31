import { createRateLimiter, slidingWindow } from "@repo/rate-limit";
import type { NextRequest } from "next/server";
import { GIFScanError } from "qrdx";
import { withApiUsage } from "@/lib/analytics/usage";
import { CommunityItemError } from "@/lib/community/api";
import { handleError } from "@/lib/error-response";
import { LATEST_SUFFIX, parseFrameName } from "@/lib/frames/versions/names";
import { FRAME_VERSION_RESOLVER } from "@/lib/frames/versions/record";
import type { OfficialFrameResolver } from "@/lib/playground-style";
import {
  type FlatStyle,
  type RenderRequest,
  renderStyledEps,
  renderStyledImage,
  renderStyledPng,
  renderStyledSvg,
  resolveRender,
} from "@/lib/qr-api/render";
import {
  type ApiStyle,
  apiFrameSchema,
  isOfficialFrameName,
  parseStyleQuery,
  unknownOfficialFrame,
} from "@/lib/qr-api/style";
import { UnknownBrandLogoError } from "@/lib/qr-design/logo";
import {
  type ConvertedFormat,
  IMAGE_CONTENT_TYPES,
  isConvertedFormat,
} from "@/lib/qr-image-formats";
import {
  QrDataTooLongError,
  renderQrEps,
  renderQrImage,
  renderQrPng,
  renderQrSvg,
} from "@/lib/qr-render";
import { enforceRateLimits, getClientIp } from "@/lib/request-guards";
import { ValidationError } from "@/types/errors";
import { optionalApiKeyCaller } from "../codes/_lib/api";
import { qrImageQuerySchema, STYLED_PARAMS } from "./_lib/query";

const ipRateLimiter = createRateLimiter({
  limiter: slidingWindow(300, "60 s"),
  instance: true,
});

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Max-Age": "86400",
};

// Same query → same bytes, so responses can be cached forever. An official
// frame named with its version (`frame=autumn-maple.v1`, a frame's `style`,
// a playground link's style; what the editor copies) or by its bare id
// (version 1, as image URLs named frames before versions) is drawn from the
// record of every version QRdx has published (lib/frames/versions), which
// never changes or drops one: the same bytes forever, cached the same way.
const IMMUTABLE = "public, max-age=31536000, immutable";
// A community item can get a new version or be taken down, and an official
// frame asked for with `.latest` (`frame=autumn-maple.latest`) follows the
// frame's newest design, which changes when QRdx changes the frame.
const ITEM_CACHE = "public, max-age=300, stale-while-revalidate=3600";
const ITEM_CDN_CACHE = "public, max-age=600, stale-while-revalidate=3600";
// A logo by file id is the workspace's own image, read with its key.
const PRIVATE = "private, no-store";

const FLAT_PARAMS = [
  "fg",
  "bg",
  "eyeColor",
  "dotColor",
  "body",
  "eye",
  "dot",
  "level",
  "margin",
] as const;

const invalid = (param: string, message: string) =>
  new ValidationError("Invalid query parameters", [{ param, message }]);

function parseQuery(searchParams: URLSearchParams) {
  // Templates are frames since qrdx 0.0.64: `template` is ignored, so
  // image links that still pass one keep drawing the code
  const { template: _template, ...raw }: Record<string, string> =
    Object.fromEntries(searchParams);
  // Case-insensitive enums for hand-written URLs.
  if (raw.level) raw.level = raw.level.toUpperCase();
  if (raw.format) raw.format = raw.format.toLowerCase();
  if (raw.frame) raw.frame = raw.frame.toLowerCase();
  if (raw.item) raw.item = raw.item.toLowerCase();

  const result = qrImageQuerySchema.safeParse(raw);
  if (!result.success) {
    throw new ValidationError(
      "Invalid query parameters",
      result.error.issues.map((issue) => ({
        param: issue.path.join("."),
        message: issue.message,
      })),
    );
  }
  return result.data;
}

type Query = ReturnType<typeof parseQuery>;

/**
 * TIFFs are print files most browsers can't show, so like EPS they're sent
 * as downloads, named as the editor names them.
 */
const DOWNLOAD_NAMES: Partial<Record<ConvertedFormat, string>> = {
  tiff: "qr-code.tif",
  "tiff-cmyk": "qr-code-cmyk.tif",
};

/** A converted image (WebP, BMP) with its content type and the request's headers. */
function imageResponse(
  bytes: Uint8Array,
  format: ConvertedFormat,
  headers: Record<string, string>,
) {
  const name = DOWNLOAD_NAMES[format];
  return new Response(bytes as BodyInit, {
    headers: {
      ...headers,
      "Content-Type": IMAGE_CONTENT_TYPES[format],
      ...(name
        ? { "Content-Disposition": `attachment; filename="${name}"` }
        : {}),
    },
  });
}

type ApiFrame = NonNullable<ApiStyle["frame"]>;

/**
 * The official frames for one request: every version QRdx has published,
 * noting whether one was asked for with `.latest`, so it follows the
 * frame's newest design and the image can change.
 */
function requestFrames() {
  let followsLatest = false;
  const resolver: OfficialFrameResolver = {
    ...FRAME_VERSION_RESOLVER,
    specOf: (name) => {
      const spec = FRAME_VERSION_RESOLVER.specOf(name);
      if (spec && parseFrameName(name)?.version === LATEST_SUFFIX) {
        followsLatest = true;
      }
      return spec;
    },
  };
  return { resolver, followsLatest: () => followsLatest };
}

/**
 * `frame` (with `frameText`) as a frame: a built-in style, or one of QRdx's
 * official frames by name. An official frame is checked as the same frame
 * in `style` is, so both draw the same bytes.
 */
function flatFrame(
  name: string,
  text: string | undefined,
  officialFrames: OfficialFrameResolver,
): ApiFrame {
  const label = text !== undefined ? { text } : {};
  if (!isOfficialFrameName(name)) {
    return { style: name as Exclude<ApiFrame["style"], "custom">, ...label };
  }
  const spec = officialFrames.specOf(name);
  if (!spec) {
    throw invalid("frame", unknownOfficialFrame(name, officialFrames));
  }
  const parsed = apiFrameSchema.safeParse({ style: "custom", spec, ...label });
  if (!parsed.success) {
    throw invalid("frame", parsed.error.issues[0]?.message ?? "Invalid frame");
  }
  return parsed.data;
}

/** The `style` value plus the frame and logo parameters, as one style. */
function styleLayer(
  query: Query,
  officialFrames: OfficialFrameResolver,
): ApiStyle | undefined {
  let style: ApiStyle | undefined;
  if (query.style !== undefined) {
    const parsed = parseStyleQuery(query.style, officialFrames);
    if (!parsed.ok) {
      throw new ValidationError(
        "Invalid query parameters",
        parsed.issues.map((issue) => ({
          param: issue.path,
          message: issue.message,
        })),
      );
    }
    style = parsed.style;
  }
  if (query.frame) {
    style = {
      ...style,
      frame: flatFrame(query.frame, query.frameText, officialFrames),
    };
  }
  if (query.logoIcon) style = { ...style, logoIcon: query.logoIcon };
  if (query.logoFileId) style = { ...style, logoFileId: query.logoFileId };
  return style;
}

/** The flat parameters the URL actually sets (defaults left out). */
function flatOf(query: Query, searchParams: URLSearchParams): FlatStyle {
  const flat: Record<string, unknown> = {};
  for (const name of FLAT_PARAMS) {
    if (searchParams.has(name)) flat[name] = query[name];
  }
  return flat as FlatStyle;
}

function withCors(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(CORS_HEADERS)) {
    headers.set(key, value);
  }
  headers.set("Cache-Control", "no-store");
  return new Response(response.body, { status: response.status, headers });
}

const SVG_CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src data:";

async function original(query: Query, headers: Record<string, string>) {
  const { format, ...options } = query;
  if (format === "png") {
    const png = await renderQrPng(options);
    return new Response(png, {
      headers: { ...headers, "Content-Type": "image/png" },
    });
  }
  if (isConvertedFormat(format)) {
    return imageResponse(await renderQrImage(options, format), format, headers);
  }
  if (format === "eps") {
    return new Response(await renderQrEps(options), {
      headers: {
        ...headers,
        "Content-Type": "application/postscript",
        "Content-Disposition": 'attachment; filename="qr-code.eps"',
      },
    });
  }
  return new Response(renderQrSvg(options), {
    headers: {
      ...headers,
      "Content-Type": "image/svg+xml",
      // Opened directly, the SVG may not run scripts or load anything.
      "Content-Security-Policy": SVG_CSP,
    },
  });
}

async function styled(req: NextRequest, query: Query) {
  const frames = requestFrames();
  const style = styleLayer(query, frames.resolver);
  const needsKey = Boolean(style?.logoFileId);
  const caller = needsKey
    ? await optionalApiKeyCaller(req, "read", "A logo by file id")
    : null;
  const request: RenderRequest = {
    data: query.data,
    size: query.size,
    ...(query.item ? { item: query.item } : {}),
    ...(style ? { style } : {}),
    flat: flatOf(query, req.nextUrl.searchParams),
    scope: caller?.scope ?? null,
  };
  let render: Awaited<ReturnType<typeof resolveRender>>;
  try {
    render = await resolveRender(request);
  } catch (error) {
    if (error instanceof CommunityItemError) {
      throw invalid("item", error.message);
    }
    if (error instanceof UnknownBrandLogoError) {
      throw invalid("logoIcon", error.message);
    }
    throw error;
  }
  // A frame label with no frame to draw it is a mistake worth naming.
  if (query.frameText !== undefined && !render.style.frame) {
    throw invalid(
      "frameText",
      "There's no frame to put it on: add frame, or a style or item with one",
    );
  }
  if (query.frameText !== undefined && render.style.frame && !query.frame) {
    render.style.frame = { ...render.style.frame, text: query.frameText };
  }

  const cache: Record<string, string> =
    render.logoSource === "file"
      ? { "Cache-Control": PRIVATE }
      : render.itemId || frames.followsLatest()
        ? { "Cache-Control": ITEM_CACHE, "CDN-Cache-Control": ITEM_CDN_CACHE }
        : { "Cache-Control": IMMUTABLE, "CDN-Cache-Control": IMMUTABLE };
  const headers: Record<string, string> = {
    ...CORS_HEADERS,
    ...cache,
    ...(needsKey ? { Vary: "Authorization" } : {}),
    "X-Content-Type-Options": "nosniff",
  };

  if (query.format === "png") {
    const png = await renderStyledPng(render);
    return new Response(png as BodyInit, {
      headers: { ...headers, "Content-Type": "image/png" },
    });
  }
  if (isConvertedFormat(query.format)) {
    const bytes = await renderStyledImage(render, query.format);
    return imageResponse(bytes, query.format, headers);
  }
  if (query.format === "eps") {
    return new Response(await renderStyledEps(render), {
      headers: {
        ...headers,
        "Content-Type": "application/postscript",
        "Content-Disposition": 'attachment; filename="qr-code.eps"',
      },
    });
  }
  return new Response(renderStyledSvg(render), {
    headers: {
      ...headers,
      "Content-Type": "image/svg+xml",
      "Content-Security-Policy": SVG_CSP,
    },
  });
}

async function handleGET(req: NextRequest) {
  try {
    await enforceRateLimits([
      { limiter: ipRateLimiter, key: `qr-image:ip:${getClientIp(req)}` },
    ]);

    const searchParams = req.nextUrl.searchParams;
    const query = parseQuery(searchParams);
    if (STYLED_PARAMS.some((name) => searchParams.has(name))) {
      return await styled(req, query);
    }
    return await original(query, {
      ...CORS_HEADERS,
      "Cache-Control": IMMUTABLE,
      "CDN-Cache-Control": IMMUTABLE,
      "X-Content-Type-Options": "nosniff",
    });
  } catch (error) {
    if (error instanceof QrDataTooLongError) {
      return withCors(
        handleError(
          new ValidationError("Invalid query parameters", [
            { param: "data", message: error.message },
          ]),
        ),
      );
    }
    if (error instanceof GIFScanError) {
      // The design needs more colors than a GIF holds and the reduced image
      // wouldn't scan: the request is fine, this format isn't for this code.
      return withCors(
        handleError(
          new ValidationError("Invalid query parameters", [
            { param: "format", message: error.message },
          ]),
        ),
      );
    }
    return withCors(handleError(error, { route: "/api/v1/qr" }));
  }
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

// Counted with the API's requests (lib/analytics/usage.ts).
export const GET = withApiUsage("qr", handleGET);
