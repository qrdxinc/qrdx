import {
  DEFAULT_LOCALE,
  type Locale,
  localeFromSegment,
} from "@repo/i18n/config";

/**
 * Languages whose script the Open Graph cards' fonts can't draw. The cards
 * use the Funnel faces and Fragment Mono, with Geist for the letters they
 * lack (packages/design-system/og/fonts): Latin and Cyrillic only, so these
 * keep the English card instead of rows of empty boxes:
 * Japanese, Korean and Chinese (kana, Hangul, Han), Hindi (Devanagari),
 * Arabic, Hebrew and Thai. tests/i18n/og-locale.test.ts checks the others'
 * card text stays in those scripts.
 */
export const OG_ENGLISH_LOCALES: ReadonlySet<Locale> = new Set<Locale>([
  "ja",
  "ko",
  "zh-Hans",
  "zh-Hant",
  "hi",
  "ar",
  "he",
  "th",
]);

/** The language a card in `locale` draws its text in. */
export function ogLocaleFor(locale: Locale): Locale {
  return OG_ENGLISH_LOCALES.has(locale) ? DEFAULT_LOCALE : locale;
}

/** The language of a [lang] page's Open Graph card text. */
export async function ogTextLocale(
  params: Promise<{ lang: string }>,
): Promise<Locale> {
  return ogLocaleFor(localeFromSegment((await params).lang) ?? DEFAULT_LOCALE);
}
