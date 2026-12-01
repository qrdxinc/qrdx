// The shared hero and FAQ in the frame (lane d), which /mcp, /scan and the
// bot pages render: a plain centred hero closed by a ruled row; a
// left-aligned heading, then ruled cells with no radius. (The product pages'
// demos were tested here too; they're the site's now.)

import { describe, expect, it, vi } from "vitest";
import { CELL_PAD, RAIL_INSET } from "@/components/sections/frame";
import { FaqList } from "@/components/sections/tools/faq-list";
import { HeroFacts, ToolHero } from "@/components/sections/tools/tool-hero";
import { renderIntl } from "../support/intl";

vi.mock("next/navigation", () => ({
  usePathname: () => "/mcp",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const classes = (value: string) => value.split(/\s+/).filter(Boolean);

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
