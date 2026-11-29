import { JsonLd } from "@repo/design-system/components/seo/json-ld";
import { cn } from "@repo/design-system/lib/utils";
import { localizeHref } from "@repo/i18n/paths";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ClientContent } from "@/components/i18n/client-content";
import { ClientMessages } from "@/components/i18n/client-messages";
import { LocaleLink } from "@/components/i18n/locale-link";
import {
  CELL_PAD,
  RAIL_INSET,
  TEXT_CELL_PAD,
  TEXT_MEASURE,
} from "@/components/sections/frame";
import { SectionHeader } from "@/components/sections/section-header";
import { SectionStrip } from "@/components/sections/section-strip";
import {
  CardGrid,
  cellClass,
  cellLinkClass,
  textLinkClass,
} from "@/components/sections/tools/cards";
import { FaqList } from "@/components/sections/tools/faq-list";
import { PublicBarcodeGenerator } from "@/components/sections/tools/save-barcode";
import { SpotlightLink } from "@/components/sections/tools/spotlight-link";
import { ToolHero } from "@/components/sections/tools/tool-hero";
import {
  ITEM_TITLE,
  SECTION_LEDE,
  SECTION_TITLE,
} from "@/components/sections/type-scale";
import { BARCODE_FILES } from "@/lib/barcode/files";
import { BARCODE_FORMATS } from "@/lib/barcode/formats";
import { BARCODE_CONTENT_RULES } from "@/lib/i18n/content-rules";
import { localizeContent } from "@/lib/i18n/content-server";
import { localizedMetadata } from "@/lib/i18n/metadata";
import { requireLocale } from "@/lib/i18n/server";
import { baseUrl } from "@/lib/metadata";
import { PRODUCT_FACTS } from "@/lib/product-facts";

import { barcodeFormatPath } from "./[format]/content";
import { BARCODE_FAQS, BARCODE_TIPS, BARCODE_USES } from "./content";

const FORMAT_COUNT = PRODUCT_FACTS.barcodeFormats;

export async function generateMetadata(): Promise<Metadata> {
  const locale = await requireLocale();
  const t = await getTranslations({ locale, namespace: "barcodeGenerator" });
  return localizedMetadata({
    locale,
    path: "/barcode-generator",
    title: t("metaTitle"),
    description: t("metaDescription", { count: FORMAT_COUNT }),
    ownOgImage: true,
  });
}

const linkClass = textLinkClass;

/** What the client generator shows from lib/barcode (components/i18n/content-text.tsx). */
const GENERATOR_CONTENT = { formats: BARCODE_FORMATS, files: BARCODE_FILES };

