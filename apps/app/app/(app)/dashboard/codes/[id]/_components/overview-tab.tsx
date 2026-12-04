import { Button } from "@repo/design-system/components/ui/button";
import { ArrowRight } from "iconsax-reactjs";
import Link from "next/link";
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
    <div className="min-w-0 space-y-1 px-3 py-2 first:ps-0 last:pe-0">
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
  const locale = await getAppLocale();
  const t = await getAppTranslations("app.dashboard.codes.overviewTab");
  const [sparklines, settings, lifecycle, slug] = await Promise.all([
    getScanSparklines([code.id], 7),
    marketing,
    getCodeLifecycle(code.id),
    requestWorkspaceSlug(),
  ]);
  const week = sparklines.get(code.id) ?? [];
  const weekTotal = week.reduce((sum, value) => sum + value, 0);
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
    <CodeOverview code={code}>
      <LandingPagePanel codeId={code.id} />
      <PageSection
        action={
          <Button asChild className="-my-1" size="sm" variant="ghost">
            <Link href={codeTabHref(slug, code.id, "analytics")}>
              {t("viewAnalytics")}
              <ArrowRight className="rtl:-scale-x-100" />
            </Link>
          </Button>
        }
        title={t("scans")}
      >
        {/* One ruled strip of figures. */}
        <div className="grid grid-cols-3 divide-x">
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
      <NfcCard code={code} />
      <PageSection title={t("options")}>
        <CodeOptionGrid
          className="xl:grid-cols-3"
          hrefs={hrefs}
          kind={kind}
          plans={plans}
          status={status}
        />
      </PageSection>
    </CodeOverview>
  );
}
