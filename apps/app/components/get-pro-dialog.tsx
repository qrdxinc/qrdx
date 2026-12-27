"use client";

import { track } from "@repo/analytics";
import { Tick } from "@repo/design-system/components/icons";
import { Badge } from "@repo/design-system/components/ui/badge";
import { Button } from "@repo/design-system/components/ui/button";
import { Card } from "@repo/design-system/components/ui/card";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@repo/design-system/components/ui/revola";
import { cn } from "@repo/design-system/lib/utils";
import { ShieldTick } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { QRCodeSVG } from "qrdx";
import { useAvailability } from "@/components/availability-provider";
import {
  CheckoutButtons,
  useGateCheckout,
} from "@/components/billing/checkout-buttons";
import { ProPreviewButton } from "@/components/billing/pro-preview-button";
import { offersProPreview } from "@/components/billing/pro-preview-offer";
import { GridLines } from "@/components/fx";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import {
  type BusinessHighlight,
  buildUpgradeHighlights,
  type ProHighlight,
} from "@/components/sections/pricing/upgrade-highlights";
import { type KnownCheckoutSurface, pricingHref } from "@/lib/checkout-surface";
import { easterEggUrl } from "@/lib/easter-eggs";
import { useSubscription } from "@/lib/hooks/use-subscription";
import { PAID_PLANS, type PaidPlan, PLAN_NAMES } from "@/lib/pricing";
import type { UpgradePayer } from "@/store/get-pro-dialog-store";

/** A plan list line; `example` is shown under it in small type. */
interface Feature {
  text: string;
  example?: string;
}

interface GetProDialogProps {
  isOpen: boolean;
  onClose: () => void;
  /** The plan the locked feature needs; it's highlighted. */
  plan?: PaidPlan;
  /** Whose plan the feature follows (store/get-pro-dialog-store.ts) */
  payer?: UpgradePayer;
  /** The app shell's answer for the open workspace; null outside the shell */
  shellCanUpgrade?: boolean | null;
  /** An AI allowance's gate: no Pro trial offered (it doesn't lift it) */
  ai?: boolean;
  /** The gate that opened it, recorded with a checkout (lib/checkout-surface.ts) */
  surface?: KnownCheckoutSurface;
}

