"use client";

import { authClient } from "@repo/auth/client";
import { cn } from "@repo/design-system/lib/utils";
import { useTranslations } from "next-intl";
import type { MouseEvent } from "react";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import { DEFAULT_NEXT_PATH } from "@/lib/safe-redirect";
import { useAuthStore } from "@/store/auth-store";

const SIGN_IN = `/sign-in?next=${encodeURIComponent(DEFAULT_NEXT_PATH)}`;
const EDITOR = "/playground";

/**
 * "Sign in" opens the sign-in dialog and lands on the dashboard; a modified
 * click opens /sign-in, like any link.
 */
function useSignInClick(onNavigate?: () => void) {
  const openAuthDialog = useAuthStore((state) => state.openAuthDialog);
  return (event: MouseEvent<HTMLAnchorElement>) => {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.button !== 0
    ) {
      return;
    }
    event.preventDefault();
    onNavigate?.();
    openAuthDialog("nav", {
      callbackURL: DEFAULT_NEXT_PATH,
      surface: "header",
    });
  };
}

/**
 * "Sign in" or "Dashboard": both sit in the same grid cell, the other kept
 * invisible, so the button is as wide as the wider label from the first
 * paint and the swap once the session loads moves nothing around it.
 */
function AccountLabel({ signedIn }: { signedIn: boolean }) {
  const t = useTranslations("nav.account");
  return (
    <span className="grid text-center">
      <span className={cn("col-start-1 row-start-1", signedIn && "invisible")}>
        {t("signIn")}
      </span>
      <span className={cn("col-start-1 row-start-1", !signedIn && "invisible")}>
        {t("dashboard")}
      </span>
    </span>
  );
}

/** The account link: the dashboard once signed in, else the sign-in dialog. */
function AccountLink({
  className,
  onNavigate,
}: {
  className: string;
  onNavigate?: () => void;
}) {
  const { data: session, isPending } = authClient.useSession();
  const onSignIn = useSignInClick(onNavigate);
  const signedIn = Boolean(session?.user);
  return (
    <Link
      href={signedIn ? DEFAULT_NEXT_PATH : SIGN_IN}
      onClick={signedIn ? onNavigate : onSignIn}
      // While the session loads, the visitor's label holds its place unseen.
      aria-hidden={isPending || undefined}
      tabIndex={isPending ? -1 : undefined}
      className={cn(className, isPending && "invisible")}
    >
      <AccountLabel signedIn={signedIn} />
    </Link>
  );
}

/**
 * The bar's actions, as the marketing site's header has them (the clean
 * kit's small square buttons, styles/clean.css .hc-b): "Sign in" (from 721
 * px; phones find it at the end of the menu), "Dashboard" in its place once
 * signed in, and the one primary action, "Create a QR code", which opens the
 * free editor.
 */
export function HeaderAccountLinks({ className }: { className?: string }) {
  const t = useTranslations("nav.account");
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <AccountLink className="hc-b sec sm" />
      {/* Under 360 px the menu has it instead. (The kit's buttons are
          unlayered CSS, so a utility that hides one needs the !.) */}
      <Link href={EDITOR} className="hc-b pri sm max-[359px]:hidden!">
        {t("create")}
      </Link>
    </div>
  );
}

/**
 * The phone menu's last row: "Sign in" ("Dashboard" once signed in) and, on
 * the narrowest phones, the bar's "Create a QR code".
 */
export function HeaderSignInRow({
  className,
  onNavigate,
}: {
  className?: string;
  onNavigate?: () => void;
}) {
  const t = useTranslations("nav.account");
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Link
        href={EDITOR}
        onClick={onNavigate}
        className="hc-b pri h-[44px]! w-full min-[360px]:hidden!"
      >
        {t("create")}
      </Link>
      <AccountLink
        className="hc-b sec h-[44px]! w-full"
        onNavigate={onNavigate}
      />
    </div>
  );
}
