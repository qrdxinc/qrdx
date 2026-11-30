"use client";

import { track } from "@repo/analytics";
import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { Diamonds } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { useAvailability } from "@/components/availability-provider";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import { pricingHref } from "@/lib/checkout-surface";
import { useSubscription } from "@/lib/hooks/use-subscription";

interface GetProCTAProps extends React.ComponentProps<typeof Button> {}

export function GetProCTA({ className, ...props }: GetProCTAProps) {
  const t = useTranslations("nav.getProCta");
  const { subscriptionStatus, isPending } = useSubscription();
  // Only where the plans are sold and /pricing is here.
  const { showsPricing } = useAvailability();
  const isPro = subscriptionStatus?.isSubscribed ?? false;

  if (isPending || isPro || !showsPricing) {
    return null;
  }

  return (
    <Button
      variant="ghost"
      className={cn(
        "text-primary animate-in fade-in-50 bg-primary/10 hover:bg-primary hover:text-primary-foreground shadow-none duration-300",
        className,
      )}
      asChild
      {...props}
    >
      <Link
        href={pricingHref("header_get_pro")}
        onClick={() => track("pricing_opened", { surface: "header_get_pro" })}
      >
        <Diamonds className="h-4 w-4" />
        {t("getPro")}
      </Link>
    </Button>
  );
}
