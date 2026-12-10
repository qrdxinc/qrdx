"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import type { Meter } from "@/app/(app)/settings/usage/_lib/meters";
import { useAvailability } from "@/components/availability-provider";
import { useContentText } from "@/components/i18n/content-text";
import { UserProfileDropdown } from "@/components/user-profile-dropdown";
import { workspaceHref } from "@/lib/workspace-paths";
import { CommandMenu } from "./command-menu";
import { CreateMenu } from "./create-menu";
import { HelpMenu } from "./help-menu";
import { MobileNav } from "./mobile-nav";
import { findActiveNavItem, isSettingsPath, settingsHome } from "./nav-config";
import type { ShellData } from "./shell-data";

/** "Dashboard / Codes" or "Settings / Plan & usage", from the current path. */
function Breadcrumb({ slug }: { slug: string | null }) {
  const tc = useContentText();
  const t = useTranslations("app.shell.appTopbar");
  const pathname = usePathname();
  const inSettings = isSettingsPath(pathname);
  const home = slug ? workspaceHref(slug) : "/dashboard";
  const { showsPath } = useAvailability();
  const found = slug ? findActiveNavItem(pathname, slug) : undefined;
  // A page this server doesn't offer (it's left out of the sidebar too).
  const item = found && showsPath(found.href) ? found : undefined;
  const area = inSettings
    ? { label: t("settings"), href: slug ? settingsHome(slug) : "/settings" }
    : { label: t("dashboard"), href: home };
  const page = item && item.href !== home ? item : null;

  return (
    <nav aria-label={t("breadcrumb")} className="qa-crumb">
      <ol>
        <li className="hidden shrink-0 sm:block">
          <Link href={area.href}>{tc(area.label)}</Link>
        </li>
        {page && (
          <>
            <li aria-hidden className="qa-slash hidden sm:block">
              /
            </li>
            <li className="min-w-0">
              <Link
                aria-current={pathname === page.href ? "page" : undefined}
                className="qa-here block truncate"
                href={page.href}
              >
                {tc(page.label)}
              </Link>
            </li>
          </>
        )}
        {!page && <li className="qa-here sm:hidden">{tc(area.label)}</li>}
      </ol>
    </nav>
  );
}

/**
 * The app's own top bar (/dashboard/<slug>, /settings), 56px over the page
 * column (styles/clean-app.css .qa-top): where you are, then search (⌘K),
 * Create, Help and the account menu. On phones it starts with the menu
 * button: the side column, logo and switcher included, is a drawer there.
 * No marketing menus; the site keeps its own header.
 */
export function AppTopBar({
  shell,
  limitWarnings = null,
  docsSearch,
}: {
  shell: ShellData | null;
  limitWarnings?: Promise<Meter[]> | null;
  /** The command menu searches the docs (a docs site serves them). */
  docsSearch: boolean;
}) {
  const slug = shell?.workspace.slug ?? null;
  return (
    <header className="qa-top">
      <MobileNav limitWarnings={limitWarnings} shell={shell} />
      <Breadcrumb slug={slug} />

      <div className="qa-acts">
        <CommandMenu docsSearch={docsSearch} />
        <CreateMenu />
        <HelpMenu />
        <UserProfileDropdown plan={shell?.personalPlan} signedIn />
      </div>
    </header>
  );
}
