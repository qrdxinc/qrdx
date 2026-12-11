import { cn } from "@repo/design-system/lib/utils";
import { type CSSProperties, type ReactNode, useId } from "react";
import { HALLOWEEN_PUMPKIN } from "./halloween-presets";
import styles from "./seasonal.module.css";

// The seasons' characters as pixel art, drawn by our own code: each one is a
// grid of letters, one per pixel, and renders as an SVG of square runs with
// crisp edges. Ink plus the season's one colour, inside the art only:
//   k ink · m ink, faint · w paper (the page's background) · o, E the season's
//   colour · p ink pupils that can look around · L, l lights and G, g glints
//   in the season's colour, two groups each that can twinkle out of step.
// Shown at a whole multiple of the grid (2× or 3×), every pixel stays square.

/** The seasons' one colour each, inside their art. */
export const CHRISTMAS_RED = "#D6312B";
export const NEW_YEAR_GOLD = "#C9A227";

const GRIDS = {
  pumpkin: [
    ".....kk......",
    "......k......",
    "..ooo.k.ooo..",
    ".ooooooooooo.",
    "ooooooooooooo",
    "ooookoookoooo",
    "oookkkokkkooo",
    "ooooookoooooo",
    "ookoooooookoo",
    "oookkkokkkooo",
    ".ooooooooooo.",
    "..ooooooooo..",
  ],
  ghost: [
    "....kkkk....",
    "..kkwwwwkk..",
    ".kwwwwwwwwk.",
    ".kwwwwwwwwk.",
    "kwwkkwwkkwwk",
    "kwwkkwwkkwwk",
    "kwwwwwwwwwwk",
    "kwwwwkkwwwwk",
    "kwwwwkkwwwwk",
    "kwwwwwwwwwwk",
    "kwwwwwwwwwwk",
    "kwwwwwwwwwwk",
    "kwwkkwwkkwwk",
    ".kk..kk..kk.",
  ],
  cat: [
    "..k........k....",
    "..kk......kk....",
    "..kkkkkkkkkk....",
    "..kkkkkkkkkk....",
    "..kEpEkkEpEk....",
    "..kEpEkkEpEk....",
    "..kkkkkkkkkk....",
    "...kkkkkkkk.....",
    "...kkkkkkkk.....",
    "..kkkkkkkkkk....",
    ".kkkkkkkkkkkk..k",
    ".kkkkkkkkkkkk.k.",
    "kkkkkkkkkkkkk.k.",
    "kkkkkkkkkkkkk.k.",
    "kkkkkkkkkkkkk.k.",
    "kkkkkkkkkkkkk.k.",
    "kkkkkkkkkkkkk.k.",
    "kkkkkkkkkkkkk.k.",
    "kkkkkkkkkkkkk.k.",
    "kkkkkkkkkkkkkkk.",
    ".kkkkkkkkkkkk...",
    ".kk.kk..kk.kk...",
  ],
  spider: [
    ".....k.....",
    "k...kkk...k",
    ".k.kkkkk.k.",
    "..kkkkkkk..",
    "kkkkEkEkkkk",
    "..kkkkkkk..",
    ".kkkkkkkkk.",
    "k.kkkkkkk.k",
    "k..kkkkk..k",
    "....kkk....",
  ],
  tree: [
    ".........o.........",
    "........ooo........",
    ".........o.........",
    ".........k.........",
    "........kkk........",
    ".......kkLkk.......",
    "......kkkkkkk......",
    ".....kkkkkkkkk.....",
    "....kklkkkkkLkk....",
    "......kkkkkkk......",
    ".....kkkkLkkkk.....",
    "....kkkkkkkkkkk....",
    "...kklkkkkkkkLkk...",
    "..kkkkkkkkkkkkkkk..",
    ".kkkkkLkkkkklkkkkk.",
    ".....kkkkkkkkk.....",
    "....kkkkkkkkLkk....",
    "...kklkkkkkkkkkk...",
    "..kkkkkkkkkkkkkkk..",
    ".kkkkkkkkLkkkkkkkk.",
    "kkklkkkkkkkkkkkLkkk",
    "kkkkkkkkkkkkkkkkkkk",
    "........kkk........",
    "........kkk........",
  ],
  snowman: [
    "......kkkkkkk......",
    "......kkkkkkk......",
    "......kkkkkkk......",
    "....kkkkkkkkkkk....",
    ".....kwwwwwwwk.....",
    "....kwwwwwwwwwk....",
    "....kwwpwwwpwwk....",
    "....kwwwwkwwwwk....",
    "....kwwwwwwwwwk....",
    ".....kwwwwwwwk.....",
    "....ooooooooooo....",
    "k..kwwwwwwwwwwwk..k",
    ".kkwwwwwwkwwwwwwkk.",
    ".kwwwwwwwwwwwwwwwk.",
    ".kwwwwwwwkwwwwwwwk.",
    ".kwwwwwwwwwwwwwwwk.",
    ".kwwwwwwwkwwwwwwwk.",
    ".kwwwwwwwwwwwwwwwk.",
    "..kwwwwwwwwwwwwwk..",
    "...kkkkkkkkkkkkk...",
  ],
  gift: [
    "......kk....kk......",
    ".....k..k..k..k.....",
    "......kkkkkkkk......",
    "oooooooookkooooooooo",
    "oooooooookkooooooooo",
    "kkkkkkkkkkkkkkkkkkkk",
    ".ooooooookkoooooooo.",
    ".ooooooookkoooooooo.",
    ".ooooooookkoooooooo.",
    ".kkkkkkkkkkkkkkkkkk.",
    ".ooooooookkoooooooo.",
    ".ooooooookkoooooooo.",
    ".ooooooookkoooooooo.",
    ".ooooooookkoooooooo.",
    ".ooooooookkoooooooo.",
    ".ooooooookkoooooooo.",
    ".kkkkkkkkkkkkkkkkkk.",
  ],
  bauble: [
    ".....kk.....",
    "....k..k....",
    "....kkkk....",
    "...oooooo...",
    "..oowooooo..",
    ".oowooooooo.",
    "oooooooooooo",
    "oooooooooooo",
    "oooooooooooo",
    ".oooooooooo.",
    "..oooooooo..",
    "...oooooo...",
  ],
  champagne: [
    "....ooo....",
    "....ooo....",
    "....ooo....",
    "....kkk....",
    "....kkk....",
    "...kkkkk...",
    "..kkkkkkk..",
    ".kkkkkkkkk.",
    ".kkkkkkkkk.",
    ".ooooooooo.",
    ".ooooooooo.",
    ".ooooooooo.",
    ".kkkkkkkkk.",
    ".kkkkkkkkk.",
    ".kkkkkkkkk.",
    ".kkkkkkkkk.",
    ".kkkkkkkkk.",
  ],
  discoball: [
    "......kkk......",
    ".....kkkkk.....",
    "......kkk......",
    "....kkkmkkk....",
    "..kkmwwmwwmkk..",
    "..kwmGwmwwmwk..",
    ".kmmmmmmmmmmmk.",
    ".kwwmwwmwwgwwk.",
    "kkwwmwwGwwmwwkk",
    "kmmmmmmmmmmmmmk",
    "kkwwmwwmwwmwwkk",
    ".kwwgwwmwwmwwk.",
    ".kmmmmmmmmmmmk.",
    "..kwmwwmwGmwk..",
    "..kkmwwmwwmkk..",
    "....kkkmkkk....",
    "......kkk......",
  ],
  treeMini: [
    ".....o.....",
    "....ooo....",
    ".....k.....",
    "....kkk....",
    "...kkokk...",
    "..kkkkkkk..",
    "....kkk....",
    "...kkkkk...",
    "..kkkkokk..",
    ".kkkkkkkkk.",
    "kkokkkkkkkk",
    ".....k.....",
    "....kkk....",
  ],
  star: [
    ".....o.....",
    "....ooo....",
    "....ooo....",
    "ooooooooooo",
    ".ooooooooo.",
    "..ooooooo..",
    "...ooooo...",
    "..ooo.ooo..",
    ".ooo...ooo.",
    ".oo.....oo.",
  ],
} satisfies Record<string, readonly string[]>;

