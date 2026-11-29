// /pricing in the marketing frame (components/sections/frame.ts): the plan
// cells on the quiet zone's padding, each with a code at its plan's
// error-correction level behind the price (or at the cell's foot in the
// four-column row), the guarantee going straight from its strip to its h2,
// left-aligned heading blocks without a backdrop, and the compare table and
// the questions as ruled rows.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import {
  CELL_PAD,
  RAIL_INSET,
  TEXT_CELL_PAD,
} from "@/components/sections/frame";
import { ComparisonTable } from "@/components/sections/pricing/comparison-table";
import { GuaranteeBlock } from "@/components/sections/pricing/guarantee-block";
import {
  PLAN_CODE_LEVELS,
  PlanCode,
} from "@/components/sections/pricing/plan-code";
import { PricingFaq } from "@/components/sections/pricing/pricing-faq";
import { FRAME_LABEL } from "@/components/sections/type-scale";
import en from "@/messages/en.json";
import { renderIntl } from "../support/intl";

vi.mock("@repo/auth/client", () => ({
  authClient: { useSession: () => ({ data: null, isPending: false }) },
}));

const { PricingSection } = await import(
  "@/components/sections/pricing-section"
);

const count = (html: string, needle: string) => html.split(needle).length - 1;
const classes = (value: string) => value.split(/\s+/).filter(Boolean);
const hasClasses = (html: string, value: string) =>
  classes(value).every((cls) => html.includes(cls));

/** The 128 px box every pricing set draws in (generated/ascii/pricing-*). */
const CODE_BOX = "width:128px;height:128px";

describe("the plan cells", () => {
  const html = renderIntl(
    <QueryClientProvider client={new QueryClient()}>
      <PricingSection
        currency="USD"
        currentPlan={null}
        description="Plans"
        highlights={{ free: ["a"], pro: ["b"], business: ["c"] }}
      />
    </QueryClientProvider>,
  );

  it("sit in a ruled grid rail to rail, on the quiet zone's padding", () => {
    expect(html).toContain("grid gap-px bg-border");
    expect(hasClasses(html, RAIL_INSET)).toBe(true);
    // Free, Pro, Business and Enterprise.
    expect(count(html, CELL_PAD)).toBeGreaterThanOrEqual(4);
    expect(html).not.toContain("px-4 py-8");
  });

  it("each carry a real code at the plan's error-correction level, Enterprise at H", () => {
    expect(PLAN_CODE_LEVELS).toEqual({ free: "L", pro: "M", business: "Q" });
    // Two places per cell, one shown at a time: behind the price below xl,
    // at the cell's foot from xl.
    expect(count(html, CODE_BOX)).toBe(8);
    expect(count(html, "xl:hidden")).toBe(4);
    expect(count(html, "xl:block")).toBe(4);
    for (const level of ["L", "M", "Q", "H"] as const) {
      for (const place of ["price", "foot"] as const) {
        const code = renderIntl(<PlanCode level={level} place={place} />);
        // Server-rendered as the still frame, hidden from readers, at an
        // ornament's opacity.
        expect(code).toContain('aria-hidden="true"');
        expect(code).toContain("<pre");
        expect(code).toContain(CODE_BOX);
        expect(code).toContain("opacity-40");
      }
    }
  });

  it("put the code behind the price: before it, inside the same block", () => {
    const price = html.indexOf("$0");
    const behind = html.lastIndexOf("xl:hidden", price);
    expect(behind).toBeGreaterThan(-1);
    // Nothing else (no button, no rule) between the code and the price.
    const between = html.slice(behind, price);
    expect(between).not.toContain("<button");
    expect(between).not.toContain("<hr");
  });

  it("mark the recommended plan with a tint of the foreground at 4 % and a plain label", () => {
    expect(count(html, "var(--foreground)_4%")).toBe(1);
    expect(html).toContain(en.pricing.cards.recommended);
    // The accent is for actions: the label and the savings are monochrome.
    expect(html).not.toContain("emerald");
  });

  it("open with a plain hero: no backdrop canvas beyond the codes", () => {
    expect(count(html, "<canvas")).toBe(8);
  });
});

describe("the guarantee block", () => {
  const html = renderIntl(<GuaranteeBlock />);
  const band = html.indexOf('data-frame="band"');
  const strip = html.indexOf('data-frame="strip"');
  const heading = html.indexOf('id="guarantee"');

  it("goes straight from the strip to the h2, with nothing in the band and no backdrop", () => {
    expect(band).toBeGreaterThan(-1);
    expect(band).toBeLessThan(strip);
    expect(strip).toBeLessThan(heading);
    expect(html.slice(band, strip)).not.toContain("[ ");
    expect(html.slice(strip, heading)).not.toContain("<p");
    expect(html).not.toContain("<canvas");
  });

  it("says in its lede that it holds on every plan, including Free", () => {
    expect(en.pricing.guarantee.lede).toContain(en.pricing.guarantee.eyebrow);
    expect(html.indexOf(en.pricing.guarantee.lede)).toBeGreaterThan(heading);
    expect(count(html, en.pricing.guarantee.eyebrow)).toBe(1);
  });

  it("lays the six promises out as cells on the quiet zone's padding", () => {
    expect(count(html, CELL_PAD)).toBe(6);
    expect(html).not.toContain("px-4 py-6");
  });
});

describe("the compare table", () => {
  const html = renderIntl(
    <ComparisonTable
      groups={[
        {
          title: "Price",
          rows: [
            {
              feature: "Price",
              values: { free: "$0", pro: "$5", business: "$15" },
            },
            {
              feature: "Scans",
              hint: "Never paused",
              values: { free: true, pro: true, business: false },
            },
          ],
        },
      ]}
    />,
  );

  it("has a left-aligned heading block without a backdrop", () => {
    expect(html).not.toContain("text-center");
    expect(html).not.toContain("<canvas");
  });

  it("is ruled rows rail to rail, the cells on the frame's padding", () => {
    expect(count(html, "border-t")).toBeGreaterThanOrEqual(3);
    expect(html).not.toContain('"p-4');
    expect(html).toContain("px-6 py-4");
    expect(html).toContain("md:px-8");
  });

  it("labels its groups like the frame's strips", () => {
    expect(hasClasses(html, FRAME_LABEL)).toBe(true);
  });

  it("keeps its sticky feature column off the rail, so the rail shows", () => {
    expect(html).toContain("pl-px");
    expect(html).not.toContain("sticky left-0");
    expect(count(html, "sticky left-px")).toBeGreaterThanOrEqual(2);
  });
});

describe("the pricing questions", () => {
  const html = renderIntl(
    <PricingFaq
      faqs={[
        { question: "What happens if I cancel?", answer: "Nothing stops." },
        { question: "Do scans count?", answer: "No." },
      ]}
    />,
  );

  it("has a left-aligned heading block without a backdrop", () => {
    expect(html).not.toContain("text-center");
    expect(html).not.toContain("<canvas");
  });

  it("is two ruled cells: the figure and the support line, then the rows", () => {
    expect(html).toContain("grid gap-px bg-border");
    expect(hasClasses(html, TEXT_CELL_PAD)).toBe(true);
    expect(html).toContain("divide-y");
    expect(count(html, "<details")).toBe(2);
    expect(html).not.toContain("max-w-5xl");
  });
});
