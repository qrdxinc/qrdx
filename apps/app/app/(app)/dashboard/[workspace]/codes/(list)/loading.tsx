import { Button } from "@repo/design-system/components/ui/button";
import { ArrowDown2, Category, More } from "iconsax-reactjs";
import { ListPagination } from "@/app/(app)/dashboard/_components/list-pagination";
import { LoadingRegion } from "@/app/(app)/dashboard/_components/loading-skeletons";
import {
  pageSizeMenu,
  TABLE_PAGE_SIZES,
} from "@/app/(app)/dashboard/_lib/list-paging";
import { CodesList } from "@/app/(app)/dashboard/codes/_components/codes-list";
import { CodesToolbar } from "@/app/(app)/dashboard/codes/_components/codes-toolbar";
import { formatNumber } from "@/app/(app)/dashboard/codes/_components/format";
import { ListDisplayProvider } from "@/app/(app)/dashboard/codes/_components/list-display";
import {
  UsageMeter,
} from "@/app/(app)/dashboard/codes/_components/usage";
import { DEFAULT_DISPLAY } from "@/app/(app)/dashboard/codes/_lib/display";
import {
  SAMPLE_CODES,
  SAMPLE_SPARKLINES,
  SAMPLE_USAGE,
} from "@/app/(app)/dashboard/codes/_lib/loading-samples";
import { parseCodesFilters } from "@/app/(app)/dashboard/codes/_lib/organize-shared";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import { requestWorkspaceSlug } from "@/lib/scope";
import { SHORT_LINK_BASE } from "@/lib/short-links";
import { workspaceHref } from "@/lib/workspace-paths";

const FILTERS = parseCodesFilters({});

/**
 * The codes list's skeleton: the list's own parts (codes/_components/
 * codes-view.tsx) rendered from a sample of ten codes in a paid workspace,
 * drawn as bars by LoadingRegion's skeleton, so it is the page's size row
 * for row. The rows show the default display (most people keep it) with
 * their keys off. The title row is CodesHeader's markup rather than
 * CodesHeader itself: that one carries the import dialog, which opens from
 * ?import= and would open over the skeleton too.
 */
export default async function CodesLoading() {
  const locale = await getAppLocale();
  const t = await getAppTranslations("app.dashboard.codes.codesHeader");
  const tv = await getAppTranslations("app.dashboard.codes.codesView");
  const tp = await getAppTranslations("app.dashboard.paging");
  // This workspace's links: a skeleton's links are laid out, and Next
  // prefetches links it can see.
  const BASE_PATH = workspaceHref(
    (await requestWorkspaceSlug()) ?? "sample",
    "/codes",
  );
  const total = SAMPLE_CODES.length;

  return (
    <LoadingRegion className="space-y-0">
      <ListDisplayProvider initial={DEFAULT_DISPLAY} list="codes">
        <div className="space-y-5">
          <div className="space-y-2">
            {/* CodesHeader: the folder switcher as the title, the count and its "…" menu (New code is the top bar's). */}
            <div className="flex items-center gap-3">
              <div className="flex min-w-0 flex-1 items-baseline gap-2">
                <h1 className="qa-h1 -ms-2 min-w-0">
                  <span className="inline-flex max-w-full items-center gap-2 px-2 py-1">
                    <Category aria-hidden className="size-5 shrink-0" />
                    <span className="truncate">{t("allCodes")}</span>
                    <ArrowDown2
                      aria-hidden
                      className="text-muted-foreground size-4 shrink-0"
                    />
                  </span>
                </h1>
                <span className="text-muted-foreground hidden shrink-0 text-sm tabular-nums sm:inline">
                  {formatNumber(total, locale)} {t("codes")}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Button
                  aria-label={t("moreCodeActions")}
                  size="icon"
                  variant="ghost"
                >
                  <More aria-hidden />
                </Button>
              </div>
            </div>
            <UsageMeter usage={SAMPLE_USAGE} />
          </div>

          <div className="space-y-4">
            <CodesToolbar
              basePath={BASE_PATH}
              domains={{
                defaultHost: new URL(SHORT_LINK_BASE).host,
                domains: [],
              }}
              filters={FILTERS}
              tags={[]}
              trashCount={0}
            />
            <CodesList
              codes={SAMPLE_CODES}
              folders={[]}
              keyboardShortcuts={false}
              showFolder
              sparklines={SAMPLE_SPARKLINES}
              status={FILTERS.status}
              tags={[]}
            />
            <ListPagination
              labels={{
                navigation: tp("navigation"),
                previous: tv("previous"),
                next: tv("next"),
                pageSize: tp("rowsPerPage"),
              }}
              nextHref={null}
              previousHref={null}
              sizes={pageSizeMenu({
                options: TABLE_PAGE_SIZES,
                value: FILTERS.size,
                total,
                label: (count) => tp("perPage", { count }),
                href: () => BASE_PATH,
              })}
              summary={tv("pagePageOfPagecountTotal", {
                page: 1,
                pageCount: 1,
                total: formatNumber(total, locale),
              })}
            />
          </div>
        </div>
      </ListDisplayProvider>
    </LoadingRegion>
  );
}
