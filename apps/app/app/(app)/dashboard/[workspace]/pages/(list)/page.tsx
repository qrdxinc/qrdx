import type { Metadata } from "next";
import { cookies } from "next/headers";
import { getUserSettings } from "@/actions/user-settings";
import {
  DISPLAY_COOKIES,
  parseDisplay,
} from "@/app/(app)/dashboard/codes/_lib/display";
import { requireDashboardScope } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { PagesListView } from "@/app/(app)/dashboard/pages/_components/pages-list-view";
import {
  type PagesFilters,
  parsePagesFilters,
} from "@/app/(app)/dashboard/pages/_lib/filters";
import {
  getPageUsage,
  listPages,
  listPageTypes,
} from "@/app/(app)/dashboard/pages/_lib/landing-pages";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { getTemplate } from "@/lib/landing/templates";
import { loadPage } from "@/lib/paging";
import { can } from "@/lib/permissions";
import { requestWorkspaceSlug } from "@/lib/scope";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getAppTranslations("app.pageTitles");
  return {
    title: t("pages"),
    robots: { index: false, follow: false },
  };
}

/** Loads the workspace's pages; PagesListView draws them. */
export default async function PagesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [scope, slug, cookieStore] = await Promise.all([
    requireDashboardScope(),
    requestWorkspaceSlug(),
    cookies(),
  ]);
  const query = await searchParams;
  const { new: requested, template: requestedTemplate } = query;
  // `?new=<type>` comes from the editor's type picker; unknown types are ignored.
  const newType =
    typeof requested === "string" && getTemplate(requested)
      ? requested
      : undefined;
  // `&template=<id>` comes from a template demo (/templates/<type>/<id>).
  const newVariant =
    newType &&
    typeof requestedTemplate === "string" &&
    getTemplate(newType)?.variants.some((item) => item.id === requestedTemplate)
      ? requestedTemplate
      : undefined;
  const [usage, typesInUse, settings] = await Promise.all([
    getPageUsage(scope),
    listPageTypes(scope),
    // List keys follow the shortcuts switch; unread, they stay on (the default).
    getUserSettings().catch(() => null),
  ]);
  const canWrite = can(scope.role, "content.write");
  const canDeleteAny =
    canWrite && (!scope.organizationId || can(scope.role, "content.manageAll"));
  const display = parseDisplay(cookieStore.get(DISPLAY_COOKIES.pages)?.value);

  // The types in use, for the Filter menu; then the filters from the URL
  // (a type no page uses any more is dropped, not an error).
  const types = typesInUse.map((type) => ({
    type,
    label: getTemplate(type)?.label ?? type,
  }));
  const parsed = parsePagesFilters(query);
  const filters: PagesFilters = {
    ...parsed,
    type: parsed.type && typesInUse.includes(parsed.type) ? parsed.type : null,
  };
  // Past the last page (an old link, pages deleted since): the last page.
  const { pages, total, page } = await loadPage(
    filters.page,
    (page) =>
      listPages(scope, {
        q: filters.q || undefined,
        type: filters.type,
        limit: filters.size,
        offset: (page - 1) * filters.size,
      }),
    filters.size,
  );

  return (
    <PagesListView
      data={{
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
        userId: scope.userId,
        keyboardShortcuts: settings?.keyboardShortcuts ?? true,
        newType,
        newVariant,
      }}
    />
  );
}
