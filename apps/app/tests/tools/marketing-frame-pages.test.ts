// The tools, integrations and compare pages in the marketing frame
// (DECISIONS 14 and 16 of the 29 Nov redesign): a section's heading is
// left-aligned and carries no generic texture behind it. Only the tool
// pages' hero, ToolHero, still takes a pattern, the quiet `scan` one.

import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const APP = path.resolve(__dirname, "../..");
const FILES = [
  "app/[lang]/(home)/tools/page.tsx",
  "app/[lang]/(home)/tools/bulk/page.tsx",
  "app/[lang]/(home)/tools/scan-checker/page.tsx",
  "app/[lang]/(home)/tools/print-size/page.tsx",
  "app/[lang]/(home)/integrations/page.tsx",
  "app/[lang]/(home)/integrations/[slug]/page.tsx",
  "app/[lang]/(home)/integrations/components/integrations-hero.tsx",
  "app/[lang]/(home)/integrations/components/integrations-more.tsx",
  "app/[lang]/(home)/compare/page.tsx",
  "app/(app)/(home)/compare/[slug]/page.tsx",
  "components/sections/compare/compare-alternatives.tsx",
  "components/sections/compare/compare-features.tsx",
  "components/sections/compare/compare-guide.tsx",
  "components/sections/compare/compare-hero.tsx",
  "components/sections/compare/compare-migrate.tsx",
  "components/sections/compare/compare-others.tsx",
  "components/sections/compare/compare-table.tsx",
  "components/sections/tools/faq-list.tsx",
];
const read = (file: string) => readFileSync(path.join(APP, file), "utf8");

describe("the tools, integrations and compare pages", () => {
  it.each(FILES)("%s draws no generic texture", (file) => {
    const source = read(file);
    expect(source).not.toMatch(
      /pattern=["{]?"?(topo|rain|halo|ramp|noise|wave)/,
    );
    expect(source).not.toMatch(/<(AsciiField|MeshGradient|GridLines)\b/);
  });

  it.each(FILES)("%s left-aligns its section headings", (file) => {
    const source = read(file);
    expect(source).not.toMatch(/SECTION_TITLE, "text-center"/);
    expect(source).not.toContain('align="center"');
  });

  it("gives the FAQ list no texture unless a page asks for one", () => {
    expect(read("components/sections/tools/faq-list.tsx")).toMatch(
      /export function FaqList\(\{ title, faqs, pattern \}/,
    );
  });
});
