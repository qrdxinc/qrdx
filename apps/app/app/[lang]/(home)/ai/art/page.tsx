import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { ArrowRight } from "iconsax-reactjs";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AsciiField } from "@/components/fx";
import { ClientMessages } from "@/components/i18n/client-messages";
import { LocaleLink } from "@/components/i18n/locale-link";
import { AIArtComingSoon } from "@/components/sections/ai-art/ai-art-coming-soon";
import { AIArtFAQ } from "@/components/sections/ai-art/ai-art-faq";
import { AIArtStudio } from "@/components/sections/ai-art/ai-art-studio";
import { ArtModeExamples } from "@/components/sections/ai-art/art-mode-examples";
import { ART_PLAYGROUND_HREF } from "@/components/sections/ai-art/config";
import { AI_ART_PRESET_COUNT } from "@/components/sections/ai-art/preset-meta";
import { VectorArtExamples } from "@/components/sections/ai-art/vector-art-examples";
import { SectionHeader } from "@/components/sections/section-header";
import { SectionStrip } from "@/components/sections/section-strip";
import {
  ITEM_TITLE,
  PAGE_TITLE,
  SECTION_LEDE,
  SECTION_TITLE,
} from "@/components/sections/type-scale";
import { isArtConfigured } from "@/lib/ai/art";
import { ART_MODEL_LABEL, ART_MODEL_NAME } from "@/lib/ai/art-models";
import { localizeContent } from "@/lib/i18n/content-server";
import { localizedMetadata } from "@/lib/i18n/metadata";
import { AI_ART_STUDIO_NAMESPACES } from "@/lib/i18n/playground";
import { requireLocale } from "@/lib/i18n/server";
import { PLAN_LIMITS } from "@/lib/plans";
import { ALLOWANCES, STEPS, VECTOR_STEPS } from "./content";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await requireLocale();
  const t = await getTranslations({ locale, namespace: "aiArt" });
  return localizedMetadata(
    isArtConfigured
      ? {
          locale,
          path: "/ai/art",
          title: t("metaTitle"),
          description: t("metaDescription", {
            model: ART_MODEL_LABEL,
            styles: AI_ART_PRESET_COUNT,
            free: PLAN_LIMITS.free.aiArtPerMonth,
          }),
          keywords: [
            "ai qr code art",
            "ai qr code art generator",
            "artistic qr code",
            "qr code art",
            `${ART_MODEL_NAME.toLowerCase()} qr code art`,
            "scannable ai qr code",
          ],
          ownOgImage: true,
        }
      : {
          locale,
          path: "/ai/art",
          title: t("metaTitleSoon"),
          description: t("metaDescriptionSoon"),
          ownOgImage: true,
          // The AI generator isn't live here, so keep it out of search.
          robots: { index: false },
        },
  );
}

/** The steps as one ruled row, rail to rail. */
function NumberedSteps({
  steps,
}: {
  steps: { title: string; description: string }[];
}) {
  return (
    <ol className="mx-6 grid gap-px bg-border md:grid-cols-3">
      {steps.map((step, index) => (
        <li
          className="flex flex-col gap-2 bg-background px-4 py-6"
          key={step.title}
        >
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {String(index + 1).padStart(2, "0")}
          </span>
          <h3 className={ITEM_TITLE}>{step.title}</h3>
          <p className="text-sm leading-relaxed text-pretty text-muted-foreground">
            {step.description}
          </p>
        </li>
      ))}
    </ol>
  );
}

type Translate = Awaited<ReturnType<typeof getTranslations<"aiArt">>>;

