"use client";

import { isLocale } from "@repo/i18n/config";
import { usePathname } from "next/navigation";
import { useLocale } from "next-intl";
import { useEffect } from "react";
import { isFramedPage } from "@/lib/framed-pages";
import { rememberPageLocale } from "@/lib/i18n/locale-cookie";

/**
 * Remembers the language of the translated page being read (app/[lang]),
 * so signing up or opening the app from /hi continues in Hindi. Runs after
 * hydration, so the prerendered page stays static. English pages leave the
 * cookie alone; nothing redirects and nothing is shown. QR Sekai's embed
 * never writes it: it sits in someone else's page, and its language comes
 * from its address (lib/framed-pages.ts).
 */
export function RememberLocale() {
  const locale = useLocale();
  const pathname = usePathname();
  useEffect(() => {
    if (isFramedPage(pathname)) return;
    if (isLocale(locale)) rememberPageLocale(locale);
  }, [locale, pathname]);
  return null;
}
