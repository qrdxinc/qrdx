"use client";

import { track, trackOncePerPageview } from "@repo/analytics";
import { PRO_PREVIEW_DAYS } from "@repo/config";
import { toast } from "@repo/design-system";
import { ModuleOrbit } from "@repo/design-system/components/loaders";
import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { type ComponentProps, useEffect, useState } from "react";
import { useLocaleRouter } from "@/components/i18n/locale-link";
import type { KnownCheckoutSurface } from "@/lib/checkout-surface";
import { FREEZE_EFFECTIVE_DATE_LABEL } from "@/lib/freeze/rule";
import { SUBSCRIPTION_STATUS_QUERY_KEY } from "@/lib/hooks/use-subscription";
import {
  proPreviewErrorKey,
  requestProPreview,
} from "@/lib/pro-preview-client";

/** Refusals that mean the page offered a preview it shouldn't have. */
const STALE_OFFER = new Set<string>([
  "ALREADY_USED",
  "NOT_ELIGIBLE",
  "UNAVAILABLE",
]);

/**
 * "Try Pro free for 14 days": starts the signed-in person's Pro preview
 * (POST /api/pro-preview), then refreshes what the page shows (the server
 * components and the cached GET /api/subscription) and says until when it
 * runs. Shown only where offersProPreview (./pro-preview-offer.ts) says so.
 * Records pro_preview_offer_shown once per page view for its `source`, and
 * pro_preview_clicked on press, so an offer nobody saw can be told from one
 * nobody took.
 */
export function ProPreviewButton({
  source,
  onStarted,
  note = true,
  size = "sm",
  variant = "outline",
  className,
}: {
  /** Recorded with the preview (lib/checkout-surface.ts names) */
  source: KnownCheckoutSurface;
  /** After it started (close a dialog) */
  onStarted?: () => void;
  /**
   * The lines under it: no card and nothing charged, then, quieter, how it
   * ends (the freeze, choosing codes to keep, AI at Free's allowance)
   */
  note?: boolean;
  size?: ComponentProps<typeof Button>["size"];
  variant?: ComponentProps<typeof Button>["variant"];
  className?: string;
}) {
  const t = useTranslations("nav.proPreview");
  const format = useFormatter();
  const router = useLocaleRouter();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);

  useEffect(() => {
    trackOncePerPageview("pro_preview_offer_shown", { source });
  }, [source]);

  const start = async () => {
    track("pro_preview_clicked", { source });
    setPending(true);
    const result = await requestProPreview(source);
    setPending(false);
    if (result.ok) {
      toast.success(
        t("started", {
          date: format.dateTime(new Date(result.endsAt), {
            dateStyle: "long",
            timeZone: "UTC",
          }),
        }),
      );
      onStarted?.();
    } else {
      toast.error(t(`errors.${proPreviewErrorKey(result.code)}`));
      // Signed out, too many tries or a hiccup: what the page shows holds.
      if (!STALE_OFFER.has(result.code)) return;
    }
    // The plan, its caps and this offer changed (or weren't what the page
    // thought): read them again.
    void queryClient.invalidateQueries({
      queryKey: [SUBSCRIPTION_STATUS_QUERY_KEY],
    });
    router.refresh();
  };

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Button
        disabled={pending}
        onClick={start}
        size={size}
        type="button"
        variant={variant}
      >
        {pending && <ModuleOrbit aria-hidden />}
        {t("start", { days: PRO_PREVIEW_DAYS })}
      </Button>
      {note && <ProPreviewNote />}
    </div>
  );
}

/**
 * What the preview is, under its button (or under the row it sits in): no
 * card and nothing charged, then, quieter, how it ends. Every fact the
 * offer has to state (lib/pro-preview.ts) is in one of the two lines.
 */
export function ProPreviewNote({ className }: { className?: string }) {
  const t = useTranslations("nav.proPreview");
  // A readable measure under a wide row (Home's card), and the second line
  // at full size on phones, quieter only by its colour there.
  return (
    <div className={cn("max-w-lg space-y-0.5 text-pretty", className)}>
      <p className="text-muted-foreground text-xs">{t("note")}</p>
      <p className="text-muted-foreground/80 text-xs sm:text-[11px] sm:leading-4">
        {t("whenItEnds", { freezeFromDate: FREEZE_EFFECTIVE_DATE_LABEL })}
      </p>
    </div>
  );
}
