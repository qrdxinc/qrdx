// A section's skeleton is the page's own view drawn from a sample (see
// components/clean/skeleton.tsx): the page loads its data and renders a
// view, and its loading.tsx renders the same view from sample data, so the
// skeleton is the page's size line for line. If either stopped rendering
// the view, the two would drift apart and the page would jump when it
// arrives. And no section skeleton goes back to the old pulsing shapes.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const DASHBOARD = path.join(import.meta.dirname, "../../app/(app)/dashboard");
const read = (file: string) => readFileSync(path.join(DASHBOARD, file), "utf8");

/** loading.tsx → the view it draws, and the file that draws it for the page. */
const VIEWS = [
  {
    loading: "[workspace]/analytics/loading.tsx",
    view: "AnalyticsView",
    page: "[workspace]/analytics/page.tsx",
  },
  {
    loading: "[workspace]/barcodes/(list)/loading.tsx",
    view: "BarcodesListBody",
    page: "barcodes/_components/barcodes-list-view.tsx",
  },
  {
    loading: "[workspace]/codes/(list)/loading.tsx",
    view: "CodesList",
    page: "codes/_components/codes-view.tsx",
  },
  {
    loading: "[workspace]/codes/[id]/(code)/loading.tsx",
    view: "OverviewTabView",
    page: "codes/[id]/_components/overview-tab.tsx",
  },
  {
    loading: "[workspace]/files/loading.tsx",
    view: "FilesView",
    page: "[workspace]/files/page.tsx",
  },
  {
    loading: "[workspace]/pages/(list)/loading.tsx",
    view: "PagesListView",
    page: "[workspace]/pages/(list)/page.tsx",
  },
  {
    loading: "[workspace]/pages/[id]/responses/loading.tsx",
    view: "ResponsesView",
    page: "[workspace]/pages/[id]/responses/page.tsx",
  },
  {
    loading: "[workspace]/themes/loading.tsx",
    view: "ThemesView",
    page: "[workspace]/themes/page.tsx",
  },
];

/** The sections whose skeletons are drawn through the clean wrapper. */
const SECTIONS = ["analytics", "barcodes", "codes", "files", "pages", "themes"];

function loadingFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return loadingFiles(full);
    return entry.name === "loading.tsx" ? [full] : [];
  });
}

describe("dashboard section skeletons", () => {
  it.each(VIEWS)(
    "$loading draws $view, as the page does",
    ({ loading, view, page }) => {
      const element = new RegExp(`<${view}[\\s>]`);
      expect(read(page)).toMatch(element);
      expect(read(loading)).toMatch(element);
    },
  );

  it.each(
    SECTIONS.flatMap((section) =>
      loadingFiles(path.join(DASHBOARD, "[workspace]", section)),
    ).map((file) => path.relative(DASHBOARD, file)),
  )("%s has no pulsing placeholders", (file) => {
    const source = read(file);
    expect(source).not.toContain("components/ui/skeleton");
    expect(source).not.toContain("animate-pulse");
  });
});
