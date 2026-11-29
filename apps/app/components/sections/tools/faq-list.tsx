import { faqSchema, JsonLd } from "@repo/design-system/components/seo/json-ld";
import { ArrowDown2 } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import type { AsciiVariant } from "@/components/fx/ascii-field";
import { SectionHeader } from "@/components/sections/section-header";
import { SECTION_TITLE } from "@/components/sections/type-scale";

interface FaqListProps {
  title: string;
  faqs: { question: string; answer: string }[];
  /**
   * A texture behind the heading. None by default: a heading block is plain
   * (section-header.tsx). Kept for the pages that still pass one.
   */
  pattern?: AsciiVariant;
}

/**
 * The questions of a marketing page: a strip, the heading left-aligned like
 * every section's, then rows divided by hairlines in a band under it. Native
 * <details> (one open at a time, by `name`) keeps every answer in the
 * server-rendered HTML.
 */
export function FaqList({ title, faqs, pattern }: FaqListProps) {
  const t = useTranslations("common");
  return (
    <section id="faq" className="flex w-full flex-col">
      <JsonLd data={faqSchema(faqs)} />
      <SectionHeader eyebrow={t("faq")} pattern={pattern}>
        <h2 className={SECTION_TITLE}>{title}</h2>
      </SectionHeader>
      <div className="w-full max-w-3xl p-10">
        <div className="w-full [interpolate-size:allow-keywords]">
          {faqs.map((faq) => (
            <details
              className="group border-b [&::details-content]:h-0 [&::details-content]:overflow-hidden [&::details-content]:transition-[height,content-visibility] [&::details-content]:duration-200 [&::details-content]:ease-out [&::details-content]:[transition-behavior:allow-discrete] open:[&::details-content]:h-auto motion-reduce:[&::details-content]:transition-none"
              key={faq.question}
              name="page-faq"
            >
              <summary className="focus-visible:border-ring focus-visible:ring-ring/50 text-foreground/85 group-open:text-foreground flex cursor-pointer list-none items-start justify-between gap-4 rounded-md py-5 text-left text-base font-medium transition-all outline-none focus-visible:ring-[3px] [&::-webkit-details-marker]:hidden">
                {faq.question}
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