function VectorArtSection({
  lead,
  t,
  steps,
}: {
  lead: boolean;
  t: Translate;
  steps: typeof VECTOR_STEPS;
}) {
  return (
    <section aria-labelledby="vector-art" className="flex w-full flex-col">
      <SectionHeader
        eyebrow={t(lead ? "vectorEyebrowLead" : "vectorEyebrow")}
        pattern="topo"
        align="start"
        action={
          !lead && (
            <Button asChild className="w-fit shrink-0" variant="outline">
              <LocaleLink href={ART_PLAYGROUND_HREF}>
                {t("openArt")}
                <ArrowRight className="rtl:-scale-x-100" aria-hidden />
              </LocaleLink>
            </Button>
          )
        }
      >
        <h2 className={SECTION_TITLE} id="vector-art">
          {t(lead ? "vectorTitleLead" : "vectorTitle")}
        </h2>
        <p className={SECTION_LEDE}>{t("vectorDescription")}</p>
      </SectionHeader>
      <div className="mx-auto w-full max-w-5xl px-10 py-12 md:py-16">
        <VectorArtExamples />
      </div>
      {lead && (
        <div className="mx-6 grid gap-px border-t bg-border md:grid-cols-3">
          {steps.map((step) => (
            <div
              className="flex gap-3 bg-background px-4 py-6"
              key={step.title}
            >
              <step.icon
                aria-hidden
                className="mt-0.5 size-5 shrink-0 text-foreground/80"
              />
              <div className="flex flex-col gap-1">
                <h3 className={cn("text-sm", ITEM_TITLE)}>{step.title}</h3>
                <p className="text-sm leading-relaxed text-pretty text-muted-foreground">
                  {step.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default async function AIArtPage() {
  const locale = await requireLocale();
  const [t, sections, content] = await Promise.all([
    getTranslations({ locale, namespace: "aiArt" }),
    getTranslations({ locale, namespace: "sections" }),
    localizeContent({ steps: STEPS, vectorSteps: VECTOR_STEPS }, locale),
  ]);
  return (
    <main className="divide-border flex w-full flex-col items-center justify-center divide-y">
      <section className="relative w-full overflow-hidden">
        {/* Kept off the middle so the headline stays crisp. */}
        <AsciiField
          className="opacity-60 [mask-image:radial-gradient(ellipse_45%_60%_at_50%_50%,transparent_35%,black_100%)]"
          variant="qr"
        />
        <div className="relative mx-auto flex max-w-[50rem] flex-col items-center gap-4 px-10 pt-16 pb-16 text-center md:pt-24 md:pb-20">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {t("eyebrow")}
          </p>
          <h1 className={cn(PAGE_TITLE, "max-w-2xl")}>{t("title")}</h1>
          {isArtConfigured ? (
            <p className="max-w-xl text-pretty text-muted-foreground md:text-lg">
              {t("intro", {
                styles: AI_ART_PRESET_COUNT,
                model: ART_MODEL_LABEL,
                free: PLAN_LIMITS.free.aiArtPerMonth,
                pro: PLAN_LIMITS.pro.aiArtPerMonth,
                business: PLAN_LIMITS.business.aiArtPerMonth,
              })}
            </p>
          ) : (
            <>
              <p className="max-w-xl text-pretty text-muted-foreground md:text-lg">
                {t("introSoon")}
              </p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <Button asChild>
                  <LocaleLink href={ART_PLAYGROUND_HREF}>
                    {t("make")}
                    <ArrowRight className="rtl:-scale-x-100" aria-hidden />
                  </LocaleLink>
                </Button>
                <Button asChild variant="outline">
                  <a href="#vector-art">{t("examples")}</a>
                </Button>
              </div>
            </>
          )}
        </div>
      </section>

      {isArtConfigured ? (
        <>
          <section className="flex w-full flex-col">
            <SectionStrip label={sections("tool")} />
            <div className="mx-auto w-full max-w-5xl px-10 py-12 md:py-16">
              <ClientMessages namespaces={AI_ART_STUDIO_NAMESPACES}>
                <AIArtStudio allowances={ALLOWANCES} configured />
              </ClientMessages>
            </div>
          </section>
          <ArtModeExamples locale={locale} />
          <ClientMessages namespaces={["aiArt.vector"]}>
            <VectorArtSection lead={false} t={t} steps={content.vectorSteps} />
          </ClientMessages>
          <section
            aria-labelledby="how-it-works"
            className="flex w-full flex-col"
          >
            <SectionHeader eyebrow={sections("howItWorks")} pattern="ramp">
              <h2
                className={cn(SECTION_TITLE, "text-center")}
                id="how-it-works"
              >
                {t("howTitle")}
              </h2>
            </SectionHeader>
            <NumberedSteps steps={content.steps} />
          </section>
          <AIArtFAQ allowances={ALLOWANCES} />
        </>
      ) : (
        <>
          <ClientMessages namespaces={["aiArt.vector"]}>
            <VectorArtSection lead t={t} steps={content.vectorSteps} />
          </ClientMessages>
          <section className="w-full px-10 py-12 md:py-16">
            <ClientMessages namespaces={["aiArt.comingSoon"]}>
              <AIArtComingSoon />
            </ClientMessages>
          </section>
        </>
      )}
    </main>
  );
}
