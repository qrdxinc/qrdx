// Every workspace settings page (app/(app)/dashboard/[workspace]/settings)
// shows its own skeleton while it loads. A navigation shows the first
// loading.tsx on the way down to the page, so a page's skeleton must sit in
// the page's own folder and no folder above a page may hold one: a
// loading.tsx beside a list page (webhooks, API keys & apps) would also be
// the one shown on the way to that list's detail pages. The list pages and
// General therefore live in route groups with their skeletons ((list),
// (general)), which keep the URLs.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SETTINGS = path.join(
  import.meta.dirname,
  "../../app/(app)/dashboard/[workspace]/settings",
);

/** Every file named `name` under settings, as folders relative to it. */
function foldersWith(name: string, dir = SETTINGS, at = ""): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (!entry.isDirectory()) return entry.name === name ? [at] : [];
    const relative = at ? `${at}/${entry.name}` : entry.name;
    return foldersWith(name, path.join(dir, entry.name), relative);
  });
}

const PAGES = foldersWith("page.tsx").sort();
const LOADING = foldersWith("loading.tsx").sort();

/** The folders a page's path goes through, from settings down to the page's own. */
const ancestors = (folder: string) =>
  folder
    .split("/")
    .filter(Boolean)
    .map((_, index, parts) => parts.slice(0, index).join("/"));

describe("workspace settings skeletons", () => {
  it("finds the settings pages", () => {
    expect(PAGES).toEqual(
      expect.arrayContaining([
        "(general)",
        "team",
        "usage",
        "domains",
        "developers/(list)",
        "developers/new",
        "developers/[id]",
        "webhooks/(list)",
        "webhooks/[id]",
        "sso",
        "clients",
        "audit-log",
      ]),
    );
  });

  it.each(PAGES)("gives %s a loading.tsx of its own", (folder) => {
    expect(LOADING).toContain(folder);
  });

  it.each(PAGES)("puts no other page's skeleton above %s", (folder) => {
    const above = ancestors(folder).filter((dir) => LOADING.includes(dir));
    expect(above).toEqual([]);
  });

  it.each(LOADING)("draws %s inside LoadingRegion", (folder) => {
    const source = readFileSync(
      path.join(SETTINGS, folder, "loading.tsx"),
      "utf8",
    );
    expect(source).toMatch(/<LoadingRegion[\s>]/);
    // The busy region measures the page's own parts; the old pulse is gone.
    expect(source).not.toContain("components/ui/skeleton");
  });

  it("keeps no skeleton beside a folder that only groups pages", () => {
    expect(existsSync(path.join(SETTINGS, "loading.tsx"))).toBe(false);
  });
});
