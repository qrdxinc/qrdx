"use client";

import { CookieSettingsButton } from "@repo/analytics/consent/cookie-settings-button";
import {
  CANONICAL_HOST,
  CANONICAL_ORIGIN,
  DISCORD_INVITE_URL,
  GITHUB_REPO_URL,
  LINKEDIN_COMPANY_URL,
  X_PROFILE_URL,
} from "@repo/config";
import { QrdxLogo } from "@repo/design-system/components/brand/qrdx-logo";
import {
  DiscordLogo,
  GithubLogo,
  LinkedinLogo,
  XLogo,
} from "@repo/design-system/components/icons";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@repo/design-system/components/ui/popover";
import { cn } from "@repo/design-system/lib/utils";
import { ArrowUp2 } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { type CSSProperties, useState } from "react";
import { useAvailability } from "@/components/availability-provider";
import { useGithubStars } from "@/components/github-stars";
import { LocaleLink, useLocalizeHref } from "@/components/i18n/locale-link";
import { LocaleSwitcher } from "@/components/i18n/locale-switcher";
import { NavNewTag } from "@/components/nav-new-tag";
import {
  FOOTER_COLUMNS,
  FOOTER_LEGAL,
  type FooterLink,
} from "@/config/navigation";
import { LANDING_PATH } from "@/lib/home-path";
import { formatCompactNumber } from "@/utils/format";

/** Which license covers which folder: the app is AGPL-3.0 (LICENSING.md). */
const LICENSING_URL = `${GITHUB_REPO_URL}/blob/main/LICENSING.md`;

const LINK =
  "text-[14px] leading-[22px] text-[var(--hc-ink2)] transition-colors duration-150 hover:text-[var(--hc-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

const SOCIAL =
  "inline-flex h-9 items-center gap-2 border border-transparent px-2.5 font-mono text-[12px] text-muted-foreground transition-colors hover:border-input hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** A footer link's text: the destination's name, or one that stays as is. */
function useLinkText() {
  const t = useTranslations("footer.links");
  return (link: FooterLink) => (link.key ? t(link.key) : link.label);
}

