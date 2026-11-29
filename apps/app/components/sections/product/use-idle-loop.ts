"use client";

import { useInView, useReducedMotion } from "motion/react";
import { type RefObject, useEffect, useState } from "react";

/**
 * Whether a demo's idle loop should run: the demo is at least half in view,
 * the tab is visible, motion is allowed, and nobody has touched it. The loop
 * is what the demo does when nobody is using it; a pointer or the keyboard
 * landing inside it stops the loop for good and the demo's own controls take
 * over. Under reduced motion the loop never runs: the demo shows its resting
 * state and its controls still work, without transitions.
 */
export function useIdleLoop(ref: RefObject<HTMLElement | null>): {
  playing: boolean;
  touched: boolean;
  reduce: boolean;
} {
  const inView = useInView(ref, { amount: 0.5 });
  const reduce = useReducedMotion() ?? false;
  const [visible, setVisible] = useState(true);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    const apply = () => setVisible(!document.hidden);
    apply();
    document.addEventListener("visibilitychange", apply);
    return () => document.removeEventListener("visibilitychange", apply);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const stop = () => setTouched(true);
    el.addEventListener("pointerdown", stop);
    el.addEventListener("focusin", stop);
    return () => {
      el.removeEventListener("pointerdown", stop);
      el.removeEventListener("focusin", stop);
    };
  }, [ref]);

  return { playing: inView && visible && !reduce && !touched, touched, reduce };
}

/**
 * A timer that belongs to one run of a loop: `wait` resolves after `ms`
 * unless the run was cancelled, and `cancel` clears whatever is pending. A
 * loop written as `while (!clock.cancelled) { …; await clock.wait(ms) }`
 * stops cleanly when the effect that started it cleans up.
 */
export function loopClock() {
  let cancelled = false;
  const timers = new Set<ReturnType<typeof setTimeout>>();
  return {
    get cancelled() {
      return cancelled;
    },
    wait: (ms: number) =>
      new Promise<void>((resolve) => {
        if (cancelled) return resolve();
        const timer = setTimeout(() => {
          timers.delete(timer);
          resolve();
        }, ms);
        timers.add(timer);
      }),
    cancel: () => {
      cancelled = true;
      for (const timer of timers) clearTimeout(timer);
      timers.clear();
    },
  };
}
