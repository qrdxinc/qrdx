// How community cards and their rows are laid out, shared by the cards
// (./item-card.tsx, a server component), the rows (./card-rail.tsx) and the
// placeholders that stand in for rows until they load
// (./deferred-community.tsx, in the browser). No imports, so the browser
// gets the classes and nothing else. The clean look's part of it (cells
// that share their hairlines, the grey stage, the tags) is
// styles/clean-community.css, by the qx-cm- classes here.

/**
 * A row that scrolls sideways: it runs from one side of the page's column
 * to the other, its cells sharing their hairlines, so the last card is cut
 * at the edge (and fades there while there's more), and snaps card by card
 * on touch.
 */
export const RAIL =
  "qx-cm-rail no-scrollbar flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain";

/** A card's box in a row: about four and a half across a wide screen. */
export const RAIL_CARD =
  "w-[68%] shrink-0 snap-start sm:w-[42%] md:w-[31%] lg:w-[23.5%] xl:w-[21.5%]";

/**
 * A ranked item's box: its card's width, with the room for its numeral
 * (RANK_ROOM, RANK_ROOM_WIDE) added on its left (content-box). So every
 * card in the row is the same size, and "10", whose numeral needs more
 * room, takes more of the row rather than shrinking its card. With the
 * one-digit room, an item is as wide as ever: 80% of the row on phones to
 * 27% on wide screens.
 */
export const RAIL_RANKED =
  "box-content w-[calc(80%-3rem)] shrink-0 snap-start sm:w-[calc(50%-3rem)] md:w-[calc(37%-4rem)] lg:w-[calc(29%-4rem)] xl:w-[calc(27%-4.5rem)]";

/** A maker's box in their row. */
export const RAIL_MAKER =
  "w-[46%] shrink-0 snap-start sm:w-[30%] md:w-[23%] lg:w-[17.5%] xl:w-[15.5%]";

/** A maker's card (and its placeholder): the same height in every row. */
export const MAKER_CARD =
  "flex h-48 flex-col items-center justify-center gap-3 px-4 text-center";

/** A card: a cell, the design's box, then its name and creator under it. */
export const CARD_FRAME =
  "qx-cm-card group relative flex h-full min-w-0 flex-col";

/**
 * The stage every preview stands on: the clean look's grey, so a design
 * shows in its own colours (the community pages are light only). Give it
 * `relative`. What stands on it, and how it moves, is ./stage.module.css.
 */
export const STAGE = "qx-cm-stage";

/**
 * The preview's box on a card (and on its placeholder), the same shape for
 * every type: the stage, opaque, so a rank's numeral can sit partly behind
 * it, with the hairline under it that parts it from the caption. The box
 * itself stays put on hover: what stands on it moves.
 */
export const CARD_ART = `qx-cm-art relative z-[1] aspect-[4/3] overflow-hidden ${STAGE}`;

/**
 * The "New" tag on the stage's top-left corner (./item-card.tsx): a small
 * white tag with the blue square, level with the type mark across it.
 */
export const NEW_CHIP = "qx-cm-new";

/**
 * The item's type as a small square mark on the stage's top-right corner,
 * its name in a tooltip (./card-type-chip.tsx).
 */
export const TYPE_CHIP =
  "qx-cm-type pointer-events-auto grid size-7 place-items-center outline-none transition-colors";

/**
 * Where a rank's numeral sits and how large it is: a little above the
 * middle of the design's box, with only its end edge (the right, left to
 * right) tucked behind the box. Ranked items leave room for it at their
 * start. It's drawn as the number in Doto, light grey
 * (styles/clean-community.css .qx-cm-rank); RankNumeral in ./item-card.tsx.
 */
export const RANK_NUMERAL =
  "qx-cm-rank pointer-events-none absolute top-[46%] inset-e-[calc(100%-0.12em)] -translate-y-1/2 text-[4.5rem] leading-none select-none md:text-[5.5rem] xl:text-[6rem]";

/**
 * The room a one-digit numeral needs at its item's start (RAIL_RANKED's
 * widths take it off, so keep the two in step).
 */
export const RANK_ROOM = "ps-12 md:ps-16 xl:ps-[4.5rem]";

/** The room "10" needs. */
export const RANK_ROOM_WIDE = "ps-24 md:ps-[7.75rem] xl:ps-[8.75rem]";

/**
 * The caption under it, always shown: the name with its saves on the
 * right, then the creator.
 */
export const CARD_TEXT = "qx-cm-text flex min-w-0 flex-col gap-1";

/** One line of the caption: one end on the left, the other on the right. */
export const CARD_LINE = "flex min-w-0 items-center justify-between gap-3";

/**
 * A like or bookmark button on the caption's first line, with its count
 * (./card-reactions.tsx; the skeletons' sample cards too): as tall as the
 * line, so it adds no height. The caption above the card's link lets
 * clicks through everywhere but here (./item-card.tsx).
 */
export const REACTION_BUTTON =
  "pointer-events-auto relative -my-1 flex h-7 min-w-7 items-center justify-center gap-1 rounded-full px-1.5 text-xs tabular-nums transition-colors outline-none hover:bg-foreground/[0.06] hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none";

/** The reactions' counts: "1.2K" past a thousand. */
export const REACTION_COUNT = new Intl.NumberFormat("en", {
  notation: "compact",
});

/**
 * A grid's cells share their hairlines, with no gaps
 * (styles/clean-community.css .qx-cm-ruled).
 */
export const GRID_GAPS = "qx-cm-ruled";

/** A card grid with room for four columns (a profile, a collection). */
export const CARD_GRID = `grid ${GRID_GAPS} sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4`;
