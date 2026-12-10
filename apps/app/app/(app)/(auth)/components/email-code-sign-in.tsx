"use client";

import { authClient } from "@repo/auth/client";
import {
  INVITE_HEADER,
  LANDING_HEADER,
  REFERRAL_HEADER,
} from "@repo/auth/referral-keys";
import { SIGN_IN_CODES_UNAVAILABLE } from "@repo/auth/sign-in-code-rules";
import { SSO_REQUIRED_ERROR as SSO_REQUIRED } from "@repo/auth/sso-required-rules";
import {
  FinderTrace,
  ModuleOrbit,
} from "@repo/design-system/components/loaders";
import { Badge } from "@repo/design-system/components/ui/badge";
import { Button } from "@repo/design-system/components/ui/button";
import { Input } from "@repo/design-system/components/ui/input";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@repo/design-system/components/ui/input-otp";
import { Label } from "@repo/design-system/components/ui/label";
import { Sms } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { useAvailability } from "@/components/availability-provider";
import { useLocaleRouter as useRouter } from "@/components/i18n/locale-link";
import {
  type SignInErrorTranslator,
  ssoSignInErrorMessage,
} from "@/ee/sso/messages";
import { type SsoSignInOffer, ssoSignInOffer } from "@/ee/sso/sign-in-offer";
import { SsoOffer } from "@/ee/sso/sso-offer";
import { pendingReferralCode } from "@/lib/affiliates/referral-client";
import { encodeLandingHeader, signUpLanding } from "@/lib/analytics/landing";
import type { Translator } from "@/lib/i18n/translator";
import { pendingInviteCode } from "@/lib/invites/invite-client";
import { stepAfterEmail } from "./after-email";
import {
  askPasskeyFor,
  type OtherWayButton,
  PasskeyAfterEmail,
  type PasskeyView,
} from "./passkey-after-email";
import type { SecondStep } from "./second-step";
import { TwoFactorChallenge } from "./two-factor-challenge";

const CODE_LENGTH = 6;
// Matches the server: 3 tries per code, a 5-minute expiry.
const TRIES_PER_CODE = 3;
const CODE_LIFETIME_MS = 5 * 60_000;
const RESEND_COOLDOWN_MS = 30_000;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DIGITS_ONLY = "^\\d+$";
// How long the email step waits to hear whether to offer SSO, or whether
// the account has a passkey, before it just sends the code (a code always
// works).
const SSO_CHECK_TIMEOUT_MS = 4000;
const PASSKEY_CHECK_TIMEOUT_MS = 4000;

const NO_SSO: SsoSignInOffer = { sso: false };

/** The account's passkey options, when it has a passkey that works here. */
type PasskeyFor = { email: string; options: Record<string, unknown> };

/**
 * Whether the address's account has a passkey here, with the options for
 * its prompt. Null when it hasn't, or when the check fails or is slow (over
 * the limit, say), so it never stands between someone and their code.
 */
