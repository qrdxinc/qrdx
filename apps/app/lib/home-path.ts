// The home page: "/" (one trailing slash allowed). Pure, so proxy.ts
// (signed-in visitors go to their dashboard) and the consent tools
// (Featurebase shows here only) share it.
//
// The marketing site serves the home page (its home group), in English
// only. The languages' roots (/es, /pt-br) redirect to "/" in
// next.config.ts (@repo/i18n/routing englishOnlyRedirects), ahead of the
// proxy, so a signed-in visitor on /es still ends up on their dashboard, in
// the language the app already uses for them.
//
// The site serves the same page at /home, which never redirects: the logo
// links there, so a signed-in visitor can still reach the home page.
// /<language>/home redirects to /home.
//
// Without the site (SITE_ORIGIN unset: a self-hosted copy) there's no home
// page: proxy.ts sends / and /home to the playground, / after the
// signed-in visitor's dashboard redirect.

import { splitLocale } from "@repo/i18n/paths";

/** "/". (/en redirects there in next.config.ts before anything reads it.) */
export function isHomePath(pathname: string): boolean {
  const trimmed = pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname;
  return splitLocale(trimmed).path === "/";
}

/** The logo's link: the home page at its /home address. */
export const LANDING_PATH = "/home";

/** The home page at either address: "/" or "/home". */
export function isLandingPath(pathname: string): boolean {
  const trimmed = pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname;
  return isHomePath(trimmed.replace(/\/home$/, "") || "/");
}
