"use client";

import { authClient } from "@repo/auth/client";
import { GithubLogo, GoogleLogo } from "@repo/design-system/components/icons";
import {
  FinderTrace,
  ModuleOrbit,
} from "@repo/design-system/components/loaders";
import { Button } from "@repo/design-system/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@repo/design-system/components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/design-system/components/ui/dialog";
import { Input } from "@repo/design-system/components/ui/input";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@repo/design-system/components/ui/input-otp";
import { cn } from "@repo/design-system/lib/utils";
import {
  ArrowDown2,
  Building,
  ExportSquare,
  FingerScan,
} from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import {
  type FormEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Skeleton } from "@/components/clean/skeleton";
import {
  CONFIRM_RETURN_FAILED,
  CONFIRM_RETURNED,
  CONFIRMATION_CODE_MINUTES,
  CONFIRMATION_MINUTES,
  CONFIRMATION_REASONS,
  CONFIRMATION_RESEND_SECONDS,
  type ConfirmationAction,
  type ConfirmationOptions,
  type ConfirmMethod,
  type ConfirmSignInProvider,
  confirmReturnPath,
  isConfirmSignInProvider,
} from "@/lib/account/confirmation";
import { normalizeBackupCode } from "@/lib/auth/two-factor";
import type { Messages } from "@/lib/i18n/messages";
import { browserHasPasskeys } from "@/lib/passkeys";
import { signInPath } from "@/lib/safe-redirect";
import {
  confirmWithCode,
  confirmWithEmailCode,
  confirmWithPasskey,
  getConfirmationOptions,
  sendConfirmationCode,
  startPasskeyConfirmation,
  startSignInConfirmation,
} from "./actions";
import { DialogCloseButton } from "./dialog-close-button";
import {
  type AssertionOptionsJSON,
  getPasskeyAssertion,
  PasskeyPromptError,
} from "./webauthn";

/** The dialog's options couldn't be fetched at all (no answer from the server). */
const LOAD_FAILED = Symbol("load-failed");

const CODE_LENGTH = 6;
const DIGITS_ONLY = "^\\d+$";
// The last method that worked in this browser (no secrets: just its name).
const REMEMBERED_METHOD = "qrdx:confirm-method";

const PROVIDER_NAMES: Record<ConfirmSignInProvider, string> = {
  google: "Google",
  github: "GitHub",
  sso: "SSO",
};

/** The actions with a "Why am I asked?" of their own (CONFIRMATION_REASONS). */
type ReasonAction = keyof Messages["auth"]["confirmIdentityDialog"]["reasons"];

const hasOwnReason = (action: ConfirmationAction): action is ReasonAction =>
  CONFIRMATION_REASONS[action] !== undefined;

const SIGN_IN_ICONS: Record<
  ConfirmSignInProvider,
  (props: { className?: string }) => ReactNode
> = {
  google: ({ className }) => <GoogleLogo className={className} />,
  github: ({ className }) => <GithubLogo className={className} />,
  sso: ({ className }) => <Building aria-hidden className={className} />,
};

const TEXT_ACTION =
  "rounded-sm text-xs text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:no-underline";

function rememberedMethod(): ConfirmMethod | null {
  try {
    return window.localStorage.getItem(
      REMEMBERED_METHOD,
    ) as ConfirmMethod | null;
  } catch {
    return null;
  }
}

function remember(method: ConfirmMethod) {
  try {
    window.localStorage.setItem(REMEMBERED_METHOD, method);
  } catch {
    // Private mode or storage off: next time starts from the default.
  }
}

/**
 * What worked last in this browser, else the first (the passkey, when the
 * account has one and it works here).
 */
function firstMethod(methods: ConfirmMethod[]): ConfirmMethod | null {
  const last = rememberedMethod();
  if (last && methods.includes(last)) return last;
  return methods[0] ?? null;
}

