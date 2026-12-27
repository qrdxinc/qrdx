import { JsonLd } from "@repo/design-system/components/seo/json-ld";
import { localizeHref } from "@repo/i18n/paths";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ClientMessages } from "@/components/i18n/client-messages";
import { COMBINATION_COUNT, RELEASED_SCENES } from "@/components/scene/catalog";
import { generatedScenesBuilt } from "@/components/scene/generated/adapter";
import { SCENES_PAGE_MESSAGES } from "@/components/scene/page-messages";
import { QrScenesTool } from "@/components/scene/qr-scenes-tool";
import { breadcrumbSchema } from "@/components/sections/tools/json-ld";
import { isFeatureAvailable } from "@/lib/feature-availability";
import { localizedMetadata } from "@/lib/i18n/metadata";
import { requireLocale } from "@/lib/i18n/server";
import { baseUrl } from "@/lib/metadata";
import { organizationId, organizationSchema } from "@/lib/seo-schema";

// QR Sekai at /sekai, in every language (packages/i18n/localized-paths.json):
// the 3D scenes in the playground's own shell and nothing else (owner
// decisions, 16 and 23 Dec 2026), outside app/[lang]/playground's layout so
// it carries none of the editor's code. Its old addresses, /playground/scenes
// and /qr-scenes, redirect here with their query (lib/moved-pages.ts); the
// link rides in the hash.

// The page's server actions get this long: publishing a generated scene to
// the community runs its scan check (up to 25 s; actions/community-scenes.ts).
export const maxDuration = 60;

export async function generateMetadata(): Promise<Metadata> {
  const locale = await requireLocale();
  const t = await getTranslations({ locale, namespace: "qrScenes" });
  return localizedMetadata({
    locale,
    path: "/sekai",
    title: t("metaTitle"),
    description: t("metaDescription"),
    ownOgImage: true,
  });
}

export default async function QrScenesPage() {
  const locale = await requireLocale();
  const [t, common, playground] = await Promise.all([
    getTranslations({ locale, namespace: "qrScenes" }),
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "playground" }),
  ]);
  const path = localizeHref("/sekai", locale);
  // Generate is named only where this server offers it (released, its key
  // and switch, and the scenes' kit adapter built); the built-in scenes stay
  // free
  const generateOffered =
    isFeatureAvailable("sceneGenerate") && generatedScenesBuilt();
  return (
    <>
      <JsonLd data={organizationSchema} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: "QR Sekai",
          alternateName: "QRdx 3D QR code scenes",
          url: new URL(path, baseUrl).toString(),
          applicationCategory: "DesignApplication",
          operatingSystem: "Any (web browser)",
          browserRequirements: "Requires WebGL for the 3D scenes",
          isAccessibleForFree: true,
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
          provider: { "@id": organizationId },
          featureList: [
            `${RELEASED_SCENES.length} 3D scenes that turn to face you as a QR code for your link, in ${COMBINATION_COUNT} combinations of colour, light and backdrop`,
            "A plain static QR code for the link exactly as typed",
            "Scan score of the scene facing you",
            "Download the scene as a PNG facing you or at an angle, a short video of the turn, and the plain code as a PNG or SVG",
            "An embed code for any website",
            "A share link that keeps the link in the URL hash",
            ...(generateOffered
              ? [
                  "Generate a 3D scene from a description with AI, checked to scan before it shows (Pro and Business plans)",
                ]
              : []),
          ],
        }}
      />
      <JsonLd
        data={breadcrumbSchema([
          { name: common("home"), path: localizeHref("/", locale) },
          {
            name: playground("heading"),
            path: localizeHref("/playground", locale),
          },
          { name: t("title"), path },
        ])}
      />
      <ClientMessages namespaces={SCENES_PAGE_MESSAGES}>
        <QrScenesTool heading={t("title")} />
      </ClientMessages>
    </>
  );
}
