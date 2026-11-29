import { cn } from "@repo/design-system/lib/utils";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ClientMessages } from "@/components/i18n/client-messages";
import { LocaleLink } from "@/components/i18n/locale-link";
import { MockupImage } from "@/components/mockups/mockup-image";
import { useCaseImages } from "@/components/mockups/visuals";
import { CELL_PAD } from "@/components/sections/frame";
import { PrintSizePlacements } from "@/components/sections/page-codes/page-code-sections";
import { SectionHeader } from "@/components/sections/section-header";
import { SectionStrip } from "@/components/sections/section-strip";
import { FaqList } from "@/components/sections/tools/faq-list";
import { SectionOrnament } from "@/components/sections/tools/ornament";
import { PrintSizeCalculator } from "@/components/sections/tools/print-size-calculator";
import { ToolHero } from "@/components/sections/tools/tool-hero";
import { SECTION_LEDE, SECTION_TITLE } from "@/components/sections/type-scale";
import { NEW_DESIGN_MARGIN } from "@/config/qr";
import { localizedMetadata } from "@/lib/i18n/metadata";
import { requireLocale } from "@/lib/i18n/server";
import { playgroundHref } from "@/lib/playground-links";
import {
  DISTANCE_TO_SIZE_RATIO,
  MIN_MODULE_MM,
  QUIET_ZONE_MODULES,
  REFERENCE_MODULES,
} from "@/lib/print-size";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await requireLocale();
  const t = await getTranslations({ locale, namespace: "tools.printSize" });
  return localizedMetadata({
    locale,
    path: "/tools/print-size",
    title: t("metaTitle"),
    description: t("metaDescription"),
    ownOgImage: true,
  });
}

const LINK =
  "font-medium text-foreground underline decoration-foreground/30 underline-offset-4 transition-colors hover:decoration-foreground";

export default async function PrintSizePage() {
  const locale = await requireLocale();
  const [t, common, sections] = await Promise.all([
    getTranslations({ locale, namespace: "tools.printSize" }),
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "sections" }),
  ]);
  const faqs = [
    {
      question: t("faq.minimumQuestion"),
      answer: t("faq.minimumAnswer", { minimum: MIN_MODULE_MM }),
    },
    { question: t("faq.ruleQuestion"), answer: t("faq.ruleAnswer") },
    { question: t("faq.logoQuestion"), answer: t("faq.logoAnswer") },
    {
      question: t("faq.quietQuestion"),
      // quietAnswer (no {start}) stays for the site's copy of this page,
      // which calls it with `quiet` only until its next core pin bump.
      answer: t("faq.quietAnswerNewDesigns", {
        quiet: QUIET_ZONE_MODULES,
        start: NEW_DESIGN_MARGIN,
      }),
    },
    {
      question: t("faq.resolutionQuestion"),
      answer: t("faq.resolutionAnswer"),
    },
  ];
  const steps = [
    t("how1"),
    t("how2", {
      ratio: DISTANCE_TO_SIZE_RATIO,
      reference: REFERENCE_MODULES,
      divisor: DISTANCE_TO_SIZE_RATIO * REFERENCE_MODULES,
      minimum: MIN_MODULE_MM,
    }),
    t("how3", { quiet: QUIET_ZONE_MODULES }),
  ];
  return (
    <main className="flex flex-col divide-y divide-border min-h-screen w-full">
      <ToolHero
        pattern="scan"
        crumbs={[
          { name: common("home"), path: "/" },
          { name: common("tools"), path: "/tools" },
          { name: t("crumb"), path: "/tools/print-size" },
        ]}
        title={t("title")}
        intro={[t("intro1"), t("intro2")]}
      />

      <section aria-label={t("toolLabel")} className="flex w-full flex-col">
        <SectionStrip label={sections("tool")} />
        <div className="p-10">
          <ClientMessages namespaces={["tools.printSize.calculator"]}>
            <PrintSizeCalculator />
          </ClientMessages>
        </div>
      </section>

      <section aria-labelledby="how" className="flex w-full flex-col">
        <SectionHeader
          eyebrow={sections("howItWorks")}
          backdrop={<SectionOrnament name="print-size" placement="heading" />}
        >
          <h2 id="how" className={SECTION_TITLE}>
            {t("howTitle")}
          </h2>
          <p className={SECTION_LEDE}>{t("howLede")}</p>
        </SectionHeader>
        {/* The three steps as one ruled row, rail to rail. */}
        <ol className="mx-6 grid gap-px bg-border md:grid-cols-3">
          {steps.map((step, index) => (
            <li
              key={step}
              className={cn("flex flex-col gap-2 bg-background", CELL_PAD)}
            >
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {String(index + 1).padStart(2, "0")}
              </span>
              <p className="text-sm text-muted-foreground leading-relaxed text-pretty">
                {step}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="tips" className="flex w-full flex-col">
        <SectionHeader eyebrow={sections("tips")}>
          <h2 id="tips" className={SECTION_TITLE}>
            {t("tipsTitle")}
          </h2>
        </SectionHeader>
        {/* The tips beside a code where it is read from afar: two ruled cells. */}
        <div className="mx-6 grid gap-px bg-border md:grid-cols-2">
          <ul className="flex list-disc flex-col gap-3 bg-background p-6 pl-10 text-muted-foreground leading-relaxed md:p-10 md:pl-14">
            <li>{t("tip1")}</li>
            <li>{t("tip2")}</li>
            <li>{t("tip3")}</li>
            <li>
              {t.rich("tip4", {
                generators: (chunks) => (
                  <LocaleLink href="/qr-code-generator" className={LINK}>
                    {chunks}
                  </LocaleLink>
                ),
                editor: (chunks) => (
                  <LocaleLink href={playgroundHref()} className={LINK}>
                    {chunks}
                  </LocaleLink>
                ),
              })}
            </li>
          </ul>
          <div className={cn("bg-background", CELL_PAD)}>
            <MockupImage
              {...useCaseImages.busStopPoster}
              sizes="(min-width: 1280px) 600px, (min-width: 768px) 50vw, 100vw"
            />
          </div>
        </div>
      </section>

      <PrintSizePlacements />

      <FaqList title={t("faqTitle")} faqs={faqs} />
    </main>
  );
}
