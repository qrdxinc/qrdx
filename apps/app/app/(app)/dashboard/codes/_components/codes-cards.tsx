"use client";
import { useLocale, useTranslations } from "next-intl";

// The codes list as rows in one container, divided by hairlines: what it
// opens first (icon, title, short link, destination), then tags, date, scans
// and the code's menu.

import { Star } from "@repo/design-system/components/icons";
import { Checkbox } from "@repo/design-system/components/ui/checkbox";
import { cn } from "@repo/design-system/lib/utils";
import { ArrowRight, Chart, Element2 } from "iconsax-reactjs";
import Link from "next/link";
import { useState } from "react";
import { setQrCodesFavorite } from "@/actions/bulk-codes";
import {
  LIST_ROW_FOCUS,
  type ListSelectionApi,
} from "@/app/(app)/dashboard/_components/list-selection";
import type { CodeProperty } from "@/app/(app)/dashboard/codes/_lib/display";
import type { TagRow } from "@/app/(app)/dashboard/codes/_lib/organize";
import type { FolderRow } from "@/app/(app)/dashboard/codes/_lib/organize-shared";
import type { QrCodeListItem } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { CopyButton } from "@/components/copy-button";
import { useCan, useWorkspaceHref } from "@/components/workspace-provider";
import { CodeActionsMenu } from "./code-actions-menu";
import { CodeQr } from "./code-qr";
import { displayUrl, formatDate, formatNumber } from "./format";
import { needsStatusBadge } from "./row-state";
import { Sparkline } from "./sparkline";
import { StatusBadge } from "./status-badge";
import { TagChip } from "./tag-chip";
import { useOrganizeAction } from "./use-organize-action";

export function FavoriteButton({ code }: { code: QrCodeListItem }) {
  const t = useTranslations("app.dashboard.codes.codesCards");
  const { run, isPending } = useOrganizeAction();
  // Read-only roles see the star, not a toggle (lib/permissions.ts).
  const canWrite = useCan("content.write");
  const label = code.isFavorite ? "Remove from favorites" : "Add to favorites";
  if (!canWrite) {
    return code.isFavorite ? (
      <span className="p-0.5" title={t("favorite")}>
        <Star className="text-primary size-4" variant="Bold" />
        <span className="sr-only">{t("favorite")}</span>
      </span>
    ) : null;
  }
  return (
    <button
      aria-label={label}
      aria-pressed={code.isFavorite}
      className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded-sm p-0.5 outline-none focus-visible:ring-2 disabled:opacity-50"
      disabled={isPending}
      onClick={() =>
        run(() =>
          setQrCodesFavorite({ ids: [code.id], favorite: !code.isFavorite }),
        )
      }
      title={label}
      type="button"
    >
      <Star
        className={cn("size-4", code.isFavorite && "text-primary")}
        variant={code.isFavorite ? "Bold" : "Linear"}
      />
    </button>
  );
}

/** A host the browser can ask for its icon (not localhost or an address). */
function iconHost(url: string): string | null {
  try {
    const { hostname } = new URL(url);
    if (!hostname.includes(".") || /^[\d.]+$/.test(hostname)) return null;
    return hostname;
  } catch {
    return null;
  }
}

/**
 * What the code opens, at a glance: a hosted page's mark, else the
 * destination site's own icon (asked of that site, with no referrer and no
 * third-party icon service), else the site's first letter.
 */
export function DestinationIcon({
  code,
  className,
}: {
  code: Pick<QrCodeListItem, "kind" | "destinationUrl">;
  className?: string;
}) {
  const t = useTranslations("app.dashboard.codes.codesCards");
  const host = code.kind === "page" ? null : iconHost(code.destinationUrl);
  const [failed, setFailed] = useState(false);
  const tile = cn(
    "bg-background text-muted-foreground grid size-8 shrink-0 place-items-center overflow-hidden border text-xs font-medium uppercase",
    className,
  );
  if (code.kind === "page") {
    return (
      <span className={tile} title={t("hostedPage")}>
        <Element2 aria-hidden className="size-4" />
      </span>
    );
  }
  if (!host || failed) {
    return (
      <span aria-hidden className={tile}>
        {(host ?? displayUrl(code.destinationUrl)).replace(/^www\./, "")[0]}
      </span>
    );
  }
  return (
    <span aria-hidden className={cn(tile, "bg-white dark:bg-white")}>
      <img
        alt=""
        className="size-4"
        decoding="async"
        height={16}
        loading="lazy"
        onError={() => setFailed(true)}
        referrerPolicy="no-referrer"
        src={`https://${host}/favicon.ico`}
        width={16}
      />
    </span>
  );
}

