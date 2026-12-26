"use client";

import { Progress } from "@repo/design-system/components/ui/progress";
import { cn } from "@repo/design-system/lib/utils";
import { useTranslations } from "next-intl";
import { limitCopy } from "@/app/(app)/settings/usage/_lib/limit-copy";
import {
  type Meter,
  type MeterId,
  meterLabel,
  meterPercent,
  meterValue,
  upgradeTo,
} from "@/app/(app)/settings/usage/_lib/meters";
import { IntentProOffer } from "@/components/billing/intent-pro-offer";
import type { KnownCheckoutSurface } from "@/lib/checkout-surface";
import { PLAN_NAMES, type Plan } from "@/lib/pricing";
import { usePlanLimits } from "./plan-limits-provider";
import { UpgradeButton } from "./upgrade-button";
import { useMeterIntl } from "./use-meter-intl";

/**
 * A capped count at the top of a list (codes, pages): the bar, a warning
 * from 90% in the limit cards' words, and the upgrade when this person can
 * buy the plan that lifts it. It sits on the page with no box of its own.
 * Only for a cap; unlimited counts get a line of text instead.
 */
export function CapMeter({
  meterId,
  used,
  limit,
  plan,
  note,
  surface,
}: {
  meterId: MeterId;
  used: number;
  limit: number;
  plan: Plan;
  /** Shown below 90% */
  note: string;
  /** Recorded on the payment (lib/checkout-surface.ts) */
  surface: KnownCheckoutSurface;
}) {
  const t = useTranslations("limits.capMeter");
  const intent = useTranslations("nav.proPreview.intent");
  const intl = useMeterIntl();
  const limits = usePlanLimits();
  const meter: Meter = {
    id: meterId,
    label: meterLabel(meterId, intl.t, { isTeam: limits?.isTeam }),
    used,
    limit,
    unit: "count",
  };
  const cap = limits?.caps[meterId];
  const context = limits && {
    plan,
    canUpgrade: limits.canUpgrade,
    checkoutOpen: limits.checkoutOpen,
    cap,
  };
  const copy = context ? limitCopy(meter, context, intl) : null;
  const upgrade = context
    ? upgradeTo(
        cap?.lift?.plan ?? null,
        context.canUpgrade,
        context.checkoutOpen,
      )
    : null;

  const link = upgrade && (
    <UpgradeButton surface={surface} upgrade={upgrade} variant="outline" />
  );

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex items-baseline justify-between gap-3 text-sm">
          <span className="font-medium">
            {meter.label} · {PLAN_NAMES[plan]}
          </span>
          <span
            className={cn(
              "shrink-0 tabular-nums",
              copy ? "text-primary font-medium" : "text-muted-foreground",
            )}
          >
            {meterValue(meter, plan, intl)}
          </span>
        </div>
        <Progress
          aria-label={t("labelUsed", { label: meter.label })}
          className={cn(
            "h-1.5",
            !copy &&
              "bg-muted [&_[data-slot=progress-indicator]]:bg-foreground/70",
          )}
          value={meterPercent(meter)}
        />
        <p className="text-muted-foreground text-xs text-pretty">
          {copy ? `${copy.statusSentence} ${copy.reason}` : note}
        </p>
      </div>
      {upgrade && (
        <div className="flex shrink-0 flex-col gap-3 self-start sm:self-center">
          {/* From 90%, checkout itself for someone it lifts; else the link. */}
          {copy && upgrade?.plan === "pro" ? (
            <IntentProOffer
              body={intent("nearLimit")}
              fallback={link}
              source={surface}
              wanted
            />
          ) : (
            link
          )}
        </div>
      )}
    </div>
  );
}
