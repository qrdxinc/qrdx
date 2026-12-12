"use client";

import { authClient } from "@repo/auth/client";
import { ModuleOrbit } from "@repo/design-system/components/loaders";
import { Badge } from "@repo/design-system/components/ui/badge";
import { Button } from "@repo/design-system/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@repo/design-system/components/ui/dropdown-menu";
import { cn } from "@repo/design-system/lib/utils";
import { splitLocale } from "@repo/i18n/paths";
import { Avatar, AvatarFallback, AvatarImage } from "facehash";
import {
  Card,
  Crown1,
  Link2,
  Lock,
  Logout,
  SecuritySafe,
  Setting2,
} from "iconsax-reactjs";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { markSignOutIntent } from "@/app/(app)/(auth)/sign-out/_lib/intent";
import { useAdminHref } from "@/components/admin-href";
import { hasAdminRole } from "@/components/app-shell/nav-config";
import { useAvailability } from "@/components/availability-provider";
import {
  LocaleLink as Link,
  useLocalizeHref,
  useLocaleRouter as useRouter,
} from "@/components/i18n/locale-link";
import { pricingHref } from "@/lib/checkout-surface";
import { useSubscription } from "@/lib/hooks/use-subscription";
import { playgroundHref } from "@/lib/playground-links";
import { PLAN_NAMES, type Plan } from "@/lib/pricing";
import { useAuthStore } from "@/store/auth-store";

/** Each state fades in as it replaces the last (spinner, sign in, avatar). */
const FADE_IN = "animate-in fade-in-0 duration-200 motion-reduce:animate-none";

/** "Try the Playground", except on the playground itself. */
function PlaygroundLink() {
  const t = useTranslations("nav.userProfileDropdown");
  const localize = useLocalizeHref();
  // /es/playground too: the playground in another language.
  const { path } = splitLocale(usePathname() ?? "/");
  if (path === "/playground" || path.startsWith("/playground/")) {
    return null;
  }
  return (
    <Link className="hidden sm:block" href={localize(playgroundHref())}>
      <Button>{t("tryThePlayground")}</Button>
    </Link>
  );
}

export function UserProfileDropdown({
  plan,
  signedIn = false,
}: {
  /**
   * The person's own plan, when the page knows it (the app shell). Without
   * it the badge can only tell Free from paid, so a paid plan shows none.
   */
  plan?: Plan;
  /** The page only renders for signed-in people (the app shell). */
  signedIn?: boolean;
} = {}) {
  const t = useTranslations("nav.userProfileDropdown");
  const { data: session, isPending } = authClient.useSession();
  const { openAuthDialog } = useAuthStore();
  const router = useRouter();
  const { subscriptionStatus } = useSubscription();
  // "Upgrade to Pro" only where the plans are sold and /pricing is here.
  const { showsPricing } = useAvailability();
  // /admin, or the console at its own address (another host: a plain link).
  const adminHref = useAdminHref();
  const isPro = plan
    ? plan !== "free"
    : subscriptionStatus?.isSubscribed === true;
  const badge = plan
    ? PLAN_NAMES[plan]
    : subscriptionStatus && !isPro
      ? PLAN_NAMES.free
      : null;

  // /sign-out does the work (a POST, analytics cleanup, then /sign-in);
  // the mark tells it this came from the menu, so it doesn't ask again.
  const handleSignOut = () => {
    markSignOutIntent();
    // Skeleton shapes remembered in this browser go with the session. The
    // library loads only here (this menu is on the site's pages too).
    void import("@/components/clean/skeleton")
      .then((skeleton) => skeleton.forgetSkeletonShapes())
      .catch(() => undefined)
      .finally(() => router.push("/sign-out"));
  };

  // While the session loads, hold the exact space of what usually comes
  // next, so the header doesn't move (CLS): the avatar in the app, the
  // signed-out buttons on the site (what first-time visitors get).
  if (isPending) {
    if (signedIn) {
      return (
        <div
          key="spinner"
          className={cn("flex size-8 items-center justify-center", FADE_IN)}
        >
          <ModuleOrbit aria-hidden className="text-muted-foreground size-7" />
        </div>
      );
    }
    return (
      <div
        aria-hidden
        key="auth-placeholder"
        className="invisible flex gap-3.5"
      >
        <PlaygroundLink />
        <Button tabIndex={-1} variant="outline">
          {t("signIn")}
        </Button>
      </div>
    );
  }

  if (!session?.user) {
    return (
      <div key="auth-buttons" className={cn("flex gap-3.5", FADE_IN)}>
        <PlaygroundLink />
        <Button variant="outline" onClick={() => openAuthDialog("nav")}>
          {t("signIn")}
        </Button>
      </div>
    );
  }

  return (
    // min-h-9: as tall as the Sign in button it replaces.
    <div
      key="user-dropdown"
      className={cn("flex items-center", !signedIn && "min-h-9", FADE_IN)}
    >
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            // In the app's top bar a 36px hairline circle (styles/clean-app.css
            // .qa-me); [data-avatar-frame] keeps it round in the clean look.
            className="qa-me relative isolate size-8 rounded-full"
            data-avatar-frame=""
          >
            <Avatar className="size-8 rounded-full">
              <AvatarImage
                src={session.user.image || ""}
                alt={session.user.name || ""}
                referrerPolicy="no-referrer"
              />
              <AvatarFallback
                name={session.user.name || session.user.email || "U"}
              />
            </Avatar>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-56" align="end" forceMount>
          <DropdownMenuLabel className="font-normal">
            <div className="flex flex-col space-y-0.5">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-sm leading-tight font-medium">
                  {session.user.name}
                </p>
                {badge && (
                  <Badge
                    variant={isPro ? "default" : "secondary"}
                    className="shrink-0"
                  >
                    {badge}
                  </Badge>
                )}
              </div>
              <p className="text-muted-foreground text-xs leading-tight">
                {session.user.email}
              </p>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator className="bg-border opacity-80" />
          <DropdownMenuItem asChild>
            <Link href="/dashboard">
              <Link2 /> {t("dashboard")}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/settings/account">
              <Setting2 /> {t("accountSettings")}
            </Link>
          </DropdownMenuItem>
          {(plan || subscriptionStatus) &&
            (isPro ? (
              <DropdownMenuItem asChild>
                {/* Route handler that redirects to the Polar portal. */}
                <a href="/settings/portal">
                  <Card /> {t("manageBilling")}
                </a>
              </DropdownMenuItem>
            ) : showsPricing ? (
              <DropdownMenuItem asChild>
                <Link href={pricingHref("account_menu")}>
                  <Crown1 /> {t("upgradeToPro")}
                </Link>
              </DropdownMenuItem>
            ) : null)}
          {hasAdminRole(session.user.role) && (
            <DropdownMenuItem asChild>
              {adminHref.startsWith("/") ? (
                <Link href={adminHref}>
                  <Lock /> {t("admin")}
                </Link>
              ) : (
                <a href={adminHref}>
                  <Lock /> {t("admin")}
                </a>
              )}
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator className="bg-border opacity-80" />
          <DropdownMenuItem asChild>
            <Link href="/legal/privacy-policy">
              <SecuritySafe />
              {t("privacyPolicy")}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={handleSignOut}>
            <Logout className="rtl:-scale-x-100" /> {t("signOut")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
