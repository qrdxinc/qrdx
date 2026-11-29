"use client";

import { PRO_PREVIEW_DAYS } from "@repo/config";
import { toast } from "@repo/design-system";
import { ModuleOrbit } from "@repo/design-system/components/loaders";
import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { type ComponentProps, useState } from "react";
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
  /** The line under it: no card, AI stays at Free's */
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

  const start = async () => {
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
      {note && (
        <p className="text-muted-foreground text-xs text-pretty">
          {t("note", { freezeFromDate: FREEZE_EFFECTIVE_DATE_LABEL })}
        </p>
      )}
    </div>
  );
}
