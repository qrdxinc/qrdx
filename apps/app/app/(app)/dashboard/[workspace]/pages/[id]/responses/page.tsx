import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireDashboardScope } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import type { ResponseItem } from "@/app/(app)/dashboard/pages/[id]/responses/_components/responses-list";
import {
  PAGE_SIZE,
  ResponsesView,
} from "@/app/(app)/dashboard/pages/[id]/responses/_components/responses-view";
import {
  countCouponRedemptions,
  countPageResponses,
  countResponsesByBlock,
  getFormResponseUsage,
  getInboxPage,
  listPageResponses,
} from "@/app/api/forms/_lib/responses";
import { HttpError } from "@/lib/error-response";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { loadPage, parsePage } from "@/lib/paging";
import { can } from "@/lib/permissions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getAppTranslations("app.pageTitles");
  return {
    title: t("formResponses"),
    robots: { index: false, follow: false },
  };
}

type SearchParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

/** Loads a page's form responses; ResponsesView draws them. */
export default async function FormResponsesPage({
  params,
  searchParams,
}: {
  params: Promise<{ workspace: string; id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const scope = await requireDashboardScope();
  const [{ workspace, id }, query] = await Promise.all([params, searchParams]);
  const page = await getInboxPage(scope, id).catch((error: unknown) => {
    if (error instanceof HttpError && error.status === 404) notFound();
    throw error;
  });

  const byBlock = await countResponsesByBlock(page.id);
  // Current forms first, then removed forms that still have responses.
  const formIds = new Set(
    [...page.forms.map((form) => form.id), ...byBlock.keys()].filter(Boolean),
  );
  const requested = first(query.form) ?? null;
  const formFilter = requested && formIds.has(requested) ? requested : null;

  const [{ responses, total, page: pageNumber }, usage, redemptions] =
    await Promise.all([
      // Past the last page (an old link, responses deleted since): the last page.
      loadPage(
        parsePage(query.page),
        async (pageNumber) => {
          const [responses, total] = await Promise.all([
            listPageResponses(page.id, {
              block: formFilter,
              limit: PAGE_SIZE,
              offset: (pageNumber - 1) * PAGE_SIZE,
            }),
            countPageResponses(page.id, formFilter),
          ]);
          return { responses, total };
        },
        PAGE_SIZE,
      ),
      getFormResponseUsage(scope),
      page.coupons.length > 0
        ? countCouponRedemptions(page.id)
        : Promise.resolve(new Map<string, number>()),
    ]);

  const titles = new Map(page.forms.map((form) => [form.id, form.title]));
  const multipleForms = formIds.size > 1;
  const items: ResponseItem[] = responses.map((response) => ({
    id: response.id,
    createdAt: response.createdAt.toISOString(),
    codeSlug: response.codeSlug,
    formTitle:
      multipleForms && !formFilter
        ? (titles.get(response.data.block) ?? "Removed form")
        : null,
    answers: response.data.answers,
  }));
  const canDelete =
    can(scope.role, "content.write") &&
    (!scope.organizationId ||
      can(scope.role, "content.manageAll") ||
      page.userId === scope.userId);

  return (
    <ResponsesView
      data={{
        workspace,
        page,
        formIds: [...formIds],
        byBlock,
        formFilter,
        items,
        total,
        pageNumber,
        usage,
        redemptions,
        canDelete,
      }}
    />
  );
}
