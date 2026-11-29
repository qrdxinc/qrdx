// The abstract ornaments (components/sections/tools/ornament.tsx) show at
// 40 % in every placement, a cell's or a heading's (DECISIONS 17).

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SectionOrnament } from "@/components/sections/tools/ornament";

const classOf = (html: string) =>
  html.match(/data-ornament="[^"]+"/) && html.match(/class="([^"]*)"/)?.[1];

describe("the section ornament", () => {
  it("is at 40 % in a cell", () => {
    const html = renderToStaticMarkup(<SectionOrnament name="bulk" />);
    expect(classOf(html)?.split(" ")).toContain("opacity-40");
  });

  it("is at 40 % in a heading, placed so the block keeps its height", () => {
    const html = renderToStaticMarkup(
      <SectionOrnament name="scan-score" placement="heading" />,
    );
    const classes = classOf(html)?.split(" ") ?? [];
    expect(classes).toContain("opacity-40");
    expect(classes).toContain("absolute");
  });
});
