import { ArrowRight } from "iconsax-reactjs";
import Link from "next/link";
import { use } from "react";
import { PageHeader } from "@/components/app-shell/page-header";
import { formatCount } from "@/lib/format-count";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import { PLAN_NAMES } from "@/lib/pricing";
import { workspaceHref } from "@/lib/workspace-paths";
import { CodeQr } from "../../codes/_components/code-qr";
import { CodeLiveCard } from "./code-live-card";
import type { HomeFirstRun } from "./first-run-rules";
import { FirstCodeButton, FirstStepsCard } from "./first-steps-card";
import type { HomeData } from "./home-data";
import { InviteCard } from "./invite-card";
import { NewCodeButton } from "./new-code-button";
import type { HomeProMoments } from "./pro-moments";
import { WhereHeardCard } from "./where-heard-card";

/**
 * One figure of the strip under the header (styles/clean-app.css .qa-kpi):
 * the label and an arrow to its page, then the number in Doto. The cells
 * share their hairlines; no box of their own.
 */
function Stat({
  href,
  label,
  value,
}: {
  href: string;
  label: string;
  value: string;
}) {
  return (
    <Link className="qa-kpi" href={href}>
      <span className="qa-kpi-l">
        {label}
        <ArrowRight aria-hidden className="rtl:-scale-x-100" />
      </span>
      <span className="qa-kpi-n">{value}</span>
    </Link>
  );
}

/**
 * The app's front page: the numbers that matter and the newest codes. "Get
 * set up" is the app shell's launcher (components/app-shell/setup-guide.tsx).
 * `moments`: the scan-email offer and, on Free, "Your code is live"
 * (pro-moments.ts). `firstRun`: first steps, the invite card and "Where did
 * you first hear about QRdx?" (first-run-rules.ts).
 */
export function HomeView({
  data,
  slug,
  organizationId,
  moments,
  firstRun,
}: {
  data: HomeData;
  slug: string;
  organizationId: string;
  moments: HomeProMoments;
  firstRun: HomeFirstRun;
}) {
  const t = use(getAppTranslations("app.dashboard.home.homeView"));
  const locale = use(getAppLocale());
  const number = (value: number) => formatCount(value, locale);
  const workspace = data.teamName ?? "Workspace";
  const href = (path: string) => workspaceHref(slug, path);
  const newest = data.recent[0];

  return (
    <div className="space-y-8">
      <PageHeader
        description={t("workspaceValuePlan", {
          workspace,
          value: PLAN_NAMES[data.plan],
        })}
        title={t("home")}
      >
        <NewCodeButton />
      </PageHeader>

      {/* One ruled strip of figures, not three cards. */}
      <div className="qa-kpis">
        <Stat
          href={href("/codes")}
          label={t("dynamicQrCodes")}
          value={
            data.codes.limit === null
              ? number(data.codes.used)
              : t("usedOfLimit", {
                  used: number(data.codes.used),
                  limit: number(data.codes.limit),
                })
          }
        />
        <Stat
          href={href("/analytics")}
          label={t("scansAllTime")}
          value={number(data.totalScans)}
        />
        <Stat
          href={href("/pages")}
          label={t("landingPages")}
          value={number(data.pages)}
        />
      </div>

      {firstRun.firstSteps && (
        <FirstStepsCard
          codeHref={
            newest ? href(`/codes/${encodeURIComponent(newest.id)}`) : null
          }
          steps={firstRun.firstSteps}
        />
      )}

      {moments.codeLive && (
        <CodeLiveCard
          card={moments.codeLive}
          invite={firstRun.inviteLine}
          organizationId={organizationId}
        />
      )}

      {/* The newest codes sit on the page as ruled rows, with no box around
          them (styles/clean-app.css .qa-rows). */}
      <section aria-labelledby="home-recent-title" className="qa-sec">
        <div className="qa-sec-h flex items-center justify-between gap-4 pb-3">
          <h2 id="home-recent-title">{t("recentCodes")}</h2>
          {data.recent.length > 0 && (
            <Link className="qa-more" href={href("/codes")}>
              {t("viewAll")}
              <ArrowRight aria-hidden className="rtl:-scale-x-100" />
            </Link>
          )}
        </div>
        {data.recent.length === 0 ? (
          <div className="mt-4">
            <p className="text-muted-foreground text-sm">
              {t("noDynamicCodesYetTheyre")}
            </p>
            <FirstCodeButton />
          </div>
        ) : (
          <ul className="qa-rows">
            {data.recent.map((code) => {
              const status =
                code.status === "active"
                  ? code.paused
                    ? t("statuses.paused")
                    : null
                  : t(`statuses.${code.status}`);
              return (
                <li key={code.id}>
                  {/* Each code shows as the code itself, in its saved design. */}
                  <Link
                    className="qa-row"
                    href={href(`/codes/${encodeURIComponent(code.id)}`)}
                  >
                    <CodeQr
                      className="qa-thumb"
                      style={code.style}
                      value={code.qrValue}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="qa-row-t">{code.title}</span>
                      <span className="qa-row-s">{code.shortLink}</span>
                    </span>
                    {status && (
                      <span
                        className="qa-status"
                        data-tone={code.status === "active" ? "warn" : "dim"}
                      >
                        {status}
                      </span>
                    )}
                    <span className="qa-row-n">
                      {number(code.scans)}{" "}
                      {code.scans === 1 ? t("scan") : t("scans")}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* After the visitor's own codes, never ahead of them. */}
      {firstRun.invite && <InviteCard link={firstRun.invite.link} />}

      {firstRun.askWhereHeard && <WhereHeardCard />}
    </div>
  );
}
