"use client";
import { useLocale, useTranslations } from "next-intl";

// The Barcodes page's head (the app's .qa-head): the folder switcher as its
// title (the codes' folders) with the count beside it, the usage line under
// it, and New barcode (the modal) at the end.

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@repo/design-system/components/ui/dropdown-menu";
import { ArrowDown2, Category, Folder2, FolderMinus } from "iconsax-reactjs";
import Link from "next/link";
import type { ReactNode } from "react";
import { formatNumber } from "@/app/(app)/dashboard/codes/_components/format";
import {
  type BarcodesFilters,
  barcodesHref,
  type FolderOption,
} from "../_lib/filters";
import { NewBarcodeButton } from "./new-barcode-button";

export function BarcodesHeader({
  basePath,
  description,
  filters,
  folders,
  total,
}: {
  basePath: string;
  /** The line under the title (how many are saved, on which plan) */
  description: ReactNode;
  filters: BarcodesFilters;
  folders: FolderOption[];
  /** Barcodes matching the filters */
  total: number;
}) {
  const locale = useLocale();
  const t = useTranslations("app.dashboard.barcodes.barcodesHeader");
  const current = folders.find((row) => row.id === filters.folder) ?? null;
  const title = current
    ? current.name
    : filters.folder === "none"
      ? t("notInAFolder")
      : filters.status === "trash"
        ? t("trash")
        : t("allBarcodes");
  const to = (folder: string | null) =>
    barcodesHref(basePath, filters, { folder });

  return (
    <div className="qa-head">
      <div className="min-w-0">
        <div className="qd-title">
          <h1>
            <span className="sr-only">{t("barcodes")} </span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="qd-switch" type="button">
                  {current ? (
                    <Folder2 aria-hidden className="size-5 shrink-0" />
                  ) : (
                    <Category aria-hidden className="size-5 shrink-0" />
                  )}
                  <span className="qd-switch-t">{title}</span>
                  <ArrowDown2 aria-hidden className="qd-switch-m" />
                  <span className="sr-only">{t("changeFolder")}</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                className="max-h-[min(28rem,70vh)] w-64 overflow-y-auto"
              >
                <DropdownMenuItem asChild>
                  <Link href={to(null)}>
                    <Category aria-hidden />
                    {t("allBarcodes")}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href={to("none")}>
                    <FolderMinus aria-hidden />
                    {t("notInAFolder")}
                  </Link>
                </DropdownMenuItem>
                {folders.length > 0 && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel className="text-muted-foreground text-xs font-normal">
                      {t("foldersSharedWithCodes")}
                    </DropdownMenuLabel>
                    {folders.map((folder) => (
                      <DropdownMenuItem asChild key={folder.id}>
                        <Link
                          href={to(folder.id)}
                          style={{
                            paddingInlineStart: `${0.5 + folder.depth * 0.75}rem`,
                          }}
                        >
                          <Folder2 aria-hidden />
                          <span className="truncate">{folder.name}</span>
                        </Link>
                      </DropdownMenuItem>
                    ))}
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </h1>
          <span className="qd-count max-sm:hidden">
            {formatNumber(total, locale)}{" "}
            {total === 1 ? t("barcode") : t("barcodes2")}
          </span>
        </div>
        <p className="qd-desc">{description}</p>
      </div>
      <div className="qa-acts">
        <NewBarcodeButton short />
      </div>
    </div>
  );
}
