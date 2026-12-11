import { ArrowRight } from "iconsax-reactjs";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import {
  Band,
  Cells,
  PageHero,
  Row,
  SectionHead,
} from "@/components/clean/parts";
import { ClientMessages } from "@/components/i18n/client-messages";
import { LocaleLink } from "@/components/i18n/locale-link";
import { AIArtComingSoon } from "@/components/sections/ai-art/ai-art-coming-soon";
import { AIArtFAQ } from "@/components/sections/ai-art/ai-art-faq";
import { AIArtStudio } from "@/components/sections/ai-art/ai-art-studio";
import {
  ArtCode,
  ArtCodeSymbol,
} from "@/components/sections/ai-art/art-code";
import { ArtHowSteps } from "@/components/sections/ai-art/art-how-steps";
import { ArtIdleStory } from "@/components/sections/ai-art/art-idle-story";
import { ArtModeExamples } from "@/components/sections/ai-art/art-mode-examples";
import {
  ART_MODE_EXAMPLES_TEXT,
  artModeExampleSrc,
} from "@/components/sections/ai-art/art-mode-examples-data";
import { ART_PLAYGROUND_HREF } from "@/components/sections/ai-art/config";
import { AI_ART_PRESET_COUNT } from "@/components/sections/ai-art/preset-meta";
import { VectorArtExamples } from "@/components/sections/ai-art/vector-art-examples";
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

/** The idle example's pictures, from the scene and photo examples. */
const IDLE_EXAMPLES = [
  "lighthouse",
  "photo-latte",
  "painted-townhouses",
  "zen-garden",
] as const;

/** The link the plain code holds, as a field shows it. */
const ART_LINK = ART_MODE_EXAMPLES_TEXT.replace(/^https?:\/\//, "");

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
    <section aria-labelledby="vector-art">
      <SectionHead
        id="vector-art"
        sub={t("vectorDescription")}
        title={t(lead ? "vectorTitleLead" : "vectorTitle")}
      >
        {!lead && (
          <div className="hc-btns">
            <LocaleLink className="hc-b pri sm" href={ART_PLAYGROUND_HREF}>
              {t("openArt")}
              <ArrowRight aria-hidden className="hc-ix go" />
            </LocaleLink>
          </div>
        )}
      </SectionHead>
      <Row inner="hc-stage">
        <VectorArtExamples />
      </Row>
      {lead && (
        <Cells
          cells={steps.map((step) => ({
            key: step.title,
            icon: step.icon,
            title: step.title,
            text: step.description,
          }))}
        />
      )}
    </section>
  );
}

export default async function AIArtPage() {
  const locale = await requireLocale();
  const [t, sections, examples, content] = await Promise.all([
    getTranslations({ locale, namespace: "aiArt" }),
    getTranslations({ locale, namespace: "sections" }),
    getTranslations({ locale, namespace: "aiArt.artModes.examples" }),
    localizeContent({ steps: STEPS, vectorSteps: VECTOR_STEPS }, locale),
  ]);
  const idle = (
    <ArtIdleStory
      code={<ArtCode />}
      examples={IDLE_EXAMPLES.map((id) => ({
        id,
        src: artModeExampleSrc(id),
        caption: examples(`caption.${id}`),
      }))}
      labels={{
        example: t("aiArtResult.idleExample"),
        scans: t("aiArtResult.idleScans"),
        label: t("aiArtResult.idleLabel"),
      }}
    />
  );
  return (
    <main className="flex w-full flex-col">
      <PageHero
        lede={
          isArtConfigured
            ? t("intro", {
                styles: AI_ART_PRESET_COUNT,
                model: ART_MODEL_LABEL,
                free: PLAN_LIMITS.free.aiArtPerMonth,
                pro: PLAN_LIMITS.pro.aiArtPerMonth,
                business: PLAN_LIMITS.business.aiArtPerMonth,
              })
            : t("introSoon")
        }
        title={t("title")}
      >
        {!isArtConfigured && (
          <div className="hc-btns">
            <a className="hc-b sec" href="#vector-art">
              {t("examples")}
            </a>
            <LocaleLink className="hc-b pri" href={ART_PLAYGROUND_HREF}>
              {t("make")}
              <ArrowRight aria-hidden className="hc-ix go" />
            </LocaleLink>
          </div>
        )}
      </PageHero>

      {isArtConfigured ? (
        <>
          {/* The plain code every example was painted from, once. */}
          <ArtCodeSymbol />
          {/* The studio itself, on the stage. */}
          <Row aria-label={sections("tool")} as="section" inner="hc-stage">
            <ClientMessages namespaces={AI_ART_STUDIO_NAMESPACES}>
              <AIArtStudio allowances={ALLOWANCES} configured idle={idle} />
            </ClientMessages>
          </Row>
          <Band />
          <ArtModeExamples locale={locale} />
          <Band />
          <ClientMessages namespaces={["aiArt.vector"]}>
            <VectorArtSection lead={false} t={t} steps={content.vectorSteps} />
          </ClientMessages>
          <Band />
          <section aria-labelledby="how-it-works">
            <SectionHead id="how-it-works" title={t("howTitle")} />
            <Row>
              <ArtHowSteps
                art={artModeExampleSrc("lighthouse")}
                code={<ArtCode />}
                decoded={t("howDecoded", { link: ART_LINK })}
                link={ART_LINK}
                steps={content.steps}
              />
            </Row>
          </section>
          <Band />
          <AIArtFAQ allowances={ALLOWANCES} />
        </>
      ) : (
        <>
          <ClientMessages namespaces={["aiArt.vector"]}>
            <VectorArtSection lead t={t} steps={content.vectorSteps} />
          </ClientMessages>
          <Band />
          <Row inner="hc-stage">
            <ClientMessages namespaces={["aiArt.comingSoon"]}>
              <AIArtComingSoon />
            </ClientMessages>
          </Row>
        </>
      )}
    </main>
  );
}
