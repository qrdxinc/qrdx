import { cn } from "@repo/design-system/lib/utils";
import { ArrowDown2 } from "iconsax-reactjs";
import { getTranslations } from "next-intl/server";
import { SectionHeader } from "@/components/sections/section-header";
import { SECTION_LEDE, SECTION_TITLE } from "@/components/sections/type-scale";
import { localized } from "@/lib/i18n/content-server";
import type { AIArtAllowances } from "./ai-art-studio";
import { faqItems } from "./faq-items";

/**
 * Native <details> (one open at a time, by `name`) keeps every answer in the
 * server-rendered HTML; a closed Radix accordion panel has no content, so
 * crawlers saw the questions without their answers. The rows are the home
 * page's (components/sections/faq-section.tsx): hairlines, no cards, with
 * the 0.2s open and close where the browser can animate ::details-content.
 */
export async function AIArtFAQ({
  allowances,
}: {
  allowances: AIArtAllowances;
}) {
  const [t, sections, FAQ_ITEMS] = await Promise.all([
    getTranslations("aiArt.faq"),
    getTranslations("sections"),
    localized(faqItems(allowances)),
  ]);
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ_ITEMS.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };

  return (
    <section id="faq" className="relative flex w-full flex-col items-center">
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: schema markup requires raw JSON
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
      <SectionHeader eyebrow={sections("faq")} pattern="halo">
        <h2 className={cn(SECTION_TITLE, "text-center")}>{t("title")}</h2>
        <p className={cn(SECTION_LEDE, "text-center text-balance")}>
          {t("description")}
        </p>
      </SectionHeader>

      <div className="mx-auto w-full max-w-3xl px-10 py-12 md:py-16">
        <div className="w-full border-t [interpolate-size:allow-keywords]">
          {FAQ_ITEMS.map((faq) => (
            <details
              className="group border-b [&::details-content]:h-0 [&::details-content]:overflow-hidden [&::details-content]:transition-[height,content-visibility] [&::details-content]:duration-200 [&::details-content]:ease-out [&::details-content]:[transition-behavior:allow-discrete] open:[&::details-content]:h-auto motion-reduce:[&::details-content]:transition-none"
              key={faq.question}
              name="ai-art-faq"
            >
              <summary className="focus-visible:border-ring focus-visible:ring-ring/50 text-foreground/85 group-open:text-foreground flex cursor-pointer list-none items-start justify-between gap-4 rounded-md py-5 text-left text-base font-medium transition-all outline-none focus-visible:ring-[3px] [&::-webkit-details-marker]:hidden">
                {/* A span, not a heading: screen readers expose <summary> as
                    a button. */}
                <span className="text-balance">{faq.question}</span>
                <ArrowDown2
                  aria-hidden
                  className="text-muted-foreground pointer-events-none size-4 shrink-0 translate-y-0.5 transition-transform duration-200 group-open:rotate-180"
                />
              </summary>
              <div className="pb-5 text-sm text-muted-foreground">
                <p className="max-w-prose leading-relaxed text-pretty">
                  {faq.answer}
                </p>
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
