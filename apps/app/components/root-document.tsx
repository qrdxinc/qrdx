import "@/styles/styles.css";
import { DirectionProvider } from "@repo/design-system/components/direction";
import { cn } from "@repo/design-system/lib/utils";
import { LOCALE_INFO, type Locale } from "@repo/i18n/config";
import { CHROME_NAMESPACES, pickMessages } from "@repo/i18n/messages";
import { getLocale, getMessages } from "next-intl/server";
import type { ReactNode } from "react";
import { Provider } from "@/app/providers";
import { AdminHrefProvider } from "@/components/admin-href";
import { ConsentEarlyScript } from "@/components/consent/consent-early-script";
import { RootIntlProvider } from "@/components/i18n/root-intl-provider";
import { ThemeScript } from "@/components/theme-script";
import { env } from "@/env";
import { adminHomeHref } from "@/lib/admin-console/admin-home";
import { fonts } from "@/lib/fonts";
import { getPublicAvailability } from "@/lib/integration-availability";

/**
 * The <html> document both root layouts render: app/[lang] (translated
 * pages, <html lang> and <html dir> per locale) and app/(app) (everything
 * else, English).
 * Client components get the shared chrome's messages only (navbar, footer,
 * cookie banner); a page adds its own with a nested NextIntlClientProvider.
 */
export async function RootDocument({
  children,
  messages: extra = [],
  locale: given,
  lightOnly = false,
}: {
  children: ReactNode;
  /** More catalog paths for client components on every page under this root. */
  messages?: readonly string[];
  /**
   * The document's language when the root has no [lang] segment. Passed
   * explicitly, so the request's own language (the app's, for signed-in
   * pages: lib/i18n/request-locale.ts) is resolved later, by the pages.
   */
  locale?: Locale;
  /**
   * Light whatever the visitor's theme: a 404 for an address no page has,
   * in the clean look like the public pages (lib/clean-pages.ts).
   */
  lightOnly?: boolean;
}) {
  const locale = given ?? (await getLocale());
  const messages = await getMessages({ locale });
  const { dir } = LOCALE_INFO[locale];
  return (
    <html
      className={cn(fonts)}
      dir={dir}
      lang={locale}
      suppressHydrationWarning
    >
      <head>
        <ThemeScript />
        <ConsentEarlyScript />
        <meta name="darkreader-lock" />
      </head>
      <body className="antialiased font-sans bg-background relative flex min-h-screen flex-col">
        <RootIntlProvider
          locale={locale}
          messages={pickMessages(messages, [...CHROME_NAMESPACES, ...extra])}
          timeZone="UTC"
        >
          {/* Radix primitives read the direction from context, not from <html dir>. */}
          <DirectionProvider dir={dir}>
            {/* PostHog and Featurebase load from the consent manager in Provider, after consent. */}
            {/* Features, pages and integrations this deployment can't offer (ids only), and whether it has the marketing site (without it, the menus leave its pages out). */}
            <Provider
              availability={getPublicAvailability()}
              lightOnly={lightOnly}
              sitePages={Boolean(env.SITE_ORIGIN)}
            >
              {/* The user menu's Admin link: /admin, or the console's address. */}
              <AdminHrefProvider value={adminHomeHref()}>
                {children}
              </AdminHrefProvider>
            </Provider>
          </DirectionProvider>
        </RootIntlProvider>
      </body>
    </html>
  );
}
