"use client";
import { useTranslations } from "next-intl";

// The pages list's toolbar: the same Filter, Display and live search as the
// codes list, so both areas work the same way. Filters live in the URL.

import { Close as X } from "@repo/design-system/components/icons";
import { Button } from "@repo/design-system/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@repo/design-system/components/ui/dropdown-menu";
import { Filter } from "iconsax-reactjs";
import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import {
  DisplayMenu,
  ListSearch,
} from "@/app/(app)/dashboard/codes/_components/display-menu";
import {
  type PagesFilters,
  pagesHref,
} from "@/app/(app)/dashboard/pages/_lib/filters";

export function PagesToolbar({
  filters,
  types,
}: {
  filters: PagesFilters;
  /** The types the workspace's pages use, with their labels */
  types: { type: string; label: string }[];
}) {
  const t = useTranslations("app.dashboard.pages.pagesToolbar");
  const router = useRouter();
  const pathname = usePathname();
  const [, startTransition] = useTransition();
  const go = (patch: Partial<PagesFilters>, replace = false) =>
    startTransition(() => {
      const href = pagesHref(pathname, filters, patch);
      if (replace) router.replace(href, { scroll: false });
      else router.push(href, { scroll: false });
    });
  const typeLabel = types.find((item) => item.type === filters.type)?.label;

  return (
    <div className="qd-bar">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button className="qd-tb" variant="outline">
            <Filter aria-hidden />
            {t("filter")}
            {filters.type && <span className="qd-tb-n">1</span>}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56">
          <DropdownMenuRadioGroup
            onValueChange={(value) =>
              go({ type: value === "any" ? null : value })
            }
            value={filters.type ?? "any"}
          >
            <DropdownMenuRadioItem value="any">
              {t("everyType")}
            </DropdownMenuRadioItem>
            {types.map((item) => (
              <DropdownMenuRadioItem key={item.type} value={item.type}>
                {item.label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <DisplayMenu properties={[]} />
      {filters.type && (
        <button
          className="qd-chip"
          onClick={() => go({ type: null })}
          type="button"
        >
          {typeLabel ?? filters.type}
          <X aria-hidden />
          <span className="sr-only">{t("removeFilter")}</span>
        </button>
      )}
      <ListSearch
        className="qd-end w-full sm:w-72"
        label={t("searchPages")}
        onSearch={(q) => go({ q }, true)}
        placeholder={t("searchPages")}
        value={filters.q}
      />
    </div>
  );
}
