import { ogSize, renderPageOgImage } from "@repo/design-system/og/brand";
import { getTranslations } from "next-intl/server";
import { ogTextLocale } from "@/lib/i18n/og-locale";
import { requireLocaleParam } from "@/lib/i18n/static-params";
import { onDemandParams } from "@/lib/static-params";

export const alt = "QR Sekai: 3D QR code scenes from QRdx";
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
    namespace: "ogImages.qrScenes",
  });
  return renderPageOgImage({
    label: t("label"),
    title: t("title"),
    description: t("description"),
    footer: t("footer"),
  });
}
