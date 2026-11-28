import { Badge } from "@repo/design-system/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@repo/design-system/components/ui/card";
import Link from "next/link";
import { use } from "react";
import { PageHeader } from "@/components/app-shell/page-header";
import { getAppTranslations } from "@/lib/i18n/app-locale";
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

const number = (value: number) => value.toLocaleString("en-US");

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
      className="bg-card hover:bg-muted/40 focus-visible:ring-ring/50 min-w-0 rounded-xl border p-3 outline-none transition-colors focus-visible:ring-[3px] sm:p-4"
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

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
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

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <CardTitle className="text-base">{t("recentCodes")}</CardTitle>
          {data.recent.length > 0 && (
            <Link
              className="text-muted-foreground hover:text-foreground text-sm underline-offset-4 hover:underline"
              href={href("/codes")}
            >
              {t("viewAll")}
            </Link>
          )}
        </CardHeader>
        <CardContent className="pt-0">
          {data.recent.length === 0 ? (
            <div>
              <p className="text-muted-foreground text-sm">
                {t("noDynamicCodesYetTheyre")}
              </p>
              <FirstCodeButton />
            </div>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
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
                      className="hover:border-foreground/20 focus-visible:ring-ring/50 flex h-full items-center gap-3 rounded-xl border p-3 outline-none transition-colors focus-visible:ring-[3px]"
                      href={href(`/codes/${encodeURIComponent(code.id)}`)}
                    >
                      <CodeQr
                        className="bg-muted/40 size-16 shrink-0 rounded-lg border p-1.5"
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
                        <div className="text-muted-foreground mt-1.5 flex items-center gap-2 text-xs">
                          <span>
                            {number(code.scans)}{" "}
                            {code.scans === 1 ? t("scan") : t("scans")}
                          </span>
                          {status && <Badge variant="outline">{status}</Badge>}
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* After the visitor's own codes, never ahead of them. */}
      {firstRun.invite && <InviteCard link={firstRun.invite.link} />}

      {firstRun.askWhereHeard && <WhereHeardCard />}
    </div>
  );
}
