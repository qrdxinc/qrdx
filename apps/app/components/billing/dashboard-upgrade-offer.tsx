"use client";

// POWER10-WAIVER: Rule 5 — React render and hooks; eligibility is checked by
// shouldOfferDashboardUpgrade, and a missing offer returns null.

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
import {
  checkoutSurfaceForPlacement,
  type DashboardUpgradePlacement,
  dismissDashboardUpgradeOffer,
  isDashboardUpgradeOfferDismissed,
  markDashboardUpgradeOfferShown,
  shouldOfferDashboardUpgrade,
  wasDashboardUpgradeOfferShown,
} from "@/lib/dashboard-upgrade-offer";
import { FREE_DYNAMIC_CODES, FREE_HOSTED_PAGES } from "@/lib/free-plan-limits";
import { useSubscription } from "@/lib/hooks/use-subscription";
import {
  displayPlanAmount,
  formatPrice,
  type Plan,
  type PricingCurrency,
  WINTER30_CODE,
  WINTER30_PERCENT,
  winter30Active,
} from "@/lib/pricing";

export interface DashboardUpgradeOfferCopy {
  saleOn: boolean;
  saleMonth: string;
  saleYear: string;
  listMonth: string;
  listYear: string;
}

/**
 * The dismissible offer itself. Tests render this with saleOn true or false;
 * the host decides whether a Free account sees it.
 */
export function DashboardUpgradeOffer({
  copy,
  placement,
  onDismiss,
  onCta,
}: {
  copy: DashboardUpgradeOfferCopy;
  placement: DashboardUpgradePlacement;
  onDismiss: () => void;
  onCta?: () => void;
}) {
  const t = useTranslations("nav.dashboardUpgradeOffer");
  const surface = checkoutSurfaceForPlacement(placement);
  // The checkout buttons carry the sale's badge and prices themselves.
  const checkout = useCheckoutChoice("pro").choice.kind !== "none";
  if (!copy.listMonth || !copy.listYear) return null;
  if (placement !== "codes" && placement !== "usage") return null;

  const body = copy.saleOn
    ? t("saleBody", {
        codes: FREE_DYNAMIC_CODES,
        pages: FREE_HOSTED_PAGES,
        code: WINTER30_CODE,
        saleMonth: copy.saleMonth,
        saleYear: copy.saleYear,
        month: copy.listMonth,
        year: copy.listYear,
      })
    : t("body", {
        codes: FREE_DYNAMIC_CODES,
        pages: FREE_HOSTED_PAGES,
        month: copy.listMonth,
        year: copy.listYear,
      });

  const clicked = () => {
    track("upgrade_offer_clicked", { placement });
    onCta?.();
  };

  return (
    <div
      className="rounded-lg border p-4"
      data-placement={placement}
      data-testid="dashboard-upgrade-offer"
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
          <CheckoutButtons
            fallback={
              <Button asChild>
                <Link
                  href={pricingHref(surface)}
                  onClick={() => {
                    track("pricing_opened", { surface });
                    clicked();
                  }}
                >
                  {copy.saleOn
                    ? t("saleCta", { code: WINTER30_CODE })
                    : t("cta")}
                </Link>
              </Button>
            }
            onClick={clicked}
            surface={surface}
          />
          <p>
            <Link
              className="text-muted-foreground text-xs underline underline-offset-4"
              href={pricingHref(surface)}
              onClick={() => {
                track("pricing_opened", { surface });
                clicked();
              }}
            >
              {t("comparePlans")}
            </Link>
          </p>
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
): DashboardUpgradeOfferCopy {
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
 * A Free account sees the upgrade offer next to its limits. Hidden for
 * signed-out visitors, paying Pro and Business accounts, and people who
 * cannot change this workspace's plan.
 */
export function DashboardUpgradeOfferHost({
  placement,
  plan,
  canUpgrade,
  now,
}: {
  placement: DashboardUpgradePlacement;
  plan: Plan;
  canUpgrade: boolean;
  now?: Date;
}) {
  const locale = useLocale();
  const { showsPricing } = useAvailability();
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const signedIn = Boolean(session?.user);
  const { subscriptionStatus, isPending: subscriptionPending } =
    useSubscription({ enabled: signedIn });
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const allowed = shouldOfferDashboardUpgrade({
      signedIn,
      sessionPending,
      plan,
      accountPlan: subscriptionStatus?.plan ?? null,
      subscriptionPending: signedIn ? subscriptionPending : false,
      showsPricing,
      canUpgrade,
      dismissed: dismissed || isDashboardUpgradeOfferDismissed(placement),
    });
    if (sessionPending || (signedIn && subscriptionPending)) return;
    if (!allowed) {
      setVisible(false);
      return;
    }
    if (!wasDashboardUpgradeOfferShown(placement)) {
      markDashboardUpgradeOfferShown(placement);
      track("upgrade_offer_shown", { placement });
    }
    setVisible(true);
  }, [
    signedIn,
    sessionPending,
    subscriptionPending,
    subscriptionStatus?.plan,
    plan,
    canUpgrade,
    placement,
    dismissed,
    showsPricing,
  ]);

  if (!visible) return null;

  const currency = subscriptionStatus?.currency ?? "USD";
  const copy = priceCopy(currency, locale, now ?? new Date());

  return (
    <DashboardUpgradeOffer
      copy={copy}
      onDismiss={() => {
        track("upgrade_offer_dismissed", { placement });
        dismissDashboardUpgradeOffer(placement);
        setDismissed(true);
        setVisible(false);
      }}
      placement={placement}
    />
  );
}
