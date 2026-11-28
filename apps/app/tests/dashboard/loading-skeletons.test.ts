// Every section of a workspace (app/(app)/dashboard/[workspace]/<section>)
// has its own loading.tsx shaped like that section, so navigating never
// flashes Home's skeleton over a list or a form. A new section without one
// inherits Home's and shows up here. Each skeleton sits in LoadingRegion,
// which carries aria-busy and the "Loading…" text for screen readers.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const WORKSPACE = path.join(
  import.meta.dirname,
  "../../app/(app)/dashboard/[workspace]",
);

/** The sections: the folders under [workspace] that hold a page. */
const SECTIONS = readdirSync(WORKSPACE, { withFileTypes: true })
  .filter(
    (entry) =>
      entry.isDirectory() &&
      existsSync(path.join(WORKSPACE, entry.name, "page.tsx")),
  )
  .map((entry) => entry.name)
  .sort();

/** Every loading.tsx under [workspace], as paths relative to it. */
function loadingFiles(dir: string, at = ""): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const relative = at ? `${at}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      return loadingFiles(path.join(dir, entry.name), relative);
    }
    return entry.name === "loading.tsx" ? [relative] : [];
  });
}

describe("dashboard loading skeletons", () => {
  it("finds the sections", () => {
    expect(SECTIONS).toEqual(
      expect.arrayContaining([
        "analytics",
        "barcodes",
        "codes",
        "files",
        "pages",
        "settings",
        "themes",
      ]),
    );
  });

  it.each(SECTIONS)("gives %s its own loading.tsx", (section) => {
    expect(existsSync(path.join(WORKSPACE, section, "loading.tsx"))).toBe(true);
  });

  it.each(loadingFiles(WORKSPACE))(
    "%s renders inside LoadingRegion",
    (file) => {
      const source = readFileSync(path.join(WORKSPACE, file), "utf8");
      expect(source).toMatch(
        /import \{[^}]*\bLoadingRegion\b[^}]*\} from "@\/app\/\(app\)\/dashboard\/_components\/loading-skeletons"/,
      );
      expect(source).toMatch(/<LoadingRegion[\s>]/);
    },
  );
});
