import { HairlineFigure } from "@repo/design-system/components/hairline/hairline";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@repo/design-system/components/ui/empty";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@repo/design-system/components/ui/table";
import { Chart, MessageText, Element2 as PanelsTopLeft } from "iconsax-reactjs";
import Link from "next/link";
import { use } from "react";
import { ListPagination } from "@/app/(app)/dashboard/_components/list-pagination";
import {
  pageSizeMenu,
  TABLE_PAGE_SIZES,
} from "@/app/(app)/dashboard/_lib/list-paging";
import {
  formatDate,
  formatNumber,
} from "@/app/(app)/dashboard/codes/_components/format";
import { ListDisplayProvider } from "@/app/(app)/dashboard/codes/_components/list-display";
import type { ListDisplay } from "@/app/(app)/dashboard/codes/_lib/display";
import {
  NewPageButton,
  PageActions,
  PageUsageMeter,
} from "@/app/(app)/dashboard/pages/_components/page-list-controls";
import {
  PageCheckbox,
  PageCheckboxCell,
  PageRow,
  PagesSelectAll,
  PagesSelection,
} from "@/app/(app)/dashboard/pages/_components/pages-selection";
import { PagesToolbar } from "@/app/(app)/dashboard/pages/_components/pages-toolbar";
import {
  type PagesFilters,
  pagesHref,
} from "@/app/(app)/dashboard/pages/_lib/filters";
import type {
  LandingPageListItem,
  PageUsage,
} from "@/app/(app)/dashboard/pages/_lib/landing-pages";
import { CopyButton } from "@/components/copy-button";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import { getTemplate } from "@/lib/landing/templates";
import { workspaceLink } from "@/lib/workspace-paths";

/**
 * The page type that collects responses (lib/landing/templates/feedback;
 * FORM_PAGE_TYPE in the client-only create-actions.tsx). A server component
 * can't read a constant from a "use client" module, so it's named here.
 */
const FORM_TYPE = "feedback";

/**
 * What the pages list shows, loaded by its page.tsx; the route's
 * loading.tsx passes a sample of the same shape, so its skeleton is this
 * view drawn as bars.
 */
export interface PagesListData {
  /** The workspace in the URL; null on the old unprefixed paths */
  slug: string | null;
  usage: PageUsage;
  /** The types in use, for the Filter menu */
  types: { type: string; label: string }[];
  /** The filters in use (a type no page uses any more already dropped) */
  filters: PagesFilters;
  /** This page of the list */
  pages: LandingPageListItem[];
  total: number;
  /** The page shown (the last one when the link asked past it) */
  page: number;
  display: ListDisplay;
  canWrite: boolean;
  /** May delete any page (owners and admins); others only their own */
  canDeleteAny: boolean;
  userId: string;
  keyboardShortcuts: boolean;
  /** `?new=<type>` (and `&template=<id>`): New page opens on that type */
  newType?: string;
  newVariant?: string;
}

