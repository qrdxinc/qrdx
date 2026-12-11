"use client";

import { cn } from "@repo/design-system/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "facehash";
import { Heart } from "iconsax-reactjs";
import {
  CARD_ART,
  CARD_FRAME,
  CARD_LINE,
  CARD_TEXT,
} from "@/components/community/card-layout";
import { ThemeSwatch } from "@/components/community/theme-swatch";
import { useToggleLike } from "@/lib/hooks/themes";
import { useSessionGuard } from "@/lib/hooks/use-gaurds";
import { usePostLoginAction } from "@/lib/hooks/use-post-login-action";
import type { CommunityTheme } from "@/types/community";

interface CommunityThemeCardProps {
  theme: CommunityTheme;
  onPreview: (theme: CommunityTheme) => void;
}

export function CommunityThemeCard({
  theme,
  onPreview,
}: CommunityThemeCardProps) {
  const toggleLike = useToggleLike();
  const { checkValidSession } = useSessionGuard();

  usePostLoginAction("LIKE_THEME", (data?: { communityThemeId: string }) => {
    if (data?.communityThemeId === theme.id) {
      toggleLike.mutate(theme.id);
    }
  });

  const handleLike = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (
      !checkValidSession("community_action", "LIKE_THEME", {
        communityThemeId: theme.id,
      })
    ) {
      return;
    }

    toggleLike.mutate(theme.id);
  };

  const authorInitials = theme.author.name
    ?.split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const publishedDate = new Date(theme.publishedAt).toLocaleDateString(
    "en-US",
    { day: "numeric", month: "short" },
  );

  // The community's card (components/community/item-card.tsx): a cell, the
  // theme's swatch on the grey stage, its name and likes, then its author.
  // The whole cell opens the preview; the like button sits above it.
  return (
    <div className={CARD_FRAME}>
      <button
        aria-label={`Preview ${theme.name}`}
        className="absolute inset-0 z-10 cursor-pointer outline-none"
        onClick={() => onPreview(theme)}
        type="button"
      />
      <div className={CARD_ART} data-stage="">
        <ThemeSwatch style={theme.styles} />
        {theme.tags.length > 0 && (
          <div className="pointer-events-none absolute top-2.5 inset-s-2.5 z-[3] flex items-center gap-1">
            {theme.tags.slice(0, 2).map((tag) => (
              <span className="qx-cm-tag" key={tag}>
                {tag}
              </span>
            ))}
            {theme.tags.length > 2 && (
              <span className="qx-cm-tag">+{theme.tags.length - 2}</span>
            )}
          </div>
        )}
      </div>
      <div className={cn(CARD_TEXT, "pointer-events-none relative z-20")}>
        <div className={CARD_LINE}>
          <span className="min-w-0 truncate text-sm font-medium">
            {theme.name}
          </span>
          <button
            aria-label={theme.isLikedByMe ? "Unlike theme" : "Like theme"}
            aria-pressed={theme.isLikedByMe}
            className={cn(
              "pointer-events-auto relative -my-1 flex h-7 min-w-7 shrink-0 items-center justify-center gap-1 px-1.5 text-xs tabular-nums transition-colors outline-none hover:bg-foreground/[0.06] hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50",
              theme.isLikedByMe ? "text-foreground" : "text-muted-foreground",
            )}
            onClick={handleLike}
            type="button"
          >
            <Heart
              aria-hidden
              className="size-4"
              variant={theme.isLikedByMe ? "Bold" : "Linear"}
            />
            {theme.likeCount > 0 && <span>{theme.likeCount}</span>}
          </button>
        </div>
        <div className={cn(CARD_LINE, "text-xs text-muted-foreground")}>
          <span className="flex min-w-0 items-center gap-2">
            <Avatar className="size-5 shrink-0">
              <AvatarImage
                alt={theme.author.name}
                referrerPolicy="no-referrer"
                src={theme.author.image}
              />
              <AvatarFallback className="text-[9px]">
                {authorInitials}
              </AvatarFallback>
            </Avatar>
            <span className="truncate">{theme.author.name}</span>
          </span>
          <span className="shrink-0">{publishedDate}</span>
        </div>
      </div>
    </div>
  );
}
