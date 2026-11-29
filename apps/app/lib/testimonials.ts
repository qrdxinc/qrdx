// The people on the home page's "People" wall
// (components/sections/home/testimonials-section.tsx): short posts from
// named people, each linked to the real post. An entry goes live only once
// the person has approved it, and the record of that approval lives here.
//
// Rules, which tests/testimonials.test.tsx enforces:
// - Production (Vercel's production deployment, or a production build
//   anywhere else) renders only entries with `approved: true` and a
//   `postUrl`, and the section is absent while fewer than three qualify.
// - A draft (`draft: true`) renders only outside production, labelled
//   "Draft, awaiting approval".
// - No role, company, handle or network is written for anyone until the
//   person supplies it, and never for an unapproved entry.
// - An approved entry's text is the text of the real post at `postUrl`.

export type TestimonialNetwork = "x" | "linkedin" | "other";

export interface Testimonial {
  id: string;
  name: string;
  /** "@handle" on the network, or null until the person gives one. */
  handle: string | null;
  network: TestimonialNetwork | null;
  /** The real post this card links to; null until it exists. */
  postUrl: string | null;
  /** The post's text, or "" while there is none to show. */
  text: string;
  /** A photo under public/, or null for an initials avatar. */
  photo: string | null;
  role: string | null;
  company: string | null;
  /** A draft written for the person, not yet their own words. */
  draft: boolean;
  /** The person said yes to this text going live. */
  approved: boolean;
  /** When, as an ISO date: "2026-12-03". */
  approvedAt: string | null;
  /** How: "email 2026-12-03", "DM on X". */
  approvedVia: string | null;
}

// The entries live in the private marketing site, not in this public repo:
// people's names and words go here only once they are approved and posted.
export const TESTIMONIALS: readonly Testimonial[] = [];

/** The section stays hidden in production below this many approved entries. */
export const MIN_APPROVED = 3;

/** An entry production may show: approved, with the post it quotes. */
export const isPublishable = (entry: Testimonial): boolean =>
  entry.approved && !entry.draft && Boolean(entry.postUrl);

/**
 * The entries a build shows. In production only publishable ones, and none
 * at all below MIN_APPROVED; elsewhere the drafts too, so the layout can be
 * judged with real names.
 */
export function visibleTestimonials(
  entries: readonly Testimonial[],
  production: boolean,
): Testimonial[] {
  if (!production) return [...entries];
  const live = entries.filter(isPublishable);
  return live.length >= MIN_APPROVED ? live : [];
}

/** "Ada Lovelace" → "AL", for the avatar without a photo. */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "";
  return (first + last).toUpperCase();
}