const COLOR = {
  pumpkin: HALLOWEEN_PUMPKIN,
  ghost: HALLOWEEN_PUMPKIN,
  cat: HALLOWEEN_PUMPKIN,
  spider: HALLOWEEN_PUMPKIN,
  tree: CHRISTMAS_RED,
  snowman: CHRISTMAS_RED,
  gift: CHRISTMAS_RED,
  bauble: CHRISTMAS_RED,
  treeMini: CHRISTMAS_RED,
  champagne: NEW_YEAR_GOLD,
  discoball: NEW_YEAR_GOLD,
  star: NEW_YEAR_GOLD,
  balloons: NEW_YEAR_GOLD,
} as const;

export type SpriteName = keyof typeof COLOR;

/** Pixels that move or twinkle get a path of their own (a class each). */
export type SpritePart = "p" | "L" | "l" | "G" | "g";
const PARTS: readonly string[] = ["p", "L", "l", "G", "g"];

// 3×5 digits for the New Year balloons.
const DIGITS: Record<string, readonly string[]> = {
  "0": ["kkk", "k.k", "k.k", "k.k", "kkk"],
  "1": [".k.", "kk.", ".k.", ".k.", "kkk"],
  "2": ["kkk", "..k", "kkk", "k..", "kkk"],
  "3": ["kkk", "..k", "kkk", "..k", "kkk"],
  "4": ["k.k", "k.k", "kkk", "..k", "..k"],
  "5": ["kkk", "k..", "kkk", "..k", "kkk"],
  "6": ["kkk", "k..", "kkk", "k.k", "kkk"],
  "7": ["kkk", "..k", ".k.", ".k.", ".k."],
  "8": ["kkk", "k.k", "kkk", "k.k", "kkk"],
  "9": ["kkk", "k.k", "kkk", "..k", "kkk"],
};