/** "12 scans" with the last 7 days' trend, labelled; links to analytics. */
export function ScansPill({
  code,
  values,
  href,
}: {
  code: Pick<QrCodeListItem, "scanCount">;
  /** Daily scans, last 7 days */
  values: number[];
  href: string;
}) {
  const locale = useLocale();
  const t = useTranslations("app.dashboard.codes.codesCards");
  const recent = values.reduce((sum, value) => sum + value, 0);
  const label = t("scanCount", { count: code.scanCount });
  return (
    <Link
      aria-label={t("labelRecentInTheLast", {
        label,
        recent: formatNumber(recent, locale),
      })}
      className="hover:bg-(--qa-hov) focus-visible:ring-ring/50 inline-flex h-7 shrink-0 items-center gap-1.5 border border-(--hc-line2) px-2.5 text-xs font-medium tabular-nums outline-none transition-colors focus-visible:ring-[3px]"
      href={href}
      title={t("scansWithTheLast7")}
    >
      <Chart aria-hidden className="text-muted-foreground size-3.5" />
      <span className="max-sm:hidden">{label}</span>
      <span aria-hidden className="sm:hidden">
        {formatNumber(code.scanCount, locale)}
      </span>
      {recent > 0 && (
        // Phones show the count alone, so the short link keeps its room.
        <span className="text-muted-foreground inline-flex items-center gap-1 border-s ps-1.5 max-sm:hidden">
          <Sparkline height={14} values={values} width={32} />
          {t("sevenDaysShort")}
        </span>
      )}
    </Link>
  );
}

