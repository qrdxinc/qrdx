// The frame's named steps. The theme's spacing unit is --spacing = 0.27rem
// (4.32 px, packages/design-system/styles/globals.css), and one QR module m
// is two units: Tailwind's `2`. Every distance on a marketing page is one of
// these tokens, never a hand-typed px: 1 (half a module), 2 (m), 4, 6 (the
// rails), 8 (the quiet zone, 4 m), 10, 14 (a finder pattern, 7 m), 16, 22,
// 30, 42 (a version-1 symbol, 21 m), 50 (version 2, 25 m), 58 (version 3,
// 29 m). The numbers are the steps the frame is built from (the CSS modules
// use them in calc()); the class strings are what a section composes with,
// so nobody types a size twice.

/** The rails stand this many units in from the shell's edges (3 m). */
export const RAIL = 6;
/** The quiet zone: 4 m. A cell's padding from md, the gap under a lede. */
export const QUIET = 8;
/** A finder pattern: 7 m. The band between sections, the gap under a strip. */
export const FINDER = 14;
/** A section strip's height from md: 6 m (5 m on phones). */
export const STRIP_H = 12;

/** The empty band between a section's last rule and the next strip. */
export const QUIET_BAND = "h-8 md:h-14";
/** The strip's own height. */
export const STRIP = "h-10 md:h-12";
/** Content that runs rail to rail (a ruled grid): inset by the rails. */
export const RAIL_INSET = "mx-6";
/** Strip to heading: a finder from md, the quiet zone on phones. */
export const HEADING_TOP = "pt-8 md:pt-14";
/** Heading to lede. */
export const HEADING_GAP = "gap-4";
/** Lede to content: the quiet zone. */
export const HEADING_BOTTOM = "pb-8";
/** The lede's measure. */
export const LEDE_MEASURE = "max-w-[44ch]";
/** A cell's padding: the quiet zone from md, 6 units on phones. */
export const CELL_PAD = "p-6 md:p-8";
/** A cell that holds only text: 10 units from md, 6 on phones so the text keeps its width. */
export const TEXT_CELL_PAD = "p-6 md:p-10";
/** A text column inside a cell. */
export const TEXT_MEASURE = "max-w-[52ch]";
