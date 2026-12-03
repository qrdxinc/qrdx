import { DirectionProvider } from "@repo/design-system/components/direction";
import { LOCALE_INFO } from "@repo/i18n/config";
import { pickMessages } from "@repo/i18n/messages";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { getAppLocale } from "@/lib/i18n/app-locale";
import { APP_NAV_CONTENT, APP_NAV_RULES } from "@/lib/i18n/content-rules";
import { loadMessages } from "@/lib/i18n/messages";
import { carriesRequestErrors } from "@/lib/i18n/page-locale";
import { ClientContent } from "./client-content";
import { DocumentLocale } from "./document-locale";
import { RequestLanguage } from "./request-language";

/**
 * The signed-in app's client components in the person's language
 * (lib/i18n/app-locale.ts): the catalog parts they read, in that language,
 * the app navigation's labels (useContentText) and <html lang> to match.
 * Server components use getAppTranslations().
 * A nested provider replaces the root one's messages, so list everything
 * the children read.
 *
 * Right to left (Arabic, Hebrew), the pages also get Radix's direction and a
 * box-less wrapper with `dir` and `lang`, so they render right to left from
 * the server's HTML; <html dir> only follows once DocumentLocale runs, and
 * dialogs and menus (portalled into <body>) open after that.
 */
export async function AppMessages({
  namespaces,
  children,
}: {
  namespaces: readonly string[];
  children: ReactNode;
}) {
  const locale = await getAppLocale();
  const messages = await loadMessages(locale);
  const { dir } = LOCALE_INFO[locale];
  return (
    <NextIntlClientProvider
      locale={locale}
      messages={pickMessages(messages, namespaces)}
    >
      <DocumentLocale dir={dir} locale={locale} />
      {carriesRequestErrors(namespaces) && <RequestLanguage />}
      <DirectionProvider dir={dir}>
        <ClientContent
          data={APP_NAV_CONTENT()}
          locale={locale}
          rules={APP_NAV_RULES}
        >
          {dir === "rtl" ? (
            // font-sans again, so :lang(ar)'s Arabic face applies here too.
            <div className="contents font-sans" dir={dir} lang={locale}>
              {children}
            </div>
          ) : (
            children
          )}
        </ClientContent>
      </DirectionProvider>
    </NextIntlClientProvider>
  );
}
