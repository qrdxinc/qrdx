"use client";

import { authClient } from "@repo/auth/client";
import {
  OAUTH_INVITE_KEY,
  OAUTH_LANDING_KEY,
  OAUTH_REFERRAL_KEY,
} from "@repo/auth/referral-keys";
import { toast } from "@repo/design-system";
import { QrdxLogoAnimation } from "@repo/design-system/components/brand/qrdx-logo-animation";
import { GithubLogo, GoogleLogo } from "@repo/design-system/components/icons";
import { ModuleOrbit } from "@repo/design-system/components/loaders";
import { Badge } from "@repo/design-system/components/ui/badge";
import { Button } from "@repo/design-system/components/ui/button";
import { Separator } from "@repo/design-system/components/ui/separator";
import { cn } from "@repo/design-system/lib/utils";
import { useTranslations } from "next-intl";
import { type ComponentType, type ReactNode, useEffect, useState } from "react";
import { useAvailability } from "@/components/availability-provider";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import { siteConfig } from "@/config/site";
import { SsoSignIn } from "@/ee/sso/sso-sign-in";
import { pendingReferralCode } from "@/lib/affiliates/referral-client";
import { type AuthDialogMode, showsSignIn } from "@/lib/analytics/auth-prompt";
import { signUpLanding } from "@/lib/analytics/landing";
import { offersSignIn, type SignInOptions } from "@/lib/auth/sign-in-options";
import { pendingInviteCode } from "@/lib/invites/invite-client";
import { browserHasPasskeys, passkeysWorkOn } from "@/lib/passkeys";
import { signInPath } from "@/lib/safe-redirect";
import { socialSignInErrorPath } from "../sign-in/_lib/error-message";
import { emailStepLastUsed } from "./after-email";
import { EmailCodeSignIn } from "./email-code-sign-in";
import type { PasskeyView } from "./passkey-after-email";
import type { SecondStep } from "./second-step";
import { useSignInOptions } from "./use-sign-in-options";

const FOOTER_LINK =
  "rounded-sm transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

type TextComponent = ComponentType<{
  className?: string;
  children?: ReactNode;
}>;

export interface SignInPanelProps {
  /**
   * "auto": a sign-up, unless this browser has signed in before
   * (lib/analytics/auth-prompt.ts).
   */
  mode?: AuthDialogMode;
  /**
   * Where Google and GitHub return to, as a same-site path (already checked
   * by lib/safe-redirect). Called when a sign-in starts, so it can read the
   * current page.
   */
  callbackURL: () => string;
  /** A same-site path the email code opens after sign-in; else the page refreshes. */
  redirectTo?: string;
  /** The email code signed the person in (the dialog closes itself). */
  onSignedIn?: () => void;
  /** The heading: DialogTitle in the dialog, an h1 on the page. */
  Title: TextComponent;
  /** The line under it: DialogDescription in the dialog, a p on the page. */
  Description: TextComponent;
  /** A status line above the buttons (e.g. "You're signed out."). */
  notice?: ReactNode;
  /** Re-read the last used method when the panel is shown again. */
  shown?: boolean;
  /**
   * The ways in, as the server worked them out for this request (the
   * /sign-in page). Without it the panel asks the server when it's shown.
   */
  options?: SignInOptions;
  /**
   * The QRdx mark above the heading. The /sign-in pages turn it off: their
   * frame shows a code above the panel instead (sign-in/auth-frame.tsx).
   */
  showMark?: boolean;
}

/**
 * The sign-in UI itself: Google, GitHub, an email and workspace SSO, with
 * "Last used" and the legal footer. The address comes first: where SSO runs,
 * an email whose company signs in with it is offered SSO; an account with a
 * passkey that works here is asked for it (it counts as both steps); else a
 * code is sent (email-code-sign-in.tsx, after-email.ts). No passkey before
 * an email. Only the ways this deployment can run are shown; with none of
 * them, it says sign-in isn't set up and points whoever runs the site to the
 * self-hosting guide. The dialog (auth-dialog.tsx) and the /sign-in page
 * both render it, so the two can't drift apart.
 */
