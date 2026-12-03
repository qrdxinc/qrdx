import { ogSize, renderPageOgImage } from "@repo/design-system/og/brand";
import { getTranslations } from "next-intl/server";
import { AI_ART_PRESET_COUNT } from "@/components/sections/ai-art/preset-meta";
import { isArtConfigured } from "@/lib/ai/art";
import { ART_MODEL_LABEL } from "@/lib/ai/art-models";
import { ogTextLocale } from "@/lib/i18n/og-locale";
import { requireLocaleParam } from "@/lib/i18n/static-params";
import { PLAN_LIMITS } from "@/lib/plans";
import { onDemandParams } from "@/lib/static-params";

export const alt = "Scannable QR code art from QRdx";
export const size = ogSize;
export const contentType = "image/png";

// Same switch as the page: AI art only where this deployment offers it.
export function generateStaticParams() {
  return onDemandParams();
}

export default async function Image({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  await requireLocaleParam(params);
  const t = await getTranslations({
    locale: await ogTextLocale(params),
    namespace: "ogImages",
  });
  return isArtConfigured
    ? renderPageOgImage({
        label: t("aiArt.label"),
        title: t("aiArt.title"),
        description: t("aiArt.description", {
          model: ART_MODEL_LABEL,
          count: AI_ART_PRESET_COUNT,
        }),
        footer: t("aiArt.footer", { count: PLAN_LIMITS.free.aiArtPerMonth }),
      })
    : renderPageOgImage({
        label: t("qrArt.label"),
        title: t("qrArt.title"),
        description: t("qrArt.description"),
      });
}
