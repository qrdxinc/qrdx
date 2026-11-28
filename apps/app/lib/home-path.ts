// The home page: "/" (one trailing slash allowed). Pure, so proxy.ts and the
// consent tools (Featurebase shows here only) share it.
//
// Everyone gets the home page at "/", signed in or not: nothing here
// redirects to the dashboard, which a signed-in visitor opens from the
// header.
//
// The home page is English only. The languages' roots (/es, /pt-br) redirect
// to "/" in next.config.ts (@repo/i18n/routing englishOnlyRedirects), ahead
// of the proxy.
//
// The same page also answers at /home (a next.config.ts rewrite): the
// address the logo linked to while "/" sent signed-in visitors to the
// dashboard. It stays so those links keep working. /<language>/home
// redirects to /home.

import { splitLocale } from "@repo/i18n/paths";

/** "/", and "/en", the route it prerenders as (what usePathname() says there). */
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
