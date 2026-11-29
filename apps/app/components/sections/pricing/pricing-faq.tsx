import { HairlineFigure } from "@repo/design-system/components/hairline/hairline";
import { faqSchema, JsonLd } from "@repo/design-system/components/seo/json-ld";
import { cn } from "@repo/design-system/lib/utils";
import { ArrowDown2 } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { RAIL_INSET, TEXT_CELL_PAD } from "@/components/sections/frame";
import { SectionHeader } from "@/components/sections/section-header";
import { SECTION_LEDE, SECTION_TITLE } from "@/components/sections/type-scale";
import { siteConfig } from "@/config/site";

interface PricingFaqProps {
  faqs: { question: string; answer: string }[];
}

/**
 * The pricing questions: the strip and the left-aligned heading block, then
 * two ruled cells rail to rail: the figure and the support line on the
 * left, the questions as rows divided by hairlines on the right. Native
 * <details> keeps every answer in the server HTML.
 */
export function PricingFaq({ faqs }: PricingFaqProps) {
  const t = useTranslations("pricing.faq");
  const sections = useTranslations("sections");
  return (
    <section
      aria-labelledby="pricing-faq"
      className="flex w-full flex-col"
      id="faq"
    >
      <JsonLd data={faqSchema(faqs)} />
      <SectionHeader eyebrow={sections("faq")} align="start">
        <h2 className={SECTION_TITLE} id="pricing-faq">
          {t("title")}
        </h2>
        <p className={SECTION_LEDE}>{t("description")}</p>
      </SectionHeader>

      <div
        className={cn(
          RAIL_INSET,
          "grid gap-px bg-border md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]",
        )}
      >
        <div
          className={cn(
            "hidden flex-col gap-4 bg-background md:flex",
            TEXT_CELL_PAD,
          )}
        >
          <HairlineFigure figure="Question" className="aspect-[5/4] w-full" />
          <p className="text-sm text-muted-foreground text-pretty leading-relaxed">
            {t.rich("somethingElse", {
              email: siteConfig.links.email,
              link: (chunks) => (
                <a
                  className="font-medium text-foreground underline decoration-foreground/30 underline-offset-4 transition-colors hover:decoration-foreground"
                  href={`mailto:${siteConfig.links.email}`}
                >
                  {chunks}
                </a>
              ),
            })}
          </p>
        </div>
        <div className="flex w-full flex-col divide-y bg-background [interpolate-size:allow-keywords]">
          {faqs.map((faq) => (
            <details
              className="group px-6 md:px-8 [&::details-content]:h-0 [&::details-content]:overflow-hidden [&::details-content]:transition-[height,content-visibility] [&::details-content]:duration-200 [&::details-content]:ease-out [&::details-content]:[transition-behavior:allow-discrete] open:[&::details-content]:h-auto motion-reduce:[&::details-content]:transition-none"
              key={faq.question}
              name="pricing-faq"
            >
              <summary className="focus-visible:border-ring focus-visible:ring-ring/50 text-foreground/85 group-open:text-foreground flex cursor-pointer list-none items-start justify-between gap-4 rounded-md py-4 text-left text-base font-medium transition-all outline-none focus-visible:ring-[3px] [&::-webkit-details-marker]:hidden">
                {faq.question}
                <ArrowDown2
                  aria-hidden
                  className="text-muted-foreground pointer-events-none size-4 shrink-0 translate-y-0.5 transition-transform duration-200 group-open:rotate-180"
                />
              </summary>
              <div className="pb-4 text-sm text-muted-foreground">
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
