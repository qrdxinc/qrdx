"use client";

// POWER10-WAIVER: Rule 5 — React render and hooks; eligibility is checked by
// shouldOfferPostDownloadUpgrade, and a missing offer returns null.

import { track } from "@repo/analytics";
import { authClient } from "@repo/auth/client";
import { Close } from "@repo/design-system/components/icons";
import { Badge } from "@repo/design-system/components/ui/badge";
import { Button } from "@repo/design-system/components/ui/button";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useAvailability } from "@/components/availability-provider";
import {
  CheckoutButtons,
  useCheckoutChoice,
} from "@/components/billing/checkout-buttons";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import { pricingHref } from "@/lib/checkout-surface";
import { useSubscription } from "@/lib/hooks/use-subscription";
import {
  dismissPostDownloadUpgrade,
  isPostDownloadUpgradeDismissed,
  markPostDownloadUpgradeShown,
  POST_DOWNLOAD_SURFACE,
  shouldOfferPostDownloadUpgrade,
  wasPostDownloadUpgradeShown,
} from "@/lib/post-download-upgrade";
import {
  displayPlanAmount,
  formatPrice,
  type PricingCurrency,
  WINTER30_CODE,
  WINTER30_PERCENT,
  winter30Active,
} from "@/lib/pricing";
import { FREE_SCAN_HISTORY_MONTHS } from "@/lib/scan-history";
import { usePostDownloadUpgradeStore } from "@/store/post-download-upgrade-store";

export interface PostDownloadUpgradeCopy {
  saleOn: boolean;
  saleMonth: string;
  saleYear: string;
  listMonth: string;
  listYear: string;
}

/**
 * The dismissible offer itself. Tests render this with saleOn true or false;
 * the host decides whether a Free account sees it after a download.
 */
export function PostDownloadUpgrade({
  copy,
  onDismiss,
  onCta,
}: {
  copy: PostDownloadUpgradeCopy;
  onDismiss: () => void;
  onCta?: () => void;
}) {
  const t = useTranslations("nav.postDownloadUpgrade");
  // The checkout buttons carry the sale's badge and prices themselves.
  const checkout = useCheckoutChoice("pro").choice.kind !== "none";
  if (!copy.listMonth || !copy.listYear) return null;

  const body = copy.saleOn
    ? t("saleBody", {
        percent: WINTER30_PERCENT,
        code: WINTER30_CODE,
        saleMonth: copy.saleMonth,
        saleYear: copy.saleYear,
        month: copy.listMonth,
        year: copy.listYear,
      })
    : t("body", { month: copy.listMonth, year: copy.listYear });

  return (
    <div
      className="bg-background pointer-events-auto fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-lg rounded-lg border p-4 shadow-lg sm:inset-x-auto sm:end-4 sm:bottom-20"
      data-testid="post-download-upgrade"
      role="status"
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1 space-y-2">
          {copy.saleOn && !checkout ? (
            <Badge variant="outline">
              {t("saleBadge", {
                code: WINTER30_CODE,
                percent: WINTER30_PERCENT,
              })}
            </Badge>
          ) : null}
          <p className="text-sm font-medium">{t("title")}</p>
          <p className="text-muted-foreground text-sm text-pretty">{body}</p>
          <ul className="text-muted-foreground list-disc space-y-1 ps-4 text-xs">
            <li>{t("unlimitedDynamic")}</li>
            <li>{t("fullAnalytics", { months: FREE_SCAN_HISTORY_MONTHS })}</li>
          </ul>
          <CheckoutButtons
            fallback={
              <Button asChild size="sm">
                <Link
                  href={pricingHref(POST_DOWNLOAD_SURFACE)}
                  onClick={() => {
                    track("pricing_opened", { surface: POST_DOWNLOAD_SURFACE });
                    onCta?.();
                  }}
                >
                  {copy.saleOn
                    ? t("saleCta", { code: WINTER30_CODE })
                    : t("cta")}
                </Link>
              </Button>
            }
            onNavigate={onCta}
            size="sm"
            surface={POST_DOWNLOAD_SURFACE}
          />
        </div>
        <Button
          aria-label={t("dismiss")}
          className="text-muted-foreground hover:text-foreground size-7 shrink-0"
          onClick={onDismiss}
          size="icon"
          title={t("dismiss")}
          type="button"
          variant="ghost"
        >
          <Close aria-hidden className="size-3.5" />
        </Button>
      </div>
    </div>
  );
}

function priceCopy(
  currency: PricingCurrency,
  locale: string,
  now: Date,
): PostDownloadUpgradeCopy {
  const month = displayPlanAmount("pro", "month", currency, now);
  const year = displayPlanAmount("pro", "year", currency, now);
  const saleOn =
    winter30Active(now) && month.sale !== null && year.sale !== null;
  return {
    saleOn,
    saleMonth: formatPrice(month.sale ?? month.list, currency, locale),
    saleYear: formatPrice(year.sale ?? year.list, currency, locale),
    listMonth: formatPrice(month.list, currency, locale),
    listYear: formatPrice(year.list, currency, locale),
  };
}

/**
 * After a successful QR download, a Free account sees the upgrade offer.
 * Hidden for signed-out visitors (they get the existing sign-up nudge) and
 * for paying Pro and Business accounts.
 */
export function PostDownloadUpgradeHost({ now }: { now?: Date } = {}) {
  const locale = useLocale();
  const { showsPricing } = useAvailability();
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const signedIn = Boolean(session?.user);
  const { subscriptionStatus, isPending: subscriptionPending } =
    useSubscription({ enabled: signedIn });
  const wanted = usePostDownloadUpgradeStore((state) => state.wanted);
  const clear = usePostDownloadUpgradeStore((state) => state.clear);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!wanted) {
      setVisible(false);
      return;
    }
    // Already on screen: a later storage read must not hide it.
    if (visible) return;
    const allowed = shouldOfferPostDownloadUpgrade({
      signedIn,
      sessionPending,
      plan: subscriptionStatus?.plan ?? null,
      subscriptionPending: signedIn ? subscriptionPending : false,
      showsPricing,
      dismissed: isPostDownloadUpgradeDismissed(),
      shownThisVisit: wasPostDownloadUpgradeShown(),
    });
    if (sessionPending || (signedIn && subscriptionPending)) return;
    if (!allowed) {
      clear();
      setVisible(false);
      return;
    }
    markPostDownloadUpgradeShown();
    track("post_download_upgrade_shown", { surface: POST_DOWNLOAD_SURFACE });
    setVisible(true);
  }, [
    wanted,
    signedIn,
    sessionPending,
    subscriptionPending,
    subscriptionStatus?.plan,
    showsPricing,
    clear,
    visible,
  ]);

  if (!(wanted && visible)) return null;

  const currency = subscriptionStatus?.currency ?? "USD";
  const copy = priceCopy(currency, locale, now ?? new Date());

  return (
    <PostDownloadUpgrade
      copy={copy}
      onCta={() => {
        clear();
        setVisible(false);
      }}
      onDismiss={() => {
        dismissPostDownloadUpgrade();
        clear();
        setVisible(false);
      }}
    />
  );
}
