"use client";

import { Button } from "@repo/design-system/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@repo/design-system/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@repo/design-system/components/ui/popover";
import { Add as Plus } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { BLOCK_CATEGORIES, listBlocks } from "@/lib/landing/blocks";
import { PAGE_SETTINGS_TYPE } from "../page-settings-block";
import { useBlockCopy } from "./block-copy";

/** Searchable, categorized list of every registered block type. */
export function AddBlockMenu({
  onAdd,
  disabled,
}: {
  onAdd: (type: string) => void;
  disabled?: boolean;
}) {
  const t = useTranslations("app.dashboard.pages.addBlockMenu");
  const copy = useBlockCopy();
  const [open, setOpen] = useState(false);
  const blocks = listBlocks().filter(
    (block) => block.type !== PAGE_SETTINGS_TYPE,
  );

  return (
    <Popover onOpenChange={setOpen} open={open}>
      <PopoverTrigger asChild>
        <Button className="w-full" disabled={disabled} variant="outline">
          <Plus />
          {t("addBlock")}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-0">
        <Command>
          <CommandInput placeholder={t("searchBlocks")} />
          <CommandList className="max-h-96">
            <CommandEmpty>{t("noBlocksFound")}</CommandEmpty>
            {BLOCK_CATEGORIES.map((category) => {
              const items = blocks.filter(
                (block) => block.category === category.id,
              );
              if (items.length === 0) return null;
              return (
                <CommandGroup
                  heading={copy.category(category)}
                  key={category.id}
                >
                  {items.map((block) => {
                    const Icon = block.icon;
                    return (
                      <CommandItem
                        key={block.type}
                        keywords={[
                          copy.description(block) ?? "",
                          copy.category(category),
                          // English too, so either finds it.
                          block.label,
                          block.description ?? "",
                        ]}
                        onSelect={() => {
                          onAdd(block.type);
                          setOpen(false);
                        }}
                        value={copy.label(block)}
                      >
                        <Icon className="size-4" />
                        <span className="min-w-0">
                          <span className="block text-sm">
                            {copy.label(block)}
                          </span>
                          {block.description && (
                            <span className="text-muted-foreground block truncate text-xs">
                              {copy.description(block)}
                            </span>
                          )}
                        </span>
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              );
            })}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
