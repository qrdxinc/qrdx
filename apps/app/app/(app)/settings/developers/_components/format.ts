import { intlLocale } from "@/lib/i18n/intl-locale";

const formats = new Map<string, Intl.DateTimeFormat>();

/**
 * "Nov 1, 2026" in the page's language (useLocale(), getAppLocale(); English
 * when left out), in UTC, so server and browser render the same text.
 */
export function formatDate(date: Date | string, locale = "en"): string {
  let format = formats.get(locale);
  if (!format) {
    format = new Intl.DateTimeFormat(intlLocale(locale), {
      dateStyle: "medium",
      timeZone: "UTC",
    });
    formats.set(locale, format);
  }
  return format.format(new Date(date));
}
