import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import {
  ArrowRight,
  Book1,
  DocumentText,
  QuoteDown,
  Routing2,
  Ruler,
} from "iconsax-reactjs";
import { getLocale, getTranslations } from "next-intl/server";
import { SignInLink } from "@/components/auth/sign-in-link";
import { LocaleLink } from "@/components/i18n/locale-link";
import { MockupImage } from "@/components/mockups/mockup-image";
import { useCaseImages } from "@/components/mockups/visuals";
import { codePlaygroundHref } from "@/components/sections/page-codes/code-tiles";
import {
  TopicCodeStrip,
  topicCodes,
} from "@/components/sections/page-codes/page-code-sections";
import { SectionHeader } from "@/components/sections/section-header";
import { SectionStrip } from "@/components/sections/section-strip";
import {
  CardGrid,
  type CardIcon,
  cellClass,
  cellLinkClass,
  IconTile,
  LinkCard,
  SectionLink,
  textLinkClass,
} from "@/components/sections/tools/cards";
import { FaqList } from "@/components/sections/tools/faq-list";
import { SpotlightLink } from "@/components/sections/tools/spotlight-link";
import { ToolHero } from "@/components/sections/tools/tool-hero";
import {
  PAGE_TYPE_ICONS,
  QR_TYPE_ICONS,
  topicIcon,
} from "@/components/sections/tools/topic-icons";
import {
  ITEM_TITLE,
  SECTION_LEDE,
  SECTION_TITLE,
} from "@/components/sections/type-scale";
import { isPathAvailable } from "@/lib/feature-availability";
import { QR_TYPE_RULES } from "@/lib/i18n/content-rules";
import { localizeContent } from "@/lib/i18n/content-server";
import { gallerySectionPath } from "@/lib/landing/demo-paths";
import { playgroundHref } from "@/lib/playground-links";
import { getQrType, type QrTypeContent } from "@/lib/qr-types-content";
import { HOSTED_QR_TYPES, hostedTypePath } from "@/lib/qr-types-content-hosted";
import type {
  PageTypeId,
  Recommendation,
  SeoCollection,
  SeoTopic,
} from "@/lib/seo-content";
import { localizedPageTypes } from "@/lib/seo-content/localized";
import type { SeoPageType } from "@/lib/seo-content/page-types";
import { SAMPLE_SHORT_LINK, sizingRows } from "@/lib/seo-content/sizing";
import { dashboardEntry } from "@/lib/workspace-paths";

/**
 * The page that sells each hosted page type on its own, where there is one:
 * the PDF and business card generators, and the menus placement for menu
 * pages. A recommendation of that type links there.
 */
const PAGE_GENERATORS: Partial<Record<PageTypeId, string>> = {
  ...Object.fromEntries(
    HOSTED_QR_TYPES.map((type) => [type.page, hostedTypePath(type.slug)]),
  ),
  menu: "/qr-codes-on/menus",
};

interface TopicPageProps {
  /** As this deployment renders it, in the page's language (lib/seo-content/localized.ts). */
  topic: SeoTopic;
  collection: SeoCollection;
  /** The other collection, for cross-links (industries ↔ placements). */
  other: SeoCollection;
}

type Translate = Awaited<ReturnType<typeof getTranslations<"seoTopics.topic">>>;

interface Lookups {
  t: Translate;
  qrType: (type: string) => QrTypeContent | undefined;
  pageTypes: Record<PageTypeId, SeoPageType>;
  /** This topic's path, so a recommendation never links to its own page */
  path: string;
  startPage?: SeoTopic["startPage"];
}

interface RecommendationView {
  badge: string;
  title: string;
  description?: string;
  why: string;
  href: string;
  linkText: string;
  icon: CardIcon;
}

