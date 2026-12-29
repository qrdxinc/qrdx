"use client";

import { Phone } from "@repo/design-system/components/icons";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@repo/design-system/components/ui/tooltip";
import { cn } from "@repo/design-system/lib/utils";
import {
  Box,
  Brush2,
  Folder2,
  I3DRotate,
  MagicStar,
  Scan,
} from "iconsax-reactjs";
import Link from "next/link";
import type { CommunityItemType } from "@/lib/community/types";
import { TYPE_CHIP } from "./card-layout";

/** What a card's mark can stand for: an item type, or a ready-made design. */
export type CardMarkType = CommunityItemType | "ready-art";

/** Each type's mark on a card's stage. */
const TYPE_ICONS = {
  frame: Scan,
  theme: Brush2,
  // iconsax's Mobile is drawn off centre; Phone is it, centred
  "page-template": Phone,
  kit: Box,
  collection: Folder2,
  // A QR Sekai scene: it turns to face you
  scene: I3DRotate,
  // A ready-made AI art design (./ready-art-card.tsx)
  "ready-art": MagicStar,
} as const satisfies Record<CardMarkType, unknown>;

/**
 * A card's type as a mark on its stage, with its name in a tooltip ("Frame",
 * "Collection · 5"). It sits above the card's link so it can be hovered, and
 * goes where the card goes when clicked. Screen readers hear the type in the
 * card's own link, so the mark is hidden from them and from the tab order.
 */
export function CardTypeChip({
  type,
  label,
  href,
  className,
}: {
  type: CardMarkType;
  label: string;
  href: string;
  className?: string;
}) {
  const Icon = TYPE_ICONS[type];
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link
          aria-hidden
          className={cn(TYPE_CHIP, className)}
          data-type-label={label}
          href={href}
          tabIndex={-1}
        >
          <Icon aria-hidden className="size-3.5" variant="Linear" />
        </Link>
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  );
}
