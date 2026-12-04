// Self-contained on purpose: the docs site and the marketing site compile
// this file (tests/repo/docs-inputs.test.ts), so it imports nothing. Its
// language rule is lib/i18n/intl-locale.ts's: en-US for English, Western
// digits for every other language.
const formats = new Map<string, Intl.NumberFormat>();

/**
 * "1,000": counts as copy writes them; in another language when given one
 * (the dashboard's useLocale() or getAppLocale()). API and docs copy stays
 * English.
 */
export function formatCount(count: number, locale?: string): string {
  const tag = !locale || locale === "en" ? "en-US" : `${locale}-u-nu-latn`;
  let format = formats.get(tag);
  if (!format) {
    format = new Intl.NumberFormat(tag);
    formats.set(tag, format);
  }
  return format.format(count);
}