export function CodesCards({
  codes,
  sparklines,
  selection,
  folders,
  tags,
  properties,
  keyboardShortcuts = false,
}: {
  codes: QrCodeListItem[];
  sparklines: Record<string, number[]>;
  /** Checkboxes, ranges and the list's keys (list-selection.tsx) */
  selection: ListSelectionApi;
  folders?: FolderRow[];
  tags?: TagRow[];
  properties: CodeProperty[];
  keyboardShortcuts?: boolean;
}) {
  const locale = useLocale();
  const t = useTranslations("app.dashboard.codes.codesCards");
  const inWorkspace = useWorkspaceHref();
  const shows = (property: CodeProperty) => properties.includes(property);

  return (
    <ul
      aria-label={t("codes")}
      // styles/clean-app.css .qa-codes: ruled rows in one hairline box.
      className="qa-codes divide-y overflow-hidden border"
    >
      {codes.map((code) => {
        const href = inWorkspace(`/codes/${encodeURIComponent(code.id)}`);
        const inTrash = Boolean(code.deletedAt);
        const isSelected = selection.isSelected(code.id);
        const title = code.title || displayUrl(code.destinationUrl);
        // Frozen, paused or ended codes say so (row-state.ts): beside the
        // title, except on phones, where the title keeps its line and the
        // badges go under it with the short link.
        const badges = needsStatusBadge(code) && (
          <StatusBadge
            ended={code.ended}
            frozen={code.frozen}
            held={code.heldForReview}
            paused={Boolean(code.pausedAt)}
            status={code.status}
          />
        );
        const detailsLine = shows("shortLink") || shows("destination");
        // Scans sit at the row's right, except on phones, where they go
        // under the title with the short link so the title keeps its line
        // whatever the count's width.
        const scans = shows("scans") && (
          <ScansPill
            code={code}
            href={`${href}?tab=analytics`}
            values={sparklines[code.id] ?? []}
          />
        );
        return (
          <li
            className={cn(
              "relative flex items-center gap-3 px-3 py-3 transition-colors sm:px-4",
              LIST_ROW_FOCUS,
              isSelected ? "bg-(--qa-sel)" : "hover:bg-(--qa-hov)",
            )}
            key={code.id}
            {...selection.rowProps(code.id)}
          >
            <Checkbox
              aria-label={t("selectTitle", { title })}
              className="max-sm:hidden"
              {...selection.checkboxProps(code.id)}
            />
            {/* The code in its saved design, so a list of codes looks like one. */}
            <CodeQr
              className="bg-background size-12 shrink-0 border p-1"
              style={code.style}
              value={code.shortLink}
            />
            {/* Phones keep the room for the short link; the code beside it already says which row this is. */}
            <DestinationIcon className="max-sm:hidden" code={code} />

            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-center gap-1.5">
                {inTrash ? (
                  <span className="truncate text-sm font-medium">{title}</span>
                ) : (
                  <Link
                    className="truncate text-sm font-medium hover:underline"
                    href={href}
                  >
                    {title}
                  </Link>
                )}
                {!inTrash && <FavoriteButton code={code} />}
                {badges && (
                  <span className="hidden shrink-0 items-center gap-1.5 sm:flex">
                    {badges}
                  </span>
                )}
              </div>
              {(detailsLine || badges || scans) && (
                <div
                  className={cn(
                    "text-muted-foreground mt-0.5 flex min-w-0 items-center gap-1.5 text-xs max-sm:flex-wrap",
                    // Only the phone's scans and badges: nothing on wider screens.
                    !detailsLine && "sm:hidden",
                  )}
                >
                  {shows("shortLink") && (
                    <span className="flex min-w-0 shrink items-center gap-0.5">
                      <span className="text-foreground/80 truncate font-mono">
                        {displayUrl(code.shortLink)}
                      </span>
                      <CopyButton
                        className="size-6"
                        successMessage={{ title: t("shortLinkCopied") }}
                        textToCopy={code.shortLink}
                      />
                      {/* On the short link's line, which truncates to make
                          room, rather than a line of its own. */}
                      {scans && (
                        <span className="inline-flex ps-1 sm:hidden">
                          {scans}
                        </span>
                      )}
                    </span>
                  )}
                  {shows("destination") && (
                    <span className="flex min-w-0 flex-1 items-center gap-1 max-sm:hidden">
                      <ArrowRight
                        aria-label={t("opens")}
                        className="size-3 shrink-0 rtl:-scale-x-100"
                      />
                      <span className="truncate">
                        {code.kind === "page"
                          ? t("hostedPage")
                          : displayUrl(code.destinationUrl)}
                      </span>
                    </span>
                  )}
                  {scans && !shows("shortLink") && (
                    <span className="contents sm:hidden">{scans}</span>
                  )}
                  {badges && (
                    <span className="flex shrink-0 items-center gap-1.5 sm:hidden">
                      {badges}
                    </span>
                  )}
                </div>
              )}
            </div>

            {shows("tags") && code.tags.length > 0 && (
              <div className="hidden max-w-56 shrink-0 flex-wrap justify-end gap-1 lg:flex">
                {code.tags.slice(0, 2).map((tag) => (
                  <TagChip color={tag.color} key={tag.id} name={tag.name} />
                ))}
                {code.tags.length > 2 && (
                  <span className="text-muted-foreground text-xs">
                    +{code.tags.length - 2}
                  </span>
                )}
              </div>
            )}
            {shows("created") && (
              <span
                className="text-muted-foreground hidden shrink-0 text-xs whitespace-nowrap md:inline"
                title={inTrash ? t("movedToTrash") : t("created")}
              >
                {formatDate(inTrash ? code.deletedAt : code.createdAt, locale)}
              </span>
            )}
            {scans && <span className="hidden sm:contents">{scans}</span>}
            <CodeActionsMenu
              code={code}
              folders={folders}
              bulkKeys={selection.count > 0}
              keysActive={selection.activeRow === code.id}
              keysEnabled={keyboardShortcuts}
              tags={tags}
            />
          </li>
        );
      })}
    </ul>
  );
}
