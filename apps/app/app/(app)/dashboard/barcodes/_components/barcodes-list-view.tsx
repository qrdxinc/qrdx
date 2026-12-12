import { Button } from "@repo/design-system/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@repo/design-system/components/ui/empty";
import { use } from "react";
import { getUserSettings } from "@/actions/user-settings";
import { ListPagination } from "@/app/(app)/dashboard/_components/list-pagination";
import {
  GRID_PAGE_SIZES,
  pageSizeMenu,
} from "@/app/(app)/dashboard/_lib/list-paging";
import { formatNumber } from "@/app/(app)/dashboard/codes/_components/format";
import { listFolders } from "@/app/(app)/dashboard/codes/_lib/organize";
import { requireDashboardScope } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import { BARCODE_FORMATS } from "@/lib/barcode/formats";
import {
  type BarcodeUsage,
  countBarcodeTrash,
  getBarcodeUsage,
  listBarcodes,
} from "@/lib/barcodes/service";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import { loadPage } from "@/lib/paging";
import { can } from "@/lib/permissions";
import { PLAN_NAMES } from "@/lib/pricing";
import { workspaceHref } from "@/lib/workspace-paths";
import { toBarcodeCard } from "../_lib/cards";
import {
  type BarcodeCard,
  type BarcodesFilters,
  barcodesHref,
  type FolderOption,
  folderOptions,
  isUnfiltered,
  parseBarcodesFilters,
} from "../_lib/filters";
import { BarcodesHeader } from "./barcodes-header";
import { BarcodesList } from "./barcodes-list";
import { BarcodesToolbar } from "./barcodes-toolbar";
import { NewBarcodeButton } from "./new-barcode-button";

/**
 * Saved barcodes: static EAN, UPC, Code 128, Data Matrix and other barcodes
 * kept to edit and download again. Filters live in the URL; a card opens
 * the editor at /dashboard/<workspace>/barcodes/<id>, and New barcode the
 * modal. /barcodes and /barcodes/new both render it.
 */
