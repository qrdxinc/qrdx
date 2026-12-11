import { AI_REQUEST_FREE_TIER_LIMIT } from "@repo/config";
import { ogSize, renderPageOgImage } from "@repo/design-system/og/brand";
import { getTranslations } from "next-intl/server";
import { ogTextLocale } from "@/lib/i18n/og-locale";
import { requireLocaleParam } from "@/lib/i18n/static-params";
import { onDemandParams } from "@/lib/static-params";

export const alt = "The QRdx AI QR code designer";
export const size = ogSize;
export const contentType = "image/png";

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
    namespace: "ogImages.ai",
  });
  return renderPageOgImage({
    label: t("label"),
    title: t("title"),
    description: t("description"),
    footer: t("footer", { limit: AI_REQUEST_FREE_TIER_LIMIT }),
  });
}