/** One balloon per digit of `year`, every other one a pixel lower, on strings. */
export function balloonsGrid(year: number): string[] {
  const columns = [...String(year)].map((digit, index) => {
    const balloon = [
      "..ooo..",
      ".ooooo.",
      "ooooooo",
      ...(DIGITS[digit] ?? DIGITS["0"]).map(
        (row) => `oo${row.replaceAll(".", "o")}oo`,
      ),
      "ooooooo",
      ".ooooo.",
      "..ooo..",
      "...o...",
      "...m...",
      "...m...",
      "...m...",
    ];
    const blank = ".......";
    return index % 2 ? [blank, ...balloon] : [...balloon, blank];
  });
  return columns[0].map((_, y) => columns.map((column) => column[y]).join(""));
}

/** Every sprite's name. */
export const SPRITE_NAMES = Object.keys(COLOR) as SpriteName[];

/** A sprite's grid (the balloons spell 2027 unless given another year's). */
export const spriteRows = (name: SpriteName): readonly string[] =>
  name === "balloons" ? balloonsGrid(2027) : GRIDS[name];

/** Width / height of a sprite's grid. */
export function spriteGrid(name: SpriteName, grid = spriteRows(name)) {
  return { columns: grid[0]?.length ?? 1, rows: grid.length };
}

/** Height over width, for laying a sprite out before it renders. */
export function spriteRatio(name: SpriteName, grid?: readonly string[]) {
  const { columns, rows } = spriteGrid(name, grid);
  return rows / columns;
}

/** The sprite's height at `width`, in whole pixels. */
export const spriteHeight = (
  name: SpriteName,
  width: number,
  grid?: readonly string[],
) => Math.round(width * spriteRatio(name, grid));

