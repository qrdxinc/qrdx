import { cn } from "@repo/design-system/lib/utils";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ClientMessages } from "@/components/i18n/client-messages";
import { LocaleLink } from "@/components/i18n/locale-link";
import { BrowserFrame } from "@/components/mockups/browser-frame";
import { LoopVideo } from "@/components/mockups/loop-video";
import { loopVideos } from "@/components/mockups/visuals";
import { CELL_PAD } from "@/components/sections/frame";
import { SectionHeader } from "@/components/sections/section-header";
import { SectionStrip } from "@/components/sections/section-strip";
import { ruledGridClass } from "@/components/sections/tools/cards";
import { FaqList } from "@/components/sections/tools/faq-list";
import { SectionOrnament } from "@/components/sections/tools/ornament";
import { ToolHero } from "@/components/sections/tools/tool-hero";
import { SECTION_LEDE, SECTION_TITLE } from "@/components/sections/type-scale";
import { localizedMetadata } from "@/lib/i18n/metadata";
import { requireLocale } from "@/lib/i18n/server";
import { playgroundHref } from "@/lib/playground-links";
import { PageScanChecker } from "./page-scan-checker";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await requireLocale();
  const t = await getTranslations({ locale, namespace: "tools.scanChecker" });
  return localizedMetadata({
    locale,
    path: "/tools/scan-checker",
    title: t("metaTitle"),
    description: t("metaDescription"),
    ownOgImage: true,
  });
}

const FAQS = ["upload", "score", "low", "size", "fix"] as const;
const TESTS = ["test1", "test2", "test3", "test4", "test5"] as const;

const LINK =
  "font-medium text-foreground underline decoration-foreground/30 underline-offset-4 transition-colors hover:decoration-foreground";

export default async function ScanCheckerPage() {
  const locale = await requireLocale();
  const [t, common, sections] = await Promise.all([
    getTranslations({ locale, namespace: "tools.scanChecker" }),
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "sections" }),
  ]);
  return (
    <main className="flex flex-col divide-y divide-border min-h-screen w-full">
      <ToolHero
        pattern="scan"
        crumbs={[
          { name: common("home"), path: "/" },
          { name: common("tools"), path: "/tools" },
          { name: t("crumb"), path: "/tools/scan-checker" },
        ]}
        title={t("title")}
        intro={[t("intro1"), t("intro2")]}
      />

      <section aria-label={t("toolLabel")} className="flex w-full flex-col">
        <SectionStrip label={sections("tool")} />
        <div className="p-10">
          <ClientMessages
            namespaces={[
              "scanChecker",
              "tools.scanChecker.restyle",
              "editor.scanScore",
            ]}
          >
            <PageScanChecker />
          </ClientMessages>
        </div>
      </section>

      <section aria-labelledby="tests" className="flex w-full flex-col">
        <SectionHeader
          eyebrow={sections("howItWorks")}
          backdrop={<SectionOrnament name="scan-score" placement="heading" />}
        >
          <h2 id="tests" className={SECTION_TITLE}>
            {t("testsTitle")}
          </h2>
          <p className={SECTION_LEDE}>{t("testsLede")}</p>
        </SectionHeader>
        {/* The five tests as one ruled grid, rail to rail. */}
        <ol className={cn("mx-6", ruledGridClass(TESTS.length))}>
          {TESTS.map((key, index) => (
            <li
              key={key}
              className={cn("flex flex-col gap-2 bg-background", CELL_PAD)}
            >
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {String(index + 1).padStart(2, "0")}
              </span>
              <p className="text-sm text-muted-foreground leading-relaxed text-pretty">
                {t(key)}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="design" className="flex w-full flex-col">
        <SectionHeader eyebrow={sections("tips")}>
          <h2 id="design" className={SECTION_TITLE}>
            {t("designTitle")}
          </h2>
          <p className="text-muted-foreground leading-relaxed text-pretty">
            {t.rich("design", {
              editor: (chunks) => (
                <LocaleLink href={playgroundHref()} className={LINK}>
                  {chunks}
                </LocaleLink>
              ),
              size: (chunks) => (
                <LocaleLink href="/tools/print-size" className={LINK}>
                  {chunks}
                </LocaleLink>
              ),
            })}
          </p>
        </SectionHeader>
        <div className="p-10">
          <BrowserFrame
            url="qrdx.dev/tools/scan-checker"
            className="mx-auto w-full max-w-4xl"
          >
            <LoopVideo {...loopVideos.scanChecker} />
          </BrowserFrame>
        </div>
      </section>

      <FaqList
        title={t("faqTitle")}
        faqs={FAQS.map((key) => ({
          question: t(`faq.${key}Question`),
          answer: t(`faq.${key}Answer`),
        }))}
      />
    </main>
  );
}
