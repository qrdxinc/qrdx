"use client";
import { useLocale, useTranslations } from "next-intl";

// The Barcodes list's toolbar (pinned under the top bar, .qd-bar): Filter by
// format, Trash, the format in use as a chip, and live search, like the codes
// and pages lists. Filters live in the URL.

import { Close as X } from "@repo/design-system/components/icons";
import { Button } from "@repo/design-system/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@repo/design-system/components/ui/dropdown-menu";
import { Filter, Trash } from "iconsax-reactjs";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { ListSearch } from "@/app/(app)/dashboard/codes/_components/display-menu";
import { formatNumber } from "@/app/(app)/dashboard/codes/_components/format";
import {
  BARCODE_FORMATS,
  getBarcodeFormat,
  isBarcodeFormatId,
} from "@/lib/barcode/formats";
import { type BarcodesFilters, barcodesHref } from "../_lib/filters";

export function BarcodesToolbar({
  basePath,
  filters,
  trashCount,
}: {
  basePath: string;
  filters: BarcodesFilters;
  trashCount: number;
}) {
  const locale = useLocale();
  const t = useTranslations("app.dashboard.barcodes.barcodesToolbar");
  const router = useRouter();
  const [, startTransition] = useTransition();
  const go = (patch: Partial<BarcodesFilters>, replace = false) =>
    startTransition(() => {
      const href = barcodesHref(basePath, filters, patch);
      if (replace) router.replace(href, { scroll: false });
      else router.push(href, { scroll: false });
    });
  const inTrash = filters.status === "trash";

  return (
    <div className="qd-bar">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button className="qd-tb" variant="outline">
            <Filter aria-hidden />
            {t("filter")}
            {filters.format && <span className="qd-tb-n">1</span>}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56">
          <DropdownMenuLabel className="text-muted-foreground text-xs font-normal">
            {t("barcodeType")}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuRadioGroup
            onValueChange={(value) =>
              go({ format: isBarcodeFormatId(value) ? value : null })
            }
            value={filters.format ?? "any"}
          >
            <DropdownMenuRadioItem value="any">
              {t("everyType")}
            </DropdownMenuRadioItem>
            {BARCODE_FORMATS.map((format) => (
              <DropdownMenuRadioItem key={format.id} value={format.id}>
                {format.label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <Button
        aria-pressed={inTrash}
        className="qd-tb"
        onClick={() => go({ status: inTrash ? "active" : "trash" })}
        variant="outline"
      >
        <Trash aria-hidden />
        {t("trash")}
        {trashCount > 0 && (
          <span className="qd-tb-n">{formatNumber(trashCount, locale)}</span>
        )}
      </Button>
      {filters.format && (
        <button
          className="qd-chip"
          onClick={() => go({ format: null })}
          type="button"
        >
          {getBarcodeFormat(filters.format).label}
          <X aria-hidden />
          <span className="sr-only">{t("removeFilter")}</span>
        </button>
      )}
      <ListSearch
        className="qd-end w-full sm:w-72"
        label={t("searchBarcodes")}
        onSearch={(q) => go({ q }, true)}
        placeholder={t("searchTitlesAndValues")}
        value={filters.q}
      />
    </div>
  );
}