export default async function BarcodeGeneratorPage() {
  const locale = await requireLocale();
  const [t, common, sections, { uses, faqs, tips }] = await Promise.all([
    getTranslations({ locale, namespace: "barcodeGenerator" }),
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "sections" }),
    localizeContent(
      { uses: BARCODE_USES, faqs: BARCODE_FAQS, tips: BARCODE_TIPS },
      locale,
    ),
  ]);
  const pageUrl = new URL(
    localizeHref("/barcode-generator", locale),
    baseUrl,
  ).toString();
  return (
    <main className="flex flex-col divide-y divide-border min-h-screen w-full">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: "QRdx barcode generator",
          url: pageUrl,
          applicationCategory: "UtilitiesApplication",
          operatingSystem: "Any (web browser)",
          isAccessibleForFree: true,
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
          featureList: [
            `${FORMAT_COUNT} barcode types: ${BARCODE_FORMATS.map((format) => format.label).join(", ")}`,
            "Check digits calculated and verified",
            "Scan check with an open-source decoder",
            "PNG, JPG, WebP, AVIF, BMP, SVG, PDF and EPS downloads",
            "Save barcodes to a free QRdx account to edit later",
            "Barcode image API with no key",
          ],
        }}
      />
      <ToolHero
        crumbs={[
          { name: common("home"), path: "/" },
          { name: common("tools"), path: "/tools" },
          { name: t("crumb"), path: "/barcode-generator" },
        ]}
        title={t("title")}
        intro={[t("intro1", { count: FORMAT_COUNT }), t("intro2")]}
      />

      <section aria-label={t("toolLabel")} className="flex w-full flex-col">
        {/* Try it first: the form and the barcode as two ruled cells. */}
        <SectionStrip label={sections("tool")} />
        <div className={RAIL_INSET}>
          <ClientMessages namespaces={["barcodeTool", "editor.connections"]}>
            <ClientContent
              data={GENERATOR_CONTENT}
              rules={BARCODE_CONTENT_RULES}
            >
              <PublicBarcodeGenerator />
            </ClientContent>
          </ClientMessages>
        </div>
      </section>

      <section aria-labelledby="which" className="flex w-full flex-col">
        <SectionHeader eyebrow={t("formatsEyebrow")}>
          <h2 id="which" className={SECTION_TITLE}>
            {t("whichTitle")}
          </h2>
          <p className={SECTION_LEDE}>{t("whichDescription")}</p>
        </SectionHeader>
        <CardGrid count={BARCODE_FORMATS.length} className={RAIL_INSET}>
          {BARCODE_FORMATS.map((format) => (
            <SpotlightLink
              key={format.id}
              href={barcodeFormatPath(format.id)}
              className={cn(
                cellClass,
                cellLinkClass,
                "flex min-w-0 flex-col gap-1.5",
                CELL_PAD,
              )}
            >
              <h3
                className={cn(
                  "flex items-baseline justify-between gap-2 text-sm",
                  ITEM_TITLE,
                )}
              >
                {t("formatCard", { name: format.label })}
                <span className="font-mono text-xs font-normal text-muted-foreground">
                  {format.kind === "linear" ? t("linear") : "2D"}
                </span>
              </h3>
              <p
                className={cn(
                  "text-sm leading-relaxed text-muted-foreground text-pretty",
                  TEXT_MEASURE,
                )}
              >
                {uses[format.id]}
              </p>
            </SpotlightLink>
          ))}
        </CardGrid>
      </section>

      <section aria-labelledby="print" className="flex w-full flex-col">
        <SectionHeader eyebrow={t("printingEyebrow")}>
          <h2 id="print" className={SECTION_TITLE}>
            {t("tipsTitle")}
          </h2>
          <p className={SECTION_LEDE}>
            {t.rich("tipsDescription", {
              generators: (chunks) => (
                <LocaleLink href="/qr-code-generator" className={linkClass}>
                  {chunks}
                </LocaleLink>
              ),
              scanner: (chunks) => (
                <LocaleLink href="/scan" className={linkClass}>
                  {chunks}
                </LocaleLink>
              ),
            })}
          </p>
        </SectionHeader>
        {/* The tips and the credits as ruled cells, rail to rail. */}
        <ul
          className={cn(
            RAIL_INSET,
            "grid gap-px bg-border md:grid-cols-2",
            (tips.length + 1) % 2 === 1 && "md:[&>*:last-child]:col-span-2",
          )}
        >
          {tips.map((tip) => (
            <li
              key={tip}
              className={cn(
                "bg-background text-sm leading-relaxed text-muted-foreground text-pretty",
                TEXT_CELL_PAD,
              )}
            >
              {tip}
            </li>
          ))}
          <li
            className={cn(
              "bg-background text-sm leading-relaxed text-muted-foreground text-pretty",
              TEXT_CELL_PAD,
            )}
          >
            {t.rich("credits", {
              bwip: (chunks) => (
                <a
                  className={linkClass}
                  href="https://github.com/metafloor/bwip-js"
                  rel="noopener"
                  target="_blank"
                >
                  {chunks}
                </a>
              ),
              zxing: (chunks) => (
                <a
                  className={linkClass}
                  href="https://github.com/zxing-cpp/zxing-cpp"
                  rel="noopener"
                  target="_blank"
                >
                  {chunks}
                </a>
              ),
            })}
          </li>
        </ul>
      </section>

      <FaqList title={t("faqTitle")} faqs={faqs} />
    </main>
  );
}
