"use client";

import { GITHUB_REPO_URL } from "@repo/config";
import { QrdxLogo } from "@repo/design-system/components/brand/qrdx-logo";
import { Close, GithubLogo } from "@repo/design-system/components/icons";
import { cn } from "@repo/design-system/lib/utils";
import { HamburgerMenu } from "iconsax-reactjs";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useId, useState } from "react";
import { useGithubStars } from "@/components/github-stars";
import {
  HeaderAccountLinks,
  HeaderSignInRow,
} from "@/components/header-account-link";
import { HeaderMobileNav } from "@/components/header-mobile-nav";
import { HeaderNav } from "@/components/header-nav";
import { LocaleLink } from "@/components/i18n/locale-link";
import { LANDING_PATH } from "@/lib/home-path";
import { formatCompactNumber } from "@/utils/format";

/**
 * Where the desktop menus take over from the menu button (the clean kit's
 * breakpoint: four menus, Pricing, the stars and two buttons need 1101 px).
 */
const DESKTOP = "(min-width: 1101px)";

/**
 * The repository's star count beside the account buttons, as the marketing
 * site's header has it: the GitHub mark and "46", no star glyph (the link's
 * name says what the number counts). The count arrives after mount, so its
 * place is held from the first paint.
 */
function HeaderStars() {
  const t = useTranslations("nav.github");
  const { data: stars = 0 } = useGithubStars();
  const label = stars > 0 ? formatCompactNumber(stars) : null;
  return (
    <a
      href={GITHUB_REPO_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="hc-stars"
      aria-label={
        label ? t("starOnGithubCount", { count: label }) : t("starOnGithub")
      }
    >
      <GithubLogo aria-hidden />
      <span aria-hidden className="inline-block min-w-[2ch] tabular-nums">
        {label}
      </span>
    </a>
  );
}

/**
 * The public pages' header, the marketing site's (styles/clean.css .hc-top):
 * 64 px (60 on phones), sticky, white glass with its hairline, a row as wide
 * as the window with the page's 1312 px column inside. Logo left, the menus
 * and Pricing in the middle, the GitHub stars and the account actions right.
 * Below 1101 px a menu button opens every destination in a sheet under the
 * bar.
 */
export function Navbar() {
  const t = useTranslations("nav");
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const menuId = useId();

  // A new page closes the menu.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs on navigation
  useEffect(() => setMenuOpen(false), [pathname]);

  // While it's open: the page under it doesn't scroll, Escape closes it,
  // and so does growing the window to the desktop menus.
  useEffect(() => {
    if (!menuOpen) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    const desktop = window.matchMedia(DESKTOP);
    const onWidth = () => {
      if (desktop.matches) setMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    desktop.addEventListener("change", onWidth);
    return () => {
      root.style.overflow = previous;
      window.removeEventListener("keydown", onKeyDown);
      desktop.removeEventListener("change", onWidth);
    };
  }, [menuOpen]);

  const close = () => setMenuOpen(false);

  return (
    // Over the page; with the menu open, over page-level layers too (the
    // cookie banner is z-50).
    <header
      className={cn("hc-top hc-row w-full", menuOpen ? "z-[60]" : "z-40")}
    >
      <div className="hc-in">
        {/* The home page, the same for signed-in visitors. English only. */}
        <LocaleLink href={LANDING_PATH} onClick={close} className="hc-brand">
          <QrdxLogo className="fill-current" />
          QRdx
        </LocaleLink>

        <HeaderNav className="mx-auto hidden min-[1101px]:flex" />

        <div className="hc-tr">
          <HeaderStars />
          <HeaderAccountLinks />
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={menuOpen ? t("closeMenu") : t("openMenu")}
            aria-expanded={menuOpen}
            aria-controls={menuId}
            className="hc-menu"
          >
            {menuOpen ? (
              <Close aria-hidden className="size-5" />
            ) : (
              <HamburgerMenu aria-hidden className="size-5" />
            )}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div id={menuId} className="hc-sheet">
          <HeaderMobileNav
            onNavigate={close}
            className="px-5 pt-2 pb-10 md:px-8"
            footer={<HeaderSignInRow onNavigate={close} className="mt-6" />}
          />
        </div>
      )}
    </header>
  );
}
