"use client";

import { ArrowRight } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { useAvailability } from "@/components/availability-provider";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import { pricingHref } from "@/lib/checkout-surface";
import { useSubscription } from "@/lib/hooks/use-subscription";

export function AIAnnouncement() {
  const t = useTranslations("ai.chat");
  const { subscriptionStatus, isPending } = useSubscription();
  // Only where the plans are sold and /pricing is here.
  const { showsPricing } = useAvailability();
  const isPro = subscriptionStatus?.isSubscribed ?? false;

  if (isPending || isPro || !showsPricing) {
    return null;
  }

  return (
    <p className="qx-note">
      <Link href={pricingHref("ai_page")}>
        {t("upgrade")}
        <ArrowRight aria-hidden className="hc-ix rtl:-scale-x-100" />
      </Link>
    </p>
  );
}
