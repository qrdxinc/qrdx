import { cookies } from "next/headers";
import { use } from "react";
import { LoadingRegion } from "@/app/(app)/dashboard/_components/loading-skeletons";
import { TABLE_PAGE_SIZES } from "@/app/(app)/dashboard/_lib/list-paging";
import {
  DISPLAY_COOKIES,
  parseDisplay,
} from "@/app/(app)/dashboard/codes/_lib/display";
import { PagesListView } from "@/app/(app)/dashboard/pages/_components/pages-list-view";
import type { LandingPageListItem } from "@/app/(app)/dashboard/pages/_lib/landing-pages";
import { requestWorkspaceSlug } from "@/lib/scope";

/**
 * The pages list's skeleton: the list's own view (pages-list-view.tsx)
 * from a sample shaped like the docs' Harbor Lane Coffee pages (its menu
 * and its feedback form, each on a code, as Home's sample counts), in the
 * display this person chose (rows or table, from the same cookie the page
 * reads), drawn as bars by LoadingRegion's skeleton. Its links are this
 * workspace's: a skeleton's links are laid out, and Next prefetches links
 * it can see.
 */

const UPDATED = new Date("2026-12-04T10:00:00.000Z");

const page = (
  index: number,
  type: string,
  title: string,
  scanCount: number,
): LandingPageListItem => ({
  id: `sample-${index}`,
  type,
  title,
  version: 3,
  createdBy: "sample",
  createdAt: UPDATED,
  updatedAt: UPDATED,
  codes: [
    {
      id: `sample-code-${index}`,
      slug: "Ab3dE5f",
      shortLink: "https://qrdx.dev/q/Ab3dE5f",
      pageUrl: "https://qrdx.dev/p/Ab3dE5f",
      customDomain: null,
      scanCount,
      status: "active",
      inTrash: false,
    },
  ],
  blockTypes: ["header"],
});

const PAGES = [
  page(1, "menu", "Harbor Lane menu", 1352),
  page(2, "feedback", "How was your visit?", 237),
];

export default function PagesLoading() {
  const cookieStore = use(cookies());
  return (
    <LoadingRegion className="space-y-0">
      <PagesListView
        data={{
          slug: use(requestWorkspaceSlug()),
          usage: { plan: "pro", limit: null, used: PAGES.length },
          types: [],
          filters: { q: "", type: null, page: 1, size: TABLE_PAGE_SIZES[0] },
          pages: PAGES,
          total: PAGES.length,
          page: 1,
          display: parseDisplay(cookieStore.get(DISPLAY_COOKIES.pages)?.value),
          canWrite: true,
          canDeleteAny: true,
          userId: "sample",
          // A skeleton never listens for the list's keys.
          keyboardShortcuts: false,
        }}
      />
    </LoadingRegion>
  );
}