export function GetProDialog({
  isOpen,
  onClose,
  plan = "pro",
  payer = "workspace",
  shellCanUpgrade = null,
  ai = false,
  surface = "get_pro_dialog",
}: GetProDialogProps) {
  const t = useTranslations("nav.getProDialog");
  // Headline features; nothing this deployment can't offer (custom domains,
  // scan emails, AI art, Generate on the scenes page, and the ee/ features
  // without a licence key).
  // The plans page and the guarantee only where the plans are sold and
  // /pricing is here (not qrdx.dev's, on a self-hosted copy).
  const { has, showsPricing } = useAvailability();
  const highlights = buildUpgradeHighlights({
    customDomains: has("customDomains"),
    email: has("email"),
    aiArt: has("aiArt"),
    sceneGenerate: has("sceneGenerate"),
    whiteLabel: has("whiteLabel"),
    conversions: has("conversions"),
  });
  // A line, and an example under it in small type (the back-half's short
  // link, which would break mid-link inside the sentence).
  const proLine = (line: ProHighlight): Feature => {
    switch (line.key) {
      case "customDomain":
        return {
          text: t("highlights.pro.customDomain", {
            customDomains: line.customDomains,
          }),
        };
      case "customSlug":
        return { text: t("highlights.pro.customSlug"), example: line.example };
      case "aiArt":
        return { text: t("highlights.pro.aiArt", { aiArt: line.aiArt }) };
      case "readyArt":
        return {
          text: t("highlights.pro.readyArt", { readyArt: line.readyArt }),
        };
      case "sceneGenerate":
        return {
          text: t("highlights.pro.sceneGenerate", { scenes: line.scenes }),
        };
      default:
        return { text: t(`highlights.pro.${line.key}`) };
    }
  };
  const businessLine = (line: BusinessHighlight): Feature => ({
    text:
      line.key === "domainsAndMembers"
        ? t("highlights.business.domainsAndMembers", {
            customDomains: line.customDomains,
          })
        : t(`highlights.business.${line.key}`),
  });
  const features: Record<PaidPlan, Feature[]> = {
    pro: highlights.pro.map(proLine),
    business: highlights.business.map(businessLine),
  };
  // Checkout only for someone whose purchase lifts the plan behind the
  // gate. A member of someone else's workspace paying for Pro would leave
  // the workspace on its owners' plan, the feature still locked.
  const {
    buttons: checkout,
    waiting,
    askOwner,
    canLift,
  } = useGateCheckout({ open: isOpen, plan, payer, shellCanUpgrade });
  // Someone who may start Pro's free trial, at a gate it lifts, next to the
  // buttons to buy (components/billing/pro-preview-offer.ts).
  const { subscriptionStatus } = useSubscription();
  const preview =
    checkout &&
    offersProPreview({
      preview: subscriptionStatus?.proPreview,
      canLift,
      plan,
      ai,
    });
  return (
    <ResponsiveDialog open={isOpen} onOpenChange={onClose}>
      <ResponsiveDialogContent
        closeButtonClassName="backdrop-blur-md bg-muted/15"
        className="gap-0 overflow-y-auto sm:max-w-lg md:w-[calc(100vw-2rem)] md:max-w-4xl"
      >
        <div className="flex flex-col md:flex-row">
          <section className="w-full space-y-6 border-e md:w-3/5">
            <ResponsiveDialogHeader className="sm:p-6 sm:pb-0">
              <ResponsiveDialogTitle>
                {t("upgradeToValue", { value: PLAN_NAMES[plan] })}
              </ResponsiveDialogTitle>
              <ResponsiveDialogDescription>
                {plan === "business"
                  ? t("thisFeatureIsPartOf")
                  : t("thisFeatureIsPartOf2")}
              </ResponsiveDialogDescription>
            </ResponsiveDialogHeader>

            <div className="grid gap-3 px-6 sm:grid-cols-2">
              {PAID_PLANS.map((tier) => {
                const highlighted = tier === plan;
                return (
                  <Card
                    className={cn(
                      "relative gap-3 p-5",
                      highlighted
                        ? "border-foreground/20 dark:border-white/20 dark:bg-accent/60"
                        : "bg-muted/40 shadow-none dark:bg-card",
                    )}
                    key={tier}
                  >
                    {highlighted && (
                      <span
                        aria-hidden
                        // Hidden in the app's clean look (styles/clean-app.css), which draws no gradients.
                        className="qa-gp-glow pointer-events-none absolute inset-x-8 -top-px h-px bg-gradient-to-r from-transparent via-foreground/60 to-transparent"
                      />
                    )}
                    <p className="flex items-center justify-between gap-2 font-semibold tracking-tight">
                      {PLAN_NAMES[tier]}
                      {highlighted && (
                        <Badge
                          className="text-muted-foreground"
                          variant="outline"
                        >
                          {t("unlocksThis")}
                        </Badge>
                      )}
                    </p>
                    <ul className="space-y-2">
                      {features[tier].map((feature) => (
                        <li
                          className="flex items-start gap-2"
                          key={feature.text}
                        >
                          <Tick
                            aria-hidden
                            className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                            strokeWidth={2}
                          />
                          <span className="text-sm text-foreground/90">
                            {feature.text}
                            {feature.example && (
                              <span className="text-muted-foreground mt-0.5 block font-mono text-xs">
                                {feature.example}
                              </span>
                            )}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </Card>
                );
              })}
            </div>
            <p className="text-muted-foreground px-6 text-xs">
              <Link
                className="underline underline-offset-4 hover:text-foreground"
                href="/teams"
                onClick={onClose}
              >
                {t("teamsLink")}
              </Link>
            </p>

            {showsPricing && (
              <p className="flex items-start gap-2 px-6 text-sm text-muted-foreground">
                <ShieldTick
                  aria-hidden
                  className="qa-gp-tick mt-0.5 size-4 shrink-0 text-emerald-700 dark:text-emerald-400"
                  variant="Bold"
                />
                <span>
                  {t.rich("staticQrCodesStayFree", {
                    link: (chunks) => (
                      <Link
                        className="font-medium text-foreground underline decoration-foreground/30 underline-offset-4 transition-colors hover:decoration-foreground"
                        href="/guarantee"
                        onNavigate={onClose}
                      >
                        {chunks}
                      </Link>
                    ),
                  })}
                </span>
              </p>
            )}

            <ResponsiveDialogFooter className="bg-muted/30 relative flex-col border-t p-6 sm:flex-col">
              {/* Signed in on Free, and their purchase lifts the plan:
                  checkout opens from here. Otherwise the pricing page. */}
              {checkout && (
                <CheckoutButtons
                  onNavigate={onClose}
                  plan={plan}
                  surface={surface}
                  waiting={waiting}
                />
              )}
              {preview && (
                <ProPreviewButton
                  onStarted={onClose}
                  size="default"
                  source={surface}
                />
              )}
              {askOwner && (
                <p className="text-muted-foreground text-sm text-pretty">
                  {t("ownerUpgrades", { plan: PLAN_NAMES[plan] })}
                </p>
              )}
              {showsPricing && (
                <Button
                  asChild
                  className="grow"
                  variant={checkout ? "ghost" : "default"}
                >
                  <Link
                    href={pricingHref(surface)}
                    onClick={() => track("pricing_opened", { surface })}
                    onNavigate={onClose}
                  >
                    {t("comparePlansAndPrices")}
                  </Link>
                </Button>
              )}
              <Button variant="ghost" onClick={onClose}>
                {t("maybeLater")}
              </Button>
            </ResponsiveDialogFooter>
          </section>

          {/* Decorative, md+ only */}
          <section className="bg-muted/30 relative isolate hidden shrink-0 overflow-hidden md:block md:w-2/5">
            <GridLines cell={32} />
            <div className="absolute inset-0 grid place-items-center p-8">
              <div className="rounded-2xl border bg-white p-4 shadow-lg shadow-black/10 dark:shadow-black/50">
                <QRCodeSVG
                  bodyPattern="circle"
                  cornerEyeDotPattern="circle"
                  cornerEyePattern="rounded"
                  size={176}
                  value={easterEggUrl("pro")}
                />
              </div>
            </div>
          </section>
        </div>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
