import { Button } from "@repo/design-system/components/ui/button";
import { ArrowLeft } from "iconsax-reactjs";
import type { Metadata } from "next";
import Link from "next/link";
import { formatDate } from "@/app/(app)/dashboard/codes/_components/format";
import { KeepCodesForm } from "@/app/(app)/dashboard/codes/_components/keep-codes-form";
import { requireDashboardScope } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { FREEZE_EFFECTIVE_AT, KEPT_COOLDOWN_DAYS } from "@/lib/freeze/rule";
import {
  keptChangeBudget,
  listKeepableCodes,
  readFreezeStatus,
} from "@/lib/freeze/server";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import { can } from "@/lib/permissions";
import { workspaceHref } from "@/lib/workspace-paths";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getAppTranslations("app.pageTitles");
  return {
    title: t("chooseCodesToKeep"),
    robots: { index: false, follow: false },
  };
}

/** Codes a page, most scans first; a large workspace never loads every code. */
const PAGE_SIZE = 50;

/** The help page behind "How it works" (apps/docs). */
const HOW_IT_WORKS_HREF = "/docs/help/account-and-billing/never-hostage";

const LINK = "text-foreground underline underline-offset-4";

/**
 * "Choose which codes to keep" (lib/freeze): on Free over the limit, the
 * active codes that stay editable and measured. Reached from a frozen
 * code's note, the codes list and Plan & usage. While nothing is frozen
 * there is nothing to choose, so only the explanation shows. Viewers and
 * billing members see the list without the form (the server refuses saves
 * too). Every date here is written the way the codes list writes them.
 */
export default async function KeepCodesPage({
  params,
  searchParams,
}: {
  params: Promise<{ workspace: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const locale = await getAppLocale();
  const t = await getAppTranslations("app.dashboard.codes.keep");
  const scope = await requireDashboardScope();
  const [{ workspace }, query] = await Promise.all([params, searchParams]);
  const freeze = await readFreezeStatus(scope);
  const pageCount = Math.max(1, Math.ceil(freeze.counted / PAGE_SIZE));
  const wanted = Number.parseInt(String(query.page ?? "1"), 10);
  const page = Math.min(
    pageCount,
    Math.max(1, Number.isFinite(wanted) ? wanted : 1),
  );
  const [listed, budget] = freeze.affected
    ? await Promise.all([
        listKeepableCodes(scope, {
          limit: PAGE_SIZE,
          offset: (page - 1) * PAGE_SIZE,
          exempt: freeze.exempt,
        }),
        keptChangeBudget(scope, freeze.limit ?? 0),
      ])
    : [null, null];
  // Viewers and billing members read the list; the server refuses their
  // saves too. Upgrade is offered to the roles that run the plan.
  const readOnly = !can(scope.role, "content.write");
  const canUpgrade = can(scope.role, "billing.manage");
  const pageHref = (n: number) =>
    workspaceHref(workspace, n === 1 ? "/codes/keep" : `/codes/keep?page=${n}`);
  const howItWorks = (chunks: React.ReactNode) => (
    <Link className={LINK} href={HOW_IT_WORKS_HREF}>
      {chunks}
    </Link>
  );

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <Button asChild className="-ms-2" size="sm" variant="ghost">
          <Link href={workspaceHref(workspace, "/codes")}>
            <ArrowLeft className="rtl:-scale-x-100" />
            {t("allCodes")}
          </Link>
        </Button>
        <div className="space-y-2">
          <h1 className="text-xl font-bold md:text-2xl">{t("title")}</h1>
          <p className="text-muted-foreground max-w-2xl text-sm">
            {freeze.limit === null
              ? t("unlimited")
              : freeze.affected
                ? t.rich(readOnly ? "introReadOnly" : "intro", {
                    limit: freeze.limit,
                    counted: freeze.counted,
                    link: howItWorks,
                  })
                : t.rich("nothingFrozen", {
                    limit: freeze.limit,
                    link: howItWorks,
                  })}
          </p>
          {freeze.affected && freeze.exempt && freeze.limit !== null && (
            <p className="text-muted-foreground max-w-2xl text-sm">
              {t("exempt", {
                active: freeze.active,
                limit: freeze.limit,
                counted: freeze.counted,
                always: freeze.active - freeze.counted,
                date: formatDate(FREEZE_EFFECTIVE_AT, locale),
              })}
            </p>
          )}
          {budget && freeze.limit !== null && (
            <p className="text-muted-foreground max-w-2xl text-sm">
              {budget.resetAt
                ? t("dropsLeft", {
                    left: budget.dropsLeft,
                    date: formatDate(budget.resetAt, locale),
                  })
                : t("dropsAll", {
                    limit: freeze.limit,
                    cooldown: KEPT_COOLDOWN_DAYS,
                  })}
            </p>
          )}
        </div>
      </div>
      {listed && freeze.limit !== null && (
        <KeepCodesForm
          codes={listed.codes}
          keptTotal={listed.kept}
          limit={freeze.limit}
          paging={{
            page,
            pageCount,
            total: listed.total,
            previousHref: page > 1 ? pageHref(page - 1) : null,
            nextHref: page < pageCount ? pageHref(page + 1) : null,
          }}
          readOnly={readOnly}
          upgradeHref={
            canUpgrade ? workspaceHref(workspace, "/settings/usage") : null
          }
        />
      )}
    </div>
  );
}
