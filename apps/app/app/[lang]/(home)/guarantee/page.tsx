import { PAST_DUE_GRACE_DAYS } from "@repo/auth/subscription-access";
import { Button } from "@repo/design-system/components/ui/button";
import { ArrowRight } from "iconsax-reactjs";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LocaleLink } from "@/components/i18n/locale-link";
import { GUARANTEE_PROMISES } from "@/components/sections/pricing/guarantee-block";
import { SectionHeader } from "@/components/sections/section-header";
import { SectionStrip } from "@/components/sections/section-strip";
import { ToolHero } from "@/components/sections/tools/tool-hero";
import { ITEM_TITLE, SECTION_TITLE } from "@/components/sections/type-scale";
import { siteConfig } from "@/config/site";
import { isFeatureAvailable } from "@/lib/feature-availability";
import { FREEZE_EFFECTIVE_AT, KEPT_COOLDOWN_DAYS } from "@/lib/freeze/rule";
import { localizedMetadata } from "@/lib/i18n/metadata";
import { requireLocale } from "@/lib/i18n/server";
import { MONEY_BACK_DAYS } from "@/lib/pricing";
import { PRODUCT_FACTS } from "@/lib/product-facts";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await requireLocale();
  const t = await getTranslations({ locale, namespace: "guarantee" });
  return localizedMetadata({
    locale,
    path: "/guarantee",
    title: t("metaTitle"),
    description: t("metaDescription"),
    ownOgImage: true,
  });
}

// The last change: the bound on codes over a Free limit (lib/freeze/rule.ts).
const UPDATED = "2026-11-29";

const SCENARIOS = [
  "cancel",
  "failed",
  "downgrade",
  "limit",
  "team",
  "ended",
  "shutdown",
] as const;

const LINK =
  "font-medium text-foreground underline decoration-foreground/30 underline-offset-4 transition-colors hover:decoration-foreground";

export default async function GuaranteePage() {
  const locale = await requireLocale();
  const [t, common, promises, sections] = await Promise.all([
    getTranslations({ locale, namespace: "guarantee" }),
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "pricing.guarantee.promises" }),
    getTranslations({ locale, namespace: "sections" }),
  ]);
  // Custom domains only where they can be added (packages/availability/rules.ts).
  const domains = isFeatureAvailable("customDomains") ? "yes" : "no";
  return (
    <main className="flex flex-col divide-y divide-border min-h-screen w-full">
      <ToolHero
        pattern="halo"
        focus={[0.5, 0.4]}
        crumbs={[
          { name: common("home"), path: "/" },
          { name: common("pricing"), path: "/pricing" },
          { name: t("crumb"), path: "/guarantee" },
        ]}
        title={t("title")}
        intro={[t("intro1"), t("intro2")]}
      >
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <Button asChild>
            <LocaleLink href="/pricing">
              {t("seePricing")}
              <ArrowRight className="size-4" />
            </LocaleLink>
          </Button>
          <Button asChild variant="outline">
            <LocaleLink href="/docs/self-hosting">
              {t("selfHosting")}
            </LocaleLink>
          </Button>
        </div>
      </ToolHero>

      <section aria-labelledby="promises" className="flex w-full flex-col">
        <SectionHeader
          eyebrow={sections("promises")}
          pattern="scan"
          align="start"
        >
          <h2 className={SECTION_TITLE} id="promises">
            {t("promisesTitle")}
          </h2>
        </SectionHeader>
        {/* The six promises as one ruled grid, rail to rail. */}
        <ol className="mx-6 grid gap-px bg-border md:grid-cols-2">
          {GUARANTEE_PROMISES.map((promise) => (
            <li
              className="flex gap-4 bg-background px-4 py-6 md:px-6"
              key={promise.key}
            >
              <promise.icon
                aria-hidden
                className="mt-0.5 size-5 shrink-0 text-foreground/80"
              />
              <div className="flex flex-col gap-1">
                <h3 className={ITEM_TITLE}>
                  {promises(`${promise.key}.title`)}
                </h3>
                <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
                  {promises(`${promise.key}.body`, {
                    freezeFromDate: PRODUCT_FACTS.freezeFromDate,
                  })}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="scenarios" className="flex w-full flex-col">
        <SectionHeader
          eyebrow={sections("scenarios")}
          pattern="qr"
          align="start"
        >
          <h2 className={SECTION_TITLE} id="scenarios">
            {t("scenariosTitle")}
          </h2>
        </SectionHeader>
        <dl className="mx-auto w-full max-w-4xl px-10 py-12 md:py-16 [&>div+div]:border-t">
          {SCENARIOS.map((key) => (
            <div
              className="grid gap-1 py-5 md:grid-cols-[16rem_1fr] md:gap-6"
              key={key}
            >
              <dt className={ITEM_TITLE}>{t(`scenarios.${key}.when`)}</dt>
              <dd className="text-sm leading-relaxed text-muted-foreground text-pretty">
                {key === "downgrade"
                  ? t("scenarios.downgrade.outcome", { domains })
                  : key === "cancel" || key === "limit" || key === "team"
                    ? t(`scenarios.${key}.outcome`, {
                        from: FREEZE_EFFECTIVE_AT,
                        cooldown: KEPT_COOLDOWN_DAYS,
                      })
                    : key === "failed"
                      ? t("scenarios.failed.outcome", {
                          from: FREEZE_EFFECTIVE_AT,
                          grace: PAST_DUE_GRACE_DAYS,
                        })
                      : t(`scenarios.${key}.outcome`)}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* The money-back guarantee (content/legal/refunds.mdx) */}
      <section aria-labelledby="money-back" className="flex w-full flex-col">
        <SectionStrip label={sections("moneyBack")} />
        <div className="flex w-full max-w-3xl flex-col gap-4 px-10 py-12 md:py-16">
          <h2 className={SECTION_TITLE} id="money-back">
            {t("moneyBackTitle")}
          </h2>
          <p className="leading-relaxed text-muted-foreground">
            {t.rich("moneyBack", {
              days: MONEY_BACK_DAYS,
              email: siteConfig.links.email,
              mail: (chunks) => (
                <a className={LINK} href={`mailto:${siteConfig.links.email}`}>
                  {chunks}
                </a>
              ),
            })}
          </p>
          <p className="text-sm">
            <LocaleLink className={LINK} href="/legal/refunds">
              {t("moneyBackLink")}
            </LocaleLink>
          </p>
        </div>
      </section>

      <section aria-labelledby="exception" className="flex w-full flex-col">
        <SectionStrip label={sections("exception")} />
        <div className="flex w-full max-w-3xl flex-col gap-4 px-10 py-12 md:py-16">
          <h2 className={SECTION_TITLE} id="exception">
            {t("exceptionTitle")}
          </h2>
          <p className="leading-relaxed text-muted-foreground">
            {t.rich("exception", {
              terms: (chunks) => (
                <LocaleLink className={LINK} href="/legal/terms-of-service">
                  {chunks}
                </LocaleLink>
              ),
              report: (chunks) => (
                <LocaleLink className={LINK} href="/report-abuse">
                  {chunks}
                </LocaleLink>
              ),
            })}
          </p>
          <p className="text-sm text-muted-foreground">
            {t.rich("questions", {
              email: siteConfig.links.email,
              date: new Date(`${UPDATED}T00:00:00Z`),
              mail: (chunks) => (
                <a className={LINK} href={`mailto:${siteConfig.links.email}`}>
                  {chunks}
                </a>
              ),
              time: (chunks) => <time dateTime={UPDATED}>{chunks}</time>,
            })}
          </p>
        </div>
      </section>
    </main>
  );
}