async function passkeyOfferedFor(address: string): Promise<PasskeyFor | null> {
  let timer: number | undefined;
  try {
    const answer = await Promise.race([
      askPasskeyFor(address),
      new Promise<null>((resolve) => {
        timer = window.setTimeout(
          () => resolve(null),
          PASSKEY_CHECK_TIMEOUT_MS,
        );
      }),
    ]);
    if (answer === null) {
      console.warn("The passkey check took too long; sending a code instead.");
      return null;
    }
    if (answer.error) {
      console.warn(
        "The passkey check failed; sending a code instead:",
        answer.error.status,
      );
      return null;
    }
    return answer.data.passkey
      ? { email: address, options: answer.data.options }
      : null;
  } catch (err) {
    console.error("The passkey check failed; sending a code instead:", err);
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Whether the address's domain signs in with SSO, and requires it
 * (ee/sso/sign-in-offer.ts). No offer when the check fails or is slow, so it
 * never stands between someone and their code; a server action can fail
 * after a deploy, for one.
 */
async function ssoOfferedFor(address: string): Promise<SsoSignInOffer> {
  let timer: number | undefined;
  try {
    const answer = await Promise.race([
      ssoSignInOffer(address),
      new Promise<null>((resolve) => {
        timer = window.setTimeout(() => resolve(null), SSO_CHECK_TIMEOUT_MS);
      }),
    ]);
    if (answer === null) {
      console.warn("The SSO check took too long; sending a code instead.");
      return NO_SSO;
    }
    return answer;
  } catch (err) {
    console.error("The SSO check failed; sending a code instead:", err);
    return NO_SSO;
  } finally {
    window.clearTimeout(timer);
  }
}

const TEXT_ACTION =
  "rounded-sm text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50";

type AuthError = { code?: string; status?: number } | null | undefined;

function sendErrorMessage(
  error: NonNullable<AuthError>,
  t: Translator<"auth.emailCodeSignIn">,
  socialSignIn: boolean,
): string {
  // No code can be emailed from this site at all (the same for any address).
  if (error.code === SIGN_IN_CODES_UNAVAILABLE) {
    return t("emailSignInIsntSet");
  }
  if (error.status === 429) {
    return t("tooManyCodesRequestedWait");
  }
  if (error.code === "INVALID_EMAIL") return t("enterAValidEmailAddress");
  return socialSignIn ? t("weCouldntSendACode") : t("weCouldntSendACodeTry");
}

/** Message, and whether this code can no longer be used. */
function verifyErrorMessage(
  error: NonNullable<AuthError>,
  t: Translator<"auth.emailCodeSignIn">,
  tErrors: SignInErrorTranslator,
): [string, boolean] {
  if (error.status === 429) {
    return [t("tooManyTriesWaitA"), false];
  }
  switch (error.code) {
    case "INVALID_OTP":
      return [t("thatCodeIsntRightCheck"), false];
    case "OTP_EXPIRED":
      return [t("thatCodeHasExpiredSend"), true];
    case "TOO_MANY_ATTEMPTS":
      return [t("tooManyWrongTriesSend"), true];
    case "BANNED_USER":
      return [t("thisAccountIsSuspendedContact"), true];
    case SSO_REQUIRED:
      return [ssoSignInErrorMessage(SSO_REQUIRED, tErrors), true];
    default:
      return [t("somethingWentWrongTryAgain"), false];
  }
}

interface EmailCodeSignInProps {
  /** Address the code went to; null shows the email step */
  sentTo: string | null;
  onSentToChange: (email: string | null) => void;
  /** Same-site path to open after signing in; otherwise stay on the page */
  redirectTo?: string;
  onSignedIn: () => void;
  /** Another sign-in method is in progress */
  disabled?: boolean;
  lastUsed?: boolean;
  /** Google and GitHub sign-in both work here, so a failed send suggests them. */
  socialSignIn?: boolean;
  /** The account asks for a second step (two-step verification) now, or not. */
  onTwoFactorChange?: (active: boolean) => void;
  /** The second step's method on screen, for the heading. */
  onSecondStepChange?: (step: SecondStep | null) => void;
  /**
   * Workspace SSO runs on this server: before emailing a code, the email
   * step asks whether the address's domain signs in with SSO, and offers
   * that first. Absent or null: codes only, nothing is asked.
   */
  sso?: { callbackURL: () => string; lastUsed?: boolean } | null;
  /**
   * The address being offered SSO, or null when that step isn't showing;
   * `required` when its domain requires SSO.
   */
  onSsoOfferChange?: (email: string | null, required: boolean) => void;
  /**
   * Passkeys work here (this deployment, this browser, this origin): after
   * the email, an account with a passkey is asked for it instead of a code.
   */
  passkeys?: boolean;
  /** This site can email a code (else only a passkey follows the email). */
  emailCodes?: boolean;
  /**
   * The button says "Continue": the email can lead to SSO or a passkey on
   * this deployment. Decided from what the server offers, so the server
   * render and the browser agree (whether this browser can use a passkey is
   * only known after mounting).
   */
  continueLabel?: boolean;
  /** Google and GitHub, for the passkey step's "Try another way". */
  otherWays?: OtherWayButton[];
  /** The passkey step's address and part on screen, or null when it isn't showing. */
  onPasskeyStepChange?: (
    step: { email: string; view: PasskeyView } | null,
  ) => void;
}

/**
 * Sign in with a one-time code sent by email (creates the account on first
 * use). Where workspace SSO runs, an address whose company signs in with it
 * is offered SSO first, with the code still a click away.
 */
export function EmailCodeSignIn({
  sentTo,
  onSentToChange,
  redirectTo,
  onSignedIn,
  disabled = false,
  lastUsed = false,
  socialSignIn = false,
  onTwoFactorChange,
  onSecondStepChange,
  sso = null,
  onSsoOfferChange,
  passkeys = false,
  emailCodes = true,
  continueLabel = false,
  otherWays = [],
  onPasskeyStepChange,
}: EmailCodeSignInProps) {
  const t = useTranslations("auth.emailCodeSignIn");
  const tErrors = useTranslations("auth.signInErrors");
  const router = useRouter();
  const id = useId();
  const affiliates = useAvailability().has("affiliates");
  const invites = useAvailability().has("inviteRewards");
  const emailRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [wrongTries, setWrongTries] = useState(0);
  const [codeDead, setCodeDead] = useState(false);
  const [codeExpiresAt, setCodeExpiresAt] = useState(0);
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  // Two-step verification: where to go once the second step is done.
  const [twoFactorTarget, setTwoFactorTarget] = useState<
    string | undefined | null
  >(null);
  // The address whose company signs in with SSO, while that's offered.
  const [ssoFor, setSsoFor] = useState<string | null>(null);
  // Its domain requires SSO; `refused`: a code sign-in was just turned away.
  const [ssoRequired, setSsoRequired] = useState<{
    required: boolean;
    refused: boolean;
  }>({ required: false, refused: false });
  // The address's account has a passkey here: its step, while it shows.
  const [passkeyFor, setPasskeyFor] = useState<PasskeyFor | null>(null);

  const secondsLeft = Math.max(0, Math.ceil((resendAt - now) / 1000));

  useEffect(() => {
    if (resendAt <= Date.now()) return;
    const timer = window.setInterval(() => {
      const time = Date.now();
      setNow(time);
      if (time >= resendAt) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendAt]);

  // Back from the code, SSO or passkey step: put the cursor in the email
  // field again.
  const onEmailStep = !(sentTo || ssoFor || passkeyFor);
  const wasOtherStep = useRef(false);
  useEffect(() => {
    if (!onEmailStep) {
      wasOtherStep.current = true;
    } else if (wasOtherStep.current) {
      wasOtherStep.current = false;
      emailRef.current?.focus();
    }
  }, [onEmailStep]);

  const showSsoOffer = (
    address: string | null,
    { required = false, refused = false } = {},
  ) => {
    setSsoFor(address);
    setSsoRequired({ required, refused });
    onSsoOfferChange?.(address, address !== null && required);
  };

  const showPasskeyStep = (step: PasskeyFor | null) => {
    setPasskeyFor(step);
    if (!step) onPasskeyStepChange?.(null);
  };

  const requestCode = async (address: string, resend: boolean) => {
    setSending(true);
    setError(null);
    setNotice(null);
    try {
      const { error } = await authClient.emailOtp.sendVerificationOtp({
        email: address,
        type: "sign-in",
      });
      if (error) {
        // Over the limit, the server refuses before it makes a new code
        // (signInCodeGate), so the last one works until it expires or runs
        // out of tries.
        const lastCodeWorks = !codeDead && Date.now() < codeExpiresAt;
        if (resend && error.status === 429 && lastCodeWorks) {
          setNotice(t("tooManyCodesRequestedSo"));
          return;
        }
        setError(sendErrorMessage(error, t, socialSignIn));
        return;
      }
      const time = Date.now();
      setNow(time);
      setResendAt(time + RESEND_COOLDOWN_MS);
      setCodeExpiresAt(time + CODE_LIFETIME_MS);
      setCode("");
      setWrongTries(0);
      setCodeDead(false);
      if (resend) {
        setNotice(t("newCodeSent"));
      } else {
        showSsoOffer(null);
        showPasskeyStep(null);
        onSentToChange(address);
      }
    } catch (err) {
      console.error("Email code request failed:", err);
      setError(t("connectionFailed"));
    } finally {
      setSending(false);
    }
  };

  // Where SSO runs, and where passkeys work, ask first (at once): no code is
  // emailed to someone who'll sign in with SSO or their passkey anyway,
  // unless they choose it (after-email.ts).
  const submitEmail = async (address: string) => {
    if (sso || passkeys) {
      setSending(true);
      setError(null);
      setNotice(null);
    }
    const [offer, passkey] = await Promise.all([
      sso ? ssoOfferedFor(address) : NO_SSO,
      passkeys ? passkeyOfferedFor(address) : null,
    ]);
    switch (
      stepAfterEmail({ sso: offer.sso, passkey: Boolean(passkey), emailCodes })
    ) {
      case "sso":
        setSending(false);
        showSsoOffer(address, { required: offer.required === true });
        return;
      case "passkey":
        setSending(false);
        showPasskeyStep(passkey);
        return;
      case "none":
        setSending(false);
        setError(t("emailSignInIsntSet"));
        return;
      case "code":
        await requestCode(address, false);
    }
  };

  const handleEmailSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const address = email.trim();
    if (!EMAIL_PATTERN.test(address)) {
      setError(t("enterAValidEmailAddress"));
      return;
    }
    void submitEmail(address);
  };

  const verify = async (otp: string) => {
    if (!sentTo || verifying) return;
    // Captured now: closing the dialog clears the caller's callback URL.
    const target = redirectTo;
    setVerifying(true);
    setError(null);
    setNotice(null);
    try {
      // An affiliate link's code and how this visit started go along in
      // headers; they only count if this sign-in creates the account
      // (packages/auth/referral.ts).
      const referral = affiliates ? pendingReferralCode() : null;
      // A friend's invite code goes in its own header (lib/invites).
      const invite = invites ? pendingInviteCode() : null;
      const landing = signUpLanding();
      const headers: Record<string, string> = {
        ...(referral ? { [REFERRAL_HEADER]: referral } : {}),
        ...(invite ? { [INVITE_HEADER]: invite } : {}),
        ...(landing ? { [LANDING_HEADER]: encodeLandingHeader(landing) } : {}),
      };
      const { data, error } = await authClient.signIn.emailOtp({
        email: sentTo,
        otp,
        ...(referral || invite || landing ? { fetchOptions: { headers } } : {}),
      });
      if (error) {
        setCode("");
        // The address's domain requires SSO (and this isn't one of the
        // workspace's owners): back to the SSO offer, without the code.
        if (error.code === SSO_REQUIRED && sso) {
          const address = sentTo;
          onSentToChange(null);
          showSsoOffer(address, { required: true, refused: true });
          setError(ssoSignInErrorMessage(SSO_REQUIRED, tErrors));
          return;
        }
        const tries =
          error.code === "INVALID_OTP" ? wrongTries + 1 : wrongTries;
        setWrongTries(tries);
        if (error.code === "INVALID_OTP" && tries >= TRIES_PER_CODE) {
          setError(t("tooManyWrongTriesSend"));
          setCodeDead(true);
        } else {
          const [message, dead] = verifyErrorMessage(error, t, tErrors);
          setError(message);
          if (dead) setCodeDead(true);
        }
        return;
      }
      // The code was right; two-step verification asks for a second one.
      if ((data as { twoFactorRedirect?: boolean } | null)?.twoFactorRedirect) {
        setTwoFactorTarget(target);
        onTwoFactorChange?.(true);
        return;
      }
      finish(target);
    } catch (err) {
      console.error("Email code sign-in failed:", err);
      setCode("");
      setError(t("connectionFailed"));
    } finally {
      setVerifying(false);
    }
  };

  const finish = (target: string | undefined) => {
    // The session updates in place; server-rendered parts need a refresh.
    if (target) router.push(target);
    else router.refresh();
    onSignedIn();
  };

  const changeEmail = () => {
    setCode("");
    setError(null);
    setNotice(null);
    setCodeDead(false);
    showPasskeyStep(null);
    onSentToChange(null);
  };

  if (sentTo && twoFactorTarget !== null) {
    return (
      <div className="px-6 pb-6">
        <TwoFactorChallenge
          onCancel={() => {
            setTwoFactorTarget(null);
            onTwoFactorChange?.(false);
            changeEmail();
          }}
          onStepChange={onSecondStepChange}
          onVerified={() => finish(twoFactorTarget)}
        />
      </div>
    );
  }

  if (sentTo) {
    const statusId = `${id}-status`;
    return (
      <div className="flex flex-col items-center gap-4 px-6 pb-6">
        <InputOTP
          aria-describedby={statusId}
          aria-label={t("signInCode")}
          autoFocus
          containerClassName="justify-center gap-3"
          disabled={codeDead}
          maxLength={CODE_LENGTH}
          onChange={(value) => {
            if (verifying) return;
            setCode(value);
            if (value) setError(null);
          }}
          onComplete={(value) => void verify(value)}
          pattern={DIGITS_ONLY}
          value={code}
        >
          {[0, 3].map((start) => (
            <InputOTPGroup key={start}>
              {[start, start + 1, start + 2].map((index) => (
                <InputOTPSlot
                  aria-invalid={Boolean(error) && !code}
                  className="h-11 w-11 text-lg font-medium tabular-nums"
                  index={index}
                  key={index}
                />
              ))}
            </InputOTPGroup>
          ))}
        </InputOTP>

        <p
          aria-live="polite"
          className="flex min-h-5 items-center gap-1.5 text-center text-xs text-pretty text-muted-foreground data-[error=true]:text-destructive"
          data-error={Boolean(error)}
          id={statusId}
          role={error ? "alert" : undefined}
        >
          {verifying ? (
            <>
              <FinderTrace aria-hidden className="size-3.5" />
              {t("checkingCode")}
            </>
          ) : (
            (error ?? notice ?? t("theCodeExpiresIn5"))
          )}
        </p>

        <div className="flex w-full items-center justify-between gap-4">
          <button
            className={TEXT_ACTION}
            disabled={verifying}
            onClick={changeEmail}
            type="button"
          >
            {t("useADifferentEmail")}
          </button>
          <button
            className={`${TEXT_ACTION} tabular-nums`}
            disabled={secondsLeft > 0 || sending || verifying}
            onClick={() => void requestCode(sentTo, true)}
            type="button"
          >
            {sending
              ? t("sending")
              : secondsLeft > 0
                ? t("resendInSecondsleftS", { secondsLeft })
                : t("resend")}
          </button>
        </div>
      </div>
    );
  }

  if (passkeyFor) {
    // Captured now: closing the dialog clears the caller's callback URL.
    const target = redirectTo;
    return (
      <PasskeyAfterEmail
        disabled={disabled}
        email={passkeyFor.email}
        error={error}
        onChangeEmail={changeEmail}
        onEmailCode={
          emailCodes ? () => void requestCode(passkeyFor.email, false) : null
        }
        onSignedIn={() => finish(target)}
        onViewChange={(view) =>
          onPasskeyStepChange?.({ email: passkeyFor.email, view })
        }
        options={passkeyFor.options}
        otherWays={otherWays}
        sendingCode={sending}
      />
    );
  }

  if (ssoFor && sso) {
    return (
      <SsoOffer
        callbackURL={sso.callbackURL}
        email={ssoFor}
        error={error}
        lastUsed={sso.lastUsed}
        onBack={() => {
          setError(null);
          showSsoOffer(null);
        }}
        onEmailCode={
          ssoRequired.refused
            ? undefined
            : () => void requestCode(ssoFor, false)
        }
        onError={setError}
        required={ssoRequired.required}
        sendingCode={sending}
      />
    );
  }

  const errorId = `${id}-error`;
  return (
    <form className="grid gap-2 px-6" noValidate onSubmit={handleEmailSubmit}>
      <Label className="sr-only" htmlFor={`${id}-email`}>
        {t("emailAddress")}
      </Label>
      <Input
        className="h-10 sm:h-9"
        aria-describedby={error ? errorId : undefined}
        aria-invalid={Boolean(error)}
        autoCapitalize="none"
        autoComplete="email"
        disabled={disabled || sending}
        id={`${id}-email`}
        inputMode="email"
        onChange={(event) => {
          setEmail(event.target.value);
          setError(null);
        }}
        placeholder={t("youExampleCom")}
        ref={emailRef}
        spellCheck={false}
        type="email"
        value={email}
      />
      <div className="relative">
        <Button
          className="h-10 w-full sm:h-9"
          disabled={disabled || sending}
          type="submit"
          variant="outline"
        >
          {/* "Continue" where the email can lead to SSO or a passkey; otherwise it's always a code. */}
          {continueLabel ? (
            <span className="font-medium">{t("continue")}</span>
          ) : (
            <>
              <Sms className="size-5" />
              <span className="font-medium">{t("emailMeACode")}</span>
            </>
          )}
          {sending && <ModuleOrbit aria-hidden className="size-4" />}
        </Button>
        {lastUsed && (
          <Badge
            className="pointer-events-none absolute -top-2 inset-e-3 px-1.5 py-0 text-[10px]"
            variant="secondary"
          >
            {t("lastUsed")}
          </Badge>
        )}
      </div>
      {error && (
        <p
          className="text-xs text-pretty text-destructive"
          id={errorId}
          role="alert"
        >
          {error}
        </p>
      )}
    </form>
  );
}
