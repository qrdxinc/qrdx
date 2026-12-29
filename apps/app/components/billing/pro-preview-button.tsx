"use client";

import {
  track,
  trackAdsConversion,
  trackOncePerPageview,
} from "@repo/analytics";
import { PRO_PREVIEW_DAYS, PRO_TRIAL_REMINDER_DAYS } from "@repo/config";
import { toast } from "@repo/design-system";
import { ModuleOrbit } from "@repo/design-system/components/loaders";
import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { type ComponentProps, useEffect, useState } from "react";
import { useAvailability } from "@/components/availability-provider";
import { useLocaleRouter } from "@/components/i18n/locale-link";
import type { KnownCheckoutSurface } from "@/lib/checkout-surface";
import {
  SUBSCRIPTION_STATUS_QUERY_KEY,
  useSubscription,
} from "@/lib/hooks/use-subscription";
import { type BillingInterval, formatPrice, PRICING } from "@/lib/pricing";
import {
  proPreviewErrorKey,
  requestProPreview,
  trialErrorKey,
} from "@/lib/pro-preview-client";
import { startCheckout } from "@/lib/widget-routes/client";
import type { ProOffer } from "./pro-preview-offer";

/** Refusals that mean the page offered a trial it shouldn't have. */
const STALE_OFFER = new Set<string>([
  "trial_used",
  "subscribed",
  "unavailable",
]);

/** Refusals that mean the page offered a preview it shouldn't have. */
const STALE_PREVIEW = new Set<string>([
  "ALREADY_USED",
  "NOT_ELIGIBLE",
  "NOT_AT_LIMIT",
  "UNAVAILABLE",
]);

/**
 * Pro's price after the trial, in the currency checkout charges (GET
 * /api/subscription), as the upgrade buttons show it; null until known.
 */
function useTrialPrice(interval: BillingInterval): string | null {
  const locale = useLocale();
  const { subscriptionStatus } = useSubscription();
  const currency = subscriptionStatus?.currency;
  return currency
    ? formatPrice(PRICING.pro[interval].amounts[currency], currency, locale)
    : null;
}

/**
 * "Try Pro free for 14 days". What it starts is the surface's `offer`
 * (./pro-preview-offer.ts proOfferAt):
 *
 * - "trial" (the default, every surface but the wall): Pro's free trial
 *   (owner decision, 13 Dec 2026). It opens Polar's checkout the way the
 *   upgrade buttons do (./checkout-buttons.tsx, POST
 *   /api/subscription/checkout), with `trial: true`: Polar takes a card,
 *   charges nothing for PRO_PREVIEW_DAYS days, then charges Pro's price for
 *   `interval` unless it's cancelled first. Never a paid checkout from this
 *   button: signed out, it asks to sign in.
 * - "preview" (only where a dynamic-code limit stopped the person; owner
 *   decision, 17 Dec 2026): the free, no-card Pro preview
 *   (lib/pro-preview.ts). It asks POST /api/pro-preview, which checks the
 *   person is eligible and really at that limit, then refreshes what the
 *   page shows (the server components and the cached GET
 *   /api/subscription) and says until when it runs.
 *
 * Either way the server decides; a refusal is said here and, when the
 * offer was stale, what the page shows is read again. Shown only where
 * offersProPreview says so. Records pro_preview_offer_shown once per page
 * view for its `source`, and pro_preview_clicked on press, each with the
 * `offer`, so an offer nobody saw can be told from one nobody took, and a
 * preview from a trial.
 */