export function SignInPanel({
  mode = "signin",
  callbackURL,
  redirectTo,
  onSignedIn,
  Title,
  Description,
  notice,
  shown = true,
  options: given,
  showMark = true,
}: SignInPanelProps) {
  const t = useTranslations("auth.signInPanel");
  const tStep = useTranslations("auth.secondStep");
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isGithubLoading, setIsGithubLoading] = useState(false);
  const [lastLoginMethod, setLastLoginMethod] = useState<string | null>(null);
  const isSignIn = showsSignIn(mode, lastLoginMethod);
  // Address the email code went to (the code step), and a key to start over.
  const [codeSentTo, setCodeSentTo] = useState<string | null>(null);
  const [emailFormKey, setEmailFormKey] = useState(0);
  // An address whose company signs in with SSO, while that's offered, and
  // whether its domain requires it.
  const [ssoOfferFor, setSsoOfferFor] = useState<string | null>(null);
  const [ssoOfferRequired, setSsoOfferRequired] = useState(false);
  // The address's account has a passkey: its step, and which part shows.
  const [passkeyStep, setPasskeyStep] = useState<{
    email: string;
    view: PasskeyView;
  } | null>(null);
  // A step after the email (the code, the SSO offer, the passkey) has the panel.
  const emailStepPassed = Boolean(codeSentTo || ssoOfferFor || passkeyStep);
  // The email code was right and two-step verification asks for a second
  // step; which method is on screen (null while it's worked out).
  const [twoFactor, setTwoFactor] = useState(false);
  const [secondStep, setSecondStep] = useState<SecondStep | null>(null);
  const { options, confirmed, failed, retry } = useSignInOptions(given, shown);
  // Workspace SSO runs only on servers with a QRdx licence key.
  const ssoOffered = options.sso;
  // No way in at all: say so only once the server itself has answered. A
  // failed ask leaves the layout's guess, which proves nothing.
  const nothingOffered = !offersSignIn(options);
  const notSetUp = nothingOffered && confirmed;
  const askFailed = nothingOffered && failed;
  const affiliates = useAvailability().has("affiliates");
  const invites = useAvailability().has("inviteRewards");
  // Passkeys work here: this deployment, this browser and this page's origin
  // (a preview deployment's URL isn't the app's). Known after mounting.
  const passkeysOffered = useAvailability().has("passkeys");
  const [passkeysHere, setPasskeysHere] = useState(false);

  useEffect(() => {
    if (shown) setLastLoginMethod(authClient.getLastUsedLoginMethod());
  }, [shown]);

  useEffect(() => {
    setPasskeysHere(
      passkeysOffered &&
        browserHasPasskeys() &&
        passkeysWorkOn(window.location.origin),
    );
  }, [passkeysOffered]);

  const socialSignIn = async (
    provider: "google" | "github",
    label: string,
    setLoading: (loading: boolean) => void,
  ) => {
    setLoading(true);
    try {
      const next = callbackURL();
      // An affiliate link's code and how this visit started ride the OAuth
      // state to the new account (packages/auth/referral.ts); they only
      // count if this makes one.
      const referral = affiliates ? pendingReferralCode() : null;
      // A friend's invite code rides along apart from the affiliate's
      // (lib/invites): it counts only if this makes the account.
      const invite = invites ? pendingInviteCode() : null;
      const landing = signUpLanding();
      const additionalData = {
        ...(referral ? { [OAUTH_REFERRAL_KEY]: referral } : {}),
        ...(invite ? { [OAUTH_INVITE_KEY]: invite } : {}),
        ...(landing ? { [OAUTH_LANDING_KEY]: landing } : {}),
      };
      const { error } = await authClient.signIn.social({
        provider,
        callbackURL: next,
        // A refusal (an unverified address, say) comes back to /sign-in,
        // which says why (sign-in/_lib/error-message.ts).
        errorCallbackURL: socialSignInErrorPath(next, provider),
        ...(referral || invite || landing ? { additionalData } : {}),
      });
      // e.g. the provider is not configured on this server
      if (error) throw error;
    } catch (error) {
      console.error(`${label} Sign In Error:`, error);
      setLoading(false);
      toast.error(t("labelSignInIsNot", { label }));
    }
  };

  const handleEmailSignedIn = () => {
    onSignedIn?.();
    // After the dialog's close animation, so it doesn't flash the email step.
    window.setTimeout(() => {
      setCodeSentTo(null);
      setSsoOfferFor(null);
      setPasskeyStep(null);
      setTwoFactor(false);
      setSecondStep(null);
      setEmailFormKey((key) => key + 1);
    }, 300);
  };

  const busy = isGoogleLoading || isGithubLoading;
  // The email step: wherever codes can be sent, and where only a passkey can
  // follow it (no codes here, but Google, GitHub or SSO are, so accounts exist).
  const emailStep = options.email || (passkeysHere && !nothingOffered);
  const providers = [
    {
      id: "google",
      offered: options.google,
      label: t("google"),
      icon: GoogleLogo,
      loading: isGoogleLoading,
      onClick: () => socialSignIn("google", "Google", setIsGoogleLoading),
    },
    {
      id: "github",
      offered: options.github,
      label: t("github"),
      icon: GithubLogo,
      loading: isGithubLoading,
      onClick: () => socialSignIn("github", "GitHub", setIsGithubLoading),
    },
  ].filter((provider) => provider.offered);

  return (
    <>
      <div
        className="flex flex-col items-center gap-2 px-6 pt-8 pb-6 text-center"
        data-si="head"
      >
        {showMark && <QrdxLogoAnimation size={44} className="mb-3" />}
        <Title className="text-xl font-semibold tracking-tight">
          {twoFactor
            ? secondStep
              ? tStep(`titles.${secondStep}`)
              : t("twoStepVerification")
            : codeSentTo
              ? t("checkYourEmail")
              : passkeyStep
                ? passkeyStep.view === "other"
                  ? t("chooseHowToSignIn")
                  : tStep("titles.passkey")
                : ssoOfferFor
                  ? t("signInWithSso")
                  : notSetUp
                    ? t("signInIsntSetUp")
                    : isSignIn
                      ? t("signInToQrdx")
                      : t("createYourQrdxAccount")}
        </Title>
        <Description className="text-muted-foreground text-sm text-pretty">
          {twoFactor
            ? t("yourAccountAsksForA")
            : codeSentTo
              ? t.rich("codeSentTo", {
                  email: codeSentTo,
                  strong: (chunks) => (
                    <span className="font-medium break-all text-foreground">
                      {chunks}
                    </span>
                  ),
                })
              : passkeyStep
                ? t.rich("signingInAs", {
                    email: passkeyStep.email,
                    strong: (chunks) => (
                      <span className="font-medium break-all text-foreground">
                        {chunks}
                      </span>
                    ),
                  })
                : ssoOfferFor
                  ? ssoOfferRequired
                    ? t("yourCompanyRequiresSingleSign")
                    : t("yourCompanySignsInWith")
                  : notSetUp
                    ? t("thisSiteHasNoEmail")
                    : isSignIn
                      ? t("pickUpWhereYouLeft")
                      : t("freeToStartNoCard")}
        </Description>
      </div>

      {notice && !emailStepPassed && (
        <p
          className="bg-muted/60 mx-6 mb-4 rounded-md px-3 py-2 text-center text-sm"
          data-si="notice"
          role="status"
        >
          {notice}
        </p>
      )}

      {notSetUp && (
        <p
          className="bg-muted/60 mx-6 mb-4 rounded-md px-3 py-2 text-center text-sm text-pretty"
          data-si="notice"
          role="status"
        >
          {t.rich("runThisSiteThe", {
            link: (chunks) => (
              <Link
                className="font-medium underline underline-offset-4"
                href="/docs/self-hosting"
              >
                {chunks}
              </Link>
            ),
          })}
        </p>
      )}

      {/* Couldn't ask the server: try again, or the sign-in page, which works the ways in out per request without a server action. */}
      {askFailed && (
        <p
          className="bg-muted/60 mx-6 mb-4 rounded-md px-3 py-2 text-center text-sm text-pretty"
          data-si="notice"
          role="status"
        >
          {t.rich("weCouldntCheckHow", {
            retry: (chunks) => (
              <button
                className="font-medium underline underline-offset-4"
                onClick={retry}
                type="button"
              >
                {chunks}
              </button>
            ),
            link: (chunks) => (
              <a
                className="font-medium underline underline-offset-4"
                href={signInPath(callbackURL())}
              >
                {chunks}
              </a>
            ),
          })}
        </p>
      )}

      {/* Until the server says how to sign in, when the page's own answer had nothing (a prerendered page in a Docker image built without its secrets, say). */}
      {nothingOffered && !confirmed && !failed && (
        <div
          aria-busy="true"
          className="flex justify-center px-6 pb-4"
          role="status"
        >
          <ModuleOrbit aria-hidden className="size-5" />
          <span className="sr-only">{t("loading")}</span>
        </div>
      )}

      {!emailStepPassed && providers.length > 0 && (
        <div
          className={cn(
            "grid gap-2 px-6",
            providers.length > 1 && "grid-cols-2",
          )}
          data-si="providers"
        >
          {providers.map((provider) => (
            <div className="relative" key={provider.id}>
              <Button
                className="h-10 w-full sm:h-9"
                disabled={busy}
                onClick={provider.onClick}
                variant="outline"
              >
                <provider.icon className="size-5" />
                <span className="font-medium">{provider.label}</span>
                {provider.loading && (
                  <ModuleOrbit aria-hidden className="size-4" />
                )}
              </Button>
              {lastLoginMethod === provider.id && (
                <Badge
                  className="pointer-events-none absolute -top-2 inset-e-3 px-1.5 py-0 text-[10px]"
                  variant="secondary"
                >
                  {t("lastUsed")}
                </Badge>
              )}
            </div>
          ))}
        </div>
      )}

      {!emailStepPassed && providers.length > 0 && emailStep && (
        <div className="flex items-center gap-3 px-6 py-4" data-si="or">
          <Separator className="flex-1" />
          <span className="text-xs text-muted-foreground">{t("or")}</span>
          <Separator className="flex-1" />
        </div>
      )}

      {emailStep && (
        <EmailCodeSignIn
          continueLabel={passkeysOffered || ssoOffered}
          disabled={busy}
          emailCodes={options.email}
          key={emailFormKey}
          lastUsed={emailStepLastUsed(lastLoginMethod)}
          onPasskeyStepChange={setPasskeyStep}
          onSecondStepChange={setSecondStep}
          onSentToChange={setCodeSentTo}
          onSignedIn={handleEmailSignedIn}
          onSsoOfferChange={(email, required) => {
            setSsoOfferFor(email);
            setSsoOfferRequired(required);
          }}
          onTwoFactorChange={(active) => {
            setTwoFactor(active);
            if (!active) setSecondStep(null);
          }}
          otherWays={providers}
          passkeys={passkeysHere}
          redirectTo={redirectTo}
          sentTo={codeSentTo}
          socialSignIn={options.google && options.github}
          sso={
            ssoOffered
              ? { callbackURL, lastUsed: lastLoginMethod === "sso" }
              : null
          }
        />
      )}

      {!emailStepPassed && ssoOffered && (
        <SsoSignIn
          callbackURL={callbackURL}
          disabled={busy}
          lastUsed={lastLoginMethod === "sso"}
        />
      )}

      {/* Google, GitHub, email codes and workspace SSO create the account on first use, so there's no separate sign-up step (a passkey needs an account first). Named only when all three of the first are offered. */}
      {!(emailStepPassed || nothingOffered) && (
        <p
          className="px-6 pt-4 pb-6 text-center text-xs text-pretty text-muted-foreground"
          data-si="new"
        >
          {options.google && options.github && options.email
            ? t("newToQrdxGoogleGithub")
            : t("newToQrdxYourFirst")}
        </p>
      )}

      {/* Room above the legal footer, which the line above gives otherwise. */}
      {nothingOffered && <div className="pb-4" />}

      <footer
        className="flex items-center justify-between gap-4 border-t px-6 py-3 text-xs text-muted-foreground"
        data-si="foot"
      >
        <span>
          {t("valueQrdx", { value: String(new Date().getFullYear()) })}
        </span>
        <nav aria-label={t("helpAndLegal")} className="flex gap-3">
          <a className={FOOTER_LINK} href={`mailto:${siteConfig.links.email}`}>
            {t("support")}
          </a>
          <Link className={FOOTER_LINK} href="/legal/privacy-policy">
            {t("privacy")}
          </Link>
          <Link className={FOOTER_LINK} href="/legal/terms-of-service">
            {t("terms")}
          </Link>
        </nav>
      </footer>
    </>
  );
}
