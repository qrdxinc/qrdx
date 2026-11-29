import { JsonLd } from "@repo/design-system/components/seo/json-ld";
import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import type { Locale } from "@repo/i18n/config";
import { localizeHref } from "@repo/i18n/paths";
import { ArrowRight, Eye, ShieldTick } from "iconsax-reactjs";
import { getTranslations } from "next-intl/server";
import { SignInLink } from "@/components/auth/sign-in-link";
import { TypeMarkCardArt, TypeMarkHero } from "@/components/editor/type-mark";
import { LocaleLink } from "@/components/i18n/locale-link";
import {
  CELL_PAD,
  RAIL_INSET,
  TEXT_CELL_PAD,
} from "@/components/sections/frame";
import { SectionHeader } from "@/components/sections/section-header";
import {
  CardGrid,
  LinkCard,
  SectionLink,
  textLinkClass,
} from "@/components/sections/tools/cards";
import { FaqList } from "@/components/sections/tools/faq-list";
import { ToolHero } from "@/components/sections/tools/tool-hero";
import {
  PAGE_TYPE_ICONS,
  QR_TYPE_ICONS,
} from "@/components/sections/tools/topic-icons";
import {
  ITEM_TITLE,
  SECTION_LEDE,
  SECTION_TITLE,
} from "@/components/sections/type-scale";
import { isPathAvailable } from "@/lib/feature-availability";
import { formatBytes } from "@/lib/files/types";
import { QR_TYPE_RULES } from "@/lib/i18n/content-rules";
import { localizeContent } from "@/lib/i18n/content-server";
import { demoPath } from "@/lib/landing/demo-paths";
import { baseUrl } from "@/lib/metadata";
import { PLAN_LIMITS, PLANS, type Plan } from "@/lib/plans";
import { PLAN_NAMES } from "@/lib/pricing";
import { getQrType, QR_TYPE_SLUGS } from "@/lib/qr-types-content";
import {
  getHostedQrType,
  HOSTED_QR_TYPES,
  type HostedQrTypeContent,
  hostedTypePath,
} from "@/lib/qr-types-content-hosted";
import { dashboardEntry } from "@/lib/workspace-paths";

/**
 * /qr-code-generator/pdf and /business-card: the code opens a page QRdx
 * hosts, so instead of an inline generator the button starts that page in
 * the dashboard (signed-out visitors sign in first and land there).
 */