export function ProPreviewButton({
  source,
  offer = "preview",
  onStarted,
  note = true,
  size = "sm",
  variant = "outline",
  interval = "month",
  className,
}: {
  /** Recorded on the checkout or the preview (lib/checkout-surface.ts names) */
  source: KnownCheckoutSurface;
  /** What it starts: Pro's card trial, or at the wall the no-card preview */
  offer?: ProOffer;
  /** Before leaving for checkout, or after the preview started (close a dialog) */
  onStarted?: () => void;
  /**
   * The lines under it. A trial: the card, the price after it and how to
   * cancel, then, quieter, AI during it and what cancelling means. A
   * preview: no card and nothing charged, then, quieter, how it ends
   */
  note?: boolean;
  size?: ComponentProps<typeof Button>["size"];
  variant?: ComponentProps<typeof Button>["variant"];
  /** The billing period after the trial: the surface's own choice, else monthly */
  interval?: BillingInterval;
  className?: string;
}) {
  const t = useTranslations("nav.proPreview");
  const format = useFormatter();
  const router = useLocaleRouter();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);

  useEffect(() => {
    trackOncePerPageview("pro_preview_offer_shown", { source, offer });
  }, [source, offer]);
  // Back from Polar, the browser may show this page from its back/forward
  // cache, still waiting: let it be pressed again.
  useEffect(() => {
    const restored = (event: PageTransitionEvent) => {
      if (event.persisted) setPending(false);
    };
    window.addEventListener("pageshow", restored);
    return () => window.removeEventListener("pageshow", restored);
  }, []);

  // The plan, its caps and this offer changed (or weren't what the page
  // thought): read them again.
  const readAgain = () => {
    void queryClient.invalidateQueries({
      queryKey: [SUBSCRIPTION_STATUS_QUERY_KEY],
    });
    router.refresh();
  };

  const startPreview = async () => {
    setPending(true);
    const result = await requestProPreview(source);
    setPending(false);
    if (result.ok) {
      toast.success(
        t("preview.started", {
          date: format.dateTime(new Date(result.endsAt), {
            dateStyle: "long",
            timeZone: "UTC",
          }),
        }),
      );
      onStarted?.();
    } else {
      // The server's message is English; the page may not be.
      toast.error(t(`preview.errors.${proPreviewErrorKey(result.code)}`));
      // Signed out, too many tries or a hiccup: what the page shows holds.
      if (!STALE_PREVIEW.has(result.code)) return;
    }
    readAgain();
  };

  const start = async () => {
    track("pro_preview_clicked", { source, offer });
    if (offer === "preview") {
      await startPreview();
      return;
    }
    setPending(true);
    try {
      const result = await startCheckout({
        plan: "pro",
        interval,
        surface: source,
        trial: true,
      });
      if ("url" in result) {
        // The trial's checkout counts as a checkout started (Google Ads).
        trackAdsConversion("checkout");
        onStarted?.();
        window.location.assign(result.url);
        return;
      }
      setPending(false);
      // The server's message is English; the page may not be.
      toast.error(t(`errors.${trialErrorKey(result.reason)}`));
      // Signed out, too many tries or a hiccup: what the page shows holds.
      if (!(result.reason && STALE_OFFER.has(result.reason))) return;
      // The offer wasn't what the page thought: read it again.
      readAgain();
    } catch {
      setPending(false);
      toast.error(t("errors.failed"));
    }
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
      {note && <ProPreviewNote interval={interval} offer={offer} />}
    </div>
  );
}

// A readable measure under a wide row (Home's card), and the second line
// at full size on phones, quieter only by its colour there.
const NOTE_CLASS = "max-w-lg space-y-0.5 text-pretty";
const QUIET_LINE_CLASS =
  "text-muted-foreground/80 text-xs sm:text-[11px] sm:leading-4";

/**
 * What the offer is, under its button (or under the row it sits in), in
 * two lines that between them state every fact it has to.
 *
 * A trial: a card, Pro's price after it unless it's cancelled in Manage
 * billing before, the reminder email; then, quieter, AI art and chat at
 * Free's allowance during it, and what cancelling means (Free, codes keep
 * redirecting, the freeze from its date). `price`: Pro's price for
 * `interval` when the page already has it (else read like the upgrade
 * buttons').
 *
 * A preview (`offer="preview"`, at the wall): no card and nothing charged;
 * then, quieter, how it ends (codes over Free's limit keep redirecting but
 * are frozen until the person upgrades or chooses which to keep) and AI at
 * Free's allowance.
 *
 * Both say generated 3D scenes come with the first payment where Generate
 * is offered (lib/scenes/allowance.ts: a trial or a preview has none).
 */
export function ProPreviewNote({
  className,
  interval = "month",
  price,
  offer = "preview",
}: {
  className?: string;
  interval?: BillingInterval;
  price?: string;
  offer?: ProOffer;
}) {
  return offer === "preview" ? (
    <PreviewNote className={className} />
  ) : (
    <TrialNote className={className} interval={interval} price={price} />
  );
}

/** The notes' `scenes` argument: "yes" where Generate is offered. */
function useScenesArg(): "yes" | "no" {
  return useAvailability().has("sceneGenerate") ? "yes" : "no";
}

function PreviewNote({ className }: { className?: string }) {
  const t = useTranslations("nav.proPreview.preview");
  const scenes = useScenesArg();
  const month = useTrialPrice("month");
  const year = useTrialPrice("year");
  return (
    <div className={cn(NOTE_CLASS, className)}>
      <p className="text-muted-foreground text-xs">
        {month && year ? t("note", { month, year }) : t("noteNoPrice")}
      </p>
      <p className={QUIET_LINE_CLASS}>{t("whenItEnds", { scenes })}</p>
    </div>
  );
}

function TrialNote({
  className,
  interval,
  price,
}: {
  className?: string;
  interval: BillingInterval;
  price?: string;
}) {
  const t = useTranslations("nav.proPreview");
  const scenes = useScenesArg();
  const read = useTrialPrice(interval);
  const shown = price ?? read;
  return (
    <div className={cn(NOTE_CLASS, className)}>
      <p className="text-muted-foreground text-xs">
        {shown
          ? t("note", {
              price: shown,
              interval,
              reminderDays: PRO_TRIAL_REMINDER_DAYS,
            })
          : t("noteNoPrice", { reminderDays: PRO_TRIAL_REMINDER_DAYS })}
      </p>
      <p className={QUIET_LINE_CLASS}>{t("whenItEnds", { scenes })}</p>
    </div>
  );
}
