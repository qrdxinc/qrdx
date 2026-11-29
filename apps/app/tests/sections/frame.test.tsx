// The frame every marketing section lays out in (components/sections/frame.ts,
// section-strip.tsx, section-header.tsx, type-scale.ts): the quiet band and
// the strip between sections, the marks on the rails, the heading block's
// gaps and the type, all in the theme's spacing tokens.

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import * as frame from "@/components/sections/frame";
import { SectionHeader } from "@/components/sections/section-header";
import { QuietBand, SectionStrip } from "@/components/sections/section-strip";
import { FRAME_LABEL, SECTION_TITLE } from "@/components/sections/type-scale";

const count = (html: string, needle: string) => html.split(needle).length - 1;
const classes = (value: string) => value.split(/\s+/).filter(Boolean);

describe("the frame's steps", () => {
  it("are Tailwind spacing tokens, never a hand-typed length", () => {
    for (const value of Object.values(frame)) {
      if (typeof value !== "string") continue;
      for (const cls of classes(value)) {
        // h-14, md:pt-8, mx-6: a utility with a plain token, or a measure in ch.
        expect(cls).toMatch(
          /^(?:md:)?(?:[a-z]+(?:-[a-z]+)?)-(?:\d+|\[\d+ch\])$/,
        );
        expect(cls).not.toMatch(/px|rem/);
      }
    }
  });

  it("name the symbol's own sizes: rail, quiet zone, finder, strip", () => {
    expect(frame.RAIL).toBe(6);
    expect(frame.QUIET).toBe(8);
    expect(frame.FINDER).toBe(14);
    expect(frame.STRIP_H).toBe(12);
    expect(frame.QUIET_BAND).toBe("h-8 md:h-14");
    expect(frame.STRIP).toBe("h-10 md:h-12");
  });
});

describe("the strip", () => {
  it("opens a section with the quiet band, then the ruled strip", () => {
    const html = renderToStaticMarkup(<SectionStrip label="Use cases" />);
    expect(html).toContain('data-frame="band"');
    expect(html).toContain('data-frame="strip"');
    expect(html.indexOf('data-frame="band"')).toBeLessThan(
      html.indexOf('data-frame="strip"'),
    );
    for (const cls of classes(frame.QUIET_BAND)) expect(html).toContain(cls);
    for (const cls of classes(frame.STRIP)) expect(html).toContain(cls);
    // Two rules of its own, both crossing the rails with a finder eye.
    expect(html).toContain("border-y");
    expect(count(html, 'data-mark="eye"')).toBe(4);
    // The band's rule crosses them with an alignment mark.
    expect(count(html, 'data-mark="align"')).toBe(2);
    // Mono, 12 px, uppercase.
    for (const cls of classes(FRAME_LABEL)) expect(html).toContain(cls);
    expect(html).toContain("Use cases");
  });

  it("can stand inside a section without the band", () => {
    const html = renderToStaticMarkup(<SectionStrip band={false} />);
    expect(html).not.toContain('data-frame="band"');
    expect(count(html, 'data-mark="eye"')).toBe(4);
  });

  it("shows the timing pattern unless an ornament replaces it", () => {
    const still = renderToStaticMarkup(<SectionStrip />);
    expect(count(still, "size-1")).toBe(28);
    const live = renderToStaticMarkup(
      <SectionStrip ornament={<i data-ornament="" />} />,
    );
    expect(live).toContain("data-ornament");
    expect(count(live, "size-1")).toBe(0);
  });

  it("writes a fact in the band's corner only when given one", () => {
    expect(renderToStaticMarkup(<QuietBand />)).not.toContain("[ ");
    expect(renderToStaticMarkup(<QuietBand fact="25×25 · H" />)).toContain(
      "25×25 · H",
    );
  });
});

describe("the section header", () => {
  const html = renderToStaticMarkup(
    <SectionHeader eyebrow="Features">
      <h2 className={SECTION_TITLE}>Everything around the QR code</h2>
      <p>One lede.</p>
    </SectionHeader>,
  );

  it("puts a finder under the strip, 4 units under the h2 and the quiet zone under the lede", () => {
    for (const cls of [
      ...classes(frame.HEADING_TOP),
      ...classes(frame.HEADING_BOTTOM),
      ...classes(frame.HEADING_GAP),
    ])
      expect(html).toContain(cls);
    expect(html).toContain(frame.LEDE_MEASURE.replace("max-w-", ""));
  });

  it("raises the h2 to 44 px on a 48 px line from md, in one colour", () => {
    expect(SECTION_TITLE).toContain("md:text-[2.75rem]");
    expect(SECTION_TITLE).toContain("md:leading-[1.1]");
    expect(SECTION_TITLE).not.toContain("text-primary");
  });

  it("takes the section's own animation in place of a pattern", () => {
    const own = renderToStaticMarkup(
      <SectionHeader pattern="scan" backdrop={<i data-backdrop="" />}>
        <h2>Title</h2>
      </SectionHeader>,
    );
    expect(own).toContain("data-backdrop");
    expect(own).not.toContain("<canvas");
  });
});
