// One type scale for every marketing page, taken from the home page
// (components/sections/hero-section.tsx and the sections under
// components/sections/home): a page has one title, each section opens with
// the same heading and lede, and the items inside use the same small title.
// The pages compose these with their own alignment (text-center, text-left).
// The frame's distances are next door in frame.ts.

/** The page's h1, in the hero. */
export const PAGE_TITLE =
  "text-4xl font-semibold tracking-tighter text-balance md:text-5xl";

/**
 * A section's h2, under its strip (section-strip.tsx): 44 px on a 48 px line
 * from md. One colour, no accent word.
 */
export const SECTION_TITLE =
  "text-3xl font-medium tracking-tighter text-balance md:text-[2.75rem] md:leading-[1.1]";

/** The one-line lede under a section's h2. */
export const SECTION_LEDE = "font-medium text-muted-foreground text-pretty";

/** The title of an item inside a section: a row, a tile, a column. */
export const ITEM_TITLE = "font-medium tracking-tight text-foreground";

/**
 * Mono labels on the frame itself: the strips' numbers and names, and a
 * band's fact about its section. 12 px on a 16 px line, uppercase.
 */
export const FRAME_LABEL = "font-mono text-xs uppercase tracking-wider";
