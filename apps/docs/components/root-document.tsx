import "@/styles/styles.css";
import { cleanFonts } from "@repo/design-system/lib/clean-fonts";
import { cn } from "@repo/design-system/lib/utils";
import { getMessages } from "next-intl/server";
import type { ReactNode } from "react";
import { Provider } from "@/app/providers";
import { ConsentEarlyScript } from "@/components/consent/consent-early-script";
import { RootIntlProvider } from "@/components/root-intl-provider";
import { SearchHighlightStyle } from "@/components/search-highlight-style";
import {
  CHROME_NAMESPACES,
  DOCS_LOCALE,
  pickMessages,
} from "@/lib/i18n/messages";

/**
 * The <html> document of the docs site: the main app's
 * (apps/app/components/root-document.tsx) without what only the main app
 * has, such as the sign-in dialog, the editor's saved state and the
 * availability context (the docs decide availability on the server).
 *
 * The docs are in the clean look of qrdx.dev's other public pages:
 * `.qx-clean` and the four faces' variables (`cleanFonts`) sit on <html>,
 * so what fumadocs and Radix portal to <body> (search, menus, the
 * assistant, the cookie banner) is inside the scope too
 * (@repo/design-system/styles/clean.css, styles/clean-docs.css).
 */
export async function RootDocument({
  children,
  messages: extra = [],
}: {
  children: ReactNode;
  /** More catalog paths for client components on every page under this root. */
  messages?: readonly string[];
}) {
  const messages = await getMessages();
  return (
    <html
      className={cn(
        cleanFonts,
        "qx-clean touch-manipulation font-sans antialiased",
      )}
      dir="ltr"
      lang={DOCS_LOCALE}
      suppressHydrationWarning
    >
      <head>
        <ConsentEarlyScript />
        <SearchHighlightStyle />
        <meta name="darkreader-lock" />
      </head>
      <body className="antialiased font-sans bg-background relative flex min-h-screen flex-col">
        <RootIntlProvider
          locale={DOCS_LOCALE}
          messages={pickMessages(messages, [...CHROME_NAMESPACES, ...extra])}
          timeZone="UTC"
        >
          {/* PostHog and Featurebase load from the consent manager in Provider, after consent. */}
          <Provider>{children}</Provider>
        </RootIntlProvider>
      </body>
    </html>
  );
}
