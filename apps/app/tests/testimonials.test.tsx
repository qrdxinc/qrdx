// The "People" wall (components/sections/home/testimonials-section.tsx,
// lib/testimonials.ts): no draft or unapproved entry can reach a
// production render, the section is absent below three approved entries,
// and every approved entry carries its post and its approval record. No
// role or company is written for anyone who hasn't approved.
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  initials,
  isPublishable,
  MIN_APPROVED,
  TESTIMONIALS,
  type Testimonial,
  visibleTestimonials,
} from "@/lib/testimonials";
import en from "@/messages/en.json";
import { renderIntl } from "./support/intl";

const render = renderIntl;

const approved = (
  id: string,
  extra: Partial<Testimonial> = {},
): Testimonial => ({
  id,
  name: `Person ${id}`,
  handle: "@person",
  network: "x",
  postUrl: `https://x.com/person/status/${id}`,
  text: `A real post, ${id}.`,
  photo: null,
  role: null,
  company: null,
  draft: false,
  approved: true,
  approvedAt: "2026-12-03",
  approvedVia: "email 2026-12-03",
  ...extra,
});

const DRAFT_LABEL = en.home.people.draft;

describe("the live data", () => {
  it("has the six people, named, and nothing invented for them", () => {
    expect(TESTIMONIALS.map((entry) => entry.name)).toEqual([
      "Debaditya Sen",
      "Pranav Yellayi",
      "Thirumuru Sasank",
      "Arushi Jain",
      "Vishal Garg",
      "Bodhisatta Das",
    ]);
    for (const entry of TESTIMONIALS) {
      // A draft and an approval never both hold.
      expect(entry.approved && entry.draft).toBe(false);
      // Nothing is written for a person who hasn't approved.
      if (!entry.approved) {
        expect(entry.role).toBeNull();
        expect(entry.company).toBeNull();
      }
    }
  });

  it("records every approval with its post, date and channel", () => {
    for (const entry of TESTIMONIALS.filter((e) => e.approved)) {
      expect(entry.postUrl).toMatch(/^https:\/\//);
      expect(entry.approvedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(entry.approvedVia).toBeTruthy();
      expect(entry.draft).toBe(false);
    }
  });
});

describe("what a build shows", () => {
  it("outside production: every entry, drafts included", () => {
    expect(visibleTestimonials(TESTIMONIALS, false)).toHaveLength(
      TESTIMONIALS.length,
    );
  });

  it("in production: only publishable entries, and none below the minimum", () => {
    expect(visibleTestimonials(TESTIMONIALS, true)).toEqual([]);
    const two = [approved("1"), approved("2"), ...TESTIMONIALS];
    expect(visibleTestimonials(two, true)).toEqual([]);
    const three = [
      approved("1"),
      approved("2"),
      approved("3"),
      ...TESTIMONIALS,
    ];
    expect(visibleTestimonials(three, true).map((e) => e.id)).toEqual([
      "1",
      "2",
      "3",
    ]);
    expect(MIN_APPROVED).toBe(3);
  });

  it("never counts an approval without a post, or a draft", () => {
    expect(isPublishable(approved("1", { postUrl: null }))).toBe(false);
    expect(isPublishable(approved("1", { draft: true }))).toBe(false);
    expect(isPublishable(approved("1", { approved: false }))).toBe(false);
    expect(isPublishable(approved("1"))).toBe(true);
  });

  it("makes initials for the avatar without a photo", () => {
    expect(initials("Debaditya Sen")).toBe("DS");
    expect(initials("Cher")).toBe("C");
  });
});

describe("the section", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("renders nothing in production with the live data", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    const { TestimonialsSection } = await import(
      "@/components/sections/home/testimonials-section"
    );
    const html = render(createElement(TestimonialsSection));
    expect(html).toBe("");
  });

  it("renders nothing in a production build outside Vercel (self-hosted)", async () => {
    vi.stubEnv("VERCEL_ENV", undefined);
    vi.stubEnv("NODE_ENV", "production");
    const { TestimonialsSection } = await import(
      "@/components/sections/home/testimonials-section"
    );
    expect(render(createElement(TestimonialsSection))).toBe("");
  });

  it("in production shows approved posts only, never a draft, even when forced", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    const { TestimonialsSection } = await import(
      "@/components/sections/home/testimonials-section"
    );
    const entries = [
      approved("1"),
      approved("2"),
      approved("3"),
      ...TESTIMONIALS,
    ];
    const html = render(createElement(TestimonialsSection, { entries }));
    expect(html).toContain("A real post, 1.");
    expect(html).toContain('href="https://x.com/person/status/1"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).not.toContain(DRAFT_LABEL);
    for (const entry of TESTIMONIALS) {
      expect(html).not.toContain(entry.name);
      expect(html).not.toContain(entry.text.slice(0, 40));
    }
    // With too few approved, nothing at all, whatever the drafts.
    const few = render(
      createElement(TestimonialsSection, {
        entries: [approved("1"), ...TESTIMONIALS],
      }),
    );
    expect(few).toBe("");
  });

  it("outside production shows the drafts, labelled, as initials, without a link", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    const { TestimonialsSection } = await import(
      "@/components/sections/home/testimonials-section"
    );
    const html = render(createElement(TestimonialsSection));
    expect(html.split(DRAFT_LABEL).length - 1).toBe(TESTIMONIALS.length);
    expect(html).toContain("Debaditya Sen");
    expect(html).toContain(">DS<");
    expect(html).not.toContain("<a ");
    const empty = render(
      createElement(TestimonialsSection, {
        entries: [{ ...(TESTIMONIALS[0] as Testimonial), text: "" }],
      }),
    );
    expect(empty).toContain(en.home.people.quoteToCome);
  });
});
