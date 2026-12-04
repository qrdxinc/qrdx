import { Badge } from "@repo/design-system/components/ui/badge";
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
 * One figure of the strip under the header: the label above the number,
 * a hairline between neighbours, no box of its own.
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
    <Link
      className="hover:bg-muted/40 focus-visible:ring-ring/50 min-w-0 px-3 py-3 outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-inset sm:px-4"
      href={href}
    >
      <div className="text-muted-foreground text-[11px] font-medium leading-tight sm:text-xs">
        {label}
      </div>
      <div className="mt-1 truncate text-xl font-semibold tracking-tight sm:text-2xl">
        {value}
      </div>
    </Link>
  );
}

const STATUS_LABELS = {
  archived: "Archived",
  disabled: "Disabled",
} as const;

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
    <div className="space-y-6">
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
      <div className="grid grid-cols-3 divide-x border-y">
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

      {/* The newest codes sit on the page as rows, with no box around them. */}
      <section aria-labelledby="home-recent-title">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold" id="home-recent-title">
            {t("recentCodes")}
          </h2>
          {data.recent.length > 0 && (
            <Link
              className="text-muted-foreground hover:text-foreground text-sm underline-offset-4 hover:underline"
              href={href("/codes")}
            >
              {t("viewAll")}
            </Link>
          )}
        </div>
        {data.recent.length === 0 ? (
          <div className="mt-3">
            <p className="text-muted-foreground text-sm">
              {t("noDynamicCodesYetTheyre")}
            </p>
            <FirstCodeButton />
          </div>
        ) : (
          <ul className="mt-2 divide-y">
            {data.recent.map((code) => {
              const status =
                code.status === "active"
                  ? code.paused
                    ? "Paused"
                    : null
                  : STATUS_LABELS[code.status];
              return (
                <li key={code.id}>
                  {/* Each code shows as the code itself, in its saved design. */}
                  <Link
                    className="hover:bg-muted/40 focus-visible:ring-ring/50 -mx-2 flex items-center gap-3 rounded-lg px-2 py-3 outline-none transition-colors focus-visible:ring-[3px]"
                    href={href(`/codes/${encodeURIComponent(code.id)}`)}
                  >
                    <CodeQr
                      className="bg-muted/40 size-14 shrink-0 rounded-md border p-1"
                      style={code.style}
                      value={code.qrValue}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">
                        {code.title}
                      </div>
                      <div className="text-muted-foreground truncate font-mono text-xs">
                        {code.shortLink}
                      </div>
                    </div>
                    <div className="text-muted-foreground flex shrink-0 items-center gap-2 text-xs tabular-nums">
                      {status && <Badge variant="outline">{status}</Badge>}
                      <span>
                        {number(code.scans)}{" "}
                        {code.scans === 1 ? t("scan") : t("scans")}
                      </span>
                    </div>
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
