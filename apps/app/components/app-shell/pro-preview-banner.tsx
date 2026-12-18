"use client";

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@repo/design-system/components/ui/alert";
import { Button } from "@repo/design-system/components/ui/button";
import { Crown1 } from "iconsax-reactjs";
import { useFormatter, useTranslations } from "next-intl";
import type { CheckoutOpen } from "@/app/(app)/settings/usage/_lib/meters";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import type { Plan } from "@/lib/pricing";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole days remaining until `endsAt` (at least 0). Pure. */
export function proPreviewDaysLeft(
  endsAt: Date,
  now: Date = new Date(),
): number {
  const remaining = endsAt.getTime() - now.getTime();
  if (remaining <= 0) return 0;
  return Math.ceil(remaining / DAY_MS);
}

/**
 * Shown above signed-in pages while a no-card Pro preview is active:
 * displays the remaining trial countdown and a direct path to Polar checkout
 * on Plan & usage before the preview ends.
 */
export function ProPreviewBanner({
  endsAt,
  paidPlan,
  canUpgrade,
  checkoutOpen,
  usageHref,
  now,
}: {
  endsAt: string | null | undefined;
  paidPlan: Plan;
  canUpgrade: boolean;
  checkoutOpen: CheckoutOpen;
  usageHref: string;
  now?: Date;
}) {
  const t = useTranslations("app.shell.proPreviewBanner");
  const format = useFormatter();

  if (!endsAt || paidPlan !== "free" || !canUpgrade || !checkoutOpen.pro) {
    return null;
  }

  const endDate = new Date(endsAt);
  const current = now ?? new Date();
  if (Number.isNaN(endDate.getTime()) || endDate <= current) {
    return null;
  }

  const days = proPreviewDaysLeft(endDate, current);
  const formattedDate = format.dateTime(endDate, {
    dateStyle: "long",
    timeZone: "UTC",
  });

  return (
    <Alert className="qa-alert mb-6">
      <Crown1 aria-hidden />
      <AlertTitle>
        {days <= 1 ? t("titleLastDay") : t("titleDaysLeft", { days })}
      </AlertTitle>
      <AlertDescription>
        <p>{t("body", { date: formattedDate })}</p>
        <Button asChild className="mt-2" size="sm" variant="outline">
          <Link href={usageHref}>{t("upgrade")}</Link>
        </Button>
      </AlertDescription>
    </Alert>
  );
}
