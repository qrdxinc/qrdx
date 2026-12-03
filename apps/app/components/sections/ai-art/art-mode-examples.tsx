// Scene and photo modes on /ai/art: what they make, as real examples from
// the pipeline (art-mode-examples-data.ts). A server component.

import { Badge } from "@repo/design-system/components/ui/badge";
import type { Locale } from "@repo/i18n/config";
import { getTranslations } from "next-intl/server";
import { SectionHeader } from "@/components/sections/section-header";
import { SECTION_LEDE, SECTION_TITLE } from "@/components/sections/type-scale";
import { ART_MODE_EXAMPLES, artModeExampleSrc } from "./art-mode-examples-data";

export async function ArtModeExamples({ locale }: { locale: Locale }) {
  const t = await getTranslations({
    locale,
    namespace: "aiArt.artModes.examples",
  });
  return (
    <section aria-labelledby="scene-and-photo" className="flex w-full flex-col">
      <SectionHeader eyebrow={t("eyebrow")} pattern="scan" align="start">
        <h2 className={SECTION_TITLE} id="scene-and-photo">
          {t("title")}
        </h2>
        <p className={SECTION_LEDE}>{t("description")}</p>
      </SectionHeader>
      <div className="mx-auto w-full max-w-5xl px-10 py-12 md:py-16">
        {/* The pictures keep their edge: they are the art itself. */}
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {ART_MODE_EXAMPLES.map((example) => (
            <li className="flex flex-col gap-2" key={example.id}>
              <div className="relative overflow-hidden rounded-lg border bg-muted/40">
                <img
                  alt={t(`alt.${example.id}`)}
                  className="aspect-square w-full object-cover"
                  decoding="async"
                  height={512}
                  loading="lazy"
                  src={artModeExampleSrc(example.id)}
                  width={512}
                />
                <Badge
                  className="absolute top-2 inset-s-2 bg-background/85 backdrop-blur-sm"
                  variant="outline"
                >
                  {t(example.mode === "scene" ? "scene" : "photo")}
                </Badge>
              </div>
              <p className="text-sm text-pretty text-muted-foreground">
                {t(`caption.${example.id}`)}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
