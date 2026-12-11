import { AI_REQUEST_FREE_TIER_LIMIT } from "@repo/config";
import { ArrowRight } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { PageHero } from "@/components/clean/parts";
import { PageSkeleton, SkeletonProvider } from "@/components/clean/skeleton";
import { ClientMessages } from "@/components/i18n/client-messages";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import { isArtAvailable } from "@/lib/ai/art-availability";
import { AI_CHAT_NAMESPACES } from "@/lib/i18n/playground";
import { AIChatHeroSample } from "../components/ai-chat-hero-sample";

/**
 * /ai while it loads: the page itself (./page.tsx), its hero from the real
 * copy and the prompt box from a sample (AIChatHeroSample), drawn as bars
 * in the clean look. Under the box, the art link where art is offered; not
 * the upgrade line, which most visitors (signed out) never get.
 */
export default function Loading() {
  const t = useTranslations("ai");
  const names = useTranslations("footer.links");
  // The shared "Loading…" string; the ai namespace has none of its own.
  const loading = useTranslations("app.dashboard.loading");
  return (
    <main className="flex w-full flex-col">
      <SkeletonProvider>
        <PageSkeleton label={loading("loading")}>
          <PageHero
            eyebrow={names("aiThemes")}
            lede={t("metaDescription", { count: AI_REQUEST_FREE_TIER_LIMIT })}
            title={t("chat.heading")}
          >
            <div className="qx-ai">
              <ClientMessages namespaces={AI_CHAT_NAMESPACES}>
                <AIChatHeroSample />
              </ClientMessages>
              {isArtAvailable && (
                <p className="qx-note">
                  <Link href="/ai/art">
                    {t("artLink")}
                    <ArrowRight
                      aria-hidden
                      className="hc-ix rtl:-scale-x-100"
                    />
                  </Link>
                </p>
              )}
            </div>
          </PageHero>
        </PageSkeleton>
      </SkeletonProvider>
    </main>
  );
}
