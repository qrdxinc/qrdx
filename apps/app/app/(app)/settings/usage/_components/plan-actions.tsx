import { Button } from "@repo/design-system/components/ui/button";
import { Card as CreditCard } from "iconsax-reactjs";
import { ProPreviewButton } from "@/components/billing/pro-preview-button";
import { LocaleLink as Link } from "@/components/i18n/locale-link";

/**
 * The plan section's buttons on Plan & usage, at the right of the plan line
 * (under it on phones): Manage billing, the upgrade and "Try Pro free", in
 * one row at their natural width, and the preview's note under the row. The
 * note is a short paragraph of its own, no wider than a few words a line,
 * so it never widens a button or squeezes the plan line beside it.
 */
export function PlanActions({
  manageBilling,
  upgrade,
  preview,
}: {
  /** "Manage billing" (the Polar portal): shown, and leading when it is the only plan action */
  manageBilling: { label: string; primary: boolean } | null;
  upgrade: { label: string; href: string; primary: boolean } | null;
  /** The Pro preview is offered; `note` is the line under its button */
  preview: { note: string } | null;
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
          <ProPreviewButton note={false} size="default" source="plan_usage" />
        )}
      </div>
      {preview && (
        <p className="text-muted-foreground max-w-sm text-xs text-pretty sm:text-right">
          {preview.note}
        </p>
      )}
    </div>
  );
}
