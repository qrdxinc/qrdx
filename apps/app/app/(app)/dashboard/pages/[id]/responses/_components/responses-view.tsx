import { HairlineFigure } from "@repo/design-system/components/hairline/hairline";
import { Button } from "@repo/design-system/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@repo/design-system/components/ui/empty";
import { ArrowLeft, Import as Download } from "iconsax-reactjs";
import Link from "next/link";
import { use } from "react";
import { ListPagination } from "@/app/(app)/dashboard/_components/list-pagination";
import { PageHeader } from "@/app/(app)/dashboard/_components/page-header";
import { ResponseUsage } from "@/app/(app)/dashboard/pages/[id]/responses/_components/response-usage";
import {
  type ResponseItem,
  ResponsesList,
} from "@/app/(app)/dashboard/pages/[id]/responses/_components/responses-list";
import type {
  FormResponseUsage,
  InboxPage,
} from "@/app/api/forms/_lib/responses";
import { PageSection } from "@/components/app-shell/page-section";
import { SheetsExport } from "@/components/data-connections/sheets-export";
import { formatCount } from "@/lib/format-count";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import { workspaceHref } from "@/lib/workspace-paths";

export const PAGE_SIZE = 25;

/**
 * What a page's Responses show, loaded by its page.tsx; the route's
 * loading.tsx passes a sample of the same shape, so its skeleton is this
 * view drawn as bars.
 */
export interface ResponsesData {
  workspace: string;
  page: InboxPage;
  /** Current forms first, then removed forms that still have responses */
  formIds: string[];
  /** Responses per form block */
  byBlock: Map<string, number>;
  /** The form shown; null for all of them */
  formFilter: string | null;
  /** This page of responses, newest first */
  items: ResponseItem[];
  total: number;
  /** The page of responses shown */
  pageNumber: number;
  usage: FormResponseUsage;
  /** Redemptions per coupon block */
  redemptions: Map<string, number>;
  canDelete: boolean;
}

/**
 * A page's form responses: the way back, the head with the exports, this
 * month's allowance (and the coupons' redemptions), the forms, the
 * responses and the pager.
 */
export function ResponsesView({ data }: { data: ResponsesData }) {
  const locale = use(getAppLocale());
  const t = use(getAppTranslations("app.dashboard.pages.responses.page"));
  const { page, byBlock, formFilter, items, total, usage, canDelete } = data;
  const pageNumber = data.pageNumber;
  const pageHref = (pageId: string) =>
    workspaceHref(data.workspace, `/pages/${encodeURIComponent(pageId)}`);
  const formIds = new Set(data.formIds);
  const titles = new Map(page.forms.map((form) => [form.id, form.title]));
  const multipleForms = formIds.size > 1;
  const base = `${pageHref(page.id)}/responses`;
  const href = (changes: { form?: string | null; page?: number }) => {
    const params = new URLSearchParams();
    const form = changes.form === undefined ? formFilter : changes.form;
    if (form) params.set("form", form);
    if (changes.page && changes.page > 1)
      params.set("page", String(changes.page));
    const search = params.toString();
    return search ? `${base}?${search}` : base;
  };
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const coupons = page.coupons.filter(
    (coupon) => coupon.redeemable || (data.redemptions.get(coupon.id) ?? 0) > 0,
  );

  return (
    <div className="qd-rs">
      <Link className="qd-back" href={pageHref(page.id)}>
        <ArrowLeft aria-hidden className="rtl:-scale-x-100" />
        {t("backToPage")}
      </Link>

      <PageHeader
        description={
          page.title
            ? t("answersSentFromTheForms", { title: page.title })
            : t("answersSentFromThisPage")
        }
        title={t("responses")}
      >
        {total > 0 && (
          <Button asChild size="sm" variant="outline">
            <a
              download
              href={`${base}/export${formFilter ? `?form=${encodeURIComponent(formFilter)}` : ""}`}
            >
              <Download />
              {t("exportCsv")}
            </a>
          </Button>
        )}
        {total > 0 && <SheetsExport pageId={page.id} />}
      </PageHeader>

      {/* This month's allowance beside the coupons' redemptions, in one ruled grid. */}
      <div className="qd-grid" data-cols={coupons.length > 0 ? "2" : undefined}>
        <div className="qd-rs-use">
          <ResponseUsage
            limit={usage.limit}
            plan={usage.plan}
            resetsAt={usage.resetsAt.toISOString()}
            used={usage.used}
          />
        </div>

        {coupons.length > 0 && (
          <PageSection
            description={t("tapsOnRedeemOnePhone")}
            id="coupon-redemptions"
            size="sm"
            title={t("couponRedemptions")}
          >
            <div>
              <ul className="qd-cmp text-sm">
                {coupons.map((coupon) => (
                  <li
                    className="flex items-center justify-between gap-3 py-2"
                    key={coupon.id}
                  >
                    <span className="min-w-0 truncate">{coupon.headline}</span>
                    <span className="font-medium tabular-nums">
                      {formatCount(
                        data.redemptions.get(coupon.id) ?? 0,
                        locale,
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </PageSection>
        )}
      </div>

      {multipleForms && (
        <div className="qd-bar mt-6">
          <nav aria-label={t("forms")} className="qd-seg">
            {[
              {
                id: null,
                label: t("allForms"),
                count: [...byBlock.values()].reduce((a, b) => a + b, 0),
              },
              ...[...formIds].map((formId) => ({
                id: formId,
                label: titles.get(formId) ?? t("removedForm"),
                count: byBlock.get(formId) ?? 0,
              })),
            ].map((tab) => (
              <Link
                aria-current={tab.id === formFilter ? "true" : undefined}
                href={href({ form: tab.id, page: 1 })}
                key={tab.id ?? "all"}
                scroll={false}
              >
                {tab.label}
                <span className="text-muted-foreground tabular-nums">
                  {tab.count}
                </span>
              </Link>
            ))}
          </nav>
        </div>
      )}

      <div className="qd-rs-list">
        {items.length === 0 ? (
          <Empty className="qd-empty">
            <HairlineFigure className="aspect-square w-32" figure="PageForm" />
            <EmptyHeader>
              <EmptyTitle>{t("noResponsesYet")}</EmptyTitle>
              <EmptyDescription>
                {page.forms.length === 0
                  ? t("addAFormBlockTo")
                  : t("responsesShowUpHereAs")}
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button asChild size="sm" variant="outline">
                <Link href={pageHref(page.id)}>
                  {page.forms.length === 0
                    ? t("addAForm")
                    : t("openThePageEditor")}
                </Link>
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          <ResponsesList canDelete={canDelete} items={items} pageId={page.id} />
        )}
      </div>

      <div className="qd-foot">
        <ListPagination
          labels={{
            navigation: t("pagination"),
            previous: t("newer"),
            next: t("older"),
          }}
          nextHref={pageNumber < pages ? href({ page: pageNumber + 1 }) : null}
          previousHref={pageNumber > 1 ? href({ page: pageNumber - 1 }) : null}
          summary={t("pageValueOfPagesValue2", {
            value: pageNumber,
            pages,
            value2: formatCount(total, locale),
          })}
        />
      </div>
    </div>
  );
}
