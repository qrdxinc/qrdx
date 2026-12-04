/**
 * The Intl locale that formats numbers and dates for a QRdx language.
 * English keeps en-US, the format the app has always used. Every other
 * language gets its own conventions with Western digits and the Gregorian
 * calendar (CONTRIBUTING: keep the English's numbers, in Western digits),
 * so Thai shows 2026 rather than 2569, and Arabic text is the same on the
 * server and in a browser whose ICU data would pick other digits.
 */
export function intlLocale(locale: string | null | undefined): string {
  if (!locale || locale === "en") return "en-US";
  return `${locale}-u-ca-gregory-nu-latn`;
}

const dateFormats = new Map<string, Intl.DateTimeFormat>();
const numberFormats = new Map<string, Intl.NumberFormat>();

/** A cached Intl.DateTimeFormat for the language (intlLocale) and options. */
export function dateTimeFormat(
  locale: string | null | undefined,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const tag = intlLocale(locale);
  const key = `${tag} ${JSON.stringify(options)}`;
  let format = dateFormats.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat(tag, options);
    dateFormats.set(key, format);
  }
  return format;
}

/** A cached Intl.NumberFormat for the language (intlLocale) and options. */
export function numberFormat(
  locale: string | null | undefined,
  options: Intl.NumberFormatOptions = {},
): Intl.NumberFormat {
  const tag = intlLocale(locale);
  const key = `${tag} ${JSON.stringify(options)}`;
  let format = numberFormats.get(key);
  if (!format) {
    format = new Intl.NumberFormat(tag, options);
    numberFormats.set(key, format);
  }
  return format;
}
