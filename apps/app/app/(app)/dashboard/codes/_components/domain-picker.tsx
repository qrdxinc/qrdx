"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { Label } from "@repo/design-system/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/design-system/components/ui/select";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { getCustomDomainOptions } from "@/actions/custom-domains";
import type {
  DomainOptions,
  DomainRef,
} from "@/app/(app)/dashboard/domains/_lib/domains";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import { useWorkspaceHref } from "@/components/workspace-provider";
import { PLAN_NAMES } from "@/lib/pricing";
import { useKnownCodeOptionPlans } from "./code-options";

const DEFAULT_VALUE = "default";

/** The active scope's verified domains, loaded each time the dialog opens. */
export function useDomainOptions(open: boolean): DomainOptions | null {
  const locale = useLocale();
  const [options, setOptions] = useState<DomainOptions | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setOptions(null);
    getCustomDomainOptions(locale)
      .then((result) => {
        if (!cancelled && result.success) setOptions(result.data);
      })
      .catch(() => {
        // No picker; codes use the default short link.
      });
    return () => {
      cancelled = true;
    };
  }, [open, locale]);

  return options;
}

/** Shown only when the scope has verified domains or the code already uses one. */
export function DomainPicker({
  options,
  current,
  value,
  onChange,
  onUpgrade,
  disabled,
  id = "code-domain",
}: {
  options: DomainOptions | null;
  /** The code's domain before editing */
  current: DomainRef | null;
  /** Selected domain id; null = default short link */
  value: string | null;
  onChange: (domainId: string | null) => void;
  /** Opens the contextual upgrade dialog when custom domains are locked */
  onUpgrade?: () => void;
  disabled?: boolean;
  /** The select's id (the code page's form and the builder can be open together) */
  id?: string;
}) {
  const t = useTranslations("app.dashboard.codes.domainPicker");
  const inWorkspace = useWorkspaceHref();
  // The cheapest plan with custom domains (lib/plans.ts), when the page knows.
  const domainPlan = useKnownCodeOptionPlans()?.upgrades.customDomains[0];
  if (!options) return null;
  const domains = [...options.domains];
  if (current && !domains.some((domain) => domain.id === current.id)) {
    domains.push({ id: current.id, hostname: current.hostname });
  }
  if (domains.length === 0) {
    if (!options.canUse && options.available && onUpgrade) {
      const planLabel = domainPlan ? PLAN_NAMES[domainPlan] : "Pro";
      return (
        <div className="space-y-1.5">
          <Label htmlFor={id}>{t("shortLinkDomain")}</Label>
          <div className="border-input bg-muted/30 flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-xs">
            <span className="text-muted-foreground truncate">
              {t("defaulthostQDefault", { defaultHost: options.defaultHost })}
            </span>
            <Button
              className="h-6 shrink-0 px-2 text-xs"
              disabled={disabled}
              onClick={onUpgrade}
              size="sm"
              type="button"
              variant="outline"
            >
              {t("useOwnDomain", { plan: planLabel })}
            </Button>
          </div>
        </div>
      );
    }
    return null;
  }

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{t("shortLinkDomain")}</Label>
      <Select
        disabled={disabled}
        onValueChange={(next) => onChange(next === DEFAULT_VALUE ? null : next)}
        value={value ?? DEFAULT_VALUE}
      >
        <SelectTrigger className="w-full" id={id}>
          <SelectValue />
        </SelectTrigger>
        {/* Above the code builder's dialog (z-[99]), which shows this picker */}
        <SelectContent className="z-[120]">
          <SelectItem value={DEFAULT_VALUE}>
            {t("defaulthostQDefault", { defaultHost: options.defaultHost })}
          </SelectItem>
          {domains.map((domain) => (
            <SelectItem
              disabled={!options.canUse && domain.id !== current?.id}
              key={domain.id}
              value={domain.id}
            >
              {domain.hostname}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {!options.canUse && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-muted-foreground text-xs">
            {options.available &&
              (domainPlan
                ? t("movingCodesToACustom", { value: PLAN_NAMES[domainPlan] })
                : t("yourPlanDoesntIncludeCustom"))}
            {t("codesKeepTheDomainThey")}
          </p>
          {options.available && onUpgrade && (
            <Button
              className="h-6 shrink-0 px-2 text-xs"
              disabled={disabled}
              onClick={onUpgrade}
              size="sm"
              type="button"
              variant="outline"
            >
              {t("upgradeForDomains", {
                plan: domainPlan ? PLAN_NAMES[domainPlan] : "Pro",
              })}
            </Button>
          )}
        </div>
      )}
      {options.canUse && (
        <p className="text-muted-foreground text-xs">
          {t.rich("manageDomainsOnTheDomains", {
            link: (chunks) => (
              <Link
                className="underline"
                href={inWorkspace("/settings/domains")}
              >
                {chunks}
              </Link>
            ),
          })}
        </p>
      )}
    </div>
  );
}