export async function BarcodesListView({
  slug,
  searchParams,
}: {
  slug: string;
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const scope = await requireDashboardScope();
  const basePath = workspaceHref(slug, "/barcodes");
  const filters = parseBarcodesFilters(searchParams);

  const [usage, folderRows, trashCount, settings] = await Promise.all([
    getBarcodeUsage(scope),
    listFolders(scope),
    countBarcodeTrash(scope),
    getUserSettings().catch(() => null),
  ]);
  const folders = folderOptions(folderRows);
  // Ids from old links (a deleted folder) are dropped, not errors.
  const effective = {
    ...filters,
    folder:
      filters.folder === "none" ||
      folders.some((row) => row.id === filters.folder)
        ? filters.folder
        : null,
  };
  const pageSize = effective.size;
  // Past the last page (an old link, barcodes deleted since): the last page.
  const { barcodes, total, page } = await loadPage(
    effective.page,
    (page) =>
      listBarcodes(scope, {
        status: effective.status,
        q: effective.q || undefined,
        format: effective.format ?? undefined,
        folderId: effective.folder ?? undefined,
        limit: pageSize,
        offset: (page - 1) * pageSize,
      }),
    pageSize,
  );
  const folderNames = new Map(folders.map((row) => [row.id, row.name]));
  return (
    <BarcodesListBody
      data={{
        basePath,
        usage,
        filters: effective,
        folders,
        trashCount,
        cards: barcodes.map((view) => toBarcodeCard(scope, view, folderNames)),
        total,
        page,
        canWrite: can(scope.role, "content.write"),
        keyboardShortcuts: settings?.keyboardShortcuts ?? true,
      }}
    />
  );
}

/**
 * What the barcodes list shows, loaded by BarcodesListView; the route's
 * loading.tsx passes a sample of the same shape, so its skeleton is this
 * body drawn as bars.
 */
export interface BarcodesListData {
  basePath: string;
  usage: BarcodeUsage;
  /** The filters in use (folder ids from old links already dropped) */
  filters: BarcodesFilters;
  folders: FolderOption[];
  trashCount: number;
  /** This page's cards */
  cards: BarcodeCard[];
  total: number;
  /** The page shown (the last one when the link asked past it) */
  page: number;
  canWrite: boolean;
  keyboardShortcuts: boolean;
}

/** The list's header, toolbar, grid (or empty state) and pager. */
export function BarcodesListBody({ data }: { data: BarcodesListData }) {
  const locale = use(getAppLocale());
  const t = use(getAppTranslations("app.dashboard.barcodes.page"));
  const tp = use(getAppTranslations("app.dashboard.paging"));
  const { basePath, usage, folders, trashCount, cards, total, page } = data;
  const effective = data.filters;
  const canWrite = data.canWrite;
  const pageSize = effective.size;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const brandNew =
    usage.used === 0 && trashCount === 0 && effective.status === "active";
  const href = (patch: Partial<typeof effective>) =>
    barcodesHref(basePath, { ...effective, page }, patch);

  return (
    <div className="qd-bc">
      <BarcodesHeader
        basePath={basePath}
        description={
          <>
            {usage.limit === null
              ? t("usedSaved", { used: formatNumber(usage.used, locale) })
              : t("usedOfLimitSaved", {
                  used: formatNumber(usage.used, locale),
                  limit: formatNumber(usage.limit, locale),
                })}
            {" · "}
            {t("planBarcodesAreStaticThey", { plan: PLAN_NAMES[usage.plan] })}
          </>
        }
        filters={effective}
        folders={folders}
        total={total}
      />

      {brandNew ? (
        <Empty className="qd-empty">
          <EmptyHeader>
            <EmptyTitle>{t("noBarcodesYet")}</EmptyTitle>
            <EmptyDescription>
              {canWrite
                ? t("saveLengthKindsOfBarcode", {
                    length: BARCODE_FORMATS.length,
                  })
                : t("whenSomeoneInThisWorkspace")}
            </EmptyDescription>
          </EmptyHeader>
          {canWrite && (
            <EmptyContent>
              <div className="flex flex-wrap justify-center gap-2">
                <NewBarcodeButton variant="outline" />
                <Button asChild variant="outline">
                  <Link href="/barcode-generator">
                    {t("openTheFreeGenerator")}
                  </Link>
                </Button>
              </div>
            </EmptyContent>
          )}
        </Empty>
      ) : (
        <>
          <BarcodesToolbar
            basePath={basePath}
            filters={effective}
            trashCount={trashCount}
          />
          {effective.status === "trash" && (
            <p className="qd-trash-note">{t("barcodesInTheTrashDont")}</p>
          )}
          {cards.length === 0 ? (
            <div className="qd-empty text-muted-foreground space-y-2 px-6 py-14 text-center text-sm">
              <p>
                {effective.status === "trash"
                  ? t("theTrashIsEmpty")
                  : effective.q
                    ? t("noBarcodesMatchQ", { q: effective.q })
                    : isUnfiltered(effective)
                      ? t("noBarcodesHereYet")
                      : t("noBarcodesMatchTheseFilters")}
              </p>
              {!isUnfiltered(effective) && (
                <Link className="underline" href={basePath}>
                  {t("showAllBarcodes")}
                </Link>
              )}
            </div>
          ) : (
            <BarcodesList
              basePath={basePath}
              cards={cards}
              folders={folders}
              keyboardShortcuts={data.keyboardShortcuts}
              status={effective.status}
            />
          )}
          <div className="qd-foot">
            <ListPagination
              labels={{
                navigation: tp("navigation"),
                previous: t("previous"),
                next: t("next"),
                pageSize: tp("rowsPerPage"),
              }}
              nextHref={page < pageCount ? href({ page: page + 1 }) : null}
              previousHref={page > 1 ? href({ page: page - 1 }) : null}
              sizes={pageSizeMenu({
                options: GRID_PAGE_SIZES,
                value: pageSize,
                total,
                label: (count) => tp("perPage", { count }),
                href: (size) => href({ size }),
              })}
              summary={t("pagePageOfPagecountTotal", {
                page,
                pageCount,
                total: formatNumber(total, locale),
              })}
            />
          </div>
        </>
      )}
    </div>
  );
}
