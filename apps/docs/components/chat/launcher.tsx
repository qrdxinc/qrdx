"use client";

import { Bot } from "@repo/design-system/components/icons";
import { cn } from "@repo/design-system/lib/utils";
import { useSearchContext } from "fumadocs-ui/contexts/search";
import type {
  FullSearchTriggerProps,
  SearchTriggerProps,
} from "fumadocs-ui/layouts/shared/slots/search-trigger";
import { SearchNormal1 } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { type ComponentProps, useEffect, useState } from "react";
import { useDocsChat } from "./provider";

// The search and Ask AI entry points, where fumadocs puts its search (the
// layout's searchTrigger slot, components/chat/layout.tsx): in the header a
// square search box with its ⌘K hint and a secondary ASK AI button beside
// it (Dashboard stays the only filled button), and in the phone header a
// search icon and Ask AI's icon. The search parts are fumadocs' own
// triggers redrawn in the clean look (iconsax, no pills); they open the
// same dialog through the same search context.

/** "⌘I" on Mac, "Ctrl I" elsewhere, decided in the browser. */
function useShortcutLabel(): string {
  const [label, setLabel] = useState("⌘I");
  useEffect(() => {
    const mac = /Mac|iPhone|iPad/.test(navigator.platform);
    setLabel(mac ? "⌘I" : "Ctrl I");
  }, []);
  return label;
}

/** The header button, next to the search box. */
export function AskAiHeaderButton({
  className,
  ...props
}: ComponentProps<"button">) {
  const { enabled, open, setOpen } = useDocsChat();
  const t = useTranslations("docs.chat");
  const shortcut = useShortcutLabel();
  if (!enabled) return null;
  return (
    <button
      aria-expanded={open}
      aria-label={t("openLabel")}
      data-ask-ai=""
      title={`${t("open")} (${shortcut})`}
      type="button"
      {...props}
      className={cn("hc-b sec sm dx-ask", className)}
      data-state={open ? "open" : "closed"}
      onClick={() => setOpen(!open)}
    >
      <Bot aria-hidden className="hc-ix" size={15} />
      {t("open")}
    </button>
  );
}

/** The phone header icon, beside the search icon. */
export function AskAiIconTrigger({
  className,
  ...props
}: ComponentProps<"button">) {
  const { enabled, open, setOpen } = useDocsChat();
  const t = useTranslations("docs.chat");
  if (!enabled) return null;
  return (
    <button
      aria-expanded={open}
      aria-label={t("openLabel")}
      data-ask-ai=""
      type="button"
      {...props}
      className={cn("dx-iconb", className)}
      data-state={open ? "open" : "closed"}
      onClick={() => setOpen(!open)}
    >
      <Bot aria-hidden size={18} />
    </button>
  );
}

/** The header's search box: fumadocs' FullSearchTrigger in the clean look. */
function SearchBox({
  hideIfDisabled,
  className,
  ...props
}: FullSearchTriggerProps) {
  const { enabled, hotKey, setOpenSearch } = useSearchContext();
  const t = useTranslations("docs.shell.notFound");
  if (hideIfDisabled && !enabled) return null;
  return (
    <button
      data-search-full=""
      type="button"
      {...props}
      className={cn("dx-search", className)}
      onClick={() => setOpenSearch(true)}
    >
      <SearchNormal1 aria-hidden className="hc-ix" />
      <span className="dx-search-text">{t("search")}</span>
      <span className="dx-kbds">
        {hotKey.map((key, i) => (
          <kbd key={i}>{key.display}</kbd>
        ))}
      </span>
    </button>
  );
}

/** The phone header's search icon: fumadocs' SearchTrigger in the clean look. */
function SearchIcon({
  hideIfDisabled,
  className,
  // fumadocs' button look, which the clean icon button replaces.
  size: _size,
  color: _color,
  variant: _variant,
  ...props
}: SearchTriggerProps) {
  const { enabled, setOpenSearch } = useSearchContext();
  const t = useTranslations("docs.shell.notFound");
  if (hideIfDisabled && !enabled) return null;
  return (
    <button
      aria-label={t("search")}
      data-search=""
      type="button"
      {...props}
      className={cn("dx-iconb", className)}
      onClick={() => setOpenSearch(true)}
    >
      <SearchNormal1 aria-hidden />
    </button>
  );
}

/**
 * The header's search box with the Ask AI button beside it. The header
 * hands the box its width classes; they go on the pair.
 */
export function SearchAndAskFull({
  className,
  ...props
}: FullSearchTriggerProps) {
  return (
    <div className={cn("dx-searchrow", className)}>
      <SearchBox {...props} />
      <AskAiHeaderButton />
    </div>
  );
}

/** The phone header's search icon with the Ask AI icon beside it. */
export function SearchAndAskSmall({ className, ...props }: SearchTriggerProps) {
  return (
    <>
      <SearchIcon {...props} className={className} />
      <AskAiIconTrigger className={className} />
    </>
  );
}
