import type { Metadata } from "next";
import { requireDashboardScope } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { FilesView } from "@/app/(app)/dashboard/files/_components/files-view";
import { loadFileRows } from "@/app/(app)/dashboard/files/_lib/rows";
import { countFilesByKind, getStorageOverview } from "@/lib/files/service";
import { FILE_KINDS, type FileKind } from "@/lib/files/types";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { isOwnWorkspaceScope } from "@/lib/own-workspace";
import { can } from "@/lib/permissions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getAppTranslations("app.pageTitles");
  return {
    title: t("files"),
    robots: { index: false, follow: false },
  };
}

const NO_FILES = { items: [], nextCursor: null };

/** Loads the workspace's storage and files; FilesView draws them. */
export default async function FilesPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string | string[] }>;
}) {
  const scope = await requireDashboardScope();
  const overview = await getStorageOverview(scope);
  const access = {
    canManageAll: can(scope.role, "content.manageAll"),
    canUpgrade: isOwnWorkspaceScope(scope) && overview.plan !== "business",
    isTeam: !isOwnWorkspaceScope(scope),
  };

  // Without storage there's nothing to list: the view says how to set it up.
  if (!overview.configured) {
    return (
      <FilesView
        data={{
          ...access,
          overview,
          counts: { pdf: 0, image: 0, audio: 0, video: 0 },
          first: NO_FILES,
          kind: null,
        }}
      />
    );
  }

  // ?kind= narrows the list to one kind; a kind with no files shows them all.
  const { kind: rawKind } = await searchParams;
  const counts = await countFilesByKind(scope);
  const requested = FILE_KINDS.find((item) => item === rawKind);
  const kind: FileKind | null =
    requested && counts[requested] > 0 ? requested : null;
  const first = await loadFileRows(scope, { kind: kind ?? undefined });

  return <FilesView data={{ ...access, overview, counts, first, kind }} />;
}
