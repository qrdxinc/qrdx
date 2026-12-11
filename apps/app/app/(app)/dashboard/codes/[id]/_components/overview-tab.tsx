import { Button } from "@repo/design-system/components/ui/button";
import { ArrowRight } from "iconsax-reactjs";
import Link from "next/link";
import type { ReactNode } from "react";
import { getCodeLifecycle } from "@/actions/code-lifecycle";
import { CodeOptionGrid } from "@/app/(app)/dashboard/codes/_components/code-options";
import { CodeOverview } from "@/app/(app)/dashboard/codes/_components/code-overview";
import {
  formatDate,
  formatNumber,
} from "@/app/(app)/dashboard/codes/_components/format";
// NFC (feat/nfc): "Use with NFC" / "Put this card on NFC".
import { NfcCard } from "@/app/(app)/dashboard/codes/_components/nfc-card";
import { Sparkline } from "@/app/(app)/dashboard/codes/_components/sparkline";
import {
  CODE_OPTION_ANCHORS,
  type CodeOptionId,
  type CodeOptionPlans,
  codeOptionStatus,
  codeOptionsFor,
} from "@/app/(app)/dashboard/codes/_lib/code-options";
import { codeTabHref } from "@/app/(app)/dashboard/codes/_lib/code-tabs";
import type { QrCodeView } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { PageSection } from "@/components/app-shell/page-section";
import { isFeatureAvailable } from "@/lib/feature-availability";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import { getScanSparklines } from "@/lib/scans";
import { requestWorkspaceSlug } from "@/lib/scope";
import { LandingPagePanel } from "./landing-page-panel";
import type { MarketingSettingsPromise } from "./routing-panel";

/** One figure of the scans strip: the label above the number, a hairline between neighbours. */
function Stat({
  label,
  value,
  children,
}: {
  label: string;
  value: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="min-w-0 space-y-1">
      <p className="text-muted-foreground text-xs">{label}</p>
      <div className="flex items-center gap-2">
        <p className="text-base font-semibold tabular-nums sm:text-lg">
          {value}
        </p>
        {children}
      </div>
    </div>
  );
}

/** The Overview tab: the code, its scans at a glance and its options, as sections with no boxes. */
export async function OverviewTab({
  code,
  plans,
  marketing,
}: {
  code: QrCodeView;
  plans: CodeOptionPlans;
  marketing: MarketingSettingsPromise;
}) {
  const [sparklines, settings, lifecycle, slug] = await Promise.all([
    getScanSparklines([code.id], 7),
    marketing,
    getCodeLifecycle(code.id),
    requestWorkspaceSlug(),
  ]);
  const kind = code.kind === "page" ? "page" : "redirect";
  const status = codeOptionStatus(
    settings.success ? settings.data : null,
    lifecycle.success ? lifecycle.data : null,
  );
  const hrefs = Object.fromEntries(
    codeOptionsFor(kind, {
      conversions: isFeatureAvailable("conversions"),
    }).map((id) => [
      id,
      codeTabHref(slug, code.id, "settings", {
        hash: CODE_OPTION_ANCHORS[id],
      }),
    ]),
  ) as Partial<Record<CodeOptionId, string>>;

  return (
    <OverviewTabView
      analyticsHref={codeTabHref(slug, code.id, "analytics")}
      code={code}
      hrefs={hrefs}
      landing={<LandingPagePanel codeId={code.id} />}
      nfc={<NfcCard code={code} />}
      plans={plans}
      status={status}
      week={sparklines.get(code.id) ?? []}
    />
  );
}

/**
 * The Overview tab drawn from its data; one code's skeleton
 * ([workspace]/codes/[id]/(code)/loading.tsx) renders it from a sample.
 */
export async function OverviewTabView({
  code,
  plans,
  status,
  hrefs,
  week,
  analyticsHref,
  landing,
  nfc,
}: {
  code: QrCodeView;
  plans: CodeOptionPlans;
  status: Record<CodeOptionId, boolean>;
  /** Each option's place on the Settings tab; buttons without */
  hrefs?: Partial<Record<CodeOptionId, string>>;
  /** Daily scans, last 7 days */
  week: number[];
  analyticsHref: string;
  /** The hosted page's panel (LandingPagePanel), for codes that open one */
  landing?: ReactNode;
  /** "Use with NFC" (NfcCard) */
  nfc: ReactNode;
}) {
  const locale = await getAppLocale();
  const t = await getAppTranslations("app.dashboard.codes.overviewTab");
  const weekTotal = week.reduce((sum, value) => sum + value, 0);
  const kind = code.kind === "page" ? "page" : "redirect";

  return (
    <CodeOverview code={code}>
      {landing}
      <PageSection
        action={
          <Button asChild className="-my-1" size="sm" variant="ghost">
            <Link href={analyticsHref}>
              {t("viewAnalytics")}
              <ArrowRight className="rtl:-scale-x-100" />
            </Link>
          </Button>
        }
        title={t("scans")}
      >
        {/* Three figures side by side, spaced, no rules between them. */}
        <div className="grid grid-cols-3 gap-4">
          <Stat
            label={t("total")}
            value={formatNumber(code.scanCount, locale)}
          />
          <Stat label={t("last7Days")} value={formatNumber(weekTotal, locale)}>
            {weekTotal > 0 && <Sparkline values={week} />}
          </Stat>
          <Stat
            label={t("lastScan")}
            value={formatDate(code.lastScannedAt, locale)}
          />
        </div>
      </PageSection>
      {/* NFC (feat/nfc) */}
      {nfc}
      <PageSection title={t("options")}>
        {/* One panel of rows, like settings (styles/clean-calm.css .qc-opts):
            what each option does on the left, its plan or tick at the right. */}
        <CodeOptionGrid
          className="qc-opts gap-0 sm:grid-cols-1"
          hrefs={hrefs}
          kind={kind}
          plans={plans}
          status={status}
        />
      </PageSection>
    </CodeOverview>
  );
}
