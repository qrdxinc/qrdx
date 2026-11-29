"use client";

// Client component: the spotlight follows the pointer (SpotlightLink).

import { Badge } from "@repo/design-system/components/ui/badge";
import { cn } from "@repo/design-system/lib/utils";
import { ArrowRight } from "iconsax-reactjs";
import { cellClass, cellLinkClass } from "@/components/sections/tools/cards";
import { SpotlightLink } from "@/components/sections/tools/spotlight-link";
import { ITEM_TITLE } from "@/components/sections/type-scale";
import { CompetitorLogo } from "./competitor-logo";

/** The tagline's first sentence, which describes the competitor. */
function competitorSummary(tagline: string): string {
  return tagline.match(/^(.+?[.!?])\s+(?=[A-Z])/)?.[1] ?? tagline;
}

interface CompareCardProps {
  slug: string;
  competitor: string;
  tagline: string;
  competitorPlan: string;
}

/** One cell of a ruled grid, for one comparison page. The whole cell is the link. */
export function CompareCard({
  slug,
  competitor,
  tagline,
  competitorPlan,
}: CompareCardProps) {
  return (
    <SpotlightLink
      className={cn(cellClass, cellLinkClass, "flex h-full flex-col gap-3 p-5")}
      href={`/compare/${slug}`}
    >
      <span className="flex items-center gap-3">
        <CompetitorLogo name={competitor} slug={slug} />
        <span
          className={cn("min-w-0 flex-1 text-pretty sm:truncate", ITEM_TITLE)}
        >
          QRdx vs {competitor}
        </span>
        <ArrowRight
          aria-hidden
          className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-foreground"
        />
      </span>
      <span className="line-clamp-2 text-sm text-pretty text-muted-foreground">
        {competitorSummary(tagline)}
      </span>
      <span className="mt-auto pt-1">
        <Badge
          className="max-w-full font-normal text-muted-foreground"
          title={`${competitor} pricing: ${competitorPlan}`}
          variant="outline"
        >
          <span className="truncate">
            <span className="text-foreground">{competitor}</span> ·{" "}
            {competitorPlan}
          </span>
        </Badge>
      </span>
    </SpotlightLink>
  );
}
