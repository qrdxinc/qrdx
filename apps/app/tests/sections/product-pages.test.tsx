// The product, generator and type pages in the frame (lane d): the demos'
// facts are counted from real codes, the API demo streams the API's real
// response, and the shared hero and FAQ have the frame's anatomy (a plain
// centred hero closed by a ruled row; a left-aligned heading, then ruled
// cells with no radius).

import { getQRModuleCount } from "qrdx";
import type { ErrorLevel } from "qrdx/types";
import { describe, expect, it, vi } from "vitest";
import { qrImageQuerySchema } from "@/app/api/v1/qr/_lib/query";
import { CELL_PAD, RAIL_INSET } from "@/components/sections/frame";
import {
  countNodes,
  parseSvg,
  svgLines,
  viewBoxOf,
} from "@/components/sections/product/api-response";
import {
  PRINTED_CODE,
  symbolFact,
  symbolSize,
} from "@/components/sections/product/product-code";
import { FaqList } from "@/components/sections/tools/faq-list";
import { HeroFacts, ToolHero } from "@/components/sections/tools/tool-hero";
import { renderQrSvg } from "@/lib/qr-render";
import { renderIntl } from "../support/intl";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dynamic-qr-code",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const classes = (value: string) => value.split(/\s+/).filter(Boolean);

/** The image API's answer to `data=<data>&format=svg`, as the route renders it. */
function apiSvg(data: string): { svg: string; level: ErrorLevel } {
  const { format: _format, ...options } = qrImageQuerySchema.parse({
    data,
    format: "svg",
  });
  return { svg: renderQrSvg(options), level: options.level };
}

describe("the API demo's response", () => {
  const { svg } = apiSvg("https://qrdx.dev");
  const tree = parseSvg(svg);

  it("holds every element of the real response, in document order", () => {
    const opening = svg.match(/<[a-zA-Z][^>]*>/g) ?? [];
    expect(countNodes(tree)).toBe(opening.length);
    const lines = svgLines(tree);
    expect(lines).toEqual(opening);
    expect(lines[0]?.startsWith("<svg")).toBe(true);
  });

  it("reads the response's own viewBox", () => {
    const declared = svg.match(/viewBox="([^"]+)"/)?.[1];
    expect(viewBoxOf(tree)).toBe(declared);
  });

  it("draws the modules as shapes inside a group, after the background", () => {
    const root = tree.children.find((child) => child.tag === "svg");
    const group = root?.children.find((child) => child.tag === "g");
    expect(group).toBeDefined();
    // A real code: far more modules than a sketch would draw.
    expect(group?.children.length).toBeGreaterThan(100);
    const background = root?.children.find((child) => child.tag === "rect");
    expect(background && group && background.n < group.n).toBe(true);
  });
});

describe("the corner facts", () => {
  it("count the printed code's modules at the level it is drawn at", () => {
    const modules = getQRModuleCount({ ...PRINTED_CODE, margin: 0 });
    expect(symbolFact(PRINTED_CODE)).toBe(`${modules}×${modules} · M`);
    // A real symbol size: 21 modules, plus 4 for each version above 1.
    expect((modules - 21) % 4).toBe(0);
  });

  it("count the API response's modules without naming a level", () => {
    const data = "https://qrdx.dev";
    const { level } = apiSvg(data);
    const modules = getQRModuleCount({ value: data, level, margin: 0 });
    expect(symbolSize({ value: data, level })).toBe(`${modules}×${modules}`);
  });
});

describe("the tool hero", () => {
  const crumbs = [
    { name: "Home", path: "/" },
    { name: "Dynamic QR code generator", path: "/dynamic-qr-code" },
  ];

  it("is plain by default: no texture behind it", () => {
    const html = renderIntl(
      <ToolHero crumbs={crumbs} title="Title" intro={["Intro."]} />,
    );
    expect(html).not.toContain("data-backdrop");
    expect(html).not.toContain("<canvas");
    expect(html).toContain("text-center");
  });

  it("closes with a ruled row of facts, rail to rail, without a radius", () => {
    const facts = ["One", "Two", "Three", "Four"];
    const html = renderIntl(
      <ToolHero
        crumbs={crumbs}
        title="Title"
        intro={["Intro."]}
        below={<HeroFacts facts={facts} />}
      />,
    );
    for (const fact of facts) expect(html).toContain(fact);
    for (const cls of classes(RAIL_INSET)) expect(html).toContain(cls);
    for (const cls of classes(CELL_PAD)) expect(html).toContain(cls);
    expect(html).toContain("gap-px bg-border");
    expect(html).toContain("md:grid-cols-4");
    expect(html).not.toMatch(/rounded-(?:md|lg|xl|2xl)/);
  });
});

describe("the FAQ", () => {
  const faqs = [
    { question: "Is it free?", answer: "Yes." },
    { question: "Does it expire?", answer: "No." },
  ];
  const html = renderIntl(<FaqList title="Questions" faqs={faqs} />);

  it("opens with a left-aligned heading and no texture", () => {
    expect(html).toContain('data-frame="strip"');
    expect(html).not.toContain("text-center");
    expect(html).not.toContain("<canvas");
  });

  it("lays the questions out as ruled cells, rail to rail, without a radius", () => {
    for (const cls of classes(RAIL_INSET)) expect(html).toContain(cls);
    expect(html).toContain("gap-px bg-border");
    expect(html.split("<details").length - 1).toBe(faqs.length);
    expect(html).not.toMatch(/rounded-(?:lg|xl|2xl)/);
    expect(html).toContain("mailto:");
  });
});
