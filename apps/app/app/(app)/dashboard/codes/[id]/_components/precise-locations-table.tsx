"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { ArrowDown, ArrowUp, ExportSquare } from "iconsax-reactjs";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import {
  formatDate,
  formatNumber,
} from "@/app/(app)/dashboard/codes/_components/format";
import { formatDistance, formatLatLng, osmUrl } from "@/lib/scan-location/geo";

export interface PreciseLocationRow {
  latitude: number;
  longitude: number;
  count: number;
  accuracyM: number | null;
  /** ISO */
  lastScannedAt: string;
}

type SortKey = "count" | "accuracy" | "last";

// Labels: preciseLocationsTable.columns.<key> in messages/en.json.
const COLUMNS: { key: SortKey; className: string }[] = [
  { key: "count", className: "text-end" },
  { key: "accuracy", className: "hidden text-end sm:table-cell" },
  { key: "last", className: "text-end" },
];

const PAGE = 10;

function compare(a: PreciseLocationRow, b: PreciseLocationRow, key: SortKey) {
  switch (key) {
    case "count":
      return a.count - b.count;
    case "accuracy":
      // Unknown accuracy sorts as the least precise.
      return (
        (a.accuracyM ?? Number.POSITIVE_INFINITY) -
        (b.accuracyM ?? Number.POSITIVE_INFINITY)
      );
    case "last":
      return Date.parse(a.lastScannedAt) - Date.parse(b.lastScannedAt);
  }
}

/** Shared scan points, sortable by scans, accuracy or the latest scan. */
export function PreciseLocationsTable({
  rows,
}: {
  rows: PreciseLocationRow[];
}) {
  const locale = useLocale();
  const t = useTranslations("app.dashboard.codes.preciseLocationsTable");
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({
    key: "count",
    desc: true,
  });
  const [all, setAll] = useState(false);

  const sorted = [...rows].sort((a, b) => {
    const order = compare(a, b, sort.key);
    return (sort.desc ? -order : order) || b.count - a.count;
  });
  const visible = all ? sorted : sorted.slice(0, PAGE);

  const toggle = (key: SortKey) =>
    setSort((current) =>
      current.key === key
        ? { key, desc: !current.desc }
        : // Most precise first, otherwise biggest or newest first.
          { key, desc: key !== "accuracy" },
    );

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">
            {t("preciseScanLocationsRoundedTo")}
          </caption>
          <thead>
            <tr className="text-muted-foreground border-b text-xs">
              <th className="py-2 pe-3 text-start font-medium" scope="col">
                {t("location")}
              </th>
              {COLUMNS.map((column) => {
                const active = sort.key === column.key;
                const Arrow = active && !sort.desc ? ArrowUp : ArrowDown;
                return (
                  <th
                    aria-sort={
                      active ? (sort.desc ? "descending" : "ascending") : "none"
                    }
                    className={cn("py-2 ps-3 font-medium", column.className)}
                    key={column.key}
                    scope="col"
                  >
                    <button
                      className={cn(
                        "hover:text-foreground inline-flex items-center gap-1",
                        active && "text-foreground",
                      )}
                      onClick={() => toggle(column.key)}
                      type="button"
                    >
                      {t(`columns.${column.key}`)}
                      <Arrow
                        aria-hidden="true"
                        className={cn("size-3", !active && "opacity-0")}
                      />
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr
                className="border-b last:border-0"
                key={`${row.latitude},${row.longitude}`}
              >
                <td className="py-2 pe-3">
                  <a
                    className="hover:text-foreground inline-flex items-center gap-1.5 font-mono text-xs tabular-nums"
                    href={osmUrl(row)}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    {formatLatLng(row, 3)}
                    <ExportSquare
                      aria-label={t("openInOpenstreetmap")}
                      className="text-muted-foreground size-3"
                    />
                  </a>
                </td>
                <td className="py-2 ps-3 text-end tabular-nums">
                  {formatNumber(row.count, locale)}
                </td>
                <td className="text-muted-foreground hidden py-2 ps-3 text-end tabular-nums sm:table-cell">
                  {row.accuracyM === null
                    ? "—"
                    : `±${formatDistance(row.accuracyM)}`}
                </td>
                <td className="text-muted-foreground py-2 ps-3 text-end tabular-nums">
                  {formatDate(row.lastScannedAt, locale)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > PAGE && (
        <Button
          onClick={() => setAll((value) => !value)}
          size="sm"
          type="button"
          variant="ghost"
        >
          {all
            ? t("showFewer")
            : t("showAllLength", { length: formatNumber(rows.length, locale) })}
        </Button>
      )}
    </div>
  );
}