/** Keeps its children's height, animated, so switching steps doesn't jump. */
function AnimatedHeight({ children }: { children: ReactNode }) {
  const inner = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  useLayoutEffect(() => {
    const element = inner.current;
    if (!element) return;
    const measure = () => setHeight(element.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      className="-m-1 overflow-hidden transition-[height] duration-200 ease-out motion-reduce:transition-none"
      style={height === null ? undefined : { height: height + 8 }}
    >
      <div className="p-1" ref={inner}>
        {children}
      </div>
    </div>
  );
}

function SixDigits({
  value,
  onChange,
  onComplete,
  disabled,
  invalid,
  label,
  describedBy,
}: {
  value: string;
  onChange: (value: string) => void;
  onComplete: (value: string) => void;
  disabled: boolean;
  invalid: boolean;
  label: string;
  describedBy: string;
}) {
  return (
    <InputOTP
      aria-describedby={describedBy}
      aria-label={label}
      autoComplete="one-time-code"
      autoFocus
      containerClassName="justify-center gap-3"
      disabled={disabled}
      inputMode="numeric"
      maxLength={CODE_LENGTH}
      onChange={onChange}
      onComplete={onComplete}
      pattern={DIGITS_ONLY}
      value={value}
    >
      {[0, 3].map((start) => (
        <InputOTPGroup key={start}>
          {[start, start + 1, start + 2].map((index) => (
            <InputOTPSlot
              aria-invalid={invalid}
              className="h-11 w-11 text-lg font-medium tabular-nums"
              index={index}
              key={index}
            />
          ))}
        </InputOTPGroup>
      ))}
    </InputOTP>
  );
}

export interface ConfirmationRequest {
  action: ConfirmationAction;
}

/**
 * "Confirm it's you" (lib/account/confirmation.ts). Opened by
 * useConfirmation() when a gated action answers CONFIRMATION_REQUIRED;
 * `onDone(true)` once the server recorded a confirmation, `onDone(false)`
 * when cancelled.
 */
export function ConfirmIdentityDialog({
  request,
  onDone,
}: {
  request: ConfirmationRequest | null;
  onDone: (confirmed: boolean) => void;
}) {
  const t = useTranslations("auth.confirmIdentityDialog");
  const tMessages = useTranslations("auth.confirmationMessages");
  const tTwoFactor = useTranslations("auth.twoFactorMessages");
  const id = useId();
  const open = request !== null;
  const [options, setOptions] = useState<ConfirmationOptions | null>(null);
  const [methods, setMethods] = useState<ConfirmMethod[]>([]);
  const [method, setMethod] = useState<ConfirmMethod | null>(null);
  const [choosing, setChoosing] = useState(false);
  // The server's refusal (already translated), or LOAD_FAILED when the request
  // itself failed: translated when rendered, so the opening effect below needs
  // no translation function.
  const [loadError, setLoadError] = useState<
    string | typeof LOAD_FAILED | null
  >(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState("");
  const [backupCode, setBackupCode] = useState("");
  const [emailSent, setEmailSent] = useState(false);
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [notice, setNotice] = useState<string | null>(null);
  // The passkey prompt opens on its own once per dialog; after that it's
  // the button.
  const autoStarted = useRef(false);
  const abort = useRef<AbortController | null>(null);
  const opening = useRef(0);
  const [loadedFor, setLoadedFor] = useState(0);

  const secondsLeft = Math.max(0, Math.ceil((resendAt - now) / 1000));

  const resetAnswer = () => {
    setError(null);
    setNotice(null);
    setCode("");
    setBackupCode("");
  };

  // A fresh start each time it opens. Each opening is numbered, and the
  // passkey prompt only starts once this opening's options are in: the
  // first render of an opening still holds the last one's method.
  //
  // Opening is the only thing that runs this. Asking for the passkey prompt
  // sets the challenge cookie in a Server Action, and Next.js then re-renders
  // the page, which gives this component new translation functions. When
  // those were dependencies here, each re-render counted as opening again:
  // it reset the dialog and started a new prompt, aborting the one on
  // screen, and that prompt's cookie re-rendered the page again, until "Too
  // many tries" (tests/auth/confirm-passkey-rerender.test.tsx).
  useEffect(() => {
    if (!open) return;
    opening.current += 1;
    const current = opening.current;
    setOptions(null);
    setMethods([]);
    setMethod(null);
    setChoosing(false);
    setLoadError(null);
    setEmailSent(false);
    setResendAt(0);
    setError(null);
    setNotice(null);
    setCode("");
    setBackupCode("");
    autoStarted.current = false;
    let cancelled = false;
    getConfirmationOptions()
      .then((result) => {
        if (cancelled) return;
        if (!result.ok) {
          setLoadError(result.error);
          return;
        }
        // Passkeys need WebAuthn in this browser too.
        const usable = result.options.methods.filter(
          (entry) => entry !== "passkey" || browserHasPasskeys(),
        );
        setOptions(result.options);
        setMethods(usable);
        setMethod(firstMethod(usable));
        setLoadedFor(current);
      })
      .catch(() => {
        if (!cancelled) setLoadError(LOAD_FAILED);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (resendAt <= Date.now()) return;
    const timer = window.setInterval(() => {
      const time = Date.now();
      setNow(time);
      if (time >= resendAt) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendAt]);

  const succeed = useCallback(
    (used: ConfirmMethod) => {
      remember(used);
      onDone(true);
    },
    [onDone],
  );

  const runPasskey = useCallback(
    async (automatic: boolean) => {
      setBusy(true);
      setError(null);
      abort.current?.abort();
      const controller = new AbortController();
      abort.current = controller;
      try {
        const started = await startPasskeyConfirmation();
        if (!started.ok) {
          setError(started.error);
          return;
        }
        if (!("options" in started)) {
          setError(tMessages("passkeyFailed"));
          return;
        }
        let response: Awaited<ReturnType<typeof getPasskeyAssertion>>;
        try {
          response = await getPasskeyAssertion(
            started.options as unknown as AssertionOptionsJSON,
            controller.signal,
          );
        } catch (failure) {
          if (controller.signal.aborted) return;
          const reason =
            failure instanceof PasskeyPromptError ? failure.reason : "failed";
          // A browser that won't open the prompt without a click (Safari)
          // gets the button, not an error.
          if (automatic && reason === "not-allowed") return;
          setError(
            reason === "not-allowed"
              ? tMessages("passkeyClosed")
              : reason === "unsupported"
                ? tMessages("passkeyUnavailable")
                : tMessages("passkeyFailed"),
          );
          return;
        }
        const result = await confirmWithPasskey({ response });
        if (!result.ok) {
          setError(result.error);
          return;
        }
        succeed("passkey");
      } catch {
        setError(tMessages("failed"));
      } finally {
        if (abort.current === controller) abort.current = null;
        setBusy(false);
      }
    },
    [succeed, tMessages],
  );

  // The passkey prompt opens on its own when it's the method shown (once the
  // options for this opening are in).
  useEffect(() => {
    if (
      !open ||
      loadedFor !== opening.current ||
      method !== "passkey" ||
      autoStarted.current
    ) {
      return;
    }
    autoStarted.current = true;
    void runPasskey(true);
  }, [open, loadedFor, method, runPasskey]);

  // Closing the dialog (or switching away) stops a prompt still open.
  useEffect(() => {
    if (open && method === "passkey") return;
    abort.current?.abort();
  }, [open, method]);

  const submitTotp = async (value: string) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await confirmWithCode({ code: value });
      if (!result.ok) {
        setCode("");
        setError(result.error);
        return;
      }
      succeed("totp");
    } catch {
      setCode("");
      setError(tMessages("failed"));
    } finally {
      setBusy(false);
    }
  };

  const submitBackup = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (!normalizeBackupCode(backupCode)) {
      setError(tTwoFactor("invalidBackupCode"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await confirmWithCode({ code: backupCode });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      succeed("backup");
    } catch {
      setError(tMessages("failed"));
    } finally {
      setBusy(false);
    }
  };

  const sendCode = async (resend: boolean) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await sendConfirmationCode();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      const time = Date.now();
      setNow(time);
      setResendAt(time + CONFIRMATION_RESEND_SECONDS * 1000);
      setCode("");
      setEmailSent(true);
      if (resend) setNotice(t("newCodeSent"));
    } catch {
      setError(tMessages("failed"));
    } finally {
      setBusy(false);
    }
  };

  const submitEmailCode = async (value: string) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await confirmWithEmailCode({ code: value });
      if (!result.ok) {
        setCode("");
        setError(result.error);
        if (result.codeDead) {
          setEmailSent(false);
          setResendAt(0);
        }
        return;
      }
      succeed("email");
    } catch {
      setCode("");
      setError(tMessages("failed"));
    } finally {
      setBusy(false);
    }
  };

  // Signing in again with a linked Google, GitHub or SSO account: the
  // server notes who asked, then the browser goes to the provider and comes
  // back to this page, where the provider finishes it (./provider.tsx).
  const signInAgainWith = async (provider: ConfirmSignInProvider) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const started = await startSignInConfirmation({ provider });
      if (!started.ok) {
        setError(started.error);
        setBusy(false);
        return;
      }
      remember(provider);
      const callbackURL = confirmReturnPath(
        window.location.href,
        CONFIRM_RETURNED,
      );
      const errorCallbackURL = confirmReturnPath(
        window.location.href,
        CONFIRM_RETURN_FAILED,
      );
      if (provider === "sso") {
        const { data, error: failure } = await authClient.signIn.sso({
          email: started.email,
          callbackURL,
          errorCallbackURL,
        });
        if (failure || !data?.url) throw failure ?? new Error("No SSO URL");
        window.location.href = data.url;
        return;
      }
      const { error: failure } = await authClient.signIn.social({
        provider,
        callbackURL,
        errorCallbackURL,
      });
      if (failure) throw failure;
      // The browser is on its way to the provider: stay busy.
    } catch {
      setError(tMessages("signInFailed"));
      setBusy(false);
    }
  };

  const signOutToSignIn = async () => {
    await authClient.signOut().catch(() => {});
    window.location.assign(signInPath(window.location.pathname));
  };

  const switchTo = (next: ConfirmMethod) => {
    abort.current?.abort();
    resetAnswer();
    setChoosing(false);
    setMethod(next);
    // Picking the passkey is the click some browsers need.
    if (next === "passkey") {
      autoStarted.current = true;
      void runPasskey(false);
    }
  };

  const close = () => {
    abort.current?.abort();
    onDone(false);
  };

  const errorId = `${id}-error`;
  const errorLine = (
    <p
      aria-live="polite"
      className="text-destructive text-center text-sm text-pretty empty:hidden"
      id={errorId}
      role={error ? "alert" : undefined}
    >
      {error}
    </p>
  );
  const others = methods.filter((entry) => entry !== method);
  const reason =
    request && hasOwnReason(request.action)
      ? t(`reasons.${request.action}`)
      : undefined;

  /** The body for one method: the one in use, or the sample's while loading. */
  const bodyFor = (
    shownMethod: ConfirmMethod,
    shownOptions: ConfirmationOptions,
  ): ReactNode => {
    if (choosing) {
      return (
        <div className="space-y-2">
          <p className="text-sm font-medium">{t("chooseAnotherWay")}</p>
          <div className="grid gap-2">
            {others.map((entry) => (
              <Button
                className="h-10 justify-start"
                key={entry}
                onClick={() => switchTo(entry)}
                type="button"
                variant="outline"
              >
                {isConfirmSignInProvider(entry)
                  ? t("switchTo.signInWith", {
                      provider: PROVIDER_NAMES[entry],
                    })
                  : t(`switchTo.${entry}`)}
              </Button>
            ))}
          </div>
        </div>
      );
    }
    if (shownMethod === "passkey") {
      return (
        <div className="flex flex-col items-center gap-3 py-1 text-center">
          <span className="qs-tile" data-size="lg">
            <FingerScan aria-hidden className="size-5" />
          </span>
          <div className="space-y-1">
            <p className="text-sm font-medium">{t("useYourPasskey")}</p>
            <p className="text-muted-foreground text-xs text-pretty">
              {busy ? t("followThePromptFromYour") : t("touchIdFaceIdWindows")}
            </p>
          </div>
          <Button
            className="h-10 w-full sm:h-9"
            disabled={busy}
            onClick={() => void runPasskey(false)}
            type="button"
          >
            {busy && <ModuleOrbit aria-hidden />}
            {t("continueWithPasskey")}
          </Button>
          {errorLine}
        </div>
      );
    }
    if (shownMethod === "totp") {
      return (
        <div className="flex flex-col items-center gap-3">
          <p className="text-sm font-medium" id={`${id}-totp-label`}>
            {t("enterTheCodeFromYour")}
          </p>
          <SixDigits
            describedBy={errorId}
            disabled={busy}
            invalid={Boolean(error) && !code}
            label={t("codeFromYourAuthenticatorApp")}
            onChange={(value) => {
              setCode(value);
              if (value) setError(null);
            }}
            onComplete={(value) => void submitTotp(value)}
            value={code}
          />
          <div className="flex min-h-5 items-center justify-center">
            {busy ? (
              <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
                <FinderTrace aria-hidden className="size-3.5" />
                {t("checkingCode")}
              </p>
            ) : (
              errorLine
            )}
          </div>
        </div>
      );
    }
    if (shownMethod === "backup") {
      return (
        <form className="space-y-3" noValidate onSubmit={submitBackup}>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor={`${id}-backup`}>
              {t("backupCode")}
            </label>
            <Input
              aria-describedby={`${id}-backup-hint ${errorId}`}
              aria-invalid={Boolean(error)}
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              autoFocus
              className="h-10 font-mono tracking-wider sm:h-9"
              disabled={busy}
              id={`${id}-backup`}
              onChange={(event) => {
                setBackupCode(event.target.value);
                setError(null);
              }}
              placeholder={t("abcdeFgh23")}
              spellCheck={false}
              value={backupCode}
            />
            <p
              className="text-muted-foreground text-xs text-pretty"
              id={`${id}-backup-hint`}
            >
              {t("oneOfTheCodesYou")}
            </p>
          </div>
          {errorLine}
          <Button
            className="h-10 w-full sm:h-9"
            disabled={busy || !backupCode.trim()}
            type="submit"
          >
            {busy && <ModuleOrbit aria-hidden />}
            {t("confirm")}
          </Button>
        </form>
      );
    }
    if (shownMethod === "email") {
      return emailSent ? (
        <div className="flex flex-col items-center gap-3">
          <p className="text-muted-foreground text-center text-sm text-pretty">
            {t.rich("enterTheCodeWeSent", {
              maskedEmail: shownOptions.maskedEmail,
              CONFIRMATION_CODE_MINUTES,
              span: (chunks) => (
                <span className="text-foreground font-medium">{chunks}</span>
              ),
            })}
          </p>
          <SixDigits
            describedBy={`${errorId} ${id}-email-status`}
            disabled={busy}
            invalid={Boolean(error) && !code}
            label={t("codeFromTheEmail")}
            onChange={(value) => {
              setCode(value);
              if (value) setError(null);
            }}
            onComplete={(value) => void submitEmailCode(value)}
            value={code}
          />
          {errorLine}
          <div
            className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-1"
            id={`${id}-email-status`}
          >
            <p className="text-muted-foreground text-xs">
              {notice ?? t("didntGetIt")}
              {!notice && (
                <button
                  className={cn(
                    TEXT_ACTION,
                    "-my-3 inline-flex min-h-10 items-center tabular-nums sm:min-h-0",
                  )}
                  disabled={busy || secondsLeft > 0}
                  onClick={() => void sendCode(true)}
                  type="button"
                >
                  {secondsLeft > 0
                    ? t("resendInSecondsleftS", { secondsLeft })
                    : t("resendCode")}
                </button>
              )}
            </p>
            {shownOptions.mailProvider && (
              <a
                className={cn(
                  TEXT_ACTION,
                  "-my-3 inline-flex min-h-10 items-center gap-1 sm:min-h-0",
                )}
                href={shownOptions.mailProvider.href}
                rel="noopener noreferrer"
                target="_blank"
              >
                {shownOptions.mailProvider.label}
                <ExportSquare aria-hidden className="size-3" />
              </a>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-muted-foreground text-sm text-pretty">
            {t.rich("wellEmailA6Digit", {
              maskedEmail: shownOptions.maskedEmail,
              span: (chunks) => (
                <span className="text-foreground font-medium">{chunks}</span>
              ),
            })}
          </p>
          {errorLine}
          <Button
            className="h-10 w-full sm:h-9"
            disabled={busy}
            onClick={() => void sendCode(false)}
            type="button"
          >
            {busy && <ModuleOrbit aria-hidden />}
            {t("sendCode")}
          </Button>
        </div>
      );
    }
    if (isConfirmSignInProvider(shownMethod)) {
      const Icon = SIGN_IN_ICONS[shownMethod];
      return (
        <div className="space-y-3">
          <p className="text-muted-foreground text-sm text-pretty">
            {shownMethod === "sso"
              ? t("signInWithSsoAgain")
              : t("signInWithValueAgain", {
                  value: PROVIDER_NAMES[shownMethod],
                })}
          </p>
          {errorLine}
          <Button
            className="h-10 w-full sm:h-9"
            disabled={busy}
            onClick={() => void signInAgainWith(shownMethod)}
            type="button"
            variant="outline"
          >
            {busy ? <ModuleOrbit aria-hidden /> : <Icon className="size-4" />}
            {t("continueWith", { method: PROVIDER_NAMES[shownMethod] })}
          </Button>
        </div>
      );
    }
    return (
      <div className="space-y-3">
        <p className="text-muted-foreground text-sm text-pretty">
          {tMessages("signInAgain")}
        </p>
        <Button
          className="h-10 w-full sm:h-9"
          onClick={signOutToSignIn}
          type="button"
          variant="outline"
        >
          {t("signOut")}
        </Button>
      </div>
    );
  };

  let body: ReactNode;
  if (loadError) {
    body = (
      <p className="text-destructive text-sm text-pretty" role="alert">
        {loadError === LOAD_FAILED ? tMessages("failed") : loadError}
      </p>
    );
  } else {
    // The method's own body while the options load, drawn as bars from the
    // method this browser used last (else the emailed code, the commonest).
    const sampleMethod = rememberedMethod() ?? "email";
    body = (
      <Skeleton
        data={options && method ? { options, method } : null}
        label={t("loading")}
        sample={{
          method: sampleMethod,
          options: {
            methods: [sampleMethod],
            maskedEmail: "s•••@example.com",
            mailProvider: null,
          },
        }}
      >
        {(shown) => bodyFor(shown.method, shown.options)}
      </Skeleton>
    );
  }

  return (
    <Dialog
      onOpenChange={(next) => {
        if (!next) close();
      }}
      open={open}
    >
      <DialogContent
        className="gap-5 sm:max-w-[420px]"
        // The prompt (passkey) or a code field takes focus itself.
        onOpenAutoFocus={(event) => event.preventDefault()}
        showCloseButton={false}
      >
        <DialogCloseButton />
        <DialogHeader>
          <DialogTitle>{t("confirmItsYou")}</DialogTitle>
          <DialogDescription className="text-pretty">
            {request ? t(`beforeYouAction.${request.action}`) : ""}
          </DialogDescription>
        </DialogHeader>

        <AnimatedHeight>{body}</AnimatedHeight>

        <Collapsible className="group/why">
          <CollapsibleTrigger className="text-muted-foreground hover:text-foreground -my-2 flex min-h-10 items-center gap-1 rounded-sm text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-0 sm:my-0">
            {reason ? t("whyAmIAsked") : t("whyAmIAskedAgain")}
            <ArrowDown2
              aria-hidden
              className="size-3 transition-transform group-data-[state=open]/why:rotate-180 motion-reduce:transition-none"
            />
          </CollapsibleTrigger>
          <CollapsibleContent className="text-muted-foreground pt-2 text-xs text-pretty">
            {reason ?? t("weCheckItsYouBefore", { CONFIRMATION_MINUTES })}
          </CollapsibleContent>
        </Collapsible>

        <DialogFooter className="items-stretch sm:items-center sm:justify-between">
          {others.length > 0 && !choosing ? (
            <Button
              className="h-10 sm:h-9"
              disabled={busy && method !== "passkey"}
              onClick={() => {
                abort.current?.abort();
                setChoosing(true);
                setError(null);
              }}
              type="button"
              variant="ghost"
            >
              {t("useAnotherMethod")}
            </Button>
          ) : choosing ? (
            <Button
              className="h-10 sm:h-9"
              onClick={() => setChoosing(false)}
              type="button"
              variant="ghost"
            >
              {t("back")}
            </Button>
          ) : (
            <span className="hidden sm:block" />
          )}
          <Button
            className="h-10 sm:h-9"
            onClick={close}
            type="button"
            variant="outline"
          >
            {t("cancel")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
