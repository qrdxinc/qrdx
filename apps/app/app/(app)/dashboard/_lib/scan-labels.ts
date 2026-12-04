import "server-only";

import type { Locale } from "@repo/i18n/config";
import { getTranslations } from "next-intl/server";
import { cache } from "react";
import { intlLocale } from "@/lib/i18n/intl-locale";
import { type ScanRange, scanRangeLength } from "@/lib/scan-ranges";

const DEVICES = ["mobile", "tablet", "desktop", "other"] as const;
const isDevice = (value: string): value is (typeof DEVICES)[number] =>
  (DEVICES as readonly string[]).includes(value);

// 4 Jan 2026 was a Sunday: the week the weekday names come from.
const SUNDAY = Date.UTC(2026, 0, 4);
const DAY_MS = 24 * 60 * 60 * 1000;

function namer(names: Intl.DisplayNames): (code: string) => string {
  return (code) => {
    try {
      return names.of(code) ?? code;
    } catch {
      return code;
    }
  };
}

/**
 * The scan analytics' words in the dashboard's language (the code's
 * Analytics tab, the workspace's Analytics page): range names, country,
 * language and device names, the weekdays. English reads as it always has.
 */
export const scanLabels = cache(async (locale: Locale) => {
  const t = await getTranslations({
    locale,
    namespace: "app.dashboard.scanLabels",
  });
  const tag = intlLocale(locale);
  const weekday = new Intl.DateTimeFormat(tag, {
    weekday: "short",
    timeZone: "UTC",
  });
  return {
    t,
    /** "30 days", "1 year"; `allTime` for "all" */
    range(key: ScanRange, allTime: string): string {
      const length = scanRangeLength(key);
      if (!length) return allTime;
      return "days" in length
        ? t("rangeDays", length)
        : t("rangeYears", length);
    },
    /** "Germany" for "DE" */
    country: namer(new Intl.DisplayNames([tag], { type: "region" })),
    /** "German" for "de" */
    language: namer(new Intl.DisplayNames([tag], { type: "language" })),
    /** "Mobile" for "mobile"; anything else as it is */
    device: (value: string) =>
      isDevice(value) ? t(`devices.${value}`) : value,
    /** Sunday first: "Sun" … "Sat" */
    weekdays: Array.from({ length: 7 }, (_, day) =>
      weekday.format(new Date(SUNDAY + day * DAY_MS)),
    ),
  };
});