/** The pages list: its head and usage, the toolbar, the rows or table, the pager. */
export function PagesListView({ data }: { data: PagesListData }) {
  const locale = use(getAppLocale());
  const t = use(getAppTranslations("app.dashboard.pages.page"));
  const tp = use(getAppTranslations("app.dashboard.paging"));
  const {
    slug,
    usage,
    types,
    filters,
    pages,
    total,
    page,
    display,
    canWrite,
    canDeleteAny,
    newType,
    newVariant,
  } = data;
  const pageCount = Math.max(1, Math.ceil(total / filters.size));
  const basePath = workspaceLink(slug, "/pages");
  const href = (patch: Partial<PagesFilters>) =>
    pagesHref(basePath, { ...filters, page }, patch);

  const rows = pages.map((page) => {
    const template = getTemplate(page.type);
    const codes = page.codes.filter((code) => !code.inTrash);
    const [code] = codes;
    return {
      page,
      template,
      Icon: template?.icon ?? PanelsTopLeft,
      title:
        page.title || `Untitled ${template?.label.toLowerCase() ?? "page"}`,
      code,
      scans: codes.reduce((sum, item) => sum + item.scanCount, 0),
      href: workspaceLink(slug, `/pages/${encodeURIComponent(page.id)}`),
      isForm: page.type === FORM_TYPE,
      canDelete: canDeleteAny || (canWrite && page.createdBy === data.userId),
    };
  });
  const scansLabel = (scans: number) =>
    `${formatNumber(scans, locale)} ${scans === 1 ? "scan" : "scans"}`;

  return (
    <ListDisplayProvider initial={display} list="pages" refresh>
      <div className="qd-pg">
        <div className="qa-head">
          <div className="qd-title min-w-0">
            <h1>{t("allPages")}</h1>
            <span className="qd-count max-sm:hidden">
              {formatNumber(usage.used, locale)}{" "}
              {usage.used === 1 ? t("page2") : t("pages2")}
            </span>
          </div>
          {canWrite && (
            <div className="qa-acts">
              <NewPageButton
                autoOpenType={newType}
                autoOpenVariant={newVariant}
                usage={usage}
              />
            </div>
          )}
        </div>

        <div className="qd-usage">
          <PageUsageMeter usage={usage} />
        </div>

        {usage.used === 0 ? (
          <Empty className="qd-empty">
            <EmptyHeader>
              <HairlineFigure
                className="mx-auto mb-2 aspect-square w-32"
                figure="PageForm"
              />
              <EmptyTitle>{t("noPagesYet")}</EmptyTitle>
              <EmptyDescription>
                {canWrite
                  ? t("buildAMobilePageFrom")
                  : t("whenSomeoneInThisWorkspace")}
              </EmptyDescription>
            </EmptyHeader>
            {canWrite && (
              <EmptyContent>
                <NewPageButton usage={usage}>
                  {t("createYourFirstPage")}
                </NewPageButton>
              </EmptyContent>
            )}
          </Empty>
        ) : (
          <>
            <PagesToolbar filters={filters} types={types} />
            {rows.length === 0 ? (
              <p className="qd-empty text-muted-foreground px-6 py-14 text-center text-sm">
                {t("noPagesMatchTheseFilters")}
              </p>
            ) : (
              <PagesSelection
                keyboardShortcuts={data.keyboardShortcuts}
                pages={rows.map((row) => ({
                  id: row.page.id,
                  canDelete: row.canDelete,
                  codes: row.page.codes.length,
                }))}
              >
                {display.view === "cards" ? (
                  <ul aria-label={t("pages")} className="qd-rows">
                    {rows.map((row) => (
                      <PageRow
                        as="li"
                        className="qd-row"
                        id={row.page.id}
                        key={row.page.id}
                      >
                        <PageCheckbox
                          className="max-sm:hidden"
                          id={row.page.id}
                          title={row.title}
                        />
                        <span className="qd-ico">
                          <row.Icon aria-hidden />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <Link
                              className="qa-row-t hover:underline"
                              href={row.href}
                            >
                              {row.title}
                            </Link>
                            {row.code && row.code.status !== "active" && (
                              <span
                                className="qa-status"
                                data-tone={
                                  row.code.status === "archived"
                                    ? undefined
                                    : "warn"
                                }
                              >
                                {row.code.status === "archived"
                                  ? t("archived")
                                  : t("disabled")}
                              </span>
                            )}
                          </div>
                          <div className="qd-row-m flex min-w-0 items-center gap-1.5">
                            {row.code ? (
                              <span className="flex min-w-0 items-center gap-0.5">
                                <span className="qd-mono truncate">
                                  {row.code.pageUrl.replace(/^https?:\/\//, "")}
                                </span>
                                <CopyButton
                                  className="size-6"
                                  successMessage={{
                                    title: t("pageLinkCopied"),
                                  }}
                                  textToCopy={row.code.pageUrl}
                                />
                              </span>
                            ) : (
                              <span>{t("noQrCodeLinksHere")}</span>
                            )}
                            <span className="shrink-0 max-sm:hidden">
                              · {row.template?.label ?? row.page.type}
                            </span>
                          </div>
                        </div>
                        <span className="qd-row-m hidden shrink-0 whitespace-nowrap md:inline">
                          {t("updatedUpdatedat", {
                            updatedAt: formatDate(row.page.updatedAt, locale),
                          })}
                        </span>
                        {row.isForm && (
                          <Link
                            className="qd-pill max-sm:hidden"
                            href={`${row.href}/responses`}
                          >
                            <MessageText aria-hidden />
                            {t("responses")}
                          </Link>
                        )}
                        <span
                          className="qd-pill"
                          data-static
                          title={t("allTimeScansOfThis")}
                        >
                          <Chart aria-hidden />
                          <span className="max-sm:hidden">
                            {scansLabel(row.scans)}
                          </span>
                          <span className="sm:hidden">
                            {formatNumber(row.scans, locale)}
                          </span>
                        </span>
                        <PageActions
                          canDelete={row.canDelete}
                          page={row.page}
                        />
                      </PageRow>
                    ))}
                  </ul>
                ) : (
                  <div className="qd-table">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <PageCheckboxCell header>
                            <PagesSelectAll />
                          </PageCheckboxCell>
                          <TableHead>{t("page")}</TableHead>
                          <TableHead className="hidden sm:table-cell">
                            {t("link")}
                          </TableHead>
                          <TableHead className="hidden md:table-cell">
                            {t("type")}
                          </TableHead>
                          <TableHead className="text-end">
                            {t("scans")}
                          </TableHead>
                          <TableHead className="hidden sm:table-cell">
                            {t("updated")}
                          </TableHead>
                          <TableHead>
                            <span className="sr-only">{t("actions")}</span>
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {rows.map((row) => (
                          <PageRow as="tr" id={row.page.id} key={row.page.id}>
                            <PageCheckboxCell>
                              <PageCheckbox
                                id={row.page.id}
                                title={row.title}
                              />
                            </PageCheckboxCell>
                            <TableCell className="max-w-[240px] max-sm:max-w-[190px]">
                              <div className="flex min-w-0 items-center gap-2.5">
                                <span className="qd-ico" data-size="sm">
                                  <row.Icon aria-hidden />
                                </span>
                                <Link
                                  className="truncate font-medium hover:underline"
                                  href={row.href}
                                >
                                  {row.title}
                                </Link>
                              </div>
                            </TableCell>
                            <TableCell className="hidden sm:table-cell">
                              <span className="qd-mono block max-w-[200px] truncate">
                                {row.code
                                  ? row.code.pageUrl.replace(/^https?:\/\//, "")
                                  : t("noQrCodeYet")}
                              </span>
                            </TableCell>
                            <TableCell className="text-muted-foreground hidden md:table-cell">
                              {row.template?.label ?? row.page.type}
                            </TableCell>
                            <TableCell className="text-end tabular-nums">
                              {formatNumber(row.scans, locale)}
                            </TableCell>
                            <TableCell className="text-muted-foreground hidden whitespace-nowrap sm:table-cell">
                              {formatDate(row.page.updatedAt, locale)}
                            </TableCell>
                            <TableCell className="text-end">
                              <PageActions
                                canDelete={row.canDelete}
                                page={row.page}
                              />
                            </TableCell>
                          </PageRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </PagesSelection>
            )}
            <div className="qd-foot">
              <ListPagination
                labels={{
                  navigation: tp("navigation"),
                  previous: tp("previous"),
                  next: tp("next"),
                  pageSize: tp("rowsPerPage"),
                }}
                nextHref={page < pageCount ? href({ page: page + 1 }) : null}
                previousHref={page > 1 ? href({ page: page - 1 }) : null}
                sizes={pageSizeMenu({
                  options: TABLE_PAGE_SIZES,
                  value: filters.size,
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
    </ListDisplayProvider>
  );
}
