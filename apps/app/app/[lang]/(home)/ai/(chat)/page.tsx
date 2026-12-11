import { AI_REQUEST_FREE_TIER_LIMIT } from "@repo/config";
import { ArrowRight } from "iconsax-reactjs";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageHero } from "@/components/clean/parts";
import { ClientMessages } from "@/components/i18n/client-messages";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import { isArtAvailable } from "@/lib/ai/art-availability";
import { localizedMetadata } from "@/lib/i18n/metadata";
import { AI_CHAT_NAMESPACES } from "@/lib/i18n/playground";
import { requireLocale } from "@/lib/i18n/server";
import { AIAnnouncement } from "../components/ai-announcement";
import { AIChatHero } from "../components/ai-chat-hero";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await requireLocale();
  const t = await getTranslations({ locale, namespace: "ai" });
  return localizedMetadata({
    locale,
    path: "/ai",
    title: t("metaTitle"),
    description: t("metaDescription", { count: AI_REQUEST_FREE_TIER_LIMIT }),
    keywords: KEYWORDS,
    ownOgImage: true,
  });
}

const KEYWORDS = [
  "ai qr code generator",
  "ai qr code design",
  "ai qr code maker",
  "branded qr codes",
  "qr code style generator",
  "custom qr code ai",
];

export default async function AiPage() {
  const locale = await requireLocale();
  const [t, names] = await Promise.all([
    getTranslations({ locale, namespace: "ai" }),
    getTranslations({ locale, namespace: "footer.links" }),
  ]);
  return (
    <main className="flex w-full flex-col">
      {/* The prompt is the page: the hero's actions are the box itself. */}
      <PageHero
        eyebrow={names("aiThemes")}
        title={t("chat.heading")}
        lede={t("metaDescription", { count: AI_REQUEST_FREE_TIER_LIMIT })}
      >
        <div className="qx-ai">
          <ClientMessages namespaces={AI_CHAT_NAMESPACES}>
            <AIChatHero />
            <AIAnnouncement />
          </ClientMessages>
          {isArtAvailable && (
            <p className="qx-note">
              <Link href="/ai/art">
                {t("artLink")}
                <ArrowRight aria-hidden className="hc-ix rtl:-scale-x-100" />
              </Link>
            </p>
          )}
        </div>
      </PageHero>
    </main>
  );
}
