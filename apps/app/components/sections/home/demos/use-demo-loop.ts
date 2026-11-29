"use client";

import { type RefObject, useEffect, useRef } from "react";
import {
  observeVisibility,
  prefersReducedMotion,
} from "@/components/fx/engine";

// The loop a feature demo plays while nobody is touching it (spec 7): it
// runs only while the demo is on screen and the tab is visible, a mouse
// over it pauses it, a click, a key or a focus inside it stops it for good
// (the demo is then the visitor's), and under reduced motion it never
// starts. `tick` moves the demo one step and says how long to wait before
// the next one, so a loop can have steps of different lengths.

export interface DemoLoop {
  /** Stops the loop for good, as a touch does. */
  stop: () => void;
}

export function useDemoLoop(
  ref: RefObject<HTMLElement | null>,
  tick: () => number,
  { delay = 0 }: { delay?: number } = {},
): DemoLoop {
  const tickRef = useRef(tick);
  tickRef.current = tick;
  const state = useRef({
    stopped: false,
    hovered: false,
    visible: false,
    timer: 0,
    started: false,
  });

  useEffect(() => {
    const root = ref.current;
    if (!root || prefersReducedMotion()) return;
    const s = state.current;
    const clear = () => {
      window.clearTimeout(s.timer);
      s.timer = 0;
    };
    const schedule = (wait: number) => {
      s.timer = window.setTimeout(() => {
        if (s.stopped || s.hovered || !s.visible || document.hidden) return;
        schedule(tickRef.current());
      }, wait);
    };
    const update = () => {
      clear();
      if (s.stopped) return;
      if (s.visible && !s.hovered && !document.hidden) {
        schedule(s.started ? 0 : delay);
        s.started = true;
      }
    };
    const stop = () => {
      s.stopped = true;
      clear();
    };
    const enter = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      s.hovered = true;
      update();
    };
    const leave = () => {
      s.hovered = false;
      update();
    };
    const unobserve = observeVisibility(
      root,
      (visible) => {
        s.visible = visible;
        update();
      },
      "0px",
    );
    document.addEventListener("visibilitychange", update);
    root.addEventListener("pointerenter", enter);
    root.addEventListener("pointerleave", leave);
    root.addEventListener("pointerdown", stop);
    root.addEventListener("focusin", stop);
    root.addEventListener("keydown", stop);
    return () => {
      clear();
      unobserve();
      document.removeEventListener("visibilitychange", update);
      root.removeEventListener("pointerenter", enter);
      root.removeEventListener("pointerleave", leave);
      root.removeEventListener("pointerdown", stop);
      root.removeEventListener("focusin", stop);
      root.removeEventListener("keydown", stop);
    };
  }, [ref, delay]);

  return {
    stop: () => {
      state.current.stopped = true;
      window.clearTimeout(state.current.timer);
    },
  };
}
