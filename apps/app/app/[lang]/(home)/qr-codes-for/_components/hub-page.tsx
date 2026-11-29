import { JsonLd } from "@repo/design-system/components/seo/json-ld";
import { cn } from "@repo/design-system/lib/utils";
import { localizeHref } from "@repo/i18n/paths";
import { getLocale, getTranslations } from "next-intl/server";
import type { AsciiVariant } from "@/components/fx/ascii-field";
import { TopicHubStrip } from "@/components/sections/page-codes/page-code-sections";
import { SectionHeader } from "@/components/sections/section-header";
import { SectionStrip } from "@/components/sections/section-strip";
import {
  CardGrid,
  type CardIcon,
  LinkCard,
} from "@/components/sections/tools/cards";
import { FaqList } from "@/components/sections/tools/faq-list";
import { ToolHero } from "@/components/sections/tools/tool-hero";
import { topicIcon } from "@/components/sections/tools/topic-icons";
import { SECTION_LEDE, SECTION_TITLE } from "@/components/sections/type-scale";
import { baseUrl } from "@/lib/metadata";
import type { SeoCollection } from "@/lib/seo-content";

/** One backdrop per group, in page order, so neighbours never share one. */
const PATTERNS: readonly AsciiVariant[] = [
  "scan",
  "topo",
  "ramp",
  "rain",
  "qr",
  "wave",
  "noise",
];

interface HubPageProps {
  /** In the page's language (lib/seo-content/localized.ts). */
  collection: SeoCollection;
  title: string;
  intro: string[];
  faqs: { question: string; answer: string }[];
  /** Cross-links shown under the groups. */
  links: {
    href: string;
    title: string;
    description: string;
    icon: CardIcon;
  }[];
}

export async function HubPage({
  collection,
  title,
  intro,
  faqs,
  links,
}: HubPageProps) {
  const [t, common, sections, locale] = await Promise.all([
    getTranslations("seoTopics"),
    getTranslations("common"),
    getTranslations("sections"),
    getLocale(),
  ]);
  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: title,
    itemListElement: collection.items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.title,
      url: new URL(
        localizeHref(collection.path(item.slug), locale),
        baseUrl,
      ).toString(),
    })),
  };

  return (
    <main className="flex flex-col divide-y divide-border min-h-screen w-full">
      <JsonLd data={itemList} />
      <ToolHero
        crumbs={[
          { name: common("home"), path: "/" },
          { name: collection.hubName, path: collection.basePath },
        ]}
        title={title}
        intro={intro}
      >
        <TopicHubStrip collection={collection} />
      </ToolHero>

      {collection.groups.map((group, index) => (
        <section
          key={group.id}
          aria-labelledby={`group-${group.id}`}
          className="flex flex-col items-center w-full"
        >
          <SectionHeader
            eyebrow={sections("guides")}
            pattern={PATTERNS[index % PATTERNS.length]}
          >
            <h2
              id={`group-${group.id}`}
              className={cn(SECTION_TITLE, "text-center")}
            >
              {group.title}
            </h2>
            <p className={cn(SECTION_LEDE, "text-center text-balance")}>
              {group.description}
            </p>
          </SectionHeader>
          <CardGrid count={group.items.length} className="mx-6 w-auto">
            {group.items.map((item) => (
              <LinkCard
                key={item.slug}
                href={collection.path(item.slug)}
                icon={topicIcon(item.slug, group.id)}
                title={item.title}
                description={item.summary}
              />
            ))}
          </CardGrid>
        </section>
      ))}

      <section aria-label={t("related")} className="flex w-full flex-col">
        <SectionStrip label={sections("related")} />
        <CardGrid count={links.length} className="mx-6">
          {links.map((link) => (
            <LinkCard
              key={link.href}
              href={link.href}
              icon={link.icon}
              title={link.title}
              description={link.description}
            />
          ))}
        </CardGrid>
      </section>

      <FaqList title={t("faqTitle", { hub: collection.hubName })} faqs={faqs} />
    </main>
  );
}
