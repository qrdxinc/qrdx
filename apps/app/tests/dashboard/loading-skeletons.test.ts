// Every section of a workspace (app/(app)/dashboard/[workspace]/<section>)
// has its own loading.tsx shaped like that section, and nothing sits as a
// loading boundary above them: a loading.tsx straight under [workspace]
// would be the first boundary on every section's path and the one a
// navigation shows, so the sections' own skeletons would never appear
// (Next's prefetch stops at the first loading boundary). Home's page and
// skeleton live together in the (home) route group, which keeps the URL
// and wraps Home alone. Each skeleton sits in LoadingRegion, which carries
// aria-busy and the "Loading…" text for screen readers.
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
        "(home)",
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

  it("keeps Home's page and skeleton in the (home) group, with no page or loading boundary straight under [workspace]", () => {
    expect(existsSync(path.join(WORKSPACE, "(home)/page.tsx"))).toBe(true);
    expect(existsSync(path.join(WORKSPACE, "(home)/loading.tsx"))).toBe(true);
    expect(existsSync(path.join(WORKSPACE, "page.tsx"))).toBe(false);
    expect(existsSync(path.join(WORKSPACE, "loading.tsx"))).toBe(false);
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
