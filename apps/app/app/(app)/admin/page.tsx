import {
  adminConsoleAddress,
  adminConsoleHref,
} from "@repo/next-config/console-zone";
import { cache, type ReactNode, Suspense } from "react";
import { PageHeader } from "@/components/app-shell/page-header";
import { PageSection } from "@/components/app-shell/page-section";
import { PageSkeleton } from "@/components/clean/skeleton";
import { env } from "@/env";
import { DailyChart } from "./_components/daily-chart";
import { AttentionList, Figure, Figures } from "./_components/figures";
import { LoadFailed } from "./_components/panel";
import { SectionBoundary } from "./_components/section-boundary";
import { getAttention } from "./_lib/attention";
import { formatNumber } from "./_lib/format";
import { requireAdmin } from "./_lib/guard";
import { adminMetadata } from "./_lib/metadata";
import { getDashboardStats, getOverviewStats } from "./_lib/queries";
import { safeLoad } from "./_lib/safe";
import type { DailyPoint } from "./_lib/types";

export const generateMetadata = adminMetadata("Admin · Overview");

/** One read of the overview's series per request, for the figures and the charts. */
const overviewStats = cache(getOverviewStats);

// The front page: what needs an admin first, as a to-do list, then the
// week's figures, then the charts. Each part streams in and fails on its
// own, so one slow or broken query never holds or breaks the rest.

export default async function AdminOverviewPage() {
  await requireAdmin();
  return (
    <div>
      <PageHeader
        title="Overview"
        description="Live counts from the database. Times are UTC. Most numbers open the list behind them."
      />
      <div className="qad-stackpage">
        <Part name="attention" skeleton={<AttentionSkeleton />}>
          <NeedsAttention />
        </Part>

        <Part name="figures" skeleton={<FiguresSkeleton />}>
          <OverviewFigures />
        </Part>

        <Part name="charts" skeleton={<ChartsSkeleton />}>
          <Charts />
        </Part>
      </div>
    </div>
  );
}

/** One part of the page: streamed (a skeleton of itself meanwhile), failing on its own. */
function Part({
  name,
  skeleton,
  children,
}: {
  name: string;
  skeleton: ReactNode;
  children: ReactNode;
}) {
  return (
    <SectionBoundary name={name}>
      <Suspense
        fallback={<PageSkeleton label="Loading…">{skeleton}</PageSkeleton>}
      >
        {children}
      </Suspense>
    </SectionBoundary>
  );
}

// The subscriptions and AI usage lists are only in the back-office console:
// their numbers link to it where one is set up (ADMIN_CONSOLE_URL), with a
// full page load, and are plain figures otherwise.
function consoleLink(path: string): { href?: string; crossZone?: boolean } {
  const href = adminConsoleHref(
    path,
    adminConsoleAddress({
      adminConsoleUrl: env.ADMIN_CONSOLE_URL,
      secret: env.CONSOLE_ZONE_KEY,
    }),
  );
  return href ? { href, crossZone: true } : {};
}

interface AttentionView {
  openReports: number;
  failedDeliveries7d: number;
  overdueDeliveries: number;
  integrationErrors: number;
}

/** What waits for an admin, most urgent first; each row opens where it's done. */
async function NeedsAttention() {
  const loaded = await safeLoad("overview.attention", getAttention);
  if (!loaded.ok) {
    return (
      <PageSection title="Needs attention">
        <LoadFailed />
      </PageSection>
    );
  }
  return <AttentionView attention={loaded.data} />;
}

function AttentionView({ attention }: { attention: AttentionView }) {
  const items = [
    {
      label: "Open abuse reports",
      value: attention.openReports,
      href: "/admin/abuse",
    },
    {
      label: "Broken integrations",
      value: attention.integrationErrors,
      hint: "Need the user to reconnect",
      href: "/admin/integrations?status=error",
    },
    {
      label: "Failed webhooks (7d)",
      value: attention.failedDeliveries7d,
      hint: "Gave up after every retry",
      href: "/admin/health#webhooks",
    },
    {
      label: "Webhooks overdue",
      value: attention.overdueDeliveries,
      hint: "Due over an hour ago: is the cron running?",
      href: "/admin/health#webhooks",
    },
  ];
  const waiting = items.some((item) => item.value > 0);
  return (
    <PageSection
      description={
        waiting ? "Open each to see what's wrong." : "Nothing waiting."
      }
      title="Needs attention"
    >
      <AttentionList items={items} />
    </PageSection>
  );
}

/** The figures: everyone, money, codes, scans, pages, AI and who's active. */
async function OverviewFigures() {
  const loaded = await safeLoad("overview.figures", () =>
    Promise.all([getDashboardStats(), overviewStats()]),
  );
  if (!loaded.ok) {
    return (
      <PageSection title="Figures">
        <LoadFailed />
      </PageSection>
    );
  }
  const [dashboard, stats] = loaded.data;
  return (
    <FiguresView
      ai={stats.ai}
      dashboard={dashboard}
      sessions={stats.sessions}
    />
  );
}

interface FiguresData {
  dashboard: {
    users: { total: number; last7d: number };
    paidUsers: number;
    /** In Pro's free trial: not counted as paying */
    trialUsers: number;
    codes: { total: number; live: number };
    scans: { last7d: number; today: number };
    pages: number;
    responses: { total: number; last7d: number };
  };
  ai: { total: number; today: number; last30d: number };
  sessions: { activeUsers: number; sessions: number };
}

