import { Button } from "@repo/design-system/components/ui/button";
import { ArrowLeft } from "iconsax-reactjs";
import type { Metadata } from "next";
import Link from "next/link";
import { KeepCodesForm } from "@/app/(app)/dashboard/codes/_components/keep-codes-form";
import { requireDashboardScope } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { KEPT_COOLDOWN_DAYS } from "@/lib/freeze/rule";
import { listKeepableCodes, syncFreeze } from "@/lib/freeze/server";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { can } from "@/lib/permissions";
import { workspaceHref } from "@/lib/workspace-paths";

export const metadata: Metadata = {
  title: "Choose which codes to keep",
  robots: { index: false, follow: false },
};

/** Codes a page, most scans first; a large workspace never loads every code. */
const PAGE_SIZE = 50;

/**
 * "Choose which codes to keep" (lib/freeze): on Free over the limit, the
 * active codes that stay editable and measured. Reached from a frozen
 * code's note, the codes list and Plan & usage. Viewers and billing
 * members see the list without the form (the server refuses saves too).
 */
export default async function KeepCodesPage({
  params,
  searchParams,
}: {
  params: Promise<{ workspace: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const t = await getAppTranslations("app.dashboard.codes.keep");
  const scope = await requireDashboardScope();
  const [{ workspace }, query] = await Promise.all([params, searchParams]);
  const freeze = await syncFreeze(scope);
  const pageCount = Math.max(1, Math.ceil(freeze.used / PAGE_SIZE));
  const wanted = Number.parseInt(String(query.page ?? "1"), 10);
  const page = Math.min(
    pageCount,
    Math.max(1, Number.isFinite(wanted) ? wanted : 1),
  );
  const listed = await listKeepableCodes(scope, {
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
  });
  const readOnly = !can(scope.role, "content.write");
  const pageHref = (n: number) =>
    workspaceHref(workspace, n === 1 ? "/codes/keep" : `/codes/keep?page=${n}`);

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <Button asChild className="-ml-2" size="sm" variant="ghost">
          <Link href={workspaceHref(workspace, "/codes")}>
            <ArrowLeft />
            {t("allCodes")}
          </Link>
        </Button>
        <div className="space-y-2">
          <h1 className="text-xl font-bold md:text-2xl">{t("title")}</h1>
          <p className="text-muted-foreground max-w-2xl text-sm">
            {freeze.limit === null
              ? t("unlimited")
              : freeze.affected
                ? t("intro", {
                    limit: freeze.limit,
                    used: freeze.used,
                    cooldown: KEPT_COOLDOWN_DAYS,
                  })
                : t("nothingFrozen", { limit: freeze.limit })}
          </p>
        </div>
      </div>
      {freeze.limit !== null && (
        <KeepCodesForm
          affected={freeze.affected}
          chosenTotal={listed.chosen}
          codes={listed.codes}
          limit={freeze.limit}
          paging={{
            page,
            pageCount,
            total: listed.total,
            previousHref: page > 1 ? pageHref(page - 1) : null,
            nextHref: page < pageCount ? pageHref(page + 1) : null,
          }}
          readOnly={readOnly}
          upgradeHref={workspaceHref(workspace, "/settings/usage")}
        />
      )}
    </div>
  );
}
