import { intlLocale } from "@/lib/i18n/intl-locale";

type DateInput = Date | string | null | undefined;

// Every function takes the page's language (useLocale() in client
// components, getAppLocale() on the server; English when left out) and
// formats in UTC, so server and client render the same text.
type Formats = {
  date: Intl.DateTimeFormat;
  day: Intl.DateTimeFormat;
  month: Intl.DateTimeFormat;
  number: Intl.NumberFormat;
};

const cache = new Map<string, Formats>();

function formats(locale = "en"): Formats {
  let found = cache.get(locale);
  if (!found) {
    const tag = intlLocale(locale);
    found = {
      date: new Intl.DateTimeFormat(tag, {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      }),
      day: new Intl.DateTimeFormat(tag, {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      }),
      month: new Intl.DateTimeFormat(tag, {
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }),
      number: new Intl.NumberFormat(tag),
    };
    cache.set(locale, found);
  }
  return found;
}

export function formatDate(value: DateInput, locale?: string): string {
  return value ? formats(locale).date.format(new Date(value)) : "—";
}

const DAY_MS = 24 * 60 * 60 * 1000;
const utcDate = (value: string) => new Date(`${value}T00:00:00Z`);

/** "2026-10-31" → "Oct 31" */
export function formatDay(value: string, locale?: string): string {
  return formats(locale).day.format(utcDate(value));
}

/**
 * A chart axis label for a bucket's first day: "Oct 31" per day, "Oct 2026"
 * per week or month (those ranges span years).
 */
export function formatBucket(
  value: string,
  interval: "day" | "week" | "month" = "day",
  locale?: string,
): string {
  return interval === "day"
    ? formatDay(value, locale)
    : formats(locale).month.format(utcDate(value));
}

/** A chart tooltip label: "Oct 31", "Oct 26 – Nov 1, 2026" for weeks, "Oct 2026" for months. */
export function formatBucketSpan(
  value: string,
  interval: "day" | "week" | "month" = "day",
  locale?: string,
): string {
  if (interval !== "week") return formatBucket(value, interval, locale);
  const start = utcDate(value);
  const end = new Date(start.getTime() + 6 * DAY_MS);
  // English keeps its long-standing form; other languages join the two
  // days their own way.
  if (!locale || locale === "en") {
    return `${formatDay(value)} – ${formats().date.format(end)}`;
  }
  return formats(locale).date.formatRange(start, end);
}

export const formatNumber = (value: number, locale?: string) =>
  formats(locale).number.format(value);

/** Destination shown without the protocol and trailing slash. */
export function displayUrl(value: string): string {
  return value.replace(/^https?:\/\//i, "").replace(/\/$/, "");
}
