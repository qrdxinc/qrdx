"use client";

import { track } from "@repo/analytics";
import { Close } from "@repo/design-system/components/icons";
import { Button } from "@repo/design-system/components/ui/button";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { CheckoutButtons } from "@/components/billing/checkout-buttons";
import { LocaleLink } from "@/components/i18n/locale-link";
import { AI_ART_PER_MONTH } from "@/lib/plan-allowances";
import { parseLinkUrl, playgroundHref } from "@/lib/playground-links";
import {
  dismissPostDownloadUpgrade,
  isPostDownloadUpgradeDismissed,
} from "@/lib/post-download-upgrade";
import type { AIArtCredits } from "./config";
import { useArtUpgrade } from "./use-art-upgrade";

/**
 * After a Free account downloads its art: Pro, opened from here, and the way
 * to the same link and style as a dynamic code. Only a web address gets that
 * way: a playground link carries nothing else (lib/playground-links.ts).
 * Rendered once the download was made.
 */
export function ArtDownloadOffer({
  credits,
  text,
  style,
}: {
  credits: AIArtCredits | null;
  /** What the art's code encodes */
  text: string;
  /** The style preset it was painted in, when it was one */
  style: string | null;
}) {
  const t = useTranslations("aiArt.aiArtResult.afterDownload");
  const free = credits?.plan === "free";
  const [dismissed, setDismissed] = useState(isPostDownloadUpgradeDismissed);
  const { offer, waiting } = useArtUpgrade(credits, free && !dismissed);
  const url = parseLinkUrl(text);
  const shown = free && !dismissed && (offer || url !== null);
  useEffect(() => {
    if (shown) {
      track("post_download_upgrade_shown", { surface: "ai_art_download" });
    }
  }, [shown]);

  if (!shown) return null;
  return (
    <div
      className="flex items-start gap-3 rounded-lg border p-4"
      data-testid="art-download-offer"
      role="status"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        {url && (
          <div className="flex flex-col items-start gap-2">
            <p className="text-sm text-pretty">{t("staticNote")}</p>
            <Button asChild>
              <LocaleLink
                href={playgroundHref({
                  tab: "art",
                  art: "ai",
                  artStyle: style ?? undefined,
                  url,
                  open: "dynamic",
                })}
                onClick={() =>
                  track("ai_art_dynamic_bridge_clicked", {
                    ...(style && { style }),
                  })
                }
              >
                {t("makeDynamic")}
              </LocaleLink>
            </Button>
          </div>
        )}
        {offer && (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-pretty">
              {t("pro", { count: AI_ART_PER_MONTH.pro })}
            </p>
            <CheckoutButtons
              size="sm"
              surface="ai_art_download"
              waiting={waiting}
            />
          </div>
        )}
      </div>
      <Button
        aria-label={t("dismiss")}
        className="text-muted-foreground hover:text-foreground size-7 shrink-0"
        onClick={() => {
          dismissPostDownloadUpgrade();
          setDismissed(true);
        }}
        size="icon"
        title={t("dismiss")}
        type="button"
        variant="ghost"
      >
        <Close aria-hidden className="size-3.5" />
      </Button>
    </div>
  );
}
