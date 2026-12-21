import { escapeHtml } from "@/lib/redirect/pages";
import type { LinkPreview } from "./shared";

// The page a link-preview bot gets for a code with a link preview: the
// owner's title, description and image as Open Graph and X card tags, and
// nothing else (no scripts, no styles, no app assets).

/** How long the apps may keep the card; each app also caches on its own. */
const CACHE_SECONDS = 300;

export interface LinkPreviewPageInput {
  preview: LinkPreview;
  /** The link that was shared (the short link), as og:url */
  url: string;
  /**
   * The name over the card: the destination's host for a website code
   * without a password, else the short link's host.
   */
  siteName: string;
}

const meta = (attribute: "property" | "name", key: string, value: string) =>
  `<meta ${attribute}="${key}" content="${escapeHtml(value)}">`;

export function linkPreviewHtml({
  preview,
  url,
  siteName,
}: LinkPreviewPageInput): string {
  const tags = [
    meta("property", "og:type", "website"),
    meta("property", "og:url", url),
    meta("property", "og:site_name", siteName),
  ];
  if (preview.title) {
    tags.push(
      meta("property", "og:title", preview.title),
      meta("name", "twitter:title", preview.title),
    );
  }
  if (preview.description) {
    tags.push(
      meta("name", "description", preview.description),
      meta("property", "og:description", preview.description),
      meta("name", "twitter:description", preview.description),
    );
  }
  if (preview.image) {
    tags.push(
      meta("property", "og:image", preview.image),
      meta("name", "twitter:image", preview.image),
    );
  }
  tags.push(
    meta(
      "name",
      "twitter:card",
      preview.image ? "summary_large_image" : "summary",
    ),
  );
  const title = preview.title ?? url;
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex">
<title>${escapeHtml(title)}</title>
${tags.join("\n")}
</head>
<body>
<p><a href="${escapeHtml(url)}">${escapeHtml(title)}</a></p>
</body>
</html>`;
}

/**
 * The card as a response: never indexed, never cached by a shared cache
 * (people get the redirect at the same address), for a few minutes by the
 * app that asked.
 */
export function linkPreviewPage(input: LinkPreviewPageInput): Response {
  return new Response(linkPreviewHtml(input), {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": `private, max-age=${CACHE_SECONDS}`,
      Vary: "User-Agent",
      "X-Robots-Tag": "noindex",
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
      "Referrer-Policy": "strict-origin-when-cross-origin",
    },
  });
}