function FiguresView({ dashboard, ai, sessions }: FiguresData) {
  return (
    <Figures label="Figures" rows>
      <Figure
        hint={`${formatNumber(dashboard.users.last7d)} new this week`}
        href="/admin/users"
        label="Users"
        value={formatNumber(dashboard.users.total)}
      />
      <Figure
        {...consoleLink("/admin/subscriptions?status=active")}
        hint={
          dashboard.trialUsers > 0
            ? `Active subscription; ${formatNumber(dashboard.trialUsers)} more on trial`
            : "Active subscription"
        }
        label="Paying users"
        value={formatNumber(dashboard.paidUsers)}
      />
      <Figure
        hint={`${formatNumber(dashboard.codes.live)} live`}
        href="/admin/codes"
        label="Dynamic codes"
        value={formatNumber(dashboard.codes.total)}
      />
      <Figure
        hint={`${formatNumber(dashboard.scans.today)} today (UTC)`}
        href="/admin/codes"
        label="Scans this week"
        value={formatNumber(dashboard.scans.last7d)}
      />
      <Figure
        href="/admin/codes?kind=page"
        label="Hosted pages"
        value={formatNumber(dashboard.pages)}
      />
      <Figure
        hint={`${formatNumber(dashboard.responses.last7d)} this week`}
        href="/admin/codes?kind=page"
        label="Form responses"
        value={formatNumber(dashboard.responses.total)}
      />
      <Figure
        {...consoleLink("/admin/ai-usage")}
        hint={`${formatNumber(ai.today)} today · ${formatNumber(ai.total)} all time`}
        label="AI generations (30d)"
        value={formatNumber(ai.last30d)}
      />
      <Figure
        hint={`${formatNumber(sessions.sessions)} live sessions used`}
        label="Active users (7d)"
        value={formatNumber(sessions.activeUsers)}
      />
    </Figures>
  );
}

/** Sign-ups and AI by day, subscriptions by status, integrations by provider. */
async function Charts() {
  const loaded = await safeLoad("overview.charts", overviewStats);
  if (!loaded.ok) {
    return (
      <PageSection title="Charts">
        <LoadFailed />
      </PageSection>
    );
  }
  const stats = loaded.data;
  const providers = new Map<string, { active: number; total: number }>();
  for (const row of stats.integrationsByProvider) {
    const entry = providers.get(row.provider) ?? { active: 0, total: 0 };
    entry.total += row.total;
    if (row.status === "active") entry.active += row.total;
    providers.set(row.provider, entry);
  }
  return (
    <ChartsView
      aiSeries={stats.aiSeries}
      providers={Array.from(providers)}
      signupSeries={stats.signupSeries}
      subscriptionsByStatus={stats.subscriptionsByStatus}
    />
  );
}

function ChartsView({
  signupSeries,
  aiSeries,
  subscriptionsByStatus,
  providers,
}: {
  signupSeries: DailyPoint[];
  aiSeries: DailyPoint[];
  subscriptionsByStatus: { status: string; total: number }[];
  providers: [string, { active: number; total: number }][];
}) {
  return (
    <div className="qd-grid qd-chart" data-cols="2">
      <PageSection
        description="New users per day, last 30 days"
        title="Signups"
      >
        <DailyChart data={signupSeries} label="Signups" />
      </PageSection>
      <PageSection
        description="ai_usage rows per day, last 30 days"
        title="AI generations"
      >
        <DailyChart data={aiSeries} label="Generations" />
      </PageSection>
      <PageSection title="Subscriptions by status">
        {subscriptionsByStatus.length === 0 ? (
          <p className="qad-quiet">No subscriptions yet</p>
        ) : (
          <div className="qad-chips">
            {subscriptionsByStatus.map((row) => (
              <span className="qad-chip" key={row.status}>
                {row.status}: {formatNumber(row.total)}
              </span>
            ))}
          </div>
        )}
      </PageSection>
      <PageSection title="Integrations by provider">
        {providers.length === 0 ? (
          <p className="qad-quiet">No integrations connected</p>
        ) : (
          <div className="qad-chips">
            {providers.map(([provider, counts]) => (
              <span className="qad-chip" key={provider}>
                {provider}: {formatNumber(counts.active)} active
                {counts.total !== counts.active &&
                  ` / ${formatNumber(counts.total)}`}
              </span>
            ))}
          </div>
        )}
      </PageSection>
    </div>
  );
}

// The parts' skeletons: each part's own view from a sample of typical size.

const SAMPLE_DAYS: DailyPoint[] = Array.from({ length: 30 }, (_, i) => ({
  date: new Date(Date.UTC(2026, 10, 12 + i)).toISOString().slice(0, 10),
  count: 2 + ((i * 7) % 5),
}));

function AttentionSkeleton() {
  return (
    <AttentionView
      attention={{
        openReports: 8,
        failedDeliveries7d: 7,
        overdueDeliveries: 0,
        integrationErrors: 3,
      }}
    />
  );
}

function FiguresSkeleton() {
  return (
    <FiguresView
      ai={{ total: 260, today: 8, last30d: 260 }}
      dashboard={{
        users: { total: 1204, last7d: 35 },
        paidUsers: 19,
        trialUsers: 2,
        codes: { total: 4210, live: 3906 },
        scans: { last7d: 12_510, today: 1800 },
        pages: 320,
        responses: { total: 680, last7d: 28 },
      }}
      sessions={{ activeUsers: 370, sessions: 420 }}
    />
  );
}

function ChartsSkeleton() {
  return (
    <ChartsView
      aiSeries={SAMPLE_DAYS}
      providers={[
        ["google-sheets", { active: 4, total: 4 }],
        ["hubspot", { active: 3, total: 4 }],
        ["slack", { active: 4, total: 5 }],
      ]}
      signupSeries={SAMPLE_DAYS}
      subscriptionsByStatus={[
        { status: "active", total: 16 },
        { status: "trialing", total: 3 },
        { status: "canceled", total: 3 },
      ]}
    />
  );
}
