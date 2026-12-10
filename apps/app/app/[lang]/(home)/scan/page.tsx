import { JsonLd } from "@repo/design-system/components/seo/json-ld";
import { localizeHref } from "@repo/i18n/paths";
import {
  Barcode,
  Calendar,
  Call,
  Card,
  DocumentText,
  Link,
  Location,
  Personalcard,
  Wifi,
} from "iconsax-reactjs";
import type { Metadata, Viewport } from "next";
import { getTranslations } from "next-intl/server";
import {
  Band,
  Faq,
  PageHero,
  Row,
  SectionHead,
} from "@/components/clean/parts";
import { ClientMessages } from "@/components/i18n/client-messages";
import { LocaleLink } from "@/components/i18n/locale-link";
import { RegisterScannerServiceWorker } from "@/components/scanner/register-sw";
import { Scanner } from "@/components/scanner/scanner";
import {
  type CardIcon,
  ruledGridClass,
} from "@/components/sections/tools/cards";
import { isFeatureAvailable } from "@/lib/feature-availability";
import { localizedMetadata } from "@/lib/i18n/metadata";
import { requireLocale } from "@/lib/i18n/server";
import { baseUrl } from "@/lib/metadata";
import { playgroundHref } from "@/lib/playground-links";
import { rootViewport, siteIcons } from "@/lib/root-metadata";
import { isWebRiskConfigured } from "@/lib/safety/web-risk";
import {
  SCANNER_APP_DARK,
  SCANNER_APP_LIGHT,
  scannerManifestPath,
  scannerScope,
} from "@/lib/scanner-app";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await requireLocale();
  const t = await getTranslations({ locale, namespace: "scan" });
  return {
    ...localizedMetadata({
      locale,
      path: "/scan",
      title: t("metaTitle"),
      description: t("metaDescription"),
      ownOgImage: true,
    }),
    // The installable scanner (lib/scanner-app.ts): its own app per
    // language, opening on this page.
    manifest: scannerManifestPath(locale),
    appleWebApp: {
      capable: true,
      title: t("app.shortName"),
      statusBarStyle: "default",
    },
    icons: { ...siteIcons, apple: "/app-icons/scanner/apple-touch-icon.png" },
  };
}

// The installed app's title bar and the phone's status bar follow the page.
export const viewport: Viewport = {
  ...rootViewport,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: SCANNER_APP_LIGHT },
    { media: "(prefers-color-scheme: dark)", color: SCANNER_APP_DARK },
  ],
};

/** Barcode formats; product names stay as they are in every language. */
const FORMATS = [
  "formatQr",
  "Micro QR",
  "rMQR",
  "Data Matrix",
  "Aztec",
  "PDF417",
  "formatEan",
  "formatUpc",
  "formatDatabar",
  "Code 128",
  "Code 39",
  "Code 93",
  "Codabar",
  "ITF-14",
  "formatMaxi",
] as const;

const CONTENT_TYPES: {
  key:
    | "links"
    | "wifi"
    | "contacts"
    | "events"
    | "locations"
    | "phone"
    | "payments"
    | "products"
    | "text";
  icon: CardIcon;
}[] = [
  { key: "links", icon: Link },
  { key: "wifi", icon: Wifi },
  { key: "contacts", icon: Personalcard },
  { key: "events", icon: Calendar },
  { key: "locations", icon: Location },
  { key: "phone", icon: Call },
  { key: "payments", icon: Card },
  { key: "products", icon: Barcode },
  { key: "text", icon: DocumentText },
];

const FAQS = [
  "how",
  "safe",
  "verified",
  "private",
  "wifi",
  "batch",
  "offline",
  "browsers",
  "install",
  "share",
] as const;

/** The client components' catalog parts (components/scanner). */
const SCANNER_MESSAGES = ["scanner"];

