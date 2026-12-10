import { LogoMark } from "@repo/design-system/components/brand/brand-marks";
import { useLocale, useTranslations } from "next-intl";

/**
 * Hosted page footer: the plan's "Made with QRdx" badge (Free and Pro;
 * lib/plans.ts getHostedPageFooter; QRdx's mark, square like QRdx's own
 * pages, in the page's colours) and the
 * "Report abuse" link every public page carries (white-label pages too).
 * QRdx's words, in the scanner's language on /p (lib/i18n/scan-pages.ts),
 * marked with their own `lang`: the page around them is the owner's.
 */
export function LandingPageFooter({
  badge,
  reportHref,
  badgeHref,
}: {
  badge: boolean;
  /** Absolute /report-abuse URL on the main site (works from custom domains) */
  reportHref: string;
  badgeHref: string;
}) {
  const t = useTranslations("scanPages");
  const locale = useLocale();
  return (
    <footer
      lang={locale}
      className="lp-footer relative z-10 mx-auto flex w-full max-w-md flex-col items-center gap-3 px-5 pt-2 pb-8 text-xs"
    >
      {badge && (
        <a
          className="inline-flex items-center gap-1.5 rounded-none bg-(--lp-muted) px-3 py-1.5 font-medium text-(--lp-fg) hover:brightness-95"
          href={badgeHref}
          rel="noopener"
          target="_blank"
        >
          <LogoMark aria-hidden="true" className="size-3.5 shrink-0" />
          {t("hosted.madeWithQrdx")}
        </a>
      )}
      <a
        className="text-(--lp-muted-fg) underline-offset-2 hover:underline"
        href={reportHref}
        rel="nofollow noopener"
        target="_blank"
      >
        {t("reportAbuse")}
      </a>
    </footer>
  );
}
