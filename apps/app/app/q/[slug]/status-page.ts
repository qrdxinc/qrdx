import { localizePath } from "@repo/i18n/paths";
import { ENGLISH_SCAN_PAGES, type ScanPagesIntl } from "@/lib/i18n/scan-pages";
import { baseUrl } from "@/lib/metadata";
import { escapeHtml } from "@/lib/redirect/pages";
import { scanDocument } from "@/lib/redirect/scan-page";

export type StatusPageKind =
  | "inactive"
  | "not-found"
  | "rate-limited"
  | "unavailable"
  | "invalid-gs1";

/** Each page's HTTP status and its copy in messages/*.json → scanPages.status. */
const PAGES = {
  inactive: { status: 410, key: "inactive" },
  "not-found": { status: 404, key: "notFound" },
  "rate-limited": { status: 429, key: "rateLimited" },
  "invalid-gs1": { status: 400, key: "invalidGs1" },
  unavailable: { status: 503, key: "unavailable" },
} as const satisfies Record<StatusPageKind, { status: number; key: string }>;

/**
 * Tiny self-contained HTML page (no scripts) for codes that cannot redirect,
 * in the scanner's language (lib/i18n/scan-pages.ts) and the public pages'
 * clean look (lib/redirect/scan-page.ts). `message` replaces
 * the standard explanation; it's English (the GS1 parser's), so other
 * languages keep their translated one.
 */
export function statusPage(
  kind: StatusPageKind,
  {
    message: detail,
    intl = ENGLISH_SCAN_PAGES,
  }: { message?: string; intl?: ScanPagesIntl } = {},
): Response {
  const { status, key } = PAGES[kind];
  const { t, locale } = intl;
  const title = escapeHtml(t(`status.${key}.title`));
  const message = escapeHtml(
    detail && locale === "en" ? detail : t(`status.${key}.message`),
  );
  const origin = baseUrl.origin;
  // QRdx's own page (unlike the owner's ended and password pages): the
  // logo row, then the words and the way to make a code.
  const html = scanDocument({
    locale,
    title: escapeHtml(
      t("status.titleSuffix", { title: t(`status.${key}.title`) }),
    ),
    fontsOrigin: origin,
    body: `<header class="qs-row qs-top"><div class="qs-in"><a class="qs-brand" href="${origin}/"><img src="${origin}/logo-mark.svg" alt="" width="24" height="24">QRdx</a></div></header>
<main class="qs-row qs-main"><div class="qs-in"><div class="qs-box">
<h1>${title}</h1>
<p>${message}</p>
<div class="qs-acts"><a class="qs-b" href="${origin}${localizePath("/", locale)}">${escapeHtml(t("status.makeYourOwn"))}</a></div>
</div></div></main>`,
  });

  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      // The language follows Accept-Language (never cached anyway).
      "Content-Language": locale,
      Vary: "Accept-Language",
      "X-Robots-Tag": "noindex",
      ...(status === 429 && { "Retry-After": "10" }),
      "Content-Security-Policy": `default-src 'none'; img-src ${origin}; font-src ${origin}; style-src 'unsafe-inline'`,
    },
  });
}
