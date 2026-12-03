"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect } from "react";
import { setRequestLanguage } from "@/lib/i18n/page-locale";

/**
 * Leaves the provider's language, and the fallbacks of a failed call in it,
 * for the API clients (lib/i18n/page-locale.ts). Mount it before the
 * provider's children: its effect then runs before theirs, which start the
 * first calls.
 */
export function RequestLanguage() {
  const locale = useLocale();
  const t = useTranslations("editor.connections.requestErrors");
  const network = t("network");
  const unknown = t("unknown");
  useEffect(() => {
    setRequestLanguage(locale, { network, unknown });
  }, [locale, network, unknown]);
  return null;
}
