import type { Locale } from "@repo/i18n/config";
import { createRateLimiter, slidingWindow } from "@repo/rate-limit";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { cache } from "react";
import { displayUrl } from "@/app/(app)/dashboard/codes/_components/format";
import {
  CUSTOM_DOMAIN_HEADER,
  isCustomDomainRequest,
  requestHostname,
} from "@/app/(app)/dashboard/domains/_lib/hostname";
import { AppMessages } from "@/components/i18n/app-messages";
// Client branding (ee/client-portal, QRdx commercial licence): a page only
// has a brand where the server has the licence.
import { brandedStatsMetadata } from "@/ee/client-portal/stats-metadata";
import { negotiateLocale } from "@/lib/i18n/accept-language";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { pinRequestLocale } from "@/lib/i18n/request-locale";
import { loadPublicStats } from "@/lib/public-stats";
import {
  type PublicStatsRange,
  parsePublicStatsRange,
  publicStatsPath,
} from "@/lib/public-stats-shared";
import { getClientIp } from "@/lib/request-guards";
import { PublicStatsShell, PublicStatsView } from "./public-stats-view";

// A code's public, read-only analytics (lib/public-stats.ts): aggregates
// only, never indexed, never tracked (customer-page-paths.ts), and the link
// is never sent on as a referrer. Its words follow the reader's
// Accept-Language, as hosted pages do (never stored).

type Props = {
  params: Promise<{ token: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

// Plenty for people reading a shared page; it stops scraping by token.
const viewLimiter = createRateLimiter({
  limiter: slidingWindow(60, "60 s"),
  instance: true,
});

// On a customer's verified domain (proxy.ts tags those requests) only the
// shares assigned to that domain are served, and only on Business.
const load = cache(async (token: string, range: PublicStatsRange) => {
  const requestHeaders = await headers();
  const customDomainId = isCustomDomainRequest(requestHeaders)
    ? requestHeaders.get(CUSTOM_DOMAIN_HEADER)
    : null;
  return loadPublicStats(token, range, { customDomainId });
});

/**
 * The reader's language, for everything on the page: pinned, so the
 * components that read getAppLocale() follow it too.
 */
async function pinReaderLocale(): Promise<Locale> {
  return pinRequestLocale(
    negotiateLocale((await headers()).get("accept-language")),
  );
}

const NO_INDEX: Metadata = {
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
  openGraph: null,
  twitter: null,
};

export async function generateMetadata({
  params,
  searchParams,
}: Props): Promise<Metadata> {
  // The locale itself, not the pin: metadata doesn't rely on the request
  // cache the pin lives in.
  const locale = await pinReaderLocale();
  const [{ token }, query] = await Promise.all([params, searchParams]);
  const t = await getTranslations({
    locale,
    namespace: "app.publicStats.page",
  });
  const stats = await load(token, parsePublicStatsRange(query.range));
  if (!stats) return { title: t("notFound"), ...NO_INDEX };
  const name = stats.code.title?.trim() || displayUrl(stats.code.shortLink);
  if (!stats.brand) return { title: t("scanAnalytics", { name }), ...NO_INDEX };
  // The preview image on the host the page was opened on.
  const requestHeaders = await headers();
  const host = isCustomDomainRequest(requestHeaders)
    ? requestHostname(requestHeaders.get("host"))
    : null;
  // The card in the reader's language too (ee/client-portal/stats-og.tsx).
  const path = `${publicStatsPath(token)}/og?lang=${locale}`;
  const brand = stats.brand.name;
  return {
    ...NO_INDEX,
    ...brandedStatsMetadata(
      stats,
      {
        title: t("brandedTitle", { brand, name }),
        description: t("brandedDescription", { brand, name }),
      },
      host ? `https://${host}${path}` : path,
    ),
  };
}

export default async function PublicStatsPage(props: Props) {
  await pinReaderLocale();
  return (
    // The scans chart's series name, in the reader's language.
    <AppMessages namespaces={["app.dashboard.analytics.charts"]}>
      <PublicStatsContent {...props} />
    </AppMessages>
  );
}

async function PublicStatsContent({ params, searchParams }: Props) {
  const [{ token }, query] = await Promise.all([params, searchParams]);
  const t = await getAppTranslations("app.publicStats.page");

  const limited = await viewLimiter
    .limit(`public-stats:view:${getClientIp({ headers: await headers() })}`)
    .then((result) => !result.success)
    .catch(() => false);
  if (limited) {
    return (
      <PublicStatsShell>
        <div className="py-24 text-center">
          <h1 className="text-lg font-semibold">{t("tooManyRequests")}</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {t("thisPageWasOpenedALot")}
          </p>
        </div>
      </PublicStatsShell>
    );
  }

  const stats = await load(token, parsePublicStatsRange(query.range));
  if (!stats) notFound();
  return <PublicStatsView stats={stats} token={token} />;
}
