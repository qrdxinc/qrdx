// The home page: "/" (one trailing slash allowed). Pure, so proxy.ts and the
// consent tools (Featurebase shows here only) share it.
//
// Everyone gets the home page at "/", signed in or not: nothing redirects a
// signed-in visitor to the dashboard (owner decision, 29 Nov 2026). They
// open it from the header, whose "Sign in" becomes "Dashboard" once the
// browser says it's signed in.
//
// The marketing site serves the home page (its home group), in English
// only. The languages' roots (/es, /pt-br) redirect to "/" in
// next.config.ts (@repo/i18n/routing englishOnlyRedirects), ahead of the
// proxy.
//
// The site serves the same page at /home too: the address the logo linked
// to while "/" sent signed-in visitors to the dashboard. It stays so those
// links keep working. /<language>/home redirects to /home.
//
// Without the site (SITE_ORIGIN unset: a self-hosted copy) there's no home
// page: proxy.ts sends / and /home to the playground.

import { splitLocale } from "@repo/i18n/paths";

/** "/". (/en redirects there in next.config.ts before anything reads it.) */
export function isHomePath(pathname: string): boolean {
  const trimmed = pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname;
  return splitLocale(trimmed).path === "/";
}

/** The logo's link: the home page. */
export const LANDING_PATH = "/";

/** The home page at either address: "/" or "/home". */
export function isLandingPath(pathname: string): boolean {
  const trimmed = pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname;
  return isHomePath(trimmed.replace(/\/home$/, "") || "/");
}
