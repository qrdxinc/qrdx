"use client";

import { cn } from "@repo/design-system/lib/utils";
import { ArrowRight2 } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { useEffect, useId, useState } from "react";
import { ScenePicture } from "@/components/community/scene-picture";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import {
  type CommunitySceneEntry,
  sceneCardView,
} from "@/lib/community/scene-items";
import { loadCommunityShelf } from "./community-scenes";

// "From the community" in the Scene tab, after the built-in scenes: a short
// row of members' scenes (the most liked first, GET /api/sekai/community),
// each put on the stage with its colours, light and backdrop and the
// person's own link, and the way to the community's QR Sekai tab. Anyone may
// use them, signed out and on Free included: nothing is generated.

export function CommunityShelf({
  busy,
  current,
  onPick,
}: {
  /** The item being put on the stage (its check is running) */
  busy: string | null;
  /** The item on the stage, to mark its card */
  current: string | null;
  onPick: (entry: CommunitySceneEntry) => void;
}) {
  const t = useTranslations("qrScenes.community");
  const titleId = useId();
  const [items, setItems] = useState<CommunitySceneEntry[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    loadCommunityShelf().then((loaded) => {
      if (!cancelled) setItems(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section
      aria-labelledby={titleId}
      className="border-t px-4 py-4"
      data-community-shelf=""
    >
      <h2
        className="text-muted-foreground mb-2 text-xs font-medium"
        id={titleId}
      >
        {t("title")}
      </h2>
      {items === null ? (
        <div aria-hidden className="grid grid-cols-2 gap-2">
          {[0, 1].map((index) => (
            <span className="bg-muted aspect-square w-full" key={index} />
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="text-muted-foreground text-xs text-pretty">
          {t("empty")}
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-2">
          {items.map((entry) => (
            <li key={entry.slug}>
              <button
                aria-busy={busy === entry.slug || undefined}
                aria-pressed={current === entry.slug}
                className={cn(
                  "qp-look flex w-full flex-col items-stretch text-start",
                  busy === entry.slug && "opacity-60",
                )}
                disabled={busy !== null}
                onClick={() => onPick(entry)}
                type="button"
              >
                <span className="relative block aspect-square w-full">
                  <ScenePicture
                    scene={sceneCardView(entry.payload, {
                      slug: entry.slug,
                      official: false,
                      picture: entry.picture,
                    })}
                  />
                </span>
                {/* A member's own words, never translated */}
                <span className="truncate px-1 pt-1.5 text-xs font-medium">
                  {entry.name}
                </span>
                <span className="text-muted-foreground truncate px-1 text-[11px] leading-snug">
                  {t("by", { by: entry.by })}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Link
        className="text-foreground mt-3 inline-flex items-center gap-1 text-xs font-medium underline-offset-4 hover:underline"
        href="/community/sekai"
      >
        {t("seeAll")}
        <ArrowRight2 aria-hidden className="size-3.5 rtl:-scale-x-100" />
      </Link>
    </section>
  );
}
