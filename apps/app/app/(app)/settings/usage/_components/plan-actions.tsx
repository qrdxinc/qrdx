import { Button } from "@repo/design-system/components/ui/button";
import { Card as CreditCard } from "iconsax-reactjs";
import { CheckoutButtons } from "@/components/billing/checkout-buttons";
import { ProPreviewButton } from "@/components/billing/pro-preview-button";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import type { KnownCheckoutSurface } from "@/lib/checkout-surface";

/**
 * On Free, Pro in the plan card's body: monthly and yearly buttons that open
 * checkout from here. The link to the plans where they can't (`href`).
 */
export function PlanCheckout({ label, href }: { label: string; href: string }) {
  return (
    <div className="py-5">
      <CheckoutButtons
        className="max-w-md"
        fallback={
          <Button asChild>
            <Link href={href}>{label}</Link>
          </Button>
        }
        plan="pro"
        surface="plan_usage"
      />
    </div>
  );
}

/**
 * The plan card's buttons on Plan & usage, at the right of its footer strip
 * (full width under the note on phones): Manage billing, the upgrade and
 * "Try Pro free" (Pro's free trial), in one row at their natural width. The
 * trial's terms are the footer's note, at its left (the page passes them).
 */
export function PlanActions({
  manageBilling,
  upgrade,
  preview,
}: {
  /** "Manage billing" (the billing portal): shown, and leading when it is the only plan action */
  manageBilling: { label: string; primary: boolean } | null;
  upgrade: { label: string; href: string; primary: boolean } | null;
  /** Pro's free trial is offered: what its checkout records as its source */
  preview: { source: KnownCheckoutSurface } | null;
}) {
  return (
    <>
      {manageBilling && (
        <Button asChild variant={manageBilling.primary ? "default" : "outline"}>
          {/* A route handler that redirects to the billing portal, so no <Link>. */}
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
        <ProPreviewButton note={false} size="default" source={preview.source} />
      )}
    </>
  );
}

/**
 * The trial's terms in the plan card's footer note, beside its buttons: the
 * card and the price after the trial first, then, quieter, AI during it and
 * what cancelling means.
 */
export function PlanTrialNote({
  note,
  whenItEnds,
}: {
  note: string;
  whenItEnds: string;
}) {
  return (
    <>
      <span className="block">{note}</span>
      <span className="text-muted-foreground/80 block text-xs">
        {whenItEnds}
      </span>
    </>
  );
}
