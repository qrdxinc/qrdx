import { localizePath } from "@repo/i18n/paths";
import { ArrowRight } from "iconsax-reactjs";
import { useLocale, useTranslations } from "next-intl";
import { QRCodeSVG } from "qrdx";
import { LocaleLink } from "@/components/i18n/locale-link";
import { env } from "@/env";
import { PLAYGROUND_PATH } from "@/lib/playground-links";
import { QR_DEFAULTS } from "@/lib/qr-image-url";
import { CtaGate } from "./cta-gate";
import { CtaPricingLink } from "./cta-pricing-link";

/**
 * The closing row on the public pages, the marketing site's (styles/clean.css
 * .hc-end): after a band, the section-size heading, one sentence and two
 * buttons (pricing where the plans are sold here, CtaPricingLink, then the
 * editor) at the left, and at the right a real code for the editor's address
 * in the page's language on this deployment, square, dark on white, with its
 * quiet zone, inside the four corner marks a phone camera draws round a code
 * it reads. Pointing a phone at it opens the editor. Not on the quiet pages
 * (cta-gate.tsx).
 */
export function CTASection() {
  const t = useTranslations("cta");
  const locale = useLocale();
  const editor = new URL(
    localizePath(PLAYGROUND_PATH, locale),
    env.NEXT_PUBLIC_APP_URL,
  );

  return (
    <CtaGate>
      <section id="cta" aria-labelledby="cta-heading" className="w-full">
        <div aria-hidden className="hc-row hc-band hc-rule-t">
          <div className="hc-in" />
        </div>
        <div className="hc-row">
          <div className="hc-in hc-end">
            <div className="hc-head">
              <h2 id="cta-heading">{t("title")}</h2>
              <p className="hc-sub">{t("subtext")}</p>
              {/* The secondary first, as in every section's head. */}
              <div className="hc-btns">
                <CtaPricingLink>{t("secondary")}</CtaPricingLink>
                <LocaleLink className="hc-b pri" href={PLAYGROUND_PATH}>
                  {t("button")}
                  <ArrowRight aria-hidden className="hc-ix go" />
                </LocaleLink>
              </div>
            </div>
            <div className="hc-code">
              <span className="hc-fc">
                <QRCodeSVG
                  aria-hidden="true"
                  bgColor="#ffffff"
                  bodyPattern={QR_DEFAULTS.body}
                  cornerEyeDotPattern={QR_DEFAULTS.dot}
                  cornerEyePattern={QR_DEFAULTS.eye}
                  fgColor="#0b0b0c"
                  level={QR_DEFAULTS.level}
                  margin={2}
                  size={200}
                  value={editor.href}
                />
              </span>
              <p>
                {editor.host}
                {editor.pathname}
              </p>
            </div>
          </div>
        </div>
      </section>
    </CtaGate>
  );
}