/** "Legal ▾": the legal pages in a small menu that opens upwards. */
function LegalMenu({ links }: { links: FooterLink[] }) {
  const t = useTranslations("footer.links");
  const text = useLinkText();
  const localize = useLocalizeHref();
  const [open, setOpen] = useState(false);

  return (
    <div className="inline-flex">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          className={cn(
            LINK,
            "group inline-flex items-center gap-1",
            open && "text-[var(--hc-ink)]",
          )}
        >
          {t("legal")}
          <ArrowUp2
            aria-hidden
            className="size-3 transition-transform duration-200 group-data-[state=closed]:rotate-180 motion-reduce:transition-none"
          />
        </PopoverTrigger>
        <PopoverContent
          side="top"
          align="start"
          sideOffset={8}
          className="w-56 p-0"
        >
          <ul className="flex flex-col">
            {links.map((link) => (
              <li key={link.href} className="border-b last:border-b-0">
                <LocaleLink
                  href={link.href}
                  prefetch={false}
                  onClick={() => setOpen(false)}
                  className="flex h-10 items-center px-3 text-sm text-muted-foreground outline-none transition-colors hover:bg-secondary hover:text-foreground focus-visible:bg-secondary focus-visible:text-foreground"
                >
                  {text(link)}
                </LocaleLink>
              </li>
            ))}
          </ul>
        </PopoverContent>
      </Popover>
      {/* The popover mounts only when open: these keep its links in the
          page's HTML for crawlers, out of view and out of the tab order. */}
      <ul hidden>
        {links.map((link) => (
          <li key={link.href}>
            <a href={localize(link.href)}>{text(link)}</a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The star count as a quiet "46" (no star glyph: the link's name says what it counts). */
function StarCount() {
  const t = useTranslations("nav.github");
  const { data: stars = 0 } = useGithubStars();
  if (stars <= 0) return null;
  const label = formatCompactNumber(stars);
  return (
    <span className="tabular-nums">
      <span aria-hidden>{label}</span>
      <span className="sr-only">{t("stars", { count: label })}</span>
    </span>
  );
}

/**
 * The footer, the marketing site's (styles/clean.css): rows as wide as the
 * window under the page's column. A band, then the logo with the one-line
 * description and the social links (GitHub with the live star count, X,
 * Discord, LinkedIn), then every link column in cells that share their
 * hairlines, then the legal row: the copyright, the legal menu, the licence
 * line, "Cookie settings", the language menu and the canonical host.
 */
export function FooterSection() {
  const t = useTranslations("footer");
  const github = useTranslations("nav.github");
  const text = useLinkText();
  const year = String(new Date().getFullYear());
  // No links to pages for features this deployment can't offer, nor to the
  // marketing site's pages where it has none. A column left with no link
  // (without the marketing site, the comparisons) drops out.
  const { showsPath } = useAvailability();
  const columns = FOOTER_COLUMNS.flatMap((column) => {
    const links = column.links.filter((link) => showsPath(link.href));
    return links.length > 0 ? [{ key: column.key, links }] : [];
  });
  // How many tracks the last column spans in a grid of 2, 3, 4 and 7, so no
  // row of the ruled grid ends in an empty cell (styles/clean.css .hc-fcols).
  const fill = (tracks: number) =>
    columns.length % tracks === 0 ? 1 : tracks - (columns.length % tracks) + 1;
  const lastFill = {
    "--fc-2": fill(2),
    "--fc-3": fill(3),
    "--fc-4": fill(4),
    "--fc-7": fill(7),
  } as CSSProperties;

  return (
    <footer id="footer" className="w-full">
      <div aria-hidden className="hc-row hc-band hc-rule-t">
        <div className="hc-in" />
      </div>

      <div className="hc-row">
        <div className="hc-in flex min-h-[88px] flex-col justify-center gap-4 px-5 py-6 sm:flex-row sm:items-center sm:justify-between md:px-[32px]">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-5">
            {/* The home page (English only). */}
            <LocaleLink href={LANDING_PATH} className="hc-brand w-fit">
              <QrdxLogo className="fill-current" />
              QRdx
            </LocaleLink>
            <p className="max-w-[56ch] text-[14px] leading-[22px] text-muted-foreground">
              {t("description")}
            </p>
          </div>
          <div className="-ms-2.5 flex items-center gap-1 sm:ms-0">
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={SOCIAL}
              aria-label={github("starOnGithub")}
            >
              <GithubLogo aria-hidden className="size-4" />
              <StarCount />
            </a>
            <a
              href={X_PROFILE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={SOCIAL}
              aria-label={t("newsOnX")}
            >
              <XLogo aria-hidden className="size-3.5" />
            </a>
            <a
              href={DISCORD_INVITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={SOCIAL}
              aria-label={t("joinDiscord")}
            >
              <DiscordLogo aria-hidden className="size-4" />
            </a>
            <a
              href={LINKEDIN_COMPANY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={SOCIAL}
              aria-label={t("linkedin")}
            >
              <LinkedinLogo aria-hidden className="size-3.5" />
            </a>
          </div>
        </div>
      </div>

      <nav aria-label={t("navLabel")} className="hc-row">
        {/* Cells share their hairlines: each draws its top and end lines,
            and the grid tucks under the row above and the column's side. */}
        <div className="hc-in">
          <div className="hc-fcols -mt-px -me-px grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
            {columns.map((column, index) => (
              <div
                key={column.key}
                className="flex flex-col gap-3.5 border-e border-t px-5 pt-8 pb-9 md:px-[24px]"
                style={index === columns.length - 1 ? lastFill : undefined}
              >
                <h2 className="font-mono text-[11.5px] leading-none uppercase tracking-[0.08em] text-[var(--hc-dim)]">
                  {t(`columns.${column.key}`)}
                </h2>
                <ul className="flex flex-col gap-1.5">
                  {column.links.map((link) => (
                    <li key={link.href}>
                      <LocaleLink
                        href={link.href}
                        className={cn(
                          LINK,
                          link.newUntil &&
                            "inline-flex flex-wrap items-center gap-x-1.5 whitespace-nowrap",
                        )}
                        prefetch={false}
                      >
                        {text(link)}
                        <NavNewTag newUntil={link.newUntil} plain />
                      </LocaleLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </nav>

      {/* The page's last row: its line is where the page ends, so it draws
          no crossing marks (packages/design-system/styles/clean.css) */}
      <div className="hc-row hc-row-end">
        <div className="hc-in flex min-h-[56px] flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between md:px-[32px]">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
            <p className="font-mono text-[12px] text-[var(--hc-dim)]">
              {t("copyright", { year })}
            </p>
            {/* The affiliate terms only where the program runs. */}
            <LegalMenu
              links={FOOTER_LEGAL.filter((link) => showsPath(link.href))}
            />
            <p className="text-[13px] text-muted-foreground">
              {t.rich("license", {
                link: (chunks) => (
                  <a
                    className="underline decoration-[var(--hc-line2)] underline-offset-4 transition-colors hover:text-foreground hover:decoration-current"
                    href={LICENSING_URL}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    {chunks}
                  </a>
                ),
              })}
            </p>
            <CookieSettingsButton />
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <LocaleSwitcher />
            <a
              href={CANONICAL_ORIGIN}
              className="w-fit font-mono text-[12px] text-[var(--hc-dim)] transition-colors hover:text-foreground"
            >
              {CANONICAL_HOST}
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
