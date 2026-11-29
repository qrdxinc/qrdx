"use client";

import { Badge } from "@repo/design-system/components/ui/badge";
import { cn } from "@repo/design-system/lib/utils";
import {
  CATALOG_KIND_LABELS,
  getCategoryLabel,
  type IntegrationCatalogEntry,
} from "@repo/integrations/src/catalog";
import { ArrowRight } from "iconsax-reactjs";
import { useContentText } from "@/components/i18n/content-text";
import { NeedsSetupBadge } from "@/components/needs-setup";
import { cellClass, cellLinkClass } from "@/components/sections/tools/cards";
import { SpotlightLink } from "@/components/sections/tools/spotlight-link";
import { ITEM_TITLE } from "@/components/sections/type-scale";
import { IntegrationLogo } from "./integration-logo";

interface IntegrationCardProps {
  entry: IntegrationCatalogEntry;
  className?: string;
  /** Local dev only: env variable names it still needs (never values). */
  needsSetup?: string[];
}

/**
 * One cell of the directory's ruled grid: logo, name, one-liner, kind
 * badge. The whole cell is the link; it has no box of its own.
 */
export function IntegrationCard({
  entry,
  className,
  needsSetup,
}: IntegrationCardProps) {
  // Catalog copy in the page's language (lib/i18n/content-sources.ts).
  const tc = useContentText();
  return (
    <SpotlightLink
      href={`/integrations/${entry.slug}`}
      className={cn(
        cellClass,
        cellLinkClass,
        "flex h-full flex-col gap-3 p-6",
        className,
      )}
    >
      <span className="flex items-start justify-between gap-3">
        <IntegrationLogo logo={entry.logo} />
        {needsSetup?.length ? (
          <NeedsSetupBadge names={needsSetup} />
        ) : (
          <Badge
            variant="outline"
            className="font-normal text-muted-foreground"
          >
            {tc(CATALOG_KIND_LABELS[entry.kind])}
          </Badge>
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className={cn("leading-snug", ITEM_TITLE)}>{entry.name}</span>
        <span className="line-clamp-2 text-sm leading-relaxed text-muted-foreground text-pretty">
          {tc(entry.tagline)}
        </span>
      </span>
      <span className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>{tc(getCategoryLabel(entry.categories[0] ?? "developers"))}</span>
        <ArrowRight
          aria-hidden
          className="size-4 transition-[transform,color] duration-200 group-hover:translate-x-0.5 group-hover:text-foreground"
        />
      </span>
    </SpotlightLink>
  );
}
