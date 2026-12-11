"use client";

import { type CSSProperties, useEffect, useRef } from "react";
import { ringInYear } from "@/lib/seasonal";
import {
  EDGE_GAP,
  type Grid,
  gutter,
  hangFrom,
  standOn,
  usePageGrid,
} from "./anchors";
import type { AvoidRects } from "./cat";
import { RuleSnow, useKeepClear } from "./christmas";
import { CHARACTER_BUTTON, seasonalCue } from "./cue";
import { HangingCharacter } from "./rope";
import styles from "./seasonal.module.css";
import { HeaderStage, SeasonStage } from "./site-characters";
import { balloonsGrid, Sprite, spriteHeight, spriteRatio } from "./sprite";

// Widths at twice the sprites' grids (sprite.tsx), so every pixel is 2×2.
const DISCO_WIDTH = 30;
export const BOTTLE_WIDTH = 22;
const BALLOONS_WIDTH = 56;
/** Space between the knot and the first balloon, and the strings' drop. */
const TIE = 6;
const STRING = 12;

const FLECKS = [
  { id: "a", left: "-60%", top: "30%", dx: "-10px", dy: "14px" },
  { id: "b", left: "130%", top: "20%", dx: "12px", dy: "10px" },
  { id: "c", left: "-30%", top: "95%", dx: "-8px", dy: "16px" },
  { id: "d", left: "115%", top: "85%", dx: "10px", dy: "18px" },
  { id: "e", left: "50%", top: "135%", dx: "4px", dy: "14px" },
];

const FIZZ = Array.from({ length: 7 }, (_, i) => ({
  id: `fizz-${i}`,
  dx: `${(i - 3) * 4}px`,
  delay: `${i * 40}ms`,
  size: `${2 + (i % 3)}px`,
}));

/** Champagne bottle; a click pops the cork with a short fizz. */
export function Champagne({
  style,
  width = BOTTLE_WIDTH,
  avoid,
}: {
  style: CSSProperties;
  width?: number;
  avoid?: AvoidRects;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  useKeepClear(ref, avoid);
  useEffect(() => {
    const bottle = ref.current;
    if (!bottle) return;
    let timer = 0;
    const onClick = () => {
      seasonalCue("seasonal-cork");
      bottle.dataset.pop = "false";
      requestAnimationFrame(() => {
        bottle.dataset.pop = "true";
      });
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        bottle.dataset.pop = "false";
      }, 1100);
    };
    bottle.addEventListener("click", onClick);
    return () => {
      window.clearTimeout(timer);
      bottle.removeEventListener("click", onClick);
    };
  }, []);
  return (
    <button
      ref={ref}
      type="button"
      aria-label="Champagne"
      className={`${styles.bottle} ${CHARACTER_BUTTON}`}
      data-pop="false"
      style={{ width, ...style }}
    >
      <span className={styles.cork} />
      {FIZZ.map((fizz) => (
        <span
          key={fizz.id}
          className={styles.fizz}
          style={
            {
              "--dx": fizz.dx,
              "--delay": fizz.delay,
              "--size": fizz.size,
            } as CSSProperties
          }
        />
      ))}
      <Sprite
        name="champagne"
        width={width}
        className="relative h-auto w-full"
      />
    </button>
  );
}

/**
 * Balloons spelling the year, their strings tied at one knot on a corner
 * mark: they sway about the knot, and a click gives them a bounce.
 */
