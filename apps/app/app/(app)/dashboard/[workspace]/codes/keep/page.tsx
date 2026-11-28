import { Button } from "@repo/design-system/components/ui/button";
import { ArrowLeft } from "iconsax-reactjs";
import type { Metadata } from "next";
import Link from "next/link";
import { KeepCodesForm } from "@/app/(app)/dashboard/codes/_components/keep-codes-form";
import { requireDashboardScope } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { listKeepableCodes, syncFreeze } from "@/lib/freeze/server";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { can } from "@/lib/permissions";
import { workspaceHref } from "@/lib/workspace-paths";

export const metadata: Metadata = {
  title: "Choose which codes to keep",
  robots: { index: false, follow: false },
};

/**
 * "Choose which codes to keep" (lib/freeze): on Free over the limit, the
 * active codes that stay editable and measured. Reached from a frozen
 * code's note, the codes list and Plan & usage. Viewers and billing
 * members see the list without the form (the server refuses saves too).
 */
export default async function KeepCodesPage({
  params,
}: {
  params: Promise<{ workspace: string }>;
}) {
  const t = await getAppTranslations("app.dashboard.codes.keep");
  const scope = await requireDashboardScope();
  const { workspace } = await params;
  const freeze = await syncFreeze(scope);
  const codes = await listKeepableCodes(scope);
  const readOnly = !can(scope.role, "content.write");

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
                ? t("intro", { limit: freeze.limit, used: freeze.used })
                : t("nothingFrozen", { limit: freeze.limit })}
          </p>
        </div>
      </div>
      {freeze.limit !== null && (
        <KeepCodesForm
          affected={freeze.affected}
          codes={codes.map((code) => ({
            id: code.id,
            title: code.title,
            destinationUrl: code.destinationUrl,
            shortSlug: code.shortSlug,
            scanCount: code.scanCount,
            frozen: code.frozen,
            chosen: code.chosen,
          }))}
          limit={freeze.limit}
          readOnly={readOnly}
          upgradeHref={workspaceHref(workspace, "/settings/usage")}
        />
      )}
    </div>
  );
}