export async function HostedTypePage({
  content,
  locale,
}: {
  /** In the page's language (lib/i18n/content-server.ts) */
  content: HostedQrTypeContent;
  locale: Locale;
}) {
  const [t, common, sections] = await Promise.all([
    getTranslations({ locale, namespace: "qrGenerator" }),
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "sections" }),
  ]);
  const path = hostedTypePath(content.slug);
  const start = dashboardEntry("pages", { new: content.page });
  const statics = await localizeContent(
    [content.compare.staticType, ...content.related]
      .filter((type, index, all) => all.indexOf(type) === index)
      .map((type) => getQrType(type))
      .filter((item) => item !== undefined),
    locale,
    QR_TYPE_RULES,
  );
  const staticType = statics[0];
  const otherHosted = await localizeContent(
    HOSTED_QR_TYPES.filter(
      (item) =>
        item.slug !== content.slug &&
        isPathAvailable(hostedTypePath(item.slug)),
    ).map((item) => ({
      slug: item.slug,
      page: item.page,
      summary: item.summary,
      name: item.name,
    })),
    locale,
  );
  const limit = (value: number) =>
    Number.isFinite(value)
      ? value.toLocaleString(locale)
      : t("hosted.unlimited");
  const bytes = (value: number) =>
    Number.isFinite(value) ? formatBytes(value) : t("hosted.unlimited");
  const rows: { label: string; value: (plan: Plan) => string }[] = [
    {
      label: t("hosted.rowPages"),
      value: (plan) => limit(PLAN_LIMITS[plan].landingPages),
    },
    {
      label: t("hosted.rowDynamic"),
      value: (plan) => limit(PLAN_LIMITS[plan].dynamicCodes),
    },
    {
      label: t("hosted.rowFile"),
      value: (plan) => bytes(PLAN_LIMITS[plan].maxFileBytes),
    },
    {
      label: t("hosted.rowStorage"),
      value: (plan) => bytes(PLAN_LIMITS[plan].storageBytes),
    },
    {
      label: t("hosted.rowBadge"),
      value: (plan) =>
        PLAN_LIMITS[plan].landingPageBadge
          ? t("hosted.badgeShown")
          : t("hosted.badgeRemoved"),
    },
  ];

  return (
    <main className="flex flex-col divide-y divide-border min-h-screen w-full">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: `QRdx ${content.title}`,
          url: new URL(localizeHref(path, locale), baseUrl).toString(),
          applicationCategory: "BusinessApplication",
          operatingSystem: "Any (web browser)",
          isAccessibleForFree: true,
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        }}
      />
      <ToolHero
        crumbs={[
          { name: common("home"), path: "/" },
          { name: t("crumb"), path: "/qr-code-generator" },
          { name: content.name, path },
        ]}
        mark={
          <TypeMarkHero
            fallbackIcon={PAGE_TYPE_ICONS[content.page]}
            pageType={content.page}
          />
        }
        title={content.title}
        intro={[content.intro[0]]}
      >
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <Button asChild>
            <SignInLink href={start} reason="hosted_page" rel="nofollow">
              {content.cta}
              <ArrowRight className="size-4" />
            </SignInLink>
          </Button>
          <Button variant="outline" asChild>
            <LocaleLink href={demoPath(content.page, content.demo)}>
              <Eye className="size-4" />
              {t("hosted.demo")}
            </LocaleLink>
          </Button>
        </div>
        <p className="text-sm text-muted-foreground text-center text-pretty">
          {t("hosted.accountNote", {
            pages: PLAN_LIMITS.free.landingPages,
          })}
        </p>
      </ToolHero>

      <section aria-labelledby="how-to" className="flex w-full flex-col">
        <SectionHeader eyebrow={sections("howTo")}>
          <h2 id="how-to" className={SECTION_TITLE}>
            {t("type.howTo", { name: content.name })}
          </h2>
          <p className={SECTION_LEDE}>{content.intro[1]}</p>
        </SectionHeader>
        {/* The steps beside what the page can hold, as one ruled pair. */}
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
          <div
            className={cn(
              "flex min-w-0 flex-col gap-4 bg-background",
              CELL_PAD,
            )}
          >
            <h3 className={ITEM_TITLE}>{t("hosted.featuresTitle")}</h3>
            <ul className="border-t">
              {content.features.map((feature) => (
                <li
                  key={feature.title}
                  className="flex flex-col gap-1 border-b py-4 last:border-b-0"
                >
                  <h4 className="text-sm font-medium text-foreground">
                    {feature.title}
                  </h4>
                  <p className="text-sm text-muted-foreground leading-relaxed text-pretty">
                    {feature.description}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section aria-labelledby="editing" className="flex w-full flex-col">
        <SectionHeader eyebrow={sections("details")}>
          <h2 id="editing" className={SECTION_TITLE}>
            {t("hosted.editTitle")}
          </h2>
        </SectionHeader>
        <div className={cn(RAIL_INSET, "grid gap-px bg-border lg:grid-cols-2")}>
          <div
            className={cn("flex flex-col gap-4 bg-background", TEXT_CELL_PAD)}
          >
            {content.editing.map((paragraph) => (
              <p
                key={paragraph}
                className="text-muted-foreground leading-relaxed text-pretty"
              >
                {paragraph}
              </p>
            ))}
            <p className="flex items-start gap-2.5 border-t pt-4 text-sm text-foreground">
              <ShieldTick
                aria-hidden
                className="mt-0.5 size-4 shrink-0 text-muted-foreground"
              />
              <span className="leading-relaxed text-pretty">
                {t.rich("hosted.guarantee", {
                  link: (chunks) => (
                    <LocaleLink href="/guarantee" className={textLinkClass}>
                      {chunks}
                    </LocaleLink>
                  ),
                })}
              </span>
            </p>
          </div>
          <div
            className={cn(
              "flex min-w-0 flex-col gap-4 bg-background",
              CELL_PAD,
            )}
          >
            <h3 className={ITEM_TITLE}>{t("hosted.plansTitle")}</h3>
            <div className="overflow-x-auto border-y border-border">
              <table className="w-full text-sm">
                <caption className="sr-only">
                  {t("hosted.plansCaption", { name: content.name })}
                </caption>
                <thead className="text-left">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-medium">
                      <span className="sr-only">{t("hosted.colLimit")}</span>
                    </th>
                    {PLANS.map((plan) => (
                      <th
                        key={plan}
                        scope="col"
                        className="px-3 py-2 font-medium"
                      >
                        {PLAN_NAMES[plan]}
                      </th>
                    ))}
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
                      {PLANS.map((plan) => (
                        <td
                          key={plan}
                          className="px-3 py-2 text-muted-foreground whitespace-nowrap"
                        >
                          {row.value(plan)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {t.rich("hosted.plansNote", {
                pricing: (chunks) => (
                  <LocaleLink href="/pricing" className={textLinkClass}>
                    {chunks}
                  </LocaleLink>
                ),
                docs: (chunks) => (
                  <LocaleLink
                    href={
                      content.page === "pdf"
                        ? "/docs/files"
                        : "/docs/landing-pages"
                    }
                    className={textLinkClass}
                  >
                    {chunks}
                  </LocaleLink>
                ),
              })}
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="compare" className="flex w-full flex-col">
        <SectionHeader
          eyebrow={sections("comparePlans")}
          action={
            staticType && (
              <SectionLink href={`/qr-code-generator/${staticType.type}`}>
                {t("hosted.staticLink", { name: staticType.name })}
              </SectionLink>
            )
          }
        >
          <h2 id="compare" className={SECTION_TITLE}>
            {content.compare.title}
          </h2>
        </SectionHeader>
        {/* The two kinds side by side as one ruled pair, rail to rail. */}
        <div className={cn(RAIL_INSET, "grid gap-px bg-border md:grid-cols-2")}>
          {[
            {
              label: content.compare.staticLabel,
              points: content.compare.staticPoints,
            },
            {
              label: content.compare.hostedLabel,
              points: content.compare.hostedPoints,
            },
          ].map((column) => (
            <div
              key={column.label}
              className={cn("flex flex-col gap-3 bg-background", TEXT_CELL_PAD)}
            >
              <h3 className={ITEM_TITLE}>{column.label}</h3>
              <ul className="flex list-disc flex-col gap-2 pl-5 text-sm text-muted-foreground leading-relaxed">
                {column.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <FaqList
        title={t("type.faqTitle", { name: content.name })}
        faqs={content.faqs}
      />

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
          count={otherHosted.length + statics.length}
          className={RAIL_INSET}
        >
          {otherHosted.map((item) => (
            <LinkCard
              key={item.slug}
              href={hostedTypePath(item.slug)}
              art={
                <TypeMarkCardArt
                  fallbackIcon={PAGE_TYPE_ICONS[item.page]}
                  pageType={item.page}
                />
              }
              title={t("type.relatedCard", { name: item.name })}
              description={item.summary}
            />
          ))}
          {statics.map((item) => (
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

/** The hosted type for a slug, unless this deployment can't offer it. */
export function availableHostedType(slug: string) {
  const content = getHostedQrType(slug);
  return content && isPathAvailable(hostedTypePath(content.slug))
    ? content
    : undefined;
}