/** Each letter's pixels as one path of square runs. */
export function spritePaths(grid: readonly string[]): Map<string, string> {
  const paths = new Map<string, string>();
  for (const [y, row] of grid.entries()) {
    let x = 0;
    while (x < row.length) {
      const letter = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === letter) end++;
      if (letter !== ".") {
        paths.set(
          letter,
          `${paths.get(letter) ?? ""}M${x} ${y}h${end - x}v1h${x - end}z`,
        );
      }
      x = end;
    }
  }
  return paths;
}

const cache = new Map<string, Map<string, string>>();

export function Sprite({
  name,
  width,
  height,
  grid,
  parts,
  className,
  style,
  children,
}: {
  name: SpriteName;
  width: number;
  height?: number;
  /** Another drawing in the same colours (the balloons' year). */
  grid?: readonly string[];
  /** Classes for the pixels that move: pupils, lights, glints. */
  parts?: Partial<Record<SpritePart, string>>;
  className?: string;
  style?: CSSProperties;
  /** Drawn on top, in the grid's own coordinates (eyelids). */
  children?: ReactNode;
}) {
  const art = grid ?? spriteRows(name);
  const key = art.join("/");
  let paths = cache.get(key);
  if (!paths) {
    paths = spritePaths(art);
    cache.set(key, paths);
  }
  const { columns, rows } = spriteGrid(name, art);
  const fill = (letter: string) => {
    if (letter === "k" || letter === "m" || letter === "p") {
      return "currentColor";
    }
    if (letter === "w") return "var(--season-paper)";
    return COLOR[name];
  };
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${columns} ${rows}`}
      width={width}
      height={height ?? spriteHeight(name, width, art)}
      shapeRendering="crispEdges"
      className={cn(
        styles.pixel,
        "pointer-events-none block select-none",
        className,
      )}
      style={style}
    >
      {[...paths].map(([letter, d]) => (
        <path
          key={letter}
          d={d}
          className={
            PARTS.includes(letter) ? parts?.[letter as SpritePart] : undefined
          }
          style={{ fill: fill(letter) }}
          fillOpacity={letter === "m" ? 0.4 : undefined}
        />
      ))}
      {children}
    </svg>
  );
}

// Settled snow's pixels, one 48 px tile (x, y, width) on a 3 px row.
const LEDGE = [
  [0, 2, 48],
  [2, 1, 9],
  [4, 0, 4],
  [17, 1, 5],
  [27, 1, 12],
  [30, 0, 3],
  [35, 0, 2],
  [44, 1, 3],
] as const;

/**
 * A thin line of settled snow in the snow's pixels, 3 px tall, its last row
 * lying on the line under it: the season bar's cap along its bottom edge, and
 * the snow on a rule where a piece stands (christmas.tsx, RuleSnow). With a
 * `width` its ends thin out, two pixels a row.
 */
export function SnowLedge({
  width,
  className,
  style,
}: {
  width?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const id = useId();
  const fill = `url(#${id})`;
  return (
    <svg
      aria-hidden
      width={width}
      height={3}
      shapeRendering="crispEdges"
      className={cn(
        "pointer-events-none h-[3px] text-[rgb(21_93_252/0.24)] dark:text-white/40",
        className,
      )}
      style={style}
    >
      <defs>
        <pattern id={id} width="48" height="3" patternUnits="userSpaceOnUse">
          {LEDGE.map(([x, y, w]) => (
            <rect
              key={`${x}-${y}`}
              x={x}
              y={y}
              width={w}
              height="1"
              fill="currentColor"
            />
          ))}
        </pattern>
      </defs>
      {width === undefined ? (
        <rect width="100%" height="3" fill={fill} />
      ) : (
        [0, 1, 2].map((row) => (
          <rect
            key={row}
            x={(2 - row) * 2}
            y={row}
            width={Math.max(0, width - (2 - row) * 4)}
            height="1"
            fill={fill}
          />
        ))
      )}
    </svg>
  );
}
