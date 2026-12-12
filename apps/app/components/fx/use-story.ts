"use client";

import { type RefObject, useEffect, useRef, useState } from "react";

/**
 * A short story a picture on a public page plays (the MCP call, the AI art
 * resolving, the scanner finding a code): steps as data, each held for its
 * time, then the next. The server HTML is the last step, the finished frame,
 * and that is all a visitor sees without JS or with reduced motion.
 *
 * It plays only while the block is on screen and the tab is visible: off
 * screen it stops and starts again at step 0 when it comes back; in a hidden
 * tab it waits on the step it was on. Keyboard focus inside holds the step it
 * is on. The first click, tap or typing inside stops it for good on the
 * finished frame: the visitor has the block from then on (no pause on hover).
 */
export interface StoryOptions {
  /** How long each step stays before the next, in ms. Step count = holds.length. */
  holds: readonly number[];
  /** Back to step 0 after the last step's hold (default), or stop on it. */
  loop?: boolean;
  /**
   * A block already on screen at load shows its finished frame this long
   * before the story moves on from it (it continues from there rather than
   * blanking to step 0). Default 1000 ms.
   */
  startDelay?: number;
  /** Stop for good on a click, tap or typing inside (default true). */
  stopOnInput?: boolean;
  /** Don't play (the visitor took over somewhere else). */
  disabled?: boolean;
  /** How much of the block must be on screen to play (default 0.35). */
  threshold?: number;
}

export interface Story {
  step: number;
  /** True while steps are moving (false: finished frame, paused or stopped). */
  playing: boolean;
  /** Counts each pass from step 0, for keys that must replay. */
  round: number;
}

const reducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Keys that move focus or scroll rather than change anything. */
const PASSIVE_KEYS = new Set([
  "Tab",
  "Shift",
  "Alt",
  "Control",
  "Meta",
  "Escape",
  "PageUp",
  "PageDown",
  "Home",
  "End",
]);

export function useStory(
  ref: RefObject<HTMLElement | null>,
  {
    holds,
    loop = true,
    startDelay = 1000,
    stopOnInput = true,
    disabled = false,
    threshold = 0.35,
  }: StoryOptions,
): Story {
  const last = holds.length - 1;
  const [story, setStory] = useState<Story>({
    step: last,
    playing: false,
    round: 0,
  });
  const holdsRef = useRef(holds);
  holdsRef.current = holds;

  useEffect(() => {
    const el = ref.current;
    if (!el || disabled || last < 1 || reducedMotion()) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let onScreen = false;
    let focused = false;
    let stopped = false;
    let seen = false;
    // On screen at load: keep the finished frame a moment, then go on from it.
    const rect = el.getBoundingClientRect();
    const atLoad = rect.top < window.innerHeight && rect.bottom > 0;
    let current = last;
    let round = 0;

    const clear = () => {
      if (timer) clearTimeout(timer);
      timer = undefined;
    };
    const show = (step: number, playing: boolean) => {
      current = step;
      setStory({ step, playing, round });
    };
    const canRun = () => onScreen && !document.hidden && !focused && !stopped;
    const schedule = (wait: number) => {
      clear();
      if (!canRun()) return;
      timer = setTimeout(() => {
        const next = current + 1;
        if (next > last) {
          if (!loop) {
            show(last, false);
            return;
          }
          round += 1;
          show(0, true);
        } else show(next, true);
        schedule(holdsRef.current[current] ?? 1000);
      }, wait);
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        const visible = Boolean(entry?.isIntersecting);
        if (visible === onScreen) return;
        onScreen = visible;
        if (stopped) return;
        if (!visible) {
          clear();
          return;
        }
        if (!seen && atLoad) {
          // The finished frame stays as it is; the story goes on from it.
          seen = true;
          schedule(startDelay);
          return;
        }
        // Coming into view (or back): the story from the start.
        seen = true;
        round += 1;
        show(0, true);
        schedule(holdsRef.current[0] ?? 1000);
      },
      { threshold },
    );
    io.observe(el);

    const onVisibility = () => {
      if (document.hidden) clear();
      else if (canRun()) schedule(holdsRef.current[current] ?? 1000);
    };
    const onFocusIn = (event: FocusEvent) => {
      // Only keyboard focus holds a step; a click stops the story anyway.
      if (!(event.target instanceof Element)) return;
      if (!event.target.matches(":focus-visible")) return;
      focused = true;
      clear();
    };
    const onFocusOut = (event: FocusEvent) => {
      if (
        event.relatedTarget instanceof Node &&
        el.contains(event.relatedTarget)
      )
        return;
      focused = false;
      if (canRun()) schedule(holdsRef.current[current] ?? 1000);
    };
    const stop = () => {
      if (stopped || !stopOnInput) return;
      stopped = true;
      clear();
      show(last, false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (!PASSIVE_KEYS.has(event.key) && !event.key.startsWith("Arrow"))
        stop();
    };

    document.addEventListener("visibilitychange", onVisibility);
    el.addEventListener("focusin", onFocusIn);
    el.addEventListener("focusout", onFocusOut);
    el.addEventListener("pointerdown", stop);
    el.addEventListener("keydown", onKey);
    return () => {
      clear();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      el.removeEventListener("focusin", onFocusIn);
      el.removeEventListener("focusout", onFocusOut);
      el.removeEventListener("pointerdown", stop);
      el.removeEventListener("keydown", onKey);
    };
  }, [ref, last, loop, startDelay, stopOnInput, disabled, threshold]);

  return story;
}
