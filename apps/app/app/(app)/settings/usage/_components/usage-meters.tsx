import { Progress } from "@repo/design-system/components/ui/progress";
import { cn } from "@repo/design-system/lib/utils";
import { use } from "react";
import { UpgradeButton } from "@/components/limits/upgrade-button";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { PLAN_NAMES, type Plan } from "@/lib/pricing";
import { type LimitContext, limitCopy } from "../_lib/limit-copy";
import { getMeterIntl } from "../_lib/meter-intl";
import {
  type Meter,
  type MeterCaps,
  type MeterResult,
  meterAmount,
  meterLevel,
  meterPercent,
  meterValue,
  meterValueParts,
  resetLine,
  splitUnlimited,
} from "../_lib/meters";

/** What a warning row needs to say why and offer the upgrade. */
export type UsageContext = Omit<LimitContext, "cap"> & { caps: MeterCaps };

function MeterRow({
  meter,
  context,
}: {
  meter: MeterResult;
  context: UsageContext;
}) {
  const t = use(getAppTranslations("app.settings.usage.usageMeters"));
  const intl = use(getMeterIntl());
  if ("failed" in meter) {
    return (
      <li>
        <span className="qs-m-l">{meter.label}</span>
        <span className="qs-m-v">{t("couldntLoad")}</span>
        <p className="qs-m-d">{t("refreshToTryAgainYour")}</p>
      </li>
    );
  }

  const level = meterLevel(meter);
  const capped = level === "ok" || level === "near" || level === "full";
  // At 90% or more: the same words as the app's limit cards, and the upgrade.
  const copy = limitCopy(
    meter,
    { ...context, cap: context.caps[meter.id] },
    intl,
  );
  const details = [
    copy?.status ?? null,
    copy ? null : resetLine(meter.resetsAt, intl),
    meter.note ?? null,
  ].filter(Boolean);
  // "3 of 10" with the used amount drawn large; words alone without a cap.
  const parts = meterValueParts(meter, intl);

  return (
    <li>
      <span className="qs-m-l">{meter.label}</span>
      <span className="qs-m-v" data-full={copy ? "" : undefined}>
        {parts ? (
          <>
            {parts.before && <span>{parts.before}</span>}
            <span className="qs-num">{parts.used}</span>
            <span>{parts.after}</span>
          </>
        ) : (
          <span
            className={cn(
              level !== "excluded" && "text-foreground font-medium",
            )}
          >
            {meterValue(meter, context.plan, intl)}
          </span>
        )}
      </span>
      {capped && (
        <Progress
          aria-label={t("labelUsed", { label: meter.label })}
          value={meterPercent(meter)}
        />
      )}
      {details.length > 0 && <p className="qs-m-d">{details.join(" · ")}</p>}
      {meter.detail && <p className="qs-m-d">{meter.detail}</p>}
      {copy && (
        <div className="mt-auto flex flex-col items-start gap-3 pt-1">
          <p className="text-foreground text-sm text-pretty">{copy.reason}</p>
          {copy.upgrade && (
            <UpgradeButton
              checkout
              surface="plan_usage"
              upgrade={copy.upgrade}
              variant="outline"
            />
          )}
        </div>
      )}
    </li>
  );
}

/** What the plan doesn't cap: counts only, no bars, two columns of ruled rows. */
function UnlimitedRow({ meters, plan }: { meters: Meter[]; plan: Plan }) {
  const t = use(getAppTranslations("app.settings.usage.usageMeters"));
  const { locale } = use(getMeterIntl());
  return (
    <div className="qs-unl">
      <h3>{t("unlimitedOnValue", { value: PLAN_NAMES[plan] })}</h3>
      <ul>
        {meters.map((meter) => (
          <li key={meter.id}>
            <span>{meter.label}</span>
            <span>{meterAmount(meter, meter.used, locale)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Every counted limit of the workspace's plan: a ruled cell for each cap
 * (the used amount large, a thin bar, warning from 90% with the reason and
 * the upgrade), then two columns for everything the plan doesn't cap.
 */
export function UsageMeters({
  meters,
  context,
}: {
  meters: MeterResult[];
  context: UsageContext;
}) {
  const { capped, unlimited } = splitUnlimited(meters);
  return (
    <div className="space-y-8">
      {capped.length > 0 && (
        <ul className="qs-meters" data-n={capped.length}>
          {capped.map((meter) => (
            <MeterRow context={context} key={meter.id} meter={meter} />
          ))}
        </ul>
      )}
      {unlimited.length > 0 && (
        <UnlimitedRow meters={unlimited} plan={context.plan} />
      )}
    </div>
  );
}
