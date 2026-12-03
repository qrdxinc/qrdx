import "server-only";

// The meters' words on the server, in the signed-in person's language
// (lib/i18n/app-locale.ts). Client components build the same from
// useTranslations("limits.meters") and useLocale().
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import type { MeterIntl } from "./meters";

export async function getMeterIntl(): Promise<MeterIntl> {
  const [t, locale] = await Promise.all([
    getAppTranslations("limits.meters"),
    getAppLocale(),
  ]);
  return { t, locale };
}
