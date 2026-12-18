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
import type { HomeProMoments } from "./pro-moments";
import { TeamInviteCard } from "./team-invite-card";
import { WhereHeardCard } from "./where-heard-card";

/**
 * A figure beside the hero number (styles/clean-calm.css .qc-fig): the
 * label and an arrow to its page over the number in the body face.
 */
function Figure({
  href,
  label,
  value,
}: {
  href: string;
  label: string;
  value: string;
}) {
  return (
    <Link className="qc-fig" href={href}>
      <span className="qc-sum-l">
        {label}
        <ArrowRight aria-hidden className="rtl:-scale-x-100" />
      </span>
      <span className="qc-fig-n">{value}</span>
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
    // styles/clean-calm.css .qc-home: the workspace and its plan, the numbers
    // as one quiet summary (scans lead), then what to do next and the newest
    // codes. New code is the top bar's; Home doesn't repeat it.
    <div className="qc-home">
      <PageHeader
        description={t("valuePlan", { value: PLAN_NAMES[data.plan] })}
        title={workspace}
      />

      {/* Two columns only when a side card is due (first-run.ts already
          leaves out the ones the account hid), decided here on the server so
          nothing jumps when the cards mount. */}
      <div
        className="qc-home-cols"
        data-side={
          firstRun.teamInvite || firstRun.invite || firstRun.askWhereHeard
            ? ""
            : undefined
        }
      >
        <div className="qc-home-main">
          <div className="qc-sum">
            <Link className="qc-hero" href={href("/analytics")}>
              <span className="qc-sum-l">
                {t("scansAllTime")}
                <ArrowRight aria-hidden className="rtl:-scale-x-100" />
              </span>
              <span className="qc-hero-n">{number(data.totalScans)}</span>
            </Link>
            <div className="qc-figs">
              <Figure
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
              <Figure
                href={href("/pages")}
                label={t("landingPages")}
                value={number(data.pages)}
              />
            </div>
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

          {/* The newest codes as one panel of rows (styles/clean-calm.css .qc-list). */}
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
              <div className="qc-empty">
                <p className="text-muted-foreground text-sm text-pretty">
                  {t("noDynamicCodesYetTheyre")}
                </p>
                <FirstCodeButton />
              </div>
            ) : (
              <ul className="qa-rows qc-list">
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
                            data-tone={
                              code.status === "active" ? "warn" : "dim"
                            }
                          >
                            {status}
                          </span>
                        )}
                        <span className="qa-row-n">
                          <b>{number(code.scans)}</b>{" "}
                          {code.scans === 1 ? t("scan") : t("scans")}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
        {/* After the visitor's own codes, never ahead of them: beside them
            from 1,280 px, under them below. */}
        <aside className="qc-home-side">
          {firstRun.teamInvite && (
            <TeamInviteCard
              hasScans={data.totalScans > 0}
              href={href("/settings/team")}
            />
          )}
          {firstRun.invite && <InviteCard link={firstRun.invite.link} />}
          {firstRun.askWhereHeard && <WhereHeardCard />}
        </aside>
      </div>
    </div>
  );
}
