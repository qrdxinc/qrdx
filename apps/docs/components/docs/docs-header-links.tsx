import { ArrowRight } from "iconsax-reactjs";
import { ZoneLink } from "@/components/zone-link";

/**
 * The header's primary button (the kit's blue .hc-b, square, mono
 * uppercase): into the main app's dashboard (a full page load, through
 * ZoneLink; the dashboard belongs to apps/app). The header shows it on
 * wide screens and fumadocs puts the same element at the top of the phone
 * menu, where it fills the width (styles/clean-docs.css).
 */
export function DashboardLink({ label }: { label: string }) {
  return (
    <ZoneLink
      className="hc-b pri sm dx-dash"
      href="/dashboard"
      prefetch={false}
    >
      {label}
      <ArrowRight aria-hidden className="hc-ix go" />
    </ZoneLink>
  );
}
