/** biome-ignore-all lint/suspicious/noArrayIndexKey: false positive */
"use client";

import { Tick } from "@repo/design-system/components/icons";
import { ModuleOrbit } from "@repo/design-system/components/loaders";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@repo/design-system/components/ui/alert";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@repo/design-system/components/ui/alert-dialog";
import { Badge } from "@repo/design-system/components/ui/badge";
import { Button } from "@repo/design-system/components/ui/button";
import { Separator } from "@repo/design-system/components/ui/separator";
import { hasCapability } from "@repo/integration-kit";
import type {
  IntegrationApiKeyConfig,
  IntegrationCapability,
  IntegrationCategory,
  IntegrationLogoSet,
} from "@repo/integrations";
import {
  isFilePickerProvider,
  isShortLinkProvider,
} from "@repo/integrations/src/capabilities/providers";
import { ArrowLeft, Danger, Global, InfoCircle } from "iconsax-reactjs";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useConfirmation } from "@/components/confirm-identity/provider";
import { NeedsSetupBadge, NeedsSetupNote } from "@/components/needs-setup";
import { NoLongerAvailableBadge } from "@/components/no-longer-available-badge";
import {
  IntegrationLogo,
  logoForIntegration,
} from "@/components/sections/integrations/integration-logo";
import { CONFIRM_RETURN_PARAM } from "@/lib/account/confirmation";
import { isIntegrationsMock } from "@/lib/connected-accounts/mock";
import { MAX_CHAT_TARGETS } from "@/lib/events/types";
import {
  connectIntegrationAction,
  disconnectIntegrationAction,
} from "../../actions";
import { useCapabilityKindLabel } from "../../components/labels";
import { ApiKeyConnect } from "./api-key-connect";
import {
  rememberConnectStart,
  tabStorage,
  takeUnfinishedConnect,
} from "./connect-pending";
import { ConnectedAccountPanel } from "./connected-account-panel";
import {
  DataConnectionPanel,
  isNoAccountIntegration,
  usesDataKeyForm,
} from "./data-connection-panel";
import { DubManagement } from "./dub-management";
import { SlackBotPanel, type SlackBotSettings } from "./slack-bot-panel";

/** Connect errors (`?error=`) said with the integration's name. */
const NAMED_CONNECT_ERRORS = [
  "confirmation_required",
  "not_configured",
  "provider_rejected",
] as const;

/** Connect errors said as they are. */
const PLAIN_CONNECT_ERRORS = [
  "unauthorized",
  "no_code",
  "missing_verifier",
  "token_exchange_failed",
  "unexpected_error",
  "plan_required",
  "two_factor_required",
  "dev_disabled",
  "rate_limited",
  "slack_bot_cancelled",
  "slack_bot_failed",
  "slack_bot_enterprise",
  "slack_bot_unavailable",
] as const;

const isOneOf = <T extends string>(
  list: readonly T[],
  value: string,
): value is T => (list as readonly string[]).includes(value);

interface IntegrationDetailProps {
  slug: string;
  name: string;
  description: string;
  logos: IntegrationLogoSet;
  capabilities: IntegrationCapability[];
  features: string[];
  developedBy?: string;
  website?: string;
  category: IntegrationCategory[];
  isConfigured: boolean;
  /** Local dev only: the env variable names it still needs. */
  needsSetup?: string[];
  isConnected: boolean;
  status?: "active" | "disconnected" | "error";
  connectedAt?: Date;
  metadata?: Record<string, unknown>;
  /** OAuth credentials are set (defaults to isConfigured). */
  oauthConfigured?: boolean;
  /** Connect by pasting a key (Bitly token, Rebrandly, Short.io). */
  apiKey?: IntegrationApiKeyConfig;
  /**
   * Hidden in production (QRdx's keys are missing), but this user connected
   * it before: show Disconnect and nothing else.
   */
  noLongerAvailable?: boolean;
  /** Slack only, where the QRdx bot is set up here: its installs and links. */
  slackBot?: SlackBotSettings;
}

