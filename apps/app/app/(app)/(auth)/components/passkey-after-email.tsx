"use client";

import { authClient } from "@repo/auth/client";
import { passkeyStep } from "@repo/auth/passkey-client";
import {
  PASSKEY_FOR_EMAIL_PATH,
  type PasskeyForEmail,
} from "@repo/auth/passkey-for-email-rules";
import { PASSKEY_SIGN_IN_PATH } from "@repo/auth/sign-in-challenge-rules";
import {
  FinderTrace,
  ModuleOrbit,
} from "@repo/design-system/components/loaders";
import { Button } from "@repo/design-system/components/ui/button";
import { FingerScan, Sms } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import {
  type ComponentType,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { passkeySignInMessage } from "./after-email";

// Small text links in 40 px rows, as on the code step.
const TEXT_ACTION =
  "inline-flex min-h-10 items-center rounded-sm text-start text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50";

type FetchResult<T> =
  | { data: T; error: null }
  | {
      data: null;
      error: { code?: string; message?: string; status: number };
    };

/** Asks whether `email`'s account has a passkey here (one request). */
export function askPasskeyFor(
  email: string,
): Promise<FetchResult<PasskeyForEmail>> {
  return authClient.$fetch(PASSKEY_FOR_EMAIL_PATH, {
    method: "POST",
    body: { email },
    throw: false,
  }) as Promise<FetchResult<PasskeyForEmail>>;
}

export interface OtherWayButton {
  id: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  onClick: () => void;
  loading: boolean;
}

export type PasskeyView = "passkey" | "other";

interface PasskeyAfterEmailProps {
  email: string;
  /** The options the email step's answer carried, for the first prompt. */
  options: Record<string, unknown>;
  /** Signed in: go on to where the sign-in was headed. */
  onSignedIn: () => void;
  /** Email a code to the address instead (null where codes don't work here). */
  onEmailCode: (() => void) | null;
  sendingCode: boolean;
  /** Google and GitHub, as the first screen offers them. */
  otherWays: OtherWayButton[];
  onChangeEmail: () => void;
  /** Which part is on screen, for the panel's heading. */
  onViewChange: (view: PasskeyView) => void;
  /** A failed code request, from the email step. */
  error: string | null;
  /** Another sign-in method is in progress. */
  disabled?: boolean;
}

/**
 * The address's account has a passkey: ask for it. Its prompt opens on its
 * own (only that account's passkeys); where the browser wants a click
 * first (Safari), or after the prompt was closed, the button opens it. A
 * passkey sign-in counts as both steps. "Try another way" lists an email
 * code to the address, Google and GitHub, and back to the passkey.
 */
export function PasskeyAfterEmail({
  email,
  options,
  onSignedIn,
  onEmailCode,
  sendingCode,
  otherWays,
  onChangeEmail,
  onViewChange,
  error: codeError,
  disabled = false,
}: PasskeyAfterEmailProps) {
  const t = useTranslations("auth.emailCodeSignIn");
  const tPasskey = useTranslations("auth.passkeySignIn");
  const tErrors = useTranslations("auth.passkeySignIn.errors");
  const tStep = useTranslations("auth.secondStep");
  const id = useId();
  const [view, setView] = useState<PasskeyView>("passkey");
  const [error, setError] = useState<string | null>(null);
  // The browser's passkey prompt is open, or its answer is being checked.
  const [prompting, setPrompting] = useState(false);
  const [checking, setChecking] = useState(false);
  const busy = useRef(false);
  const signedIn = useRef(onSignedIn);
  signedIn.current = onSignedIn;
  const viewChange = useRef(onViewChange);
  viewChange.current = onViewChange;

  const passkey = useMemo(
    () =>
      passkeyStep(
        {
          // Again for the next try: each request works once.
          options: async () => {
            const answer = await askPasskeyFor(email);
            if (answer.error) return answer;
            if (!answer.data.passkey) {
              return {
                data: null,
                error: { code: "PASSKEY_STEP_UNAVAILABLE", status: 400 },
              };
            }
            return { data: answer.data.options, error: null };
          },
          // The passkey plugin's sign-in, as its own client sends it.
          verify: ({ response }) => {
            const { clientExtensionResults: _, ...body } = response;
            return authClient.$fetch(PASSKEY_SIGN_IN_PATH, {
              method: "POST",
              body: { response: body },
              throw: false,
            }) as Promise<FetchResult<unknown>>;
          },
        },
        { options },
      ),
    [email, options],
  );

  useEffect(() => {
    viewChange.current(view);
  }, [view]);

  /** `fromButton`: a click; opening on its own stays quiet when refused. */
  const start = async ({ fromButton }: { fromButton: boolean }) => {
    if (busy.current) return;
    busy.current = true;
    setPrompting(true);
    setError(null);
    try {
      const result = await passkey.run({
        onPromptDone: () => {
          setPrompting(false);
          setChecking(true);
        },
      });
      if (result.ok) {
        signedIn.current();
        return;
      }
      setError(
        passkeySignInMessage(
          result,
          { automatic: !fromButton },
          tErrors,
          tStep,
        ),
      );
    } catch (failure) {
      console.error("Passkey sign-in failed:", failure);
      setError(tErrors("connection"));
    } finally {
      busy.current = false;
      setPrompting(false);
      setChecking(false);
    }
  };
  const startRef = useRef(start);
  startRef.current = start;

  // The prompt opens on its own once, when the step appears. A task later,
  // so a mount that's undone at once (React's dev double mount) opens none.
  useEffect(() => {
    const timer = window.setTimeout(
      () => void startRef.current({ fromButton: false }),
      0,
    );
    return () => {
      window.clearTimeout(timer);
      passkey.cancel();
    };
  }, [passkey]);

  const working = prompting || checking;
  const statusId = `${id}-status`;

  if (view === "other") {
    return (
      <div className="grid gap-2 px-6" data-si="other-ways">
        {onEmailCode && (
          <Button
            autoFocus
            className="h-10 w-full sm:h-9"
            disabled={disabled || sendingCode}
            onClick={onEmailCode}
            variant="outline"
          >
            <Sms className="size-5" />
            <span className="font-medium">{t("emailMeACode")}</span>
            {sendingCode && <ModuleOrbit aria-hidden className="size-4" />}
          </Button>
        )}
        {otherWays.map((way) => (
          <Button
            className="h-10 w-full sm:h-9"
            disabled={disabled || sendingCode}
            key={way.id}
            onClick={way.onClick}
            variant="outline"
          >
            <way.icon className="size-5" />
            <span className="font-medium">{way.label}</span>
            {way.loading && <ModuleOrbit aria-hidden className="size-4" />}
          </Button>
        ))}
        <Button
          autoFocus={!onEmailCode}
          className="h-10 w-full sm:h-9"
          disabled={disabled || sendingCode}
          onClick={() => {
            setView("passkey");
            void start({ fromButton: true });
          }}
          variant="outline"
        >
          <FingerScan className="size-5" />
          <span className="font-medium">{tPasskey("continueWithPasskey")}</span>
        </Button>
        {codeError && (
          <p className="text-xs text-pretty text-destructive" role="alert">
            {codeError}
          </p>
        )}
        <div className="flex">
          <button
            className={TEXT_ACTION}
            disabled={sendingCode}
            onClick={onChangeEmail}
            type="button"
          >
            {t("useADifferentEmail")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4 px-6" data-si="passkey">
      <Button
        aria-describedby={statusId}
        autoFocus
        className="h-10 w-full"
        disabled={disabled || working}
        onClick={() => void start({ fromButton: true })}
      >
        <FingerScan className="size-5" />
        {tPasskey("continueWithPasskey")}
        {working && <ModuleOrbit aria-hidden className="size-4" />}
      </Button>

      <p
        aria-live="polite"
        className="flex min-h-5 items-center justify-center gap-1.5 text-center text-xs text-pretty text-muted-foreground data-[error=true]:text-destructive"
        data-error={Boolean(error) && !working}
        id={statusId}
        role={error && !working ? "alert" : undefined}
      >
        {working ? (
          <>
            <FinderTrace aria-hidden className="size-3.5" />
            {prompting ? tStep("passkey.waiting") : tStep("passkey.checking")}
          </>
        ) : (
          (error ?? tStep("hints.passkey"))
        )}
      </p>

      <div className="-my-2 flex w-full items-center justify-between gap-4">
        <button
          className={TEXT_ACTION}
          disabled={checking}
          onClick={() => {
            passkey.cancel();
            setError(null);
            setView("other");
          }}
          type="button"
        >
          {t("tryAnotherWay")}
        </button>
        <button
          className={TEXT_ACTION}
          disabled={checking}
          onClick={() => {
            passkey.cancel();
            onChangeEmail();
          }}
          type="button"
        >
          {t("useADifferentEmail")}
        </button>
      </div>
    </div>
  );
}
