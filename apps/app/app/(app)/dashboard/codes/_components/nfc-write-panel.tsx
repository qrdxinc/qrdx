"use client";

import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/clean/skeleton";
import { CodeQr } from "./code-qr";
import { NfcWriter, useWebNfcSupport } from "./nfc-writer";

const IPHONE_STEPS = [
  "Install an NFC writer app from the App Store (search for “NFC writer”).",
  "Copy the NFC link above.",
  "In the app, add a URL record (some apps call it Link or URI) and paste the link.",
  "Choose Write, then hold the top of the iPhone against the tag until the app says it's done.",
];

/**
 * The "Write to a tag" card's body: the Web NFC writer where the browser has
 * it (Chrome on Android), otherwise a QR code that opens this page on an
 * Android phone and steps for an NFC writer app on iPhone.
 */
export function NfcWritePanel({
  nfcUrl,
  pageUrl,
}: {
  /** The code's NFC link, written to the tag */
  nfcUrl: string;
  /** This page's absolute URL, for the "open on Android" QR code */
  pageUrl: string;
}) {
  const t = useTranslations("app.dashboard.codes.nfcWritePanel");
  const { support, canLock } = useWebNfcSupport();

  if (support === "supported") {
    return <NfcWriter canLock={canLock} url={nfcUrl} />;
  }

  return (
    // While the browser is asked (just after the page loads), the view most
    // browsers get, drawn as bars.
    <Skeleton loading={support === "checking"}>
      <div className="grid gap-6 sm:grid-cols-[1fr_auto]">
        <div className="min-w-0 space-y-4">
          <div className="space-y-1">
            <p className="text-sm font-medium">
              {t("thisBrowserCantWriteTags")}
            </p>
            <p className="text-muted-foreground text-sm">
              {t("chromeOnAndroidWritesTags")}
            </p>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">{t("onIphone")}</p>
            <ol className="text-muted-foreground list-decimal space-y-1.5 ps-5 text-sm marker:tabular-nums">
              {IPHONE_STEPS.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <p className="text-muted-foreground text-xs">
              {t("writingNeedsAnIphone7")}
            </p>
          </div>
        </div>
        <figure className="mx-auto w-40 space-y-2 sm:mx-0">
          <CodeQr
            className="bg-background rounded-lg border p-2"
            style={null}
            value={pageUrl}
          />
          <figcaption className="text-muted-foreground text-center text-xs">
            {t("openThisPageOnAn")}
          </figcaption>
        </figure>
      </div>
    </Skeleton>
  );
}
