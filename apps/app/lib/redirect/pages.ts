import { ENGLISH_SCAN_PAGES, type ScanPagesIntl } from "@/lib/i18n/scan-pages";
import { baseUrl } from "@/lib/metadata";
import type { EndedReason } from "./lifecycle";
import { scanDocument } from "./scan-page";

// Never-Hostage Guarantee: what visitors of an ended or gated code see.
// Deliberately neutral — no QRdx logo or upsell, just the owner's campaign
// status and a small "Report abuse" link — in the scanner screens' clean
// look (./scan-page.ts).

/** Each reason's HTTP status and its copy in messages/*.json → scanPages.ended. */
const ENDED_PAGES = {
  "not-started": { status: 403, key: "notStarted" },
  expired: { status: 410, key: "expired" },
  "scan-limit": { status: 410, key: "expired" },
  paused: { status: 410, key: "paused" },
} as const satisfies Record<EndedReason, { status: number; key: string }>;

export const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ] as string,
  );

/** Public report form, prefilled with the code when its slug is known. */
export function reportAbuseUrl(slug?: string): string {
  const url = new URL("/report-abuse", baseUrl);
  if (slug) url.searchParams.set("slug", slug);
  return url.href;
}

/**
 * Self-contained HTML (no scripts; the only other files are QRdx's fonts).
 * `body` is trusted HTML, the box's content under the title; `intl` is the
 * scanner's language (lib/i18n/scan-pages.ts).
 */
export function neutralPage({
  status,
  title,
  body,
  slug,
  intl = ENGLISH_SCAN_PAGES,
}: {
  status: number;
  title: string;
  body: string;
  slug?: string;
  intl?: ScanPagesIntl;
}): Response {
  // The owner's page, not QRdx's: the clean look without the logo row, the
  // words and the owner's form, then the way to report the code.
  const html = scanDocument({
    locale: intl.locale,
    title: escapeHtml(title),
    fontsOrigin: baseUrl.origin,
    body: `<main class="qs-row qs-main"><div class="qs-in"><div class="qs-box">
<h1>${escapeHtml(title)}</h1>
${body}
</div></div></main>
<footer class="qs-row qs-foot"><div class="qs-in"><a href="${escapeHtml(reportAbuseUrl(slug))}" rel="nofollow">${escapeHtml(intl.t("reportAbuse"))}</a></div></footer>`,
  });

  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      // The language follows Accept-Language (never cached anyway).
      "Content-Language": intl.locale,
      Vary: "Accept-Language",
      "X-Robots-Tag": "noindex",
      "Content-Security-Policy": `default-src 'none'; font-src ${baseUrl.origin}; style-src 'unsafe-inline'; frame-ancestors 'none'`,
      "Referrer-Policy": "strict-origin-when-cross-origin",
    },
  });
}

/** Status page for an ended code without a fallback URL. */
export function endedPage(
  reason: EndedReason,
  slug?: string,
  intl: ScanPagesIntl = ENGLISH_SCAN_PAGES,
): Response {
  const { status, key } = ENDED_PAGES[reason];
  return neutralPage({
    status,
    title: intl.t(`ended.${key}.title`),
    body: `<p>${escapeHtml(intl.t(`ended.${key}.message`))}</p>`,
    slug,
    intl,
  });
}
