"use client";

import { resetAnalytics, track } from "@repo/analytics";
import { authClient } from "@repo/auth/client";
import { ModuleOrbit } from "@repo/design-system/components/loaders";
import { Button } from "@repo/design-system/components/ui/button";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { AccountFrame } from "@/components/clean/account-frame";
import { SIGNED_OUT_PATH, takeSignOutIntent } from "./_lib/intent";

type Step = "starting" | "confirm" | "signing-out" | "failed";

/**
 * Forgets the skeleton shapes this browser remembered
 * (components/clean/skeleton.tsx), so the next person here doesn't get the
 * last one's. The library loads only now: this page doesn't draw any.
 */
async function forgetSkeletonShapes() {
  try {
    const skeleton = await import("@/components/clean/skeleton");
    skeleton.forgetSkeletonShapes();
  } catch (error) {
    // Signing out goes on; the shapes stay until the next sign-out.
    console.error("Forgetting the skeleton shapes failed:", error);
  }
}

/**
 * A calm step between the app and /sign-in, in the account pages' frame
 * (components/clean/account-frame.tsx). Opened from the
 * account menu it signs out straight away; opened any other way it asks
 * first. Failures say so and offer a retry; nothing pretends to succeed.
 */
export function SignOutScreen() {
  const t = useTranslations("app.signOut.signOutScreen");
  const tPage = useTranslations("app.signIn.signInPage");
  const router = useRouter();
  const [step, setStep] = useState<Step>("starting");
  const started = useRef(false);

  const signOut = useCallback(async () => {
    setStep("signing-out");
    try {
      // Better Auth sends a POST and clears the session cookie.
      const { error } = await authClient.signOut();
      if (error) throw error;
      track("sign_out");
      resetAnalytics();
      await forgetSkeletonShapes();
      router.replace(SIGNED_OUT_PATH);
    } catch (error) {
      console.error("Sign-out failed:", error);
      setStep("failed");
    }
  }, [router]);

  useEffect(() => {
    // Once, even when React runs effects twice in development.
    if (started.current) return;
    started.current = true;
    if (takeSignOutIntent()) {
      void signOut();
      return;
    }
    void authClient
      .getSession()
      .then(async ({ data }) => {
        if (data?.user) {
          setStep("confirm");
          return;
        }
        // Signed out already (elsewhere, or the session ended): what this
        // browser remembers still belongs to whoever was here.
        await forgetSkeletonShapes();
        router.replace(SIGNED_OUT_PATH);
      })
      .catch((error) => {
        console.error("Session check failed:", error);
        setStep("confirm");
      });
  }, [router, signOut]);

  return (
    <AccountFrame back={tPage("backToQrdx")}>
      {(step === "starting" || step === "signing-out") && (
        <div
          aria-live="polite"
          className="text-muted-foreground flex items-center gap-2.5 text-sm"
          role="status"
        >
          <ModuleOrbit aria-hidden className="size-4" />
          {step === "signing-out" ? t("signingYouOut") : t("oneMoment")}
        </div>
      )}

      {step === "confirm" && (
        <div className="flex flex-col gap-6">
          <div data-si="head">
            <h1 className="text-lg font-semibold">{t("signOutOfQrdx")}</h1>
          </div>
          <div className="flex gap-2">
            <Button autoFocus onClick={() => void signOut()}>
              {t("signOut")}
            </Button>
            <Button asChild variant="outline">
              <Link href="/dashboard">{t("cancel")}</Link>
            </Button>
          </div>
        </div>
      )}

      {step === "failed" && (
        <div className="flex flex-col gap-6" role="alert">
          <div className="flex flex-col gap-2" data-si="head">
            <h1 className="text-lg font-semibold">{t("youreStillSignedIn")}</h1>
            <p className="text-muted-foreground text-sm text-pretty">
              {t("signingOutDidntWorkCheck")}
            </p>
          </div>
          <div className="flex gap-2">
            <Button autoFocus onClick={() => void signOut()}>
              {t("tryAgain")}
            </Button>
            <Button asChild variant="outline">
              <Link href="/dashboard">{t("backToDashboard")}</Link>
            </Button>
          </div>
        </div>
      )}
    </AccountFrame>
  );
}
