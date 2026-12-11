// A navigation shows the first loading.tsx on the way down to the page it
// opens, and Next's prefetch stops at that boundary too, so a loading.tsx
// is the skeleton of the pages in its own folder and nothing else: one in a
// folder above another page would be the skeleton shown on the way to that
// page (the codes list's bars while one code loads). A list with detail
// pages under it (codes, pages, barcodes, webhooks, integrations…) keeps
// its page and skeleton in a route group ((list), (code), (editor)…), which
// keeps the URL and wraps that page alone. This holds every loading.tsx in
// the app, in both root layouts, to it.
import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const APP = path.join(import.meta.dirname, "../../app");

/** Every folder under app/ holding a file named `name`, relative to app/. */
function foldersWith(name: string, dir = APP, at = ""): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (!entry.isDirectory()) return entry.name === name ? [at] : [];
    const relative = at ? `${at}/${entry.name}` : entry.name;
    return foldersWith(name, path.join(dir, entry.name), relative);
  });
}

const PAGES = foldersWith("page.tsx");
const LOADING = foldersWith("loading.tsx").sort();

/** Pages a skeleton above them is right for, and why. */
const SAME_VIEW: Record<string, string[]> = {
  // /barcodes/new is the Barcodes list with the new-barcode dialog open.
  "(app)/dashboard/[workspace]/barcodes/(list)": [
    "(app)/dashboard/[workspace]/barcodes/(list)/new",
  ],
};

describe("loading boundaries", () => {
  it("finds the app's skeletons", () => {
    expect(LOADING).toEqual(
      expect.arrayContaining([
        "(app)/dashboard/[workspace]/codes/(list)",
        "(app)/dashboard/[workspace]/codes/[id]/(code)",
        "(app)/dashboard/[workspace]/settings/webhooks/(list)",
        "(app)/settings/integrations/(list)",
        "[lang]/(home)/ai/(chat)",
      ]),
    );
  });

  it.each(LOADING)("keeps %s to the pages in its own folder", (folder) => {
    const below = PAGES.filter(
      (page) =>
        page.startsWith(`${folder}/`) && !SAME_VIEW[folder]?.includes(page),
    );
    expect(below).toEqual([]);
  });
});