function viewRecommendation(
  item: Recommendation,
  { t, qrType, pageTypes, path, startPage }: Lookups,
): RecommendationView | null {
  switch (item.kind) {
    case "static": {
      const type = qrType(item.type);
      if (!type) return null;
      return {
        badge: t("badgeStatic"),
        title: t("staticTitle", { name: type.name }),
        why: item.why,
        // The type's generator page: a working generator that also hands off
        // to the playground, and the internal link its search ranking needs.
        href: `/qr-code-generator/${type.type}`,
        linkText: t("staticLink", { name: type.name }),
        icon: QR_TYPE_ICONS[type.type],
      };
    }
    case "dynamic":
      return {
        badge: t("badgeDynamic"),
        title: item.label,
        why: item.why,
        href: "/dashboard",
        linkText: t("dynamicLink"),
        icon: Routing2,
      };
    case "page": {
      const page = pageTypes[item.page];
      const generator = PAGE_GENERATORS[item.page];
      const view = {
        badge: t("badgePage"),
        title: page.name,
        description: page.description,
        why: item.why,
        icon: PAGE_TYPE_ICONS[item.page],
      };
      // The topic that starts this page type: straight to the page builder.
      if (startPage?.page === item.page) {
        return {
          ...view,
          href: dashboardEntry("pages", { new: item.page }),
          linkText: startPage.label,
        };
      }
      if (generator && generator !== path && isPathAvailable(generator)) {
        return { ...view, href: generator, linkText: t("pageGeneratorLink") };
      }
      return {
        ...view,
        href: gallerySectionPath(item.page),
        linkText: t("pageLink"),
      };
    }
  }
}

