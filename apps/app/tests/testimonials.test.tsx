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

// Fixture drafts with made-up names: the real entries are not in this repo.
const draft = (id: string, name: string, text: string): Testimonial => ({
  id,
  name,
  handle: null,
  network: null,
  postUrl: null,
  text,
  photo: null,
  role: null,
  company: null,
  draft: true,
  approved: false,
  approvedAt: null,
  approvedVia: null,
});
const DRAFTS: readonly Testimonial[] = [
  draft("a", "Ada Lovelace", "A draft quote written for Ada, not yet her own."),
  draft("b", "Grace Hopper", "A draft quote written for Grace, not yet hers."),
];

describe("the live data", () => {
  it("holds no draft or unapproved entry: names go here only once approved", () => {
    for (const entry of TESTIMONIALS) {
      expect(entry.draft).toBe(false);
      expect(entry.approved).toBe(true);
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
    expect(visibleTestimonials(DRAFTS, false)).toHaveLength(DRAFTS.length);
  });

  it("in production: only publishable entries, and none below the minimum", () => {
    expect(visibleTestimonials(DRAFTS, true)).toEqual([]);
    const two = [approved("1"), approved("2"), ...DRAFTS];
    expect(visibleTestimonials(two, true)).toEqual([]);
    const three = [approved("1"), approved("2"), approved("3"), ...DRAFTS];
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
    expect(initials("Ada Lovelace")).toBe("AL");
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
    const entries = [approved("1"), approved("2"), approved("3"), ...DRAFTS];
    const html = render(createElement(TestimonialsSection, { entries }));
    expect(html).toContain("A real post, 1.");
    expect(html).toContain('href="https://x.com/person/status/1"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).not.toContain(DRAFT_LABEL);
    for (const entry of DRAFTS) {
      expect(html).not.toContain(entry.name);
      expect(html).not.toContain(entry.text.slice(0, 40));
    }
    // With too few approved, nothing at all, whatever the drafts.
    const few = render(
      createElement(TestimonialsSection, {
        entries: [approved("1"), ...DRAFTS],
      }),
    );
    expect(few).toBe("");
  });

  it("outside production shows the drafts, labelled, as initials, without a link", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    const { TestimonialsSection } = await import(
      "@/components/sections/home/testimonials-section"
    );
    const html = render(
      createElement(TestimonialsSection, { entries: DRAFTS }),
    );
    expect(html.split(DRAFT_LABEL).length - 1).toBe(DRAFTS.length);
    expect(html).toContain("Ada Lovelace");
    expect(html).toContain(">AL<");
    expect(html).not.toContain("<a ");
    const empty = render(
      createElement(TestimonialsSection, {
        entries: [{ ...(DRAFTS[0] as Testimonial), text: "" }],
      }),
    );
    expect(empty).toContain(en.home.people.quoteToCome);
  });
});
