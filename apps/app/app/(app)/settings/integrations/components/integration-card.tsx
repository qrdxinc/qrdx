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
      // A tile in the grid: no box at rest, a soft fill on hover.
      className={cn(
        "group relative flex h-full flex-col gap-3 rounded-xl p-5 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        PRESSABLE,
      )}
    >
      {/* Status badges */}
      <div className="absolute top-5 inset-e-5 flex items-center gap-1.5">
        {isConnected && (
          <Badge
            variant="outline"
            className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
          >
            {t("connected")}
          </Badge>
        )}
        <NeedsSetupBadge names={needsSetup} />
      </div>

      {/* Logo */}
      <IntegrationLogo logo={logoForIntegration(slug, logos)} />

      {/* Content */}
      <div className="flex flex-1 flex-col gap-1">
        <span className="flex items-center gap-2 font-medium leading-snug">
          {name}
          <ArrowRight
            aria-hidden
            className="size-4 text-muted-foreground transition-[transform,color] duration-200 group-hover:translate-x-0.5 group-hover:text-foreground rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5"
          />
        </span>
        <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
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
