import { cn } from "@repo/design-system/lib/utils";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { TypeMarkCardArt, TypeMarkHero } from "@/components/editor/type-mark";
import { ClientMessages } from "@/components/i18n/client-messages";
import { MockupImage } from "@/components/mockups/mockup-image";
import { qrTypeGroupImages } from "@/components/mockups/visuals";
import {
  CELL_PAD,
  RAIL_INSET,
  TEXT_CELL_PAD,
} from "@/components/sections/frame";
import { TypeCodesSection } from "@/components/sections/page-codes/page-code-sections";
import { SectionHeader } from "@/components/sections/section-header";
import { SectionStrip } from "@/components/sections/section-strip";
import {
  CardGrid,
  LinkCard,
  SectionLink,
} from "@/components/sections/tools/cards";
import { FaqList } from "@/components/sections/tools/faq-list";
import { ToolHero } from "@/components/sections/tools/tool-hero";
import {
  PAGE_TYPE_ICONS,
  QR_TYPE_ICONS,
} from "@/components/sections/tools/topic-icons";
import { TypeGenerator } from "@/components/sections/tools/type-generator";
import { SECTION_LEDE, SECTION_TITLE } from "@/components/sections/type-scale";
import { HOSTED_TYPE_RULES, QR_TYPE_RULES } from "@/lib/i18n/content-rules";
import { localizeContent } from "@/lib/i18n/content-server";
import { localizedMetadata } from "@/lib/i18n/metadata";
import { CONTENT_FORM_NAMESPACES } from "@/lib/i18n/playground";
import { requireLocale } from "@/lib/i18n/server";
import { getQrType, QR_TYPE_SLUGS } from "@/lib/qr-types-content";
import {
  HOSTED_TYPE_SLUGS,
  hostedTypePath,
} from "@/lib/qr-types-content-hosted";
import { buildTimeParams } from "@/lib/static-params";
import { availableHostedType, HostedTypePage } from "./hosted-type-page";

interface PageProps {
  params: Promise<{ type: string }>;
}

/** The type's copy in the page's language, or a 404. */
async function load(params: PageProps["params"]) {
  const [{ type }, locale] = await Promise.all([params, requireLocale()]);
  const source = getQrType(type);
  if (!source) {
    // The PDF and business card pages open a hosted page instead.
    const hosted = availableHostedType(type);
    if (!hosted) notFound();
    return {
      locale,
      hosted: await localizeContent(hosted, locale, HOSTED_TYPE_RULES),
    } as const;
  }
  const [content, t] = await Promise.all([
    localizeContent(source, locale, QR_TYPE_RULES),
    getTranslations({ locale, namespace: "qrGenerator" }),
  ]);
  return { locale, content, t, hosted: null } as const;
}

// Unknown types render notFound() below (lib/static-params.ts).
export function generateStaticParams() {
  return buildTimeParams(() =>
    [...QR_TYPE_SLUGS, ...HOSTED_TYPE_SLUGS].map((type) => ({ type })),
  );
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const loaded = await load(params);
  if (loaded.hosted) {
    return localizedMetadata({
      locale: loaded.locale,
      path: hostedTypePath(loaded.hosted.slug),
      title: loaded.hosted.title,
      description: loaded.hosted.metaDescription,
      ownOgImage: true,
    });
  }
  const { locale, content, t } = loaded;
  return localizedMetadata({
    locale,
    path: `/qr-code-generator/${content.type}`,
    title: t("type.title", { name: content.name }),
    description: content.metaDescription,
    ownOgImage: true,
  });
}

