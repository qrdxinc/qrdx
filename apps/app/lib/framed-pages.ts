import { LOCALE_INFO, LOCALES } from "@repo/i18n/config";

// The pages other sites frame: QR Sekai's embed, at /sekai/embed and in
// every language at /<lang>/sekai/embed (next.config.ts lets only these be
// framed). Inside someone else's page, nothing site-wide may set a cookie
// or write browser storage, so the embed's language comes from its address
// only:
// - no language cookie (components/i18n/remember-locale.tsx);
// - no editor state in localStorage (components/theme-script.tsx);
// - no consent, analytics, sounds or sign-up capture: those never render on
//   untracked paths (components/landing/customer-page-paths.ts), the cookie
//   banner among them.

/** "es|pt-br|…": every language's URL segment, English's too. */
const SEGMENTS = LOCALES.map((locale) => LOCALE_INFO[locale].segment).join("|");

/**
 * The test isFramedPage makes, as a regular expression's source, for the
 * inline scripts that run before React (they read location.pathname).
 */
export const FRAMED_PAGE_PATTERN = `^/(?:(?:${SEGMENTS})/)?sekai/embed/?$`;

const FRAMED_PAGE = new RegExp(FRAMED_PAGE_PATTERN);

/** Whether `pathname` is a page other sites frame (see above). */
export function isFramedPage(pathname: string | null | undefined): boolean {
  return Boolean(pathname && FRAMED_PAGE.test(pathname));
}
