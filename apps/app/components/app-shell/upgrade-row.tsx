"use client";

import { track } from "@repo/analytics";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@repo/design-system/components/ui/tooltip";
import { Crown1 } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import {
  type CheckoutOpen,
  upgradeTo,
} from "@/app/(app)/settings/usage/_lib/meters";
import { LocaleLink } from "@/components/i18n/locale-link";
import { pricingHref } from "@/lib/checkout-surface";
import type { Plan } from "@/lib/pricing";

/**
 * The sidebar's Upgrade row: Free workspaces, for the people who can change
 * the plan (owners and billing members), while checkout sells Pro.
 */
export function showsSidebarUpgrade({
  plan,
  canUpgrade,
  checkoutOpen,
}: {
  plan: Plan;
  canUpgrade: boolean;
  checkoutOpen: CheckoutOpen;
}): boolean {
  return plan === "free" && upgradeTo("pro", canUpgrade, checkoutOpen) !== null;
}

/** A quiet row above the workspace switcher, linking to /pricing. */
export function UpgradeRow({
  collapsed,
  onNavigate,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const t = useTranslations("app.shell.appSidebar");
  const link = (
    <LocaleLink
      aria-label={collapsed ? t("upgradeToPro") : undefined}
      className="qa-it"
      href={pricingHref("sidebar_upgrade")}
      onClick={() => {
        track("pricing_opened", { surface: "sidebar_upgrade" });
        onNavigate?.();
      }}
    >
      <Crown1 aria-hidden />
      {!collapsed && <span>{t("upgrade")}</span>}
    </LocaleLink>
  );
  if (!collapsed) return link;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">{t("upgradeToPro")}</TooltipContent>
    </Tooltip>
  );
}
