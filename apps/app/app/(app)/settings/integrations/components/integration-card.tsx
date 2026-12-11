import { Badge } from "@repo/design-system/components/ui/badge";
import { cn } from "@repo/design-system/lib/utils";
import type {
  IntegrationCapability,
  IntegrationLogoSet,
} from "@repo/integrations";
import { ArrowRight } from "iconsax-reactjs";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { PRESSABLE } from "@/components/mockups/motion";
import { NeedsSetupBadge } from "@/components/needs-setup";
import {
  IntegrationLogo,
  logoForIntegration,
} from "@/components/sections/integrations/integration-logo";
import { useCapabilityKindLabel } from "./labels";

interface IntegrationCardProps {
  slug: string;
  name: string;
  description: string;
  logos: IntegrationLogoSet;
  capabilities: IntegrationCapability[];
  isConnected: boolean;
  /** Local dev only: env variable names it still needs (shown as a badge). */
  needsSetup?: string[];
}

export function IntegrationCard({
  slug,
  name,
  description,
  logos,
  capabilities,
  isConnected,
  needsSetup,
}: IntegrationCardProps) {
  const t = useTranslations("app.settings.integrations.integrationCard");
  const capabilityKind = useCapabilityKindLabel();
  return (
    <Link
      href={`/settings/integrations/${slug}`}
      // A cell in the ruled grid (styles/clean-account-settings.css .qs-cell): the
      // logo, then the name, what it does and what it adds; a fill on hover.
      className={cn("qs-cell group", PRESSABLE)}
    >
      <IntegrationLogo logo={logoForIntegration(slug, logos)} />

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-start justify-between gap-3">
          <span className="qs-cell-t flex items-center gap-2">
            {name}
            <ArrowRight
              aria-hidden
              className="size-4 shrink-0 text-muted-foreground transition-[transform,color] duration-200 group-hover:translate-x-0.5 group-hover:text-foreground rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5"
            />
          </span>
          {/* Status */}
          <span className="flex shrink-0 items-center gap-1.5 pt-0.5">
            {isConnected && (
              <span className="qa-status" data-tone="ok">
                {t("connected")}
              </span>
            )}
            <NeedsSetupBadge names={needsSetup} />
          </span>
        </div>
        <p className="qs-cell-d line-clamp-2 text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
        <div className="mt-auto flex flex-wrap gap-1 pt-2">
          {capabilities.slice(0, 2).map((capability) => (
            <Badge
              key={capability.id}
              variant="outline"
              className="font-normal text-muted-foreground"
            >
              {capabilityKind(capability.kind)}
            </Badge>
          ))}
        </div>
      </div>
    </Link>
  );
}
