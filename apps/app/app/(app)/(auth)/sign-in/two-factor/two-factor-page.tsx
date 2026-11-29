"use client";

import { Button } from "@repo/design-system/components/ui/button";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { signInPath } from "@/lib/safe-redirect";
import type { SecondStep } from "../../components/second-step";
import { TwoFactorChallenge } from "../../components/two-factor-challenge";
import { AuthFrame } from "../auth-frame";

/**
 * The challenge on a page of its own, in /sign-in's frame (auth-frame.tsx).
 * Without a pending challenge (it expired, or was finished in another tab)
 * it offers to sign in again instead.
 */
export function TwoFactorPage({
  next,
  pending,
}: {
  next: string;
  pending: boolean;
}) {
  const t = useTranslations("app.signIn.twoFactor.twoFactorPage");
  // The strip names the step it belongs to, sign-in; the heading names
  // this one (the long name wraps the strip on phones).
  const tPage = useTranslations("app.signIn.signInPage");
  const tStep = useTranslations("auth.secondStep");
  const router = useRouter();
  const [step, setStep] = useState<SecondStep | null>(null);

  return (
    <AuthFrame back={t("backToQrdx")} label={tPage("pageTitle")}>
      <div className="flex flex-col items-center gap-2 px-6 pt-8 pb-6 text-center">
        <h1 className="text-xl font-semibold tracking-tight">
          {pending
            ? step
              ? tStep(`titles.${step}`)
              : t("twoStepVerification")
            : t("signInAgain")}
        </h1>
        <p className="text-muted-foreground text-sm text-pretty">
          {pending ? t("yourAccountAsksForA") : t("thisSignInTimedOut")}
        </p>
      </div>
      <div className="px-6 pb-6">
        {pending ? (
          <TwoFactorChallenge
            onCancel={() => router.push(signInPath(next))}
            onStepChange={setStep}
            // A full load, so every server-rendered part sees the session.
            onVerified={() => window.location.assign(next)}
          />
        ) : (
          <Button asChild className="w-full max-sm:h-10" variant="outline">
            <Link href={signInPath(next)}>{t("signInAgain")}</Link>
          </Button>
        )}
      </div>
    </AuthFrame>
  );
}
