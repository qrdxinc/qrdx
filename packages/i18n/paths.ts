// Which pages exist in every language, and their URLs. Client-safe.
//
// A page is translated once it lives under apps/app/app/[lang] and its path
// is in localized-paths.json (apps/app/tests/i18n/split-roots.test.ts checks
// that every listed page is there). Links to any other page stay unprefixed
// in every language: the docs (/docs/...), for one, are English only.
//
// The marketing pages are English only too (owner decision, 17 Nov 2026):
// they still live under app/[lang], listed as `englishOnly`, and render in
// English at their unprefixed URLs; their old translated URLs redirect there
// (routing.ts). Links to them never gain a prefix. The exception is
// `siteTranslated` (owner decision, 23 Nov 2026): the generator pages, which
// the site zone serves in every language once its group for them is on.
// The English-only pages outside app/[lang] (`englishOnlyOutside`: the
// blog, the comparisons' pages, the legal pages and the rest the site zone
// serves) have no translated URLs either; theirs redirect to English too.

import {
  DEFAULT_LOCALE,
  LOCALE_INFO,
  type Locale,
  localeFromSegment,
  type TranslatedLocale,
} from "./config";
import localized from "./localized-paths.json";

/**
 * Translated pages, as their route paths. Dynamic segments are written the
 * way their folders are named: "/compare/[slug]" matches one segment there
 * ("/compare/qr-tiger"), "[...slug]" one or more, "[[...slug]]" none or
 * more. A slug that doesn't exist still 404s, in every language.
 */
export const LOCALIZED_PATHS: readonly string[] = localized.paths;

const escapeRegex = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** "/compare/[slug]" → /^\/compare\/[^/]+$/; plain paths match only themselves. */
export function routeMatcher(route: string): (path: string) => boolean {
  if (!route.includes("[")) return (path) => path === route;
  const pattern = route
    .split("/")
    .map((segment, index) => {
      if (index === 0) return "";
      if (/^\[\[\.\.\.[^/[\]]+\]\]$/.test(segment)) return "(?:/[^?#]*)?";
      if (/^\[\.\.\.[^/[\]]+\]$/.test(segment)) return "/[^?#]+";
      // One segment, never a file name (public/integrations/zapier.svg).
      if (/^\[[^/[\].]+\]$/.test(segment)) return "/[^/.?#]+";
      return `/${escapeRegex(segment)}`;
    })
    .join("");
  const regex = new RegExp(`^${pattern || "/"}$`);
  return (path) => regex.test(path);
}

const MATCHERS = LOCALIZED_PATHS.map(routeMatcher);

export function isLocalizedPath(path: string): boolean {
  return MATCHERS.some((matches) => matches(path));
}

/**
 * Marketing pages under app/[lang] that exist in English only, as route
 * paths (written like LOCALIZED_PATHS). English serves them at their
 * unprefixed URLs (routing.ts englishRewrites); /es/pricing and the other
 * translated URLs they had redirect there (routing.ts englishOnlyRedirects).
 */
export const ENGLISH_ONLY_PATHS: readonly string[] = localized.englishOnly;

const ENGLISH_ONLY_MATCHERS = ENGLISH_ONLY_PATHS.map(routeMatcher);

export function isEnglishOnlyPath(path: string): boolean {
  return ENGLISH_ONLY_MATCHERS.some((matches) => matches(path));
}

/**
 * Public pages that exist in English only and don't live under app/[lang]
 * (written like LOCALIZED_PATHS): the ones this app serves under app/(app)
 * that the site zone serves too (the blog, the comparisons' pages, the
 * legal pages, the changelog), and the site's own (/custom-domain-qr-codes,
 * /qr-code-tracking). They have no English rewrites; their translated URLs
 * (/es/blog, /ja/compare/<slug>) redirect to the English page, query kept,
 * as ENGLISH_ONLY_PATHS's do (routing.ts englishOnlyRedirects), instead of
 * a 404. Every page the site serves is in one of these lists or
 * SITE_TRANSLATED_PATHS (apps/app/tests/lib/site-zone.test.ts, and
 * the site's own test of its routes).
 */
export const ENGLISH_ONLY_OUTSIDE_PATHS: readonly string[] =
  localized.englishOnlyOutside;

/**
 * English-only pages that the site zone serves in every language, at
 * /<segment><path> (owner decision, 23 Nov 2026: the QR code generators,
 * for search traffic in other languages, and the barcode generators, the
 * same way). While the site's group for them is on
 * (@repo/next-config/site-zone SITE_TRANSLATED_GROUPS), next.config.ts
 * stops redirecting their translated URLs to English (routing.ts
 * englishOnlyRedirects `except`) and proxies them to the site, which
 * renders them with localizeSitePath() links and indexes them (review.ts
 * INDEXED_MACHINE_PATHS, which the site narrows: the QR code generators
 * each language searches for, and a short list of the barcode generators,
 * owner decisions of 25 and 26 Nov 2026). Each is one of ENGLISH_ONLY_PATHS
 * or ENGLISH_ONLY_OUTSIDE_PATHS, written the same way.
 */
