"use client";

import { type CSSProperties, useEffect, useRef } from "react";
import { ringInYear } from "@/lib/seasonal";
import type { AvoidRects } from "./cat";
import { useKeepClear } from "./christmas";
import { CHARACTER_BUTTON, seasonalCue } from "./cue";
import { HangingCharacter } from "./rope";
import styles from "./seasonal.module.css";
import { SeasonStage } from "./site-characters";
import { HEADER_ZONE, type SlotSizes, useSiteSlots } from "./site-slots";
import { balloonsGrid, Sprite, spriteHeight, spriteRatio } from "./sprite";

// Widths at twice the sprites' grids (sprite.tsx), so every pixel is 2×2.
const DISCO_WIDTH = 30;
export const BOTTLE_WIDTH = 22;
const BALLOONS_WIDTH = 56;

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

/** Champagne bottle on a snow mound; a click pops the cork with a short fizz. */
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
      <span className={styles.mound} />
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

/** Balloons spelling the year bobbing in the right margin; a click gives them a bounce. */
function Balloons({ left, top }: { left: number; top: number }) {
  const ref = useRef<HTMLButtonElement>(null);
  const year = ringInYear();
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
  return (
    <button
      ref={ref}
      type="button"
      aria-label={`${year} balloons`}
      className={`${styles.balloons} ${CHARACTER_BUTTON}`}
      data-bounce="false"
      style={{ left, top, width: BALLOONS_WIDTH }}
    >
      <span className={`${styles.balloonsBody} block`}>
        <Sprite
          name="balloons"
          grid={balloonsGrid(year)}
          width={BALLOONS_WIDTH}
          className="h-auto w-full"
        />
      </span>
    </button>
  );
}

const SIZES: SlotSizes = {
  top: {
    width: BALLOONS_WIDTH,
    height: spriteHeight("balloons", BALLOONS_WIDTH),
  },
  mid: { width: BOTTLE_WIDTH, height: spriteHeight("champagne", BOTTLE_WIDTH) },
  // Hangs below the bar and the header, whose glass would blur it.
  rest: HEADER_ZONE,
};

function NewYearScene({ stage }: { stage: HTMLDivElement }) {
  const slots = useSiteSlots(stage, SIZES);
  if (!slots) return null;
  return (
    <>
      {slots.hang && (
        <HangingCharacter
          stage={stage}
          anchor={{ x: slots.hang.anchor.x, y: 0 }}
          rest={slots.hang.rest + slots.hang.anchor.y}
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
      )}
      {slots.top && (
        <Balloons left={slots.top.x - BALLOONS_WIDTH} top={slots.top.y} />
      )}
      {slots.mid && (
        <Champagne style={{ left: slots.mid.x, top: slots.mid.y }} />
      )}
    </>
  );
}

/**
 * New Year on marketing pages, at the page edges only: a disco ball on a
 * thread above the corner of the content rail, balloons spelling the year
 * in the right margin and a champagne bottle in the left margin. No
 * fireworks or bursts.
 */
export function NewYearCharacters() {
  return <SeasonStage>{(stage) => <NewYearScene stage={stage} />}</SeasonStage>;
}
