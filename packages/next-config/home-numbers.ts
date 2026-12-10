// "QRdx in numbers" on the home page is switched by QRDX_HOME_NUMBERS where
// the main app is built (next.config.ts inlines it into server code). QRdx's
// other deployments can't see that build's environment, so the main app
// publishes the switch here, and, while it's on, the counts the section
// shows: the marketing site renders them. Pure: route handlers and tests
// import it.

/**
 * Where the main app publishes the switch. /zone/ holds the documents QRdx's
 * deployments read from each other (also /zone/availability.json and the
 * docs zone's /zone/docs-manifest.json).
 */
export const HOME_NUMBERS_PATH = "/zone/home-numbers.json";

/**
 * The counts the home page shows, exactly as read from the database
 * (apps/app/lib/home-numbers/query.ts has what each one counts; the reader
 * rounds them down for show). Accounts aren't published: the home page
 * shows only scans, countries and dynamic codes.
 */
export interface HomeNumbersCounts {
  /** When the database was read (ISO 8601). */
  countedAt: string;
  /** Dynamic QR codes created, minus those an admin switched off */
  codes: number;
  /** First month of those codes, "YYYY-MM" (UTC) */
  codesSince: string | null;
  /** Recorded scans of those codes */
  scans: number;
  /** First month of any recorded scan, "YYYY-MM" (UTC); countries share it */
  scansSince: string | null;
  /** Distinct countries of every recorded scan of a dynamic code */
  countries: number;
}

export interface HomeNumbersDocument {
  version: 1;
  /** Whether the home page shows the section. */
  on: boolean;
  /**
   * Only while `on`, and only when the database could be read: a failed
   * read leaves it out (never zeros or an error). Documents from before the
   * counts were published don't have it either.
   */
  counts?: HomeNumbersCounts;
}

function count(value: unknown, name: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new Error(`Home numbers: \`counts.${name}\` must be a count`);
  }
  return value;
}

function month(value: unknown, name: string): string | null {
  if (value === null) return null;
  if (typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value)) {
    return value;
  }
  throw new Error(`Home numbers: \`counts.${name}\` must be a month or null`);
}

function parseCounts(value: unknown): HomeNumbersCounts {
  if (typeof value !== "object" || value === null) {
    throw new Error("Home numbers: `counts` must be an object");
  }
  const c = value as Record<string, unknown>;
  if (
    typeof c.countedAt !== "string" ||
    Number.isNaN(Date.parse(c.countedAt))
  ) {
    throw new Error("Home numbers: `counts.countedAt` must be a date");
  }
  return {
    countedAt: c.countedAt,
    codes: count(c.codes, "codes"),
    codesSince: month(c.codesSince, "codesSince"),
    scans: count(c.scans, "scans"),
    scansSince: month(c.scansSince, "scansSince"),
    countries: count(c.countries, "countries"),
  };
}

/**
 * `value` as a HomeNumbersDocument, or an error naming what's wrong. Its
 * readers fetch it over the network, so they check the shape first. Counts
 * are kept only while the switch is on; a document without them (an older
 * one, or a failed read) parses as before.
 */
export function parseHomeNumbersDocument(value: unknown): HomeNumbersDocument {
  if (
    typeof value !== "object" ||
    value === null ||
    (value as { version?: unknown }).version !== 1
  ) {
    throw new Error("Home numbers: not a version 1 document");
  }
  const { on, counts } = value as { on?: unknown; counts?: unknown };
  if (typeof on !== "boolean") {
    throw new Error("Home numbers: `on` must be true or false");
  }
  if (!on || counts === undefined) return { version: 1, on };
  return { version: 1, on, counts: parseCounts(counts) };
}
