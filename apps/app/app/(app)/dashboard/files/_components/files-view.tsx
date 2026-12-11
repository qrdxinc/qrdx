import { Badge } from "@repo/design-system/components/ui/badge";
import { Button } from "@repo/design-system/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@repo/design-system/components/ui/empty";
import { CpuSetting as ServerCog } from "iconsax-reactjs";
import Link from "next/link";
import { type ComponentProps, use } from "react";
import { PageHeader } from "@/app/(app)/dashboard/_components/page-header";
import { FilesManager } from "@/app/(app)/dashboard/files/_components/files-manager";
import { getAppTranslations } from "@/lib/i18n/app-locale";

const DOCS_HREF = "/docs/files";

/**
 * What the Files page shows, loaded by its page.tsx: the storage overview
 * and, once storage is set up, the list's first page. The route's
 * loading.tsx passes a sample of the same shape, so its skeleton is this
 * view drawn as bars.
 */
export type FilesData = ComponentProps<typeof FilesManager>;

/** The Files page: its header, then the files (or how to set storage up). */
export function FilesView({ data }: { data: FilesData }) {
  const t = use(getAppTranslations("app.dashboard.files.page"));
  const header = (
    <PageHeader description={t("pdfsImagesAudioAndVideo")} title={t("files")}>
      <Badge variant="outline">{data.overview.planName}</Badge>
    </PageHeader>
  );

  if (!data.overview.configured) {
    return (
      <div>
        {header}
        <Empty className="qd-empty">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ServerCog />
            </EmptyMedia>
            <EmptyTitle>{t("fileUploadsArentAvailableYet")}</EmptyTitle>
            <EmptyDescription>{t("untilTheyAreYourPages")}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild variant="outline">
              <Link href={DOCS_HREF}>{t("setUpFileStorage")}</Link>
            </Button>
          </EmptyContent>
        </Empty>
      </div>
    );
  }

  return (
    <div>
      {header}
      <FilesManager {...data} />
    </div>
  );
}
