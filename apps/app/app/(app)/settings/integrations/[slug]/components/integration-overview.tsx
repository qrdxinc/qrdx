/** biome-ignore-all lint/suspicious/noArrayIndexKey: false positive */
"use client";

import { Badge } from "@repo/design-system/components/ui/badge";
import { Separator } from "@repo/design-system/components/ui/separator";
import type {
  IntegrationApiKeyConfig,
  IntegrationCapability,
  IntegrationCategory,
  IntegrationLogoSet,
} from "@repo/integrations";
import { ArrowLeft, Global } from "iconsax-reactjs";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import {
  IntegrationLogo,
  logoForIntegration,
} from "@/components/sections/integrations/integration-logo";
import { useCapabilityKindLabel } from "../../components/labels";

/**
 * The parts of an integration's page that only show what it is: the head
 * card and the about panels. Plain views with no effects, so the page's
 * loading.tsx draws its skeleton from the same parts (integration-detail.tsx
 * adds the actions, the notices and the panels that do things).
 */

/** Back to the list, above every integration's page. */
export function BackToIntegrations() {
  const t = useTranslations("app.settings.integrations.integrationDetail");
  return (
    <Link href="/settings/integrations" className="qa-more">
      <ArrowLeft aria-hidden className="rtl:-scale-x-100" />
      {t("integrations")}
    </Link>
  );
}

/**
 * The head card: logo, name with its badges, description, what it adds,
 * the actions on the right, a notice under them, then who built it, its
 * website, its categories and when it was connected.
 */
export function IntegrationHead({
  slug,
  name,
  description,
  logos,
  capabilities,
  developedBy,
  website,
  category,
  connectedAt,
  badges,
  actions,
  notice,
}: {
  slug: string;
  name: string;
  description: string;
  logos: IntegrationLogoSet;
  capabilities: IntegrationCapability[];
  developedBy?: string;
  website?: string;
  category: IntegrationCategory[];
  connectedAt?: Date;
  /** Beside the name (status, needs setup) */
  badges?: ReactNode;
  /** At the right of the head (Enable, Disconnect…) */
  actions?: ReactNode;
  /** Under the head, above the line */
  notice?: ReactNode;
}) {
  const t = useTranslations("app.settings.integrations.integrationDetail");
  const tCategory = useTranslations("app.settings.integrations.categories");
  const capabilityKind = useCapabilityKindLabel();
  const locale = useLocale();

  return (
    <div className="qs-box qs-dhead">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <IntegrationLogo logo={logoForIntegration(slug, logos)} size="lg" />
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-semibold">{name}</h1>
              {badges}
            </div>
            <p className="text-sm text-muted-foreground">{description}</p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {capabilities.map((capability) => (
                <Badge key={capability.id} variant="outline">
                  {capabilityKind(capability.kind)}
                </Badge>
              ))}
            </div>
          </div>
        </div>

        {/* Action button */}
        <div className="shrink-0 flex items-center gap-2">{actions}</div>
      </div>

      {notice}

      <Separator className="my-5" />

      {/* Meta row */}
      <div className="flex flex-wrap gap-6 text-sm">
        {developedBy && (
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {t("builtBy")}
            </span>
            <span className="font-medium">{developedBy}</span>
          </div>
        )}
        {website && (
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {t("website")}
            </span>
            <a
              href={website}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-foreground hover:underline inline-flex items-center gap-1"
            >
              <Global aria-hidden className="size-3.5" />
              {new URL(website).hostname}
            </a>
          </div>
        )}
        {category.length > 0 && (
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {t("category")}
            </span>
            <div className="flex flex-wrap gap-1">
              {category.map((cat) => (
                <span
                  key={cat}
                  className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium"
                >
                  {tCategory(cat)}
                </span>
              ))}
            </div>
          </div>
        )}
        {connectedAt && (
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {t("connected")}
            </span>
            <span className="font-medium">
              {connectedAt.toLocaleDateString(locale, {
                year: "numeric",
                month: "short",
                day: "numeric",
              })}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Where it shows up in QRdx, its features, and how to connect it (by
 * signing in, or by pasting a key where it can't sign in here); `howTo`
 * off for the integrations without an account.
 */
export function IntegrationAbout({
  name,
  capabilities,
  features,
  apiKey,
  canOAuth,
  howTo,
  slug,
}: {
  name: string;
  capabilities: IntegrationCapability[];
  features: string[];
  apiKey?: IntegrationApiKeyConfig;
  canOAuth: boolean;
  howTo: boolean;
  slug?: string;
}) {
  const t = useTranslations("app.settings.integrations.integrationDetail");
  const capabilityKind = useCapabilityKindLabel();

  return (
    <>
      {capabilities.length > 0 && (
        <div className="qs-box space-y-4">
          <div>
            <h2 className="text-base font-semibold">{t("qrdxCapabilities")}</h2>
            <p className="text-sm text-muted-foreground">
              {t("whereThisIntegrationShowsUp")}
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {capabilities.map((capability) => (
              <div key={capability.id} className="rounded-lg border p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-medium">{capability.label}</p>
                  <Badge variant="outline">
                    {capabilityKind(capability.kind)}
                  </Badge>
                </div>
                <p className="mt-2 text-muted-foreground text-xs leading-relaxed">
                  {capability.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Features */}
      {features.length > 0 && (
        <div className="qs-box space-y-4">
          <h2 className="text-base font-semibold">{t("features")}</h2>
          {/* A small blue square before each (styles/clean-account-settings.css .qs-points). */}
          <ul className="qs-points">
            {features.map((feature, idx) => (
              <li key={idx}>{feature}</li>
            ))}
          </ul>
        </div>
      )}

      {/* How to install */}
      {howTo && (
        <div className="qs-box space-y-4">
          <h2 className="text-base font-semibold">{t("howToConnect")}</h2>
          <ol className="space-y-3">
            {(slug === "marketo"
              ? [
                  t("howTo.marketoCreate"),
                  t("howTo.marketoPaste"),
                  t("howTo.marketoDisconnect"),
                ]
              : apiKey && !canOAuth
                ? [
                    t("howTo.keyCreate", { name }),
                    apiKey.check === "format"
                      ? t("howTo.keyPasteFormat", { name })
                      : t("howTo.keyPaste", { name }),
                    t("howTo.keyDisconnect", { name }),
                  ]
                : [
                    t("howTo.oauthStart", { name, button: t("enable") }),
                    t("howTo.oauthApprove"),
                    t("howTo.oauthReturn"),
                  ]
            ).map((step, idx) => (
              <li key={idx} className="flex items-start gap-3 text-sm">
                <span className="qs-step">{idx + 1}</span>
                <span className="text-muted-foreground">{step}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </>
  );
}
