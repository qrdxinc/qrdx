"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { Diamonds as Gem } from "iconsax-reactjs";
import { WhiteLabelRow, WhiteLabelUpgrade } from "@/ee/white-label/editor";
import { useGetProDialogStore } from "@/store/get-pro-dialog-store";
import { BrandingRow } from "./branding-row";

/**
 * What QRdx branding the page carries on the current plan, with upgrade CTAs.
 * The "Made with QRdx" footer shows on Free and Pro; Business removes it,
 * and Pro subscriptions from before that keep their pages without it
 * (`grandfathered`, lib/plans.ts getHostedPageFooter). White-label
 * (Business) is ee/white-label: its line and button show only where the
 * server offers it.
 */
export function BrandingSection({
  badge,
  grandfathered,
  whiteLabel,
}: {
  badge: boolean;
  grandfathered: boolean;
  whiteLabel: boolean;
}) {
  const openUpgradeDialog = useGetProDialogStore(
    (state) => state.openUpgradeDialog,
  );

  let hint = "Your page has no QRdx footer.";
  if (badge) {
    hint =
      'Free and Pro pages show a small "Made with QRdx" link at the bottom.';
  } else if (grandfathered) {
    hint =
      "Kept on your Pro plan: your subscription started before this became part of Business.";
  }

  return (
    <section className="space-y-3 rounded-lg border p-4">
      <h3 className="text-sm font-medium">Branding</h3>
      <ul className="space-y-2.5">
        <BrandingRow
          hint={hint}
          label="No QRdx footer (Business)"
          on={!badge}
        />
        <WhiteLabelRow on={whiteLabel} />
      </ul>
      {badge ? (
        <Button
          onClick={() => openUpgradeDialog("business")}
          size="sm"
          type="button"
          variant="outline"
        >
          <Gem />
          Remove the footer with Business
        </Button>
      ) : (
        !whiteLabel && <WhiteLabelUpgrade />
      )}
    </section>
  );
}