export default async function ScanPage() {
  const locale = await requireLocale();
  const [t, common] = await Promise.all([
    getTranslations({ locale, namespace: "scan" }),
    getTranslations({ locale, namespace: "common" }),
  ]);
  const webRisk = isWebRiskConfigured() ? "yes" : "no";
  const domains = isFeatureAvailable("customDomains") ? "yes" : "no";
  const pageUrl = new URL(localizeHref("/scan", locale), baseUrl).toString();
  const formats = FORMATS.map((format) =>
    format.startsWith("format") ? t(format as "formatQr") : format,
  ).join(", ");
  const faqs = FAQS.map((key) => ({
    question: t(`faq.${key}Question`),
    answer:
      key === "safe" || key === "private"
        ? t(`faq.${key}Answer`, { webRisk })
        : key === "verified"
          ? t("faq.verifiedAnswer", { domains })
          : t(`faq.${key}Answer`),
  }));
  return (
    <main className="flex w-full flex-col" data-scanner-app="">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: "QRdx QR code scanner",
          url: pageUrl,
          applicationCategory: "UtilitiesApplication",
          operatingSystem: "Any (web browser)",
          browserRequirements: "Requires a camera for live scanning",
          isAccessibleForFree: true,
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
          featureList: [
            "Scan QR codes and barcodes with the camera",
            "Scan codes in uploaded, dropped or pasted images",
            "Safe-link preview with redirect chain",
            "Batch scanning with CSV export",
            "On-device scan history",
          ],
        }}
      />
      <PageHero
        crumbs={[
          { name: common("home"), path: "/" },
          { name: common("tools"), path: "/tools" },
          { name: t("crumb"), path: "/scan" },
        ]}
        eyebrow={t("crumb")}
        title={t("title")}
        lede={t("intro1")}
        more={t("intro2", { webRisk })}
      />

      {/* The scanner itself, on the stage. Installed as an app, it's all
          the window shows (styles/styles.css, display-mode: standalone). */}
      <section
        aria-label={t("toolLabel")}
        className="hc-row"
        data-scanner-tool=""
      >
        <div className="hc-in hc-stage qx-stage">
          <ClientMessages namespaces={SCANNER_MESSAGES}>
            <Scanner />
          </ClientMessages>
          <RegisterScannerServiceWorker scope={scannerScope(locale)} />
        </div>
      </section>
      <Band />

      <section aria-labelledby="reads">
        <SectionHead
          id="reads"
          eyebrow={t("formatsEyebrow")}
          title={t("readsTitle")}
          sub={t("readsDescription", { formats })}
        />
        {/* One ruled grid of content types. */}
        <Row>
          <ul className={ruledGridClass(CONTENT_TYPES.length)}>
            {CONTENT_TYPES.map((type) => (
              <li key={type.key} className="qx-tool">
                <type.icon aria-hidden className="hc-ix" />
                <h3 className="mt-2">{t(`types.${type.key}.name`)}</h3>
                <p>{t(`types.${type.key}.detail`)}</p>
              </li>
            ))}
          </ul>
        </Row>
      </section>
      <Band />

      <section aria-labelledby="safety">
        <SectionHead
          id="safety"
          eyebrow={t("safetyEyebrow")}
          title={t("safetyTitle")}
          sub={t.rich("safetyDescription", {
            generators: (chunks) => (
              <LocaleLink href="/qr-code-generator">{chunks}</LocaleLink>
            ),
            editor: (chunks) => (
              <LocaleLink href={playgroundHref()}>{chunks}</LocaleLink>
            ),
            checker: (chunks) => (
              <LocaleLink href="/tools/scan-checker">{chunks}</LocaleLink>
            ),
          })}
        />
        <Row>
          <ol className="qx-steps">
            {[
              t("safety1"),
              t("safety2"),
              t("safety3", { webRisk }),
              t("safety4"),
            ].map((step, index) => (
              <li key={step}>
                <span aria-hidden>{String(index + 1).padStart(2, "0")}</span>
                <p>{step}</p>
              </li>
            ))}
            <li>
              <span aria-hidden>05</span>
              <p>
                {t.rich("safety5", {
                  report: (chunks) => (
                    <LocaleLink href="/report-abuse">{chunks}</LocaleLink>
                  ),
                })}
              </p>
            </li>
          </ol>
        </Row>
      </section>
      <Band />

      <Faq title={t("faqTitle")} faqs={faqs} />
    </main>
  );
}
