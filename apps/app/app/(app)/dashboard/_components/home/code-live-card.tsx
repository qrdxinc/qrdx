"use client";

import { track } from "@repo/analytics";
import { Tick } from "@repo/design-system/components/icons";
import { Button } from "@repo/design-system/components/ui/button";
import { Card } from "@repo/design-system/components/ui/card";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import {
  ProPreviewButton,
  ProPreviewNote,
} from "@/components/billing/pro-preview-button";
import { offersProPreview } from "@/components/billing/pro-preview-offer";
import { LocaleLink } from "@/components/i18n/locale-link";
import { usePlanLimits } from "@/components/limits/plan-limits-provider";
import { pricingHref } from "@/lib/checkout-surface";
import { SCAN_MILESTONES } from "@/lib/events/types";
import { INVITE_BONUS_CODES } from "@/lib/invites/terms";
import { useGetProDialogStore } from "@/store/get-pro-dialog-store";
import type { CodeLiveCard as CodeLiveCardData } from "./pro-moments-rules";

const hiddenKey = (organizationId: string) =>
  `qrdx:code-live-card-hidden:${organizationId}`;

function readHidden(organizationId: string): boolean {
  try {
    return window.localStorage.getItem(hiddenKey(organizationId)) === "1";
  } catch {
    return false;
  }
}

function writeHidden(organizationId: string) {
  try {
    window.localStorage.setItem(hiddenKey(organizationId), "1");
  } catch {
    // Blocked storage: the card shows again next visit.
  }
}

/**
 * Free Home, once a dynamic code exists: the code keeps working on Free,
 * and what Pro adds for a printed one (pro-moments-rules.ts picks the lines
 * this deployment can offer). `invite`: one line under the upgrade about
 * inviting a friend, where invites run and Home's invite card isn't showing
 * (first-run-rules.ts). Someone who may start Pro's free trial gets "Try
 * Pro free" beside "See Pro", with its terms under the row, by the rule the
 * limit cards use (the app shell's proPreview and canUpgrade). "Hide" is
 * remembered in this browser.
 */
export function CodeLiveCard({
  organizationId,
  card,
  invite = false,
}: {
  organizationId: string;
  card: CodeLiveCardData & {
    month: string;
    year: string;
    saleMonth?: string | null;
    saleYear?: string | null;
  };
  invite?: boolean;
}) {
  const t = useTranslations("app.dashboard.home.codeLiveCard");
  const openUpgradeDialog = useGetProDialogStore((s) => s.openUpgradeDialog);
  // The card is about Pro: the trial's offer follows the shell's answer
  // for this person and workspace (components/billing/pro-preview-offer.ts).
  const limits = usePlanLimits();
  const preview = offersProPreview({
    preview: limits?.proPreview,
    canLift: limits?.canUpgrade === true,
    plan: "pro",
  });
  // Hidden until this browser's choice is read, so a hidden card never flashes.
  const [hidden, setHidden] = useState(true);
  useEffect(() => setHidden(readHidden(organizationId)), [organizationId]);
  if (hidden) return null;
  // Pro's scan emails are milestones (the first scan, then 10, 100, 500 …)
  // and the weekly summary.
  const [, first, second, third] = SCAN_MILESTONES;
  const featureText = (feature: CodeLiveCardData["features"][number]) => {
    switch (feature) {
      case "fullHistory":
        return t("fullHistory", { months: card.freeHistoryMonths });
      case "scanEmails":
        return t("scanEmails", { first, second, third });
      default:
        return t(feature);
    }
  };

  return (
    <Card className="gap-3 p-5 shadow-none">
      {/* "Hide" sits at the top right, as on the first-steps card, so the
          row below keeps See Pro and Try Pro free on one line on phones. */}
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-sm font-semibold tracking-tight">
            {card.milestoneReached
              ? t("milestoneTitle", { count: card.milestoneReached })
              : t("title")}
          </p>
          <p className="text-muted-foreground text-sm text-pretty">
            {card.milestoneReached ? t("milestoneBody") : t("body")}
          </p>
        </div>
        <Button
          className="text-muted-foreground -mt-1 -me-2"
          onClick={() => {
            writeHidden(organizationId);
            setHidden(true);
          }}
          size="sm"
          variant="ghost"
        >
          {t("hide")}
        </Button>
      </div>
      <ul className="space-y-1.5">
        {card.features.map((feature) => (
          <li className="flex items-start gap-2 text-sm" key={feature}>
            <Tick
              aria-hidden
              className="mt-0.5 size-4 shrink-0 text-muted-foreground"
              strokeWidth={2}
            />
            <span>{featureText(feature)}</span>
          </li>
        ))}
      </ul>
      <p className="text-muted-foreground text-sm">
        {card.saleMonth && card.saleYear
          ? t("priceSale", {
              month: card.month,
              year: card.year,
              saleMonth: card.saleMonth,
              saleYear: card.saleYear,
            })
          : t("price", { month: card.month, year: card.year })}
      </p>
      <div className="flex flex-wrap gap-2">
        {card.milestoneReached ? (
          <Button
            onClick={() => {
              track("pricing_opened", { surface: "home_card" });
              openUpgradeDialog("pro", { surface: "home_card" });
            }}
            size="sm"
            type="button"
          >
            {t("upgradeToPro")}
          </Button>
        ) : (
          <Button asChild size="sm">
            <LocaleLink
              href={pricingHref("home_card")}
              onClick={() => track("pricing_opened", { surface: "home_card" })}
            >
              {t("seePro")}
            </LocaleLink>
          </Button>
        )}
        {preview && <ProPreviewButton note={false} source="home_card" />}
      </div>
      {preview && <ProPreviewNote />}
      {invite && (
        <p className="text-muted-foreground text-xs text-pretty">
          {t.rich("invite", {
            count: INVITE_BONUS_CODES,
            link: (chunks) => (
              <Link
                className="text-foreground underline underline-offset-2"
                href="/settings/invite"
                onClick={() =>
                  track("invite_offer_clicked", { surface: "home_code_live" })
                }
              >
                {chunks}
              </Link>
            ),
          })}
        </p>
      )}
    </Card>
  );
}
