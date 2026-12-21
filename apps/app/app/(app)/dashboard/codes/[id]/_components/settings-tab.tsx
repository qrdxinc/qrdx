import { Suspense } from "react";
import { codeTabHref } from "@/app/(app)/dashboard/codes/_lib/code-tabs";
import type { QrCodeView } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { cheapestPlanWith } from "@/lib/plans";
import type { PaidPlan } from "@/lib/pricing";
import { requestWorkspaceSlug } from "@/lib/scope";
import { HistoryPanel } from "./history-panel";
import { InactiveSettingsNotice } from "./inactive-settings-notice";
import { LinkPreviewPanel } from "./link-preview-panel";
import { PreciseLocationPanel } from "./precise-location-panel";
import type { MarketingSettingsPromise } from "./routing-panel";
import { SettingsAnchorRedirect } from "./settings-anchor-redirect";

/**
 * The Settings tab: what has no chip on the code's form. The link preview,
 * precise scan location and the version history. The options (UTM, routing, A/B test,
 * password, schedule, pixels, conversions) are chips on the form (Overview);
 * old links to their anchors here go on to it (SettingsAnchorRedirect).
 */
export async function SettingsTab({
  code,
  marketing,
}: {
  code: QrCodeView;
  marketing: MarketingSettingsPromise;
}) {
  const slug = await requestWorkspaceSlug();
  return (
    <div className="flex flex-col gap-4">
      <SettingsAnchorRedirect
        overviewHref={codeTabHref(slug, code.id, "overview")}
      />
      {/* Settings of the other type, kept after a type change */}
      <Suspense fallback={null}>
        <InactiveSettingsNotice settings={marketing} />
      </Suspense>
      {/* The card chat and social apps show for the short link (lib/link-preview). */}
      <section className="scroll-mt-20" id="link-preview">
        <LinkPreviewPanel settings={marketing} />
      </section>
      {/* Precise scan location (lib/scan-location), redirects and pages alike. */}
      <section className="scroll-mt-20" id="location">
        <PreciseLocationPanel
          plan={preciseLocationPlan()}
          settings={marketing}
        />
      </section>
      <section className="scroll-mt-20" id="history">
        <HistoryPanel codeId={code.id} />
      </section>
    </div>
  );
}

/** The cheapest paid plan with precise location (lib/plans.ts). */
function preciseLocationPlan(): PaidPlan | null {
  const plan = cheapestPlanWith((limits) => limits.preciseLocation);
  return plan && plan !== "free" ? plan : null;
}
