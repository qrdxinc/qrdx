import { getTranslations } from "next-intl/server";
import { Faq } from "@/components/clean/parts";
import { localized } from "@/lib/i18n/content-server";
import type { AIArtAllowances } from "./ai-art-studio";
import { faqItems } from "./faq-items";

/**
 * The questions on /ai/art, in the clean kit's FAQ (components/clean/
 * parts.tsx): native <details>, one open at a time, every answer in the
 * server-rendered HTML with the FAQPage JSON-LD.
 */
export async function AIArtFAQ({
  allowances,
}: {
  allowances: AIArtAllowances;
}) {
  const [t, FAQ_ITEMS] = await Promise.all([
    getTranslations("aiArt.faq"),
    localized(faqItems(allowances)),
  ]);
  return <Faq faqs={FAQ_ITEMS} sub={t("description")} title={t("title")} />;
}
