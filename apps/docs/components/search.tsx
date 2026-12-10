"use client";

import type { Item, Node } from "fumadocs-core/page-tree";
import { useDocsSearch } from "fumadocs-core/search/client";
import {
  SearchDialog,
  SearchDialogClose,
  SearchDialogContent,
  SearchDialogHeader,
  SearchDialogIcon,
  SearchDialogInput,
  SearchDialogList,
  SearchDialogOverlay,
  type SearchItemType,
  type SharedProps,
} from "fumadocs-ui/components/dialog/search";
import { useTreeContext } from "fumadocs-ui/contexts/tree";
import { ArrowRight } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef } from "react";
import { DocsChatSearchEntry } from "@/components/chat/slot";
import { useZoneRouter as useRouter } from "@/components/zone-router";
import { track } from "@/lib/analytics";

/** docs_search once a query settles: its length and result count, never the text. */
function useTrackDocsSearch(search: string, loading: boolean, results: number) {
  const last = useRef("");
  useEffect(() => {
    const query = search.trim();
    if (query.length < 2 || loading || query === last.current) return;
    const timer = setTimeout(() => {
      last.current = query;
      track("docs_search", {
        query_length: query.length,
        result_count: results,
      });
    }, 1500);
    return () => clearTimeout(timer);
  }, [search, loading, results]);
}

export default function CustomSearchDialog(props: SharedProps) {
  const t = useTranslations("docs.client.search");
  const { search, setSearch, query } = useDocsSearch({ type: "fetch" });
  const { full } = useTreeContext();
  const router = useRouter();
  useTrackDocsSearch(
    search,
    query.isLoading,
    Array.isArray(query.data) ? query.data.length : 0,
  );
  const searchMap = useMemo(() => {
    const map = new Map<string, Item>();

    function onNode(node: Node) {
      if (node.type === "page" && typeof node.name === "string") {
        map.set(node.name.toLowerCase(), node);
      } else if (node.type === "folder") {
        if (node.index) onNode(node.index);
        for (const item of node.children) onNode(item);
      }
    }

    for (const item of full.children) onNode(item);
    return map;
  }, [full]);
  const pageTreeAction = useMemo<SearchItemType | undefined>(() => {
    if (search.length === 0) return;

    const normalized = search.toLowerCase();
    for (const [k, page] of searchMap) {
      if (!k.startsWith(normalized)) continue;

      return {
        id: "quick-action",
        type: "action",
        node: (
          <div className="inline-flex items-center gap-2 text-fd-muted-foreground">
            <ArrowRight className="size-4 shrink-0" />
            <p>
              {t.rich("jumpTo", {
                name: String(page.name),
                page: (chunks) => (
                  <span className="font-medium text-fd-foreground">
                    {chunks}
                  </span>
                ),
              })}
            </p>
          </div>
        ),
        onSelect: () => router.push(page.url),
      };
    }
  }, [router, search, searchMap, t]);

  return (
    <SearchDialog
      search={search}
      onSearchChange={setSearch}
      isLoading={query.isLoading}
      {...props}
    >
      {/* The clean look: a square hairline dialog on a quiet ink wash (styles/clean-docs.css .dx-sd). */}
      <SearchDialogOverlay className="dx-sd-overlay" />
      <SearchDialogContent className="dx-sd">
        <SearchDialogHeader className="dx-sd-head">
          <SearchDialogIcon className="dx-sd-icon" />
          <SearchDialogInput className="dx-sd-input" />
          <SearchDialogClose className="dx-sd-close" />
        </SearchDialogHeader>
        {/* The Ask AI lane's entry point (components/chat/slot.tsx). */}
        <DocsChatSearchEntry
          close={() => props.onOpenChange(false)}
          query={search.trim()}
        />
        <SearchDialogList
          items={
            query.data !== "empty" || pageTreeAction
              ? [
                  ...(pageTreeAction ? [pageTreeAction] : []),
                  ...(Array.isArray(query.data) ? query.data : []),
                ]
              : null
          }
        />
      </SearchDialogContent>
    </SearchDialog>
  );
}
