import { QrdxLogo } from "@repo/design-system/components/brand/qrdx-logo";
import { cleanFonts } from "@repo/design-system/lib/clean-fonts";
import { cn } from "@repo/design-system/lib/utils";
import { LOCALE_INFO, type Locale } from "@repo/i18n/config";
import { localizePath } from "@repo/i18n/paths";
import type { ReactNode } from "react";
import { baseUrl } from "@/lib/metadata";
import { SCAN_PAGE_CSS } from "@/lib/redirect/scan-page";

/**
 * QRdx's short note to someone who scanned a code and can't see its page
 * (not found, not ready yet), in their language, like the /q status pages,
 * instead of the site's 404 or the page itself. It looks like them too
 * (lib/redirect/scan-page.ts): light whatever the visitor's theme, since a
 * customer's page can't force the document light, with the logo row, the
 * words and the way to make a code.
 */
export function ScanNotice({
  locale,
  title,
  message,
  aside,
  makeYourOwn,
}: {
  locale: Locale;
  title: string;
  message: string;
  /** A smaller line under the message */
  aside?: ReactNode;
  /** The "Make your own" link's label */
  makeYourOwn: string;
}) {
  const home = new URL("/", baseUrl).href;
  return (
    <div
      className={cn(cleanFonts, "qs")}
      dir={LOCALE_INFO[locale].dir}
      lang={locale}
    >
      <style>{SCAN_PAGE_CSS}</style>
      <header className="qs-row qs-top">
        <div className="qs-in">
          <a className="qs-brand" href={home}>
            <QrdxLogo className="fill-current" />
            QRdx
          </a>
        </div>
      </header>
      <main className="qs-row qs-main">
        <div className="qs-in">
          <div className="qs-box">
            <h1>{title}</h1>
            <p>{message}</p>
            {aside && <p className="qs-aside">{aside}</p>}
            <div className="qs-acts">
              <a
                className="qs-b"
                href={new URL(localizePath("/", locale), baseUrl).href}
              >
                {makeYourOwn}
              </a>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