export async function TopicPage({ topic, collection, other }: TopicPageProps) {
  const locale = await getLocale();
  const staticTypes = topic.recommended.flatMap((item) =>
    item.kind === "static" ? [getQrType(item.type)].filter(Boolean) : [],
  ) as QrTypeContent[];
  const [t, common, sections, types, pageTypes] = await Promise.all([
    getTranslations({ locale, namespace: "seoTopics.topic" }),
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "sections" }),
    localizeContent(staticTypes, locale, QR_TYPE_RULES),
    localizedPageTypes(locale),
  ]);
  const byType = new Map(types.map((type) => [type.type as string, type]));
  const path = collection.path(topic.slug);
  const lookups: Lookups = {
    t,
    qrType: (type) => byType.get(type),
    pageTypes,
    path,
    startPage: topic.startPage,
  };
  const guides = (topic.guides ?? []).filter((guide) =>
    isPathAvailable(guide.href),
  );
  const recommendations = topic.recommended
    .map((item) => viewRecommendation(item, lookups))
    .filter((item) => item !== null);
  const rows = sizingRows(topic.distances);
  const image = topic.image ? useCaseImages[topic.image] : undefined;
  const related = topic.related
    .map((slug) => other.get(slug))
    .filter((item) => item !== undefined);
  const group = collection.groupOf(topic.slug);
  const siblings = (group?.items ?? []).filter(
    (item) => item.slug !== topic.slug,
  );
  // The hero's call to action starts from the page's first sample: its type
  // and design, with QRdx's generic sample content.
  const firstCode = topicCodes(topic, collection)?.[0];

  return (
    <main className="flex flex-col divide-y divide-border min-h-screen w-full">
      <ToolHero
        crumbs={[
          { name: common("home"), path: "/" },
          { name: collection.hubName, path: collection.basePath },
          { name: topic.name, path },
        ]}
        title={topic.title}
        intro={topic.intro}
      >
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {topic.startPage ? (
            <>
              <Button asChild>
                <SignInLink
                  href={dashboardEntry("pages", { new: topic.startPage.page })}
                  reason="hosted_page"
                  rel="nofollow"
                >
                  {topic.startPage.label}
                  <ArrowRight className="size-4" />
                </SignInLink>
              </Button>
              <Button variant="outline" asChild>
                <LocaleLink href={gallerySectionPath(topic.startPage.page)}>
                  {t("pageLink")}
                </LocaleLink>
              </Button>
            </>
          ) : (
            <>
              <Button asChild>
                <LocaleLink
                  href={
                    firstCode ? codePlaygroundHref(firstCode) : playgroundHref()
                  }
                >
                  {common("designFree")}
                  <ArrowRight className="size-4" />
                </LocaleLink>
              </Button>
              <Button variant="outline" asChild>
                <SignInLink href="/dashboard" reason="make_dynamic">
                  {common("createDynamic")}
                </SignInLink>
              </Button>
            </>
          )}
        </div>
        <TopicCodeStrip topic={topic} collection={collection} />
      </ToolHero>

      <section aria-labelledby="ideas" className="flex flex-col w-full">
        <SectionHeader eyebrow={sections("ideas")} pattern="scan">
          <h2 id="ideas" className={cn(SECTION_TITLE, "text-center")}>
            {collection.ideasHeading(topic)}
          </h2>
        </SectionHeader>
        <CardGrid count={topic.useCases.length} className="mx-6">
          {topic.useCases.map((useCase, index) => (
            <div
              key={useCase.title}
              className={cn(cellClass, "flex min-w-0 flex-col gap-2 p-5")}
            >
              <span className="font-mono text-xs text-muted-foreground">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className={ITEM_TITLE}>{useCase.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed text-pretty">
                {useCase.description}
              </p>
            </div>
          ))}
        </CardGrid>
      </section>

      <section aria-labelledby="types" className="flex flex-col w-full">
        <SectionHeader eyebrow={sections("types")} pattern="topo">
          <h2 id="types" className={cn(SECTION_TITLE, "text-center")}>
            {t("typesTitle")}
          </h2>
          <p className={cn(SECTION_LEDE, "text-center text-balance")}>
            {t("typesDescription")}
          </p>
        </SectionHeader>
        <CardGrid count={recommendations.length} max={2} className="mx-6">
          {recommendations.map((item) => (
            <SpotlightLink
              key={item.title}
              href={item.href}
              requireSignIn={item.href.startsWith("/dashboard")}
              signInReason={
                item.href.includes("pages") ? "hosted_page" : "make_dynamic"
              }
              className={cn(
                cellClass,
                cellLinkClass,
                "flex h-full min-w-0 flex-col gap-3 p-5",
              )}
            >
              <div className="flex items-start gap-3.5">
                <IconTile icon={item.icon} />
                <div className="flex min-w-0 flex-col gap-1.5">
                  <span className="w-fit font-mono text-xs text-muted-foreground">
                    {item.badge}
                  </span>
                  <h3 className={ITEM_TITLE}>{item.title}</h3>
                </div>
              </div>
              {item.description && (
                <p className="text-sm text-foreground/80 leading-relaxed text-pretty">
                  {item.description}
                </p>
              )}
              <p className="text-sm text-muted-foreground leading-relaxed text-pretty">
                {item.why}
              </p>
              <span className="mt-auto inline-flex items-center gap-1 pt-1 text-sm font-medium text-foreground">
                {item.linkText}
                <ArrowRight
                  aria-hidden
                  className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                />
              </span>
            </SpotlightLink>
          ))}
        </CardGrid>
      </section>

      <section aria-labelledby="sizing" className="flex w-full flex-col">
        <SectionStrip label={sections("sizing")} />
        <div className="grid w-full gap-10 px-10 py-12 md:py-16 lg:grid-cols-2">
          <div className="flex flex-col gap-4 min-w-0">
            <h2 id="sizing" className={SECTION_TITLE}>
              {t("sizingTitle")}
            </h2>
            <div className="overflow-x-auto border-y border-border">
              <table className="w-full text-sm">
                <caption className="sr-only">{t("sizingCaption")}</caption>
                <thead className="text-left">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-medium">
                      {t("colWhere")}
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      {t("colDistance")}
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      {t("colMinimum")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((row) => (
                    <tr key={row.label}>
                      <th
                        scope="row"
                        className="px-3 py-2 text-left font-normal text-secondary-foreground"
                      >
                        {row.label}
                      </th>
                      <td className="px-3 py-2 text-muted-foreground whitespace-nowrap">
                        {row.distance}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground whitespace-nowrap">
                        {row.minimum}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {t.rich("sizingNote", {
                link: SAMPLE_SHORT_LINK,
                code: (chunks) => <code className="font-mono">{chunks}</code>,
                size: (chunks) => (
                  <LocaleLink
                    href="/tools/print-size"
                    className={textLinkClass}
                  >
                    {chunks}
                  </LocaleLink>
                ),
                checker: (chunks) => (
                  <LocaleLink
                    href="/tools/scan-checker"
                    className={textLinkClass}
                  >
                    {chunks}
                  </LocaleLink>
                ),
              })}
            </p>
            {image && (
              <MockupImage
                {...image}
                sizes="(min-width: 1280px) 600px, (min-width: 768px) 50vw, 100vw"
                className="mt-2 aspect-[4/3] object-cover"
              />
            )}
          </div>
          <div className="flex flex-col gap-4">
            <h3 className={cn("text-lg", ITEM_TITLE)}>{t("tipsTitle")}</h3>
            <ul className="flex list-disc flex-col gap-3 pl-5 text-muted-foreground leading-relaxed">
              {topic.tips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
            <h3 className={cn("mt-4 text-lg", ITEM_TITLE)}>{t("ctaTitle")}</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {t("ctaDescription")}
            </p>
            <ul className="border-t">
              {topic.ctas.map((cta) => (
                <li
                  key={cta}
                  className="flex items-start gap-2.5 border-b py-2.5 text-sm text-foreground"
                >
                  <QuoteDown
                    aria-hidden
                    className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
                  />
                  {cta}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {guides.length > 0 && (
        <section aria-labelledby="guides" className="flex w-full flex-col">
          <SectionStrip label={sections("guides")} />
          <div className="px-10 pt-12 pb-8 md:pt-14">
            <h2 id="guides" className={SECTION_TITLE}>
              {t("guidesTitle")}
            </h2>
          </div>
          <CardGrid count={guides.length} max={2} className="mx-6">
            {guides.map((guide) => (
              <LinkCard
                key={guide.href}
                href={guide.href}
                icon={guideIcon(guide.href)}
                title={guide.title}
                description={guide.description}
              />
            ))}
          </CardGrid>
        </section>
      )}

      <FaqList title={collection.faqTitle(topic)} faqs={topic.faqs} />

      <section
        aria-label={sections("related")}
        className="flex w-full flex-col"
      >
        <SectionStrip label={sections("related")} />
        <div
          className={cn(
            "grid w-full gap-12 px-10 py-12 md:py-16",
            related.length > 0 &&
              group &&
              siblings.length > 0 &&
              "xl:grid-cols-2 xl:gap-10",
          )}
        >
          {related.length > 0 && (
            <RelatedLinks
              heading={other.hubName}
              hubHref={other.basePath}
              seeAll={common("seeAll")}
              items={related.map((item) => ({
                href: other.path(item.slug),
                title: item.title,
                summary: item.summary,
                icon: topicIcon(item.slug, other.groupOf(item.slug)?.id),
              }))}
            />
          )}
          {group && siblings.length > 0 && (
            <RelatedLinks
              heading={t("moreIn", {
                // "More in food and drink"; other languages keep the casing.
                group:
                  locale === "en" ? group.title.toLowerCase() : group.title,
              })}
              hubHref={collection.basePath}
              seeAll={common("seeAll")}
              items={siblings.map((item) => ({
                href: collection.path(item.slug),
                title: item.title,
                summary: item.summary,
                icon: topicIcon(item.slug, group.id),
              }))}
            />
          )}
        </div>
      </section>
    </main>
  );
}

/** Blog posts get a book, tools a ruler, other pages a document. */
function guideIcon(href: string): CardIcon {
  if (href.startsWith("/blog/")) return Book1;
  if (href.startsWith("/tools/")) return Ruler;
  return DocumentText;
}

function RelatedLinks({
  heading,
  hubHref,
  seeAll,
  items,
}: {
  heading: string;
  hubHref: string;
  seeAll: string;
  items: { href: string; title: string; summary: string; icon: CardIcon }[];
}) {
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 className={cn("text-xl", ITEM_TITLE)}>{heading}</h2>
        <SectionLink href={hubHref}>{seeAll}</SectionLink>
      </div>
      <CardGrid count={items.length} max={2} className="border">
        {items.map((item) => (
          <LinkCard
            key={item.href}
            href={item.href}
            icon={item.icon}
            title={item.title}
            description={item.summary}
          />
        ))}
      </CardGrid>
    </div>
  );
}
