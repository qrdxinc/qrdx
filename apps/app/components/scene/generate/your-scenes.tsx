"use client";

import { toast } from "@repo/design-system";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@repo/design-system/components/ui/alert-dialog";
import { Button } from "@repo/design-system/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@repo/design-system/components/ui/dropdown-menu";
import { More, People, Trash } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import type { SceneListItem } from "@/lib/scenes/types";

// "Your scenes" (generate spec, section 1): the active workspace's generated
// scenes under Generate, newest first, each a card with its name and its
// first palette as three colours (no pictures are made or stored). A card
// shows its scene; its menu publishes it to the community (the scene goes on
// the stage first, components/scene/community) or deletes it, after asking.

export function YourScenes({
  canDelete,
  currentId,
  hasMore,
  items,
  onDeleted,
  onLoadMore,
  onPick,
  onPublish,
  remove,
}: {
  /** The role may delete (owners, admins and members) */
  canDelete: boolean;
  currentId: string | null;
  hasMore: boolean;
  items: SceneListItem[];
  onDeleted: (id: string) => void;
  onLoadMore: () => void;
  onPick: (id: string) => void;
  /** "Publish to community" (the same roles as delete) */
  onPublish?: (id: string) => void;
  remove: (id: string) => Promise<boolean>;
}) {
  const t = useTranslations("qrScenes.generate.yours");
  const titleId = useId();
  const [confirm, setConfirm] = useState<SceneListItem | null>(null);
  if (items.length === 0) return null;
  return (
    <section
      aria-labelledby={titleId}
      className="border-b px-4 py-4"
      data-your-scenes=""
    >
      <h2
        className="text-muted-foreground mb-2 text-xs font-medium"
        id={titleId}
      >
        {t("title")}
      </h2>
      <ul className="grid grid-cols-2 gap-2">
        {items.map((item) => (
          <li className="relative" key={item.id}>
            <button
              aria-pressed={currentId === item.id}
              className="qp-look flex w-full flex-col items-stretch text-start"
              onClick={() => onPick(item.id)}
              type="button"
            >
              <span aria-hidden className="flex h-7 w-full">
                {item.swatch.map((colour, index) => (
                  <i
                    className="flex-1"
                    key={index}
                    style={{ background: colour }}
                  />
                ))}
              </span>
              <span className="truncate px-1 pt-1.5 pe-7 text-xs font-medium">
                {item.name}
              </span>
            </button>
            {canDelete && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    aria-label={t("options", { name: item.name })}
                    className="absolute end-0.5 bottom-0.5 size-7"
                    size="icon"
                    type="button"
                    variant="ghost"
                  >
                    <More className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {onPublish && (
                    <DropdownMenuItem onSelect={() => onPublish(item.id)}>
                      <People className="size-4" />
                      {t("publish")}
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem
                    onSelect={() => setConfirm(item)}
                    variant="destructive"
                  >
                    <Trash className="size-4" />
                    {t("delete")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </li>
        ))}
      </ul>
      {hasMore && (
        <Button
          className="mt-2 w-full"
          onClick={onLoadMore}
          size="sm"
          type="button"
          variant="ghost"
        >
          {t("more")}
        </Button>
      )}
      <AlertDialog
        onOpenChange={(open) => {
          if (!open) setConfirm(null);
        }}
        open={confirm !== null}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("deleteConfirm")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("keep")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                const item = confirm;
                if (!item) return;
                if (await remove(item.id)) onDeleted(item.id);
                else toast.error(t("deleteFailed"));
              }}
            >
              {t("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
