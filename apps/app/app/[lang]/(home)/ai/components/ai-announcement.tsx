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
    <div className="mx-auto max-w-3xl">
      <Link
        href={pricingHref("ai_page")}
        className="group bg-muted flex items-center justify-between gap-2 rounded-full px-2 py-1.5 shadow-sm transition-all duration-200 hover:shadow-md"
      >
        <span className="text-muted-foreground group-hover:text-foreground text-sm font-medium transition-colors">
          {t("upgrade")}
        </span>

        {/* Points up and forward, then forward on hover; mirrored right to left. */}
        <ArrowRight className="text-muted-foreground group-hover:text-foreground size-4 -rotate-45 transition-all group-hover:rotate-0 rtl:-scale-x-100 rtl:rotate-45 rtl:group-hover:rotate-0" />
      </Link>
    </div>
  );
}
