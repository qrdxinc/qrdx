import { ArrowLeft } from "iconsax-reactjs";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BarcodeActions } from "@/app/(app)/dashboard/barcodes/_components/barcode-actions";
import { BarcodeEditor } from "@/app/(app)/dashboard/barcodes/_components/barcode-editor";
import { folderOptions } from "@/app/(app)/dashboard/barcodes/_lib/filters";
import { formatDate } from "@/app/(app)/dashboard/codes/_components/format";
import { listFolders } from "@/app/(app)/dashboard/codes/_lib/organize";
import { requireDashboardScope } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { ViewOnlyNotice } from "@/components/workspaces/view-only";
import { getBarcodeFormat } from "@/lib/barcode/formats";
import { barcodeLabel, getBarcode } from "@/lib/barcodes/service";
import { HttpError } from "@/lib/error-response";
import { getAppLocale, getAppTranslations } from "@/lib/i18n/app-locale";
import { can } from "@/lib/permissions";
import { workspaceHref } from "@/lib/workspace-paths";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getAppTranslations("app.pageTitles");
  return {
    title: t("barcode"),
    robots: { index: false, follow: false },
  };
}

/** One saved barcode, in the generator's form: edit, download, save. */
export default async function BarcodePage({
  params,
}: {
  params: Promise<{ workspace: string; id: string }>;
}) {
  const locale = await getAppLocale();
  const t = await getAppTranslations("app.dashboard.barcodes.page");
  const [scope, { workspace: slug, id }] = await Promise.all([
    requireDashboardScope(),
    params,
  ]);
  const [saved, folders] = await Promise.all([
    getBarcode(scope, id).catch((error: unknown) => {
      if (error instanceof HttpError && error.status === 404) notFound();
      throw error;
    }),
    listFolders(scope),
  ]);
  const basePath = workspaceHref(slug, "/barcodes");
  const canWrite = can(scope.role, "content.write");
  const canDelete =
    canWrite &&
    (!scope.organizationId ||
      can(scope.role, "content.manageAll") ||
      saved.createdBy === scope.userId);

  return (
    <div className="qd-bce">
      <Link className="qd-back" href={basePath}>
        <ArrowLeft aria-hidden className="rtl:-scale-x-100" />
        {t("allBarcodes")}
      </Link>
      <div className="qa-head">
        <div className="min-w-0">
          <h1>{barcodeLabel(saved)}</h1>
          <p>
            {t("labelUpdatedUpdatedat", {
              label: getBarcodeFormat(saved.format).label,
              updatedAt: formatDate(saved.updatedAt, locale),
            })}
          </p>
        </div>
        {canWrite && (
          <div className="qa-acts">
            <BarcodeActions
              basePath={basePath}
              canDelete={canDelete}
              id={saved.id}
            />
          </div>
        )}
      </div>
      {!canWrite && (
        <div className="mb-6">
          <ViewOnlyNotice>{t("youHaveViewOnlyAccess")}</ViewOnlyNotice>
        </div>
      )}
      <div className="qd-bce-ed">
        <BarcodeEditor
          folders={folderOptions(folders)}
          readOnly={!canWrite}
          saved={{
            id: saved.id,
            title: saved.title,
            format: saved.format,
            value: saved.value,
            options: saved.options,
            folderId: saved.folderId,
          }}
        />
      </div>
    </div>
  );
}
