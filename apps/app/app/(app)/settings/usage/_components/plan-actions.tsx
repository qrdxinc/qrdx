import { Button } from "@repo/design-system/components/ui/button";
import { Card as CreditCard } from "iconsax-reactjs";
import { ProPreviewButton } from "@/components/billing/pro-preview-button";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import type { KnownCheckoutSurface } from "@/lib/checkout-surface";

/**
 * The plan section's buttons on Plan & usage, at the right of the plan line
 * (under it on phones): Manage billing, the upgrade and "Try Pro free", in
 * one row at their natural width, and the preview's note under the row: no
 * card, then, quieter, how it ends. The note is a short paragraph of its
 * own, no wider than a few words a line, so it never widens a button or
 * squeezes the plan line beside it.
 */
export function PlanActions({
  manageBilling,
  upgrade,
  preview,
}: {
  /** "Manage billing" (the Polar portal): shown, and leading when it is the only plan action */
  manageBilling: { label: string; primary: boolean } | null;
  upgrade: { label: string; href: string; primary: boolean } | null;
  /**
   * The Pro preview is offered: what it records as its source, and the two
   * lines under the row (no card; how it ends)
   */
  preview: {
    source: KnownCheckoutSurface;
    note: string;
    whenItEnds: string;
  } | null;
}) {
  return (
    <div className="flex flex-col gap-1.5 sm:items-end">
      <div className="flex flex-wrap gap-2">
        {manageBilling && (
          <Button
            asChild
            variant={manageBilling.primary ? "default" : "outline"}
          >
            {/* A route handler that redirects to Polar, so no <Link>. */}
            <a href="/settings/portal">
              <CreditCard aria-hidden />
              {manageBilling.label}
            </a>
          </Button>
        )}
        {upgrade && (
          <Button asChild variant={upgrade.primary ? "default" : "outline"}>
            <Link href={upgrade.href}>{upgrade.label}</Link>
          </Button>
        )}
        {preview && (
          <ProPreviewButton
            note={false}
            size="default"
            source={preview.source}
          />
        )}
      </div>
      {preview && (
        <div className="max-w-sm space-y-0.5 text-pretty sm:text-end">
          <p className="text-muted-foreground text-xs">{preview.note}</p>
          <p className="text-muted-foreground/80 text-xs sm:text-[11px] sm:leading-4">
            {preview.whenItEnds}
          </p>
        </div>
      )}
    </div>
  );
}
