import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import type { MeterIntl } from "@/app/(app)/settings/usage/_lib/meters";

/** The meters' words (limits.meters) in the page's language, for client components. */
export function useMeterIntl(): MeterIntl {
  const t = useTranslations("limits.meters");
  const locale = useLocale();
  return useMemo(() => ({ t, locale }), [t, locale]);
}