export const SITE_TRANSLATED_PATHS: readonly string[] =
  localized.siteTranslated;

const SITE_TRANSLATED_MATCHERS = SITE_TRANSLATED_PATHS.map(routeMatcher);

/**
 * The languages the site zone serves SITE_TRANSLATED_PATHS in: the ones it
 * has its own translations of (the private site's messages/<locale>.json),
 * since 4 Dec 2026 every language of config.ts. A language added to
 * config.ts later isn't here until the site translates its generator pages
 * into it: until then those URLs redirect to the English page in that
 * language (routing.ts englishOnlyRedirects), whether the site's groups
 * are on or not, and localizeSitePath leaves them in English. Add it here,
 * and to the site-zone groups in packages/next-config/site-zone.ts, only
 * once the live site serves it.
 */
export const SITE_LOCALES: readonly TranslatedLocale[] = [
  "es",
  "pt-BR",
  "fr",
  "de",
  "it",
  "ja",
  "ko",
  "zh-Hans",
  "id",
  "hi",
  "ar",
  "tr",
  "ru",
  "nl",
  "pl",
  "vi",
  "th",
  "zh-Hant",
  "uk",
  "ms",
  "he",
];

/** Whether the site zone serves its translated pages in `locale`. */
export function isSiteLocale(locale: Locale): boolean {
  return (SITE_LOCALES as readonly string[]).includes(locale);
}

export function isSiteTranslatedPath(path: string): boolean {
  return SITE_TRANSLATED_MATCHERS.some((matches) => matches(path));
}

/**
 * A page the site zone serves in every language, in `locale`:
 * "/qr-code-generator/wifi" in Spanish → "/es/qr-code-generator/wifi".
 * English, a language the site doesn't serve yet (SITE_LOCALES), and any
 * other page keep the path as it is. Only for links the
 * site renders: this app never serves these URLs itself.
 */
export function localizeSitePath(path: string, locale: Locale): string {
  if (!(isSiteLocale(locale) && isSiteTranslatedPath(path))) return path;
  return `/${LOCALE_INFO[locale].segment}${path}`;
}

/**
 * Whether `pathname` (as the browser has it, any language prefix included)
 * is a page of app/[lang], the root layout the translated and English-only
 * pages share (a language-prefixed URL always is, even one that redirects
 * to the English page). Every other page is app/(app)'s, another root layout: Next
 * loads a page across the two in full even through next/link
 * (tests/i18n/locale-links.test.tsx checks the lists against the route
 * folders). A query or hash is ignored.
 */
export function isLangRootPath(pathname: string): boolean {
  const end = pathname.search(/[?#]/);
  const path = end === -1 ? pathname : pathname.slice(0, end);
  // A language segment first (/es, /hi/playground, /en/scan): only
  // app/[lang] takes one; the signed-in app's URLs carry no language.
  if (localeFromSegment(/^\/([^/]+)/.exec(path)?.[1])) return true;
  return isLocalizedPath(path) || isEnglishOnlyPath(path);
}

/** "/playground" in Spanish → "/es/playground". English is unprefixed. */
export function localizePath(path: string, locale: Locale): string {
  if (locale === DEFAULT_LOCALE || !isLocalizedPath(path)) return path;
  const prefix = `/${LOCALE_INFO[locale].segment}`;
  return path === "/" ? prefix : `${prefix}${path}`;
}

/**
 * A link's href for a page in `locale`: prefixed only when the page exists
 * in that language. Keeps any query and hash; leaves external links,
 * mailto:, anchors and relative hrefs alone.
 */
export function localizeHref(href: string, locale: Locale): string {
  if (
    locale === DEFAULT_LOCALE ||
    !href.startsWith("/") ||
    href.startsWith("//")
  ) {
    return href;
  }
  const end = href.search(/[?#]/);
  const path = end === -1 ? href : href.slice(0, end);
  const rest = end === -1 ? "" : href.slice(end);
  return `${localizePath(path, locale)}${rest}`;
}

/**
 * Splits a pathname into its language and the page's English path:
 * "/es/playground" → { locale: "es", path: "/playground" }, "/docs" →
 * English. Only translated pages carry a prefix.
 */
export function splitLocale(pathname: string): {
  locale: Locale;
  path: string;
} {
  const match = /^\/([^/]+)(\/.*)?$/.exec(pathname);
  const locale = localeFromSegment(match?.[1]);
  // "/en/scan" too: the route an English page prerenders as, which is what
  // usePathname() says while it does, before the browser's "/scan". English
  // only pages prerender under /en as well.
  if (match && locale) {
    const path = match[2] ?? "/";
    if (isLocalizedPath(path)) return { locale, path };
    if (locale === DEFAULT_LOCALE && isEnglishOnlyPath(path)) {
      return { locale, path };
    }
  }
  return { locale: DEFAULT_LOCALE, path: pathname };
}
