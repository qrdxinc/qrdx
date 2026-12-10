import { ArrowRight } from "iconsax-reactjs";
import { getTranslations } from "next-intl/server";
import { LostCode } from "@/components/clean/lost-code";
import { Eyebrow, Row } from "@/components/clean/parts";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import { MarketingShell } from "@/components/sections/marketing-shell";
import { env } from "@/env";
import { TrackOnMount } from "@/lib/analytics/react";
import { playgroundHref, withHandoffRef } from "@/lib/playground-links";

/**
 * The 404: app/(app)/not-found.tsx, app/[lang]/not-found.tsx and
 * app/global-not-found.tsx (and the stats and hosted-page 404s that reuse
 * them), as the marketing site's clean 404: inside the public pages' header
 * and footer, a real code for /m/lost on its grey cell beside the words and
 * the ways back (styles/clean-pages.css .qx-nf). No closing row.
 */
export async function NotFoundScreen() {
  const t = await getTranslations("contentPages.notFound");
  const lost = new URL("/m/lost", env.NEXT_PUBLIC_APP_URL);
  return (
    <MarketingShell closing={false}>
      <main className="flex w-full flex-1 flex-col">
        <TrackOnMount event="404_viewed" props={{ area: "site" }} />
        <Row aria-labelledby="nf-h" as="section" inner="qx-nf">
          <div className="qx-nf-code">
            <LostCode
              hint={t("scanHint")}
              href={lost.href}
              label={`${lost.host}${lost.pathname}`}
            />
            <p>
              {lost.host}
              {lost.pathname}
            </p>
          </div>
          <div className="hc-ph qx-nf-text">
            <Eyebrow>{t("label")} · 404</Eyebrow>
            <h1 id="nf-h">{t("title")}</h1>
            <p className="hc-lede">{t("lede")}</p>
            <div className="hc-btns">
              <Link className="hc-b sec" href="/docs">
                {t("docs")}
              </Link>
              <Link
                className="hc-b sec"
                href={withHandoffRef(playgroundHref(), "not-found")}
              >
                {t("playground")}
              </Link>
              <Link className="hc-b pri" href="/">
                {t("home")}
                <ArrowRight aria-hidden className="hc-ix go" />
              </Link>
            </div>
          </div>
        </Row>
      </main>
    </MarketingShell>
  );
}
