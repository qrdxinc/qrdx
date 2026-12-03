// The meters' words (limits.meters in messages/en.json) for the pure limit
// helpers (app/(app)/settings/usage/_lib/meters.ts, limit-copy.ts): English
// from the real catalog, or another language over English, as the app
// loads it (lib/i18n/messages.ts).
import type { Locale } from "@repo/i18n/config";
import { createTranslator } from "next-intl";
import type { MeterIntl } from "@/app/(app)/settings/usage/_lib/meters";
import { loadMessages } from "@/lib/i18n/messages";
import en from "@/messages/en.json";

const english = createTranslator({
  locale: "en",
  messages: en,
  namespace: "limits.meters",
});

export const EN_METERS: MeterIntl = { t: english, locale: "en" };

export async function meterIntl(locale: Locale): Promise<MeterIntl> {
  const messages = await loadMessages(locale);
  const t = createTranslator({
    locale,
    messages,
    namespace: "limits.meters",
  });
  return { t, locale };
}