export function IntegrationDetail({
  slug,
  name,
  description,
  logos,
  capabilities,
  features,
  developedBy,
  website,
  category,
  isConfigured,
  needsSetup,
  isConnected,
  status,
  connectedAt,
  metadata,
  oauthConfigured,
  apiKey,
  noLongerAvailable = false,
  slackBot,
}: IntegrationDetailProps) {
  const t = useTranslations("app.settings.integrations.integrationDetail");
  const tCategory = useTranslations("app.settings.integrations.categories");
  const capabilityKind = useCapabilityKindLabel();
  const locale = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { withConfirmation } = useConfirmation();
  const [isLoading, setIsLoading] = useState(false);
  const [confirmingDisconnect, setConfirmingDisconnect] = useState(false);
  // A sign-in Enable started in this tab came back without connecting
  // (connect-pending.ts): the page says how to try again.
  const [unfinished, setUnfinished] = useState(false);
  const hasShortLinks = hasCapability(capabilities, "short-link-provider");
  const canOAuth = oauthConfigured ?? isConfigured;
  const accountKind = isShortLinkProvider(slug)
    ? "short-links"
    : isFilePickerProvider(slug)
      ? "files"
      : null;

  useEffect(() => {
    // Back from signing in again to confirm it's you: its `error` is the
    // sign-in's, and ConfirmIdentityProvider reports it.
    if (searchParams.get(CONFIRM_RETURN_PARAM)) return;
    const success = searchParams.get("success");
    const error = searchParams.get("error");

    if (success === `${slug}_connected`) {
      toast.success(t("nameConnectedSuccessfully", { name }));
      router.replace(`/settings/integrations/${slug}`);
    } else if (success === "slack_bot_installed") {
      toast.success(t("theQrdxBotIsIn"));
      router.replace(`/settings/integrations/${slug}`);
    } else if (error) {
      let message: string;
      if (isOneOf(NAMED_CONNECT_ERRORS, error)) {
        message = t(`connectErrors.${error}`, { name });
      } else if (isOneOf(PLAIN_CONNECT_ERRORS, error)) {
        message = t(`connectErrors.${error}`);
      } else if (error === "limit_reached") {
        message = t("connectErrors.limit_reached", { count: MAX_CHAT_TARGETS });
      } else if (error === "unsupported_region") {
        // A data centre QRdx doesn't connect to (Zoho's, see data-centres.ts)
        message = t("nameRegionNotSupported", { name });
      } else {
        message = t("failedToConnectName", { name });
      }
      toast.error(message);
      router.replace(`/settings/integrations/${slug}`);
    }
  }, [searchParams, slug, name, router, t]);

  const working = isConnected && status !== "error";
  useEffect(() => {
    const check = () => {
      if (searchParams.get(CONFIRM_RETURN_PARAM)) return;
      const unfinishedConnect = takeUnfinishedConnect(tabStorage(), slug, {
        now: Date.now(),
        returned: Boolean(
          searchParams.get("success") || searchParams.get("error"),
        ),
        connected: working,
      });
      // Only ever turns it on: the check forgets what it read, so a second
      // run (Strict Mode) mustn't turn the hint off again.
      if (unfinishedConnect) setUnfinished(true);
    };
    check();
    // Back from the provider's page, the browser can restore this page as it
    // was left, Enable still loading, without running effects again.
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      setIsLoading(false);
      check();
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, [searchParams, slug, working]);

  const handleConnect = async () => {
    if (!canOAuth) {
      toast.error(t("nameIsntAvailableRightNow", { name }));
      return;
    }

    setIsLoading(true);
    try {
      // Slack and the data-out tools ask "Confirm it's you" before leaving.
      const result = await withConfirmation(
        () => connectIntegrationAction(slug),
        slug === "slack" ? "add-slack-channel" : "connect-data-out",
      );
      if (!result) {
        // Cancelled, or still not confirmed (the dialog said so).
        setIsLoading(false);
      } else if ("url" in result && result.url) {
        setUnfinished(false);
        rememberConnectStart(tabStorage(), slug, Date.now());
        window.location.href = result.url;
      } else {
        toast.error(t("failedToInitiateConnection"));
        setIsLoading(false);
      }
    } catch {
      toast.error(t("failedToConnectIntegration"));
      setIsLoading(false);
    }
  };

  const handleDisconnect = async () => {
    setConfirmingDisconnect(false);
    setIsLoading(true);
    try {
      // Dev sample (?integrations-mock=unavailable): nothing is stored.
      const result =
        noLongerAvailable && isIntegrationsMock()
          ? { revoked: false }
          : await disconnectIntegrationAction(slug);
      toast.success(
        result.revoked
          ? t("nameDisconnectedAndQrdxsAccess", { name })
          : t("nameDisconnected", { name }),
        apiKey && !canOAuth
          ? { description: t("youCanAlsoDeleteThe", { name }) }
          : undefined,
      );
      // Once disconnected, a no-longer-available integration has no page.
      if (noLongerAvailable) router.push("/settings/integrations");
      else router.refresh();
    } catch {
      toast.error(t("failedToDisconnectIntegration"));
    } finally {
      setIsLoading(false);
    }
  };

  const statusBadge = () => {
    if (!isConnected) return null;
    switch (status) {
      case "active":
        return (
          <Badge
            variant="outline"
            className="gap-1 border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
          >
            <Tick className="size-3" />
            {t("connected")}
          </Badge>
        );
      case "error":
        return (
          <Badge variant="destructive" className="gap-1.5">
            <Danger aria-hidden className="size-3" />
            {t("error")}
          </Badge>
        );
      case "disconnected":
        return (
          <Badge variant="secondary" className="gap-1.5">
            <InfoCircle aria-hidden className="size-3" />
            {t("disconnected")}
          </Badge>
        );
      default:
        return null;
    }
  };

  // In the page's language, unlike the browser's own confirm().
  const disconnectDialog = (
    <AlertDialog
      onOpenChange={setConfirmingDisconnect}
      open={confirmingDisconnect}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("disconnectTitle", { name })}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("disconnectBody", { name })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
          <Button onClick={handleDisconnect} variant="destructive">
            {t("disconnect")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  const backLink = (
    <Link
      href="/settings/integrations"
      className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
    >
      <ArrowLeft aria-hidden className="size-3.5 rtl:-scale-x-100" />
      {t("integrations")}
    </Link>
  );

  if (noLongerAvailable) {
    return (
      <div className="space-y-6">
        {backLink}
        {disconnectDialog}
        <div className="rounded-xl border bg-card p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-4">
              <IntegrationLogo
                logo={logoForIntegration(slug, logos)}
                size="lg"
              />
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-semibold">{name}</h1>
                  <NoLongerAvailableBadge />
                </div>
                <p className="text-sm text-muted-foreground">{description}</p>
              </div>
            </div>
            <Button
              className="shrink-0"
              disabled={isLoading}
              onClick={() => setConfirmingDisconnect(true)}
              size="sm"
              variant="outline"
            >
              {isLoading && <ModuleOrbit aria-hidden className="size-3.5" />}
              {t("disconnect")}
            </Button>
          </div>

          <Separator className="my-5" />

          <div className="space-y-1.5 text-sm">
            <p className="font-medium">
              {t("nameIsNoLongerAvailable", { name })}
            </p>
            <p className="max-w-prose text-muted-foreground text-pretty">
              {connectedAt
                ? t("unusedConnectionSince", {
                    name,
                    date: connectedAt.toLocaleDateString(locale, {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    }),
                  })
                : t("unusedConnection", { name })}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {backLink}
      {disconnectDialog}

      {/* Header card */}
      <div className="rounded-xl border bg-card p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <IntegrationLogo logo={logoForIntegration(slug, logos)} size="lg" />
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-semibold">{name}</h1>
                {statusBadge()}
                <NeedsSetupBadge names={needsSetup} />
              </div>
              <p className="text-sm text-muted-foreground">{description}</p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {capabilities.map((capability) => (
                  <Badge key={capability.id} variant="secondary">
                    {capabilityKind(capability.kind)}
                  </Badge>
                ))}
              </div>
            </div>
          </div>

          {/* Action button */}
          <div className="shrink-0 flex items-center gap-2">
            {isConnected ? (
              <>
                {status === "error" && canOAuth && (
                  <Button
                    onClick={handleConnect}
                    disabled={isLoading}
                    variant="outline"
                    size="sm"
                  >
                    {isLoading && (
                      <ModuleOrbit aria-hidden className="size-3.5" />
                    )}
                    {t("reconnect")}
                  </Button>
                )}
                <Button
                  onClick={() => setConfirmingDisconnect(true)}
                  disabled={isLoading}
                  variant={status === "error" ? "destructive" : "outline"}
                  size="sm"
                >
                  {isLoading && (
                    <ModuleOrbit aria-hidden className="size-3.5" />
                  )}
                  {t("disconnect")}
                </Button>
              </>
            ) : isNoAccountIntegration(slug) ? null : canOAuth ||
              !(apiKey && isConfigured) ? (
              <Button
                onClick={handleConnect}
                disabled={isLoading || !canOAuth}
                size="sm"
              >
                {isLoading && <ModuleOrbit aria-hidden className="size-3.5" />}
                {canOAuth ? t("enable") : t("needsSetup")}
              </Button>
            ) : null}
          </div>
        </div>

        {unfinished && !working && (
          <Alert className="mt-4">
            <InfoCircle />
            <AlertTitle>{t("connectNotFinished", { name })}</AlertTitle>
            <AlertDescription>
              {t("connectNotFinishedHint", { name })}
            </AlertDescription>
          </Alert>
        )}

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

      {slug === "dub" && hasShortLinks && isConnected && (
        <DubManagement metadata={metadata} />
      )}

      {accountKind && isConnected && status === "active" && (
        <ConnectedAccountPanel
          kind={accountKind}
          logo={logos.light}
          metadata={metadata}
          name={name}
          slug={slug}
        />
      )}

      {/* A key only checked for its format (Segment's) may be wrong while
          the connection looks fine, so it can always be replaced. */}
      {apiKey &&
        isConfigured &&
        !usesDataKeyForm(slug) &&
        (!isConnected || status === "error" || apiKey.check === "format") && (
          <ApiKeyConnect
            apiKey={apiKey}
            asAlternative={canOAuth && !isConnected}
            name={name}
            reconnect={isConnected}
            slug={slug}
          />
        )}

      {slug === "slack" && slackBot && <SlackBotPanel {...slackBot} />}

      <DataConnectionPanel
        apiKey={apiKey}
        isConfigured={isConfigured}
        isConnected={isConnected}
        metadata={metadata}
        name={name}
        slug={slug}
        status={status}
      />

      {capabilities.length > 0 && (
        <div className="rounded-xl border bg-card p-6 space-y-4">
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
        <div className="rounded-xl border bg-card p-6 space-y-4">
          <h2 className="text-base font-semibold">{t("features")}</h2>
          <ul className="space-y-2">
            {features.map((feature, idx) => (
              <li key={idx} className="flex items-start gap-2 text-sm">
                <Tick className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* How to install */}
      {!isNoAccountIntegration(slug) && (
        <div className="rounded-xl border bg-card p-6 space-y-4">
          <h2 className="text-base font-semibold">{t("howToConnect")}</h2>
          <ol className="space-y-3">
            {(apiKey && !canOAuth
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
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full border bg-background text-xs font-medium tabular-nums">
                  {idx + 1}
                </span>
                <span className="text-muted-foreground">{step}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* Local dev only: production hides integrations that need setup */}
      {needsSetup && needsSetup.length > 0 && (
        <div className="rounded-xl border bg-card p-4">
          <NeedsSetupNote names={needsSetup} />
        </div>
      )}
    </div>
  );
}
