// The [lang] pages' Open Graph cards are drawn with the Funnel faces and
// Geist, which together have Latin and Cyrillic only (lib/i18n/og-locale.ts).
// Languages in other scripts keep the English card; every other language's
// card text must stay in scripts those fonts can draw, or the card shows
// empty boxes.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { LOCALE_INFO, LOCALES } from "@repo/i18n/config";
import { describe, expect, it } from "vitest";
import { OG_ENGLISH_LOCALES, ogTextLocale } from "@/lib/i18n/og-locale";

const DRAWABLE =
  /^[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Common}\p{Script=Inherited}]$/u;

function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (value && typeof value === "object") {
    return Object.values(value).flatMap(strings);
  }
  return [];
}

describe("Open Graph card text", () => {
  it("stays English where the fonts lack the script", async () => {
    for (const locale of OG_ENGLISH_LOCALES) {
      const params = Promise.resolve({ lang: LOCALE_INFO[locale].segment });
      expect(await ogTextLocale(params)).toBe("en");
    }
    expect(await ogTextLocale(Promise.resolve({ lang: "de" }))).toBe("de");
  });

  it("uses only Latin and Cyrillic letters in every other language", () => {
    for (const locale of LOCALES) {
      if (OG_ENGLISH_LOCALES.has(locale)) continue;
      const catalog = JSON.parse(
        readFileSync(join(__dirname, `../../messages/${locale}.json`), "utf8"),
      ) as { ogImages?: unknown };
      const undrawable = [
        ...new Set(
          strings(catalog.ogImages)
            .join("")
            .replace(/\{[^}]*\}/g, "")
            .split("")
            .filter((char) => char.trim() && !DRAWABLE.test(char)),
        ),
      ];
      expect(undrawable, locale).toEqual([]);
    }
  });
});