function Balloons({ knotX, knotY }: { knotX: number; knotY: number }) {
  const ref = useRef<HTMLButtonElement>(null);
  const year = ringInYear();
  const grid = balloonsGrid(year);
  const height = spriteHeight("balloons", BALLOONS_WIDTH, grid);
  const total = height + STRING;
  useEffect(() => {
    const balloons = ref.current;
    if (!balloons) return;
    let timer = 0;
    const onClick = () => {
      seasonalCue("seasonal-balloon");
      balloons.dataset.bounce = "false";
      requestAnimationFrame(() => {
        balloons.dataset.bounce = "true";
      });
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        balloons.dataset.bounce = "false";
      }, 800);
    };
    balloons.addEventListener("click", onClick);
    return () => {
      window.clearTimeout(timer);
      balloons.removeEventListener("click", onClick);
    };
  }, []);
  // Each balloon's string (its sprite column 3 of 7, at 2×) runs to the knot.
  const strings = [...String(year)].map((_, i) => ({
    id: `string-${i}`,
    x: TIE + i * 14 + 7,
  }));
  return (
    <button
      ref={ref}
      type="button"
      aria-label={`${year} balloons`}
      className={`${styles.balloons} ${CHARACTER_BUTTON}`}
      data-bounce="false"
      style={{
        left: knotX,
        top: knotY - total,
        width: TIE + BALLOONS_WIDTH,
        height: total,
      }}
    >
      <span className={`${styles.balloonsBody} block size-full`}>
        <svg
          aria-hidden
          width={TIE + BALLOONS_WIDTH}
          height={total}
          className={`${styles.pixel} absolute inset-0`}
        >
          {strings.map((string) => (
            <line
              key={string.id}
              x1={string.x}
              y1={height - 1}
              x2={0.5}
              y2={total}
              stroke="currentColor"
              strokeOpacity={0.4}
              strokeWidth={1}
            />
          ))}
        </svg>
        <Sprite
          name="balloons"
          grid={grid}
          width={BALLOONS_WIDTH}
          className="absolute top-0"
          style={{ left: TIE }}
        />
      </span>
    </button>
  );
}

/** The disco ball, hanging from the header's rule in the left gutter. */
function NewYearHeader({ layer, grid }: { layer: HTMLElement; grid: Grid }) {
  const x = hangFrom(grid, "left", DISCO_WIDTH);
  if (x === null) return null;
  return (
    <HangingCharacter
      stage={layer}
      anchor={{ x, y: grid.rules[0] ?? 0 }}
      rest={52}
      sprite="discoball"
      width={DISCO_WIDTH}
      ratio={spriteRatio("discoball")}
      parts={{ G: styles.lightA, g: styles.lightB }}
      onNear="nudge"
      onClick="swing"
      label="Disco ball"
      cue="seasonal-disco"
    >
      {/* Turning: its glints blink out of step, a few gold pixels drift off */}
      {FLECKS.map((fleck, i) => (
        <span
          key={fleck.id}
          className={styles.fleck}
          style={
            {
              left: fleck.left,
              top: fleck.top,
              "--dx": fleck.dx,
              "--dy": fleck.dy,
              "--delay": `${-i * 1.1}s`,
            } as CSSProperties
          }
        />
      ))}
    </HangingCharacter>
  );
}

/** On the first row's rule: the champagne (left), the balloons tied to its mark (right). */
function NewYearPage({ stage }: { stage: HTMLDivElement }) {
  const grid = usePageGrid(stage);
  if (!grid) return null;
  const first = grid.rules[0];
  const bottle = standOn(grid, first, "left", {
    width: BOTTLE_WIDTH,
    height: spriteHeight("champagne", BOTTLE_WIDTH),
  });
  // The right corner mark is 7 px square on the rule: tied at its top-right.
  const tied =
    first !== undefined &&
    gutter(grid, "right") >= 4 + TIE + BALLOONS_WIDTH + EDGE_GAP;
  return (
    <>
      {bottle && first !== undefined && (
        <>
          <RuleSnow x={bottle.x} y={first} width={BOTTLE_WIDTH} />
          <Champagne style={{ left: bottle.x, top: bottle.y }} />
        </>
      )}
      {tied && <Balloons knotX={grid.right + 4} knotY={first - 3} />}
    </>
  );
}

/**
 * New Year on marketing pages, every piece on the page's lines: a disco ball
 * hanging from the header's rule, a champagne bottle standing on the first
 * row's rule beside its corner mark, balloons spelling the year tied to the
 * other mark. No fireworks or bursts. A piece whose gutter is too narrow
 * isn't shown.
 */
export function NewYearCharacters() {
  return (
    <SeasonStage>
      {(stage) => (
        <>
          <HeaderStage page={stage}>
            {(layer, grid) => <NewYearHeader layer={layer} grid={grid} />}
          </HeaderStage>
          <NewYearPage stage={stage} />
        </>
      )}
    </SeasonStage>
  );
}
