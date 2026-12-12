// Scene and photo modes on /ai/art: what they make, as real examples from
// the pipeline (art-mode-examples-data.ts). A server component.

import type { Locale } from "@repo/i18n/config";
import { getTranslations } from "next-intl/server";
import { Row, SectionHead } from "@/components/clean/parts";
import { ArtCode } from "./art-code";
import { ART_MODE_EXAMPLES, artModeExampleSrc } from "./art-mode-examples-data";
import { ArtPeeks } from "./art-peeks";

export async function ArtModeExamples({ locale }: { locale: Locale }) {
  const t = await getTranslations({
    locale,
    namespace: "aiArt.artModes.examples",
  });
  return (
    <section aria-labelledby="scene-and-photo">
      <SectionHead
        id="scene-and-photo"
        sub={t("description")}
        title={t("title")}
      />
      {/* One ruled row of real results; the pictures keep their edge: they
          are the art itself. Each can show the plain code it was painted
          from (the page's own address: ArtCodeSymbol on the page). */}
      <Row>
        <ArtPeeks count={ART_MODE_EXAMPLES.length}>
          <ul className="qx-art-grid">
            {ART_MODE_EXAMPLES.map((example) => (
              <li key={example.id}>
                <div className="qx-art-pic">
                  <img
                    alt={t(`alt.${example.id}`)}
                    decoding="async"
                    height={512}
                    loading="lazy"
                    src={artModeExampleSrc(example.id)}
                    width={512}
                  />
                  <ArtCode className="qx-art-peek" />
                  <span className="qx-tag">
                    {t(example.mode === "scene" ? "scene" : "photo")}
                  </span>
                </div>
                <p>{t(`caption.${example.id}`)}</p>
              </li>
            ))}
          </ul>
        </ArtPeeks>
      </Row>
    </section>
  );
}