export default async function QrTypePage({ params }: PageProps) {
  const loaded = await load(params);
  if (loaded.hosted) {
    return <HostedTypePage content={loaded.hosted} locale={loaded.locale} />;
  }
  const { locale, content, t } = loaded;
  const [common, sections] = await Promise.all([
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "sections" }),
  ]);

  const { name, payload } = content;
  const hostedSource = content.hosted
    ? availableHostedType(content.hosted)
    : undefined;
  const hosted = hostedSource
    ? await localizeContent(hostedSource, locale, HOSTED_TYPE_RULES)
    : undefined;
  const related = await localizeContent(
    content.related
      .map((slug) => getQrType(slug))
      .filter((item) => item !== undefined),
    locale,
    QR_TYPE_RULES,
  );

  return (
    <main className="flex flex-col divide-y divide-border min-h-screen w-full">
      <ToolHero
        crumbs={[
          { name: common("home"), path: "/" },
          { name: t("crumb"), path: "/qr-code-generator" },
          { name, path: `/qr-code-generator/${content.type}` },
        ]}
        mark={
          <TypeMarkHero
            fallbackIcon={QR_TYPE_ICONS[content.type]}
            type={content.type}
          />
        }
        title={t("type.title", { name })}
        intro={[content.intro[0]]}
      />

      <section
        id="generator"
        aria-label={t("type.generatorLabel", { name })}
        className="flex w-full flex-col"
      >
        {/* Try it first: the strip, then the form and the live code as two
            ruled cells, rail to rail; the hero's h1 names the tool. */}
        <SectionStrip label={sections("generator")} />
        <div className={RAIL_INSET}>
          <ClientMessages
            namespaces={["typeGenerator", ...CONTENT_FORM_NAMESPACES]}
          >
            <TypeGenerator key={content.type} type={content.type} />
          </ClientMessages>
        </div>
      </section>

      <TypeCodesSection type={content.type} name={name} />

      <section aria-labelledby="how-to" className="flex w-full flex-col">
        <SectionHeader eyebrow={sections("howTo")}>
          <h2 id="how-to" className={SECTION_TITLE}>
            {t("type.howTo", { name })}
          </h2>
          {/* The hero keeps one paragraph so the generator sits above the fold. */}
          <p className={SECTION_LEDE}>{content.intro[1]}</p>
        </SectionHeader>
        <div className={cn(RAIL_INSET, "grid gap-px bg-border lg:grid-cols-2")}>
          <ol className="flex flex-col divide-y bg-background">
            {content.steps.map((step, index) => (
              <li key={step} className={cn("flex gap-4", CELL_PAD)}>
                <span className="shrink-0 pt-1 font-mono text-xs text-muted-foreground tabular-nums">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="text-muted-foreground leading-relaxed">
                  {step}
                </span>
              </li>
            ))}
          </ol>
          <div className={cn("bg-background", CELL_PAD)}>
            <MockupImage
              bare
              {...qrTypeGroupImages[content.group]}
              sizes="(min-width: 1280px) 600px, (min-width: 1024px) 50vw, 100vw"
              className="aspect-[3/2] object-cover"
            />
          </div>
        </div>
      </section>

      <section aria-labelledby="format" className="flex w-full flex-col">
        <SectionHeader eyebrow={sections("format")}>
          <h2 id="format" className={SECTION_TITLE}>
            {t("type.format", { name })}
          </h2>
        </SectionHeader>
        {/* What the code holds and an example, beside the notes. */}
        <div
          className={cn(
            RAIL_INSET,
            "grid gap-px bg-border lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]",
          )}
        >
          <div
            className={cn(
              "flex min-w-0 flex-col gap-6 bg-background",
              CELL_PAD,
            )}
          >
            <div className="flex flex-col gap-1.5">
              <p className="font-mono text-xs text-muted-foreground">
                {t("type.formatLabel")}
              </p>
              <pre className="overflow-x-auto border border-border bg-muted p-3 text-xs font-mono whitespace-pre-wrap break-all">
                <code>{payload.format}</code>
              </pre>
            </div>
            <div className="flex flex-col gap-1.5">
              <p className="font-mono text-xs text-muted-foreground">
                {t("type.exampleLabel")}
              </p>
              <pre className="overflow-x-auto border border-border bg-muted p-3 text-xs font-mono whitespace-pre-wrap break-all">
                <code>{payload.example}</code>
              </pre>
            </div>
          </div>
          <div className={cn("bg-background", CELL_PAD)}>
            <ul className="flex list-disc flex-col gap-2 pl-5 text-sm text-muted-foreground leading-relaxed">
              {payload.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {content.details && (
        <section aria-labelledby="details" className="flex w-full flex-col">
          <SectionHeader eyebrow={sections("details")}>
            <h2 id="details" className={SECTION_TITLE}>
              {content.details.title}
            </h2>
          </SectionHeader>
          <div
            className={cn(
              RAIL_INSET,
              "flex flex-col gap-3 bg-background",
              TEXT_CELL_PAD,
            )}
          >
            {content.details.paragraphs.map((paragraph) => (
              <p
                key={paragraph}
                className="max-w-[68ch] text-muted-foreground leading-relaxed text-pretty"
              >
                {paragraph}
              </p>
            ))}
          </div>
        </section>
      )}

      <FaqList title={t("type.faqTitle", { name })} faqs={content.faqs} />

      <section aria-labelledby="related" className="flex w-full flex-col">
        <SectionHeader
          eyebrow={sections("related")}
          action={
            <SectionLink href="/qr-code-generator">
              {t("type.allTypes", { count: QR_TYPE_SLUGS.length })}
            </SectionLink>
          }
        >
          <h2 id="related" className={SECTION_TITLE}>
            {t("type.related")}
          </h2>
        </SectionHeader>
        <CardGrid
          count={related.length + (hosted ? 1 : 0)}
          className={RAIL_INSET}
        >
          {hosted && (
            <LinkCard
              href={hostedTypePath(hosted.slug)}
              art={
                <TypeMarkCardArt
                  fallbackIcon={PAGE_TYPE_ICONS[hosted.page]}
                  pageType={hosted.page}
                />
              }
              title={t("type.hostedCard", { name: hosted.name })}
              description={hosted.summary}
            />
          )}
          {related.map((item) => (
            <LinkCard
              key={item.type}
              href={`/qr-code-generator/${item.type}`}
              art={
                <TypeMarkCardArt
                  fallbackIcon={QR_TYPE_ICONS[item.type]}
                  type={item.type}
                />
              }
              title={t("type.relatedCard", { name: item.name })}
              description={item.summary}
            />
          ))}
        </CardGrid>
      </section>
    </main>
  );
}
