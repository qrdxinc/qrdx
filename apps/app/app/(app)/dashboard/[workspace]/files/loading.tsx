import { LoadingRegion } from "@/app/(app)/dashboard/_components/loading-skeletons";
import type { FileRow } from "@/app/(app)/dashboard/files/_components/files-manager";
import {
  type FilesData,
  FilesView,
} from "@/app/(app)/dashboard/files/_components/files-view";
import type { AllowedMime, FileKind } from "@/lib/files/types";
import { getPlanLimits } from "@/lib/plans";
import { PLAN_NAMES } from "@/lib/pricing";

/**
 * The Files skeleton: the page's own view (files-view.tsx) from a sample
 * shaped like the docs' Harbor Lane Coffee files (menus, banners, an audio
 * tour, a video, most of them used by a page), drawn as bars by
 * LoadingRegion's skeleton. Images point at a blank picture in the page
 * (a thumbnail's box is fixed), so the sample requests nothing; there's no
 * next page, so nothing loads more.
 */

/** A blank picture: the thumbnail's box has its own size. */
const BLANK =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='48'/%3E";

const file = (
  index: number,
  filename: string,
  kind: FileKind,
  mime: AllowedMime,
  size: number,
  pages: number,
): FileRow => ({
  id: `sample-${index}`,
  filename,
  mime,
  kind,
  size,
  status: "ready",
  createdAt: "2026-12-03T10:00:00.000Z",
  url: BLANK,
  mine: true,
  pages: Array.from({ length: pages }, (_, page) => ({
    id: `sample-page-${page}`,
    title: "Harbor Lane menu",
  })),
  codeCount: 0,
});

const limits = getPlanLimits("pro");

const SAMPLE: FilesData = {
  overview: {
    configured: true,
    plan: "pro",
    planName: PLAN_NAMES.pro,
    usedBytes: 276_000_000,
    storageBytes: Number.isFinite(limits.storageBytes)
      ? limits.storageBytes
      : null,
    maxFileBytes: limits.maxFileBytes,
  },
  counts: { pdf: 3, image: 3, audio: 1, video: 1 },
  first: {
    items: [
      file(1, "winter-menu-2026.pdf", "pdf", "application/pdf", 1_468_006, 1),
      file(2, "coffee-bar.webp", "image", "image/webp", 356_000, 2),
      file(3, "cafe-tables.webp", "image", "image/webp", 412_000, 1),
      file(4, "allergens-2026-11.pdf", "pdf", "application/pdf", 319_488, 1),
      file(5, "espresso-basics.mp4", "video", "video/mp4", 252_706_816, 1),
      file(6, "roastery-tour-guide.m4a", "audio", "audio/mp4", 18_874_368, 0),
      file(7, "flatlay.webp", "image", "image/webp", 290_000, 1),
    ],
    nextCursor: null,
  },
  kind: null,
  // A team workspace, as Harbor Lane is: Upgrade shows only in your own.
  canUpgrade: false,
  canManageAll: true,
  isTeam: true,
};

export default function FilesLoading() {
  return (
    <LoadingRegion className="space-y-0">
      <FilesView data={SAMPLE} />
    </LoadingRegion>
  );
}
