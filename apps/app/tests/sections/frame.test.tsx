// The frame every marketing section lays out in (components/sections/frame.ts,
// section-strip.tsx, section-header.tsx, type-scale.ts): the quiet band and
// the strip between sections, the marks on the rails, the heading block's
// gaps and the type, all in the theme's spacing tokens.

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AsciiDivider } from "@/components/fx/ascii-divider";
import * as frame from "@/components/sections/frame";
import { SectionHeader } from "@/components/sections/section-header";
import {
  ORNAMENT_INK,
  QuietBand,
  SectionStrip,
  TimingLine,
} from "@/components/sections/section-strip";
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

  it("shows the timing pattern on the half-module grid unless an ornament replaces it", () => {
    const still = renderToStaticMarkup(<SectionStrip />);
    // 28 dark half-modules a unit apart, from md; the first 14 on phones.
    expect(count(still, "size-1")).toBe(28);
    expect(count(still, "hidden md:block")).toBe(14);
    expect(still).toContain("gap-1");
    expect(still).not.toContain("gap-[3px]");
    for (const cls of ORNAMENT_INK.split(" ")) expect(still).toContain(cls);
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

describe("the timing line", () => {
  it("runs rail to rail in the same vocabulary, quietly", () => {
    const html = renderToStaticMarkup(<TimingLine />);
    // A three-module run at each end (w-6), a light module, the two halves,
    // the middle mark (w-2) and one mark in each half: all at one ink.
    expect(count(html, "w-6")).toBe(2);
    expect(count(html, "w-2")).toBe(3);
    for (const cls of ORNAMENT_INK.split(" ")) expect(html).toContain(cls);
    expect(html).not.toContain("<canvas");
    expect(html).not.toMatch(/foreground\/(3|4|5|6|7|8|9)\d/);
  });

  it("is the divider between sections, ten units tall, rail to rail", () => {
    const html = renderToStaticMarkup(<AsciiDivider />);
    expect(html).toContain("h-10");
    expect(html).toContain("mx-6");
    // Full width outside, so a centring parent can't collapse it.
    expect(html).toMatch(/^<div class="w-full"/);
    expect(html).not.toContain("<canvas");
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

  it("is left-aligned by default, with the action on the lede's row", () => {
    const html = renderToStaticMarkup(
      <SectionHeader eyebrow="Plans" action={<a href="/x">All</a>}>
        <h2>Title</h2>
        <p>Lede.</p>
      </SectionHeader>,
    );
    expect(html).toContain("md:items-end md:justify-between");
    expect(html).not.toContain("items-center justify-center");
    expect(html).not.toContain("mx-auto");
    const centred = renderToStaticMarkup(
      <SectionHeader align="center">
        <h2>Title</h2>
      </SectionHeader>,
    );
    expect(centred).toContain("mx-auto");
  });

  it("has no backdrop unless a page still passes one", () => {
    const plain = renderToStaticMarkup(
      <SectionHeader>
        <h2>Title</h2>
      </SectionHeader>,
    );
    expect(plain).not.toContain("<canvas");
    expect(plain).not.toContain("overflow-hidden");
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
