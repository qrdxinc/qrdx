// Scene and photo modes on /ai/art: what they make, as real examples from
// the pipeline (art-mode-examples-data.ts). A server component.

import type { Locale } from "@repo/i18n/config";
import { getTranslations } from "next-intl/server";
import { Row, SectionHead } from "@/components/clean/parts";
import { ART_MODE_EXAMPLES, artModeExampleSrc } from "./art-mode-examples-data";

export async function ArtModeExamples({ locale }: { locale: Locale }) {
  const t = await getTranslations({
    locale,
    namespace: "aiArt.artModes.examples",
  });
  return (
    <section aria-labelledby="scene-and-photo">
      <SectionHead
        eyebrow={t("eyebrow")}
        id="scene-and-photo"
        sub={t("description")}
        title={t("title")}
      />
      {/* One ruled row of real results; the pictures keep their edge: they
          are the art itself. */}
      <Row>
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
                <span className="qx-tag">
                  {t(example.mode === "scene" ? "scene" : "photo")}
                </span>
              </div>
              <p>{t(`caption.${example.id}`)}</p>
            </li>
          ))}
        </ul>
      </Row>
    </section>
  );
}
