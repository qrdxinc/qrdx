"use client";

import { cn } from "@repo/design-system/lib/utils";
import { useEffect, useRef } from "react";
import { CHARACTER_BUTTON, seasonalCue } from "./cue";
import styles from "./seasonal.module.css";
import { Sprite } from "./sprite";
import { addTick, prefersReducedMotion } from "./ticker";

// The eyes in the sprite's grid (sprite.tsx): 3×2 pixels each, which the
// lids cover to blink.
const LIDS = "M3 4h3v2h-3zM8 4h3v2h-3z";

/** Rects (viewport coordinates) a character must never cover. */
export type AvoidRects = () => DOMRect[];

function overlaps(a: DOMRect, b: DOMRect, pad = 0) {
  return (
    a.left < b.right + pad &&
    a.right > b.left - pad &&
    a.top < b.bottom + pad &&
    a.bottom > b.top - pad
  );
}

/**
 * Black cat on the bottom edge. Its eyes follow the cursor across the page and
 * blink now and then; hover for a second and it purrs; click and it meows;
 * keep clicking and it hisses and puffs up.
 */
export function SittingCat({
  stage,
  avoid,
  right = 20,
  size = 52,
  at,
}: {
  stage: HTMLElement;
  avoid?: AvoidRects;
  /** On a container's bottom edge, this far from its right side */
  right?: number;
  size?: number;
  /** Or standing at this top-left spot (on a page's rule, anchors.ts) */
  at?: { x: number; y: number };
}) {
  const catRef = useRef<HTMLButtonElement>(null);
  const bubbleRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const cat = catRef.current;
    const bubble = bubbleRef.current;
    if (!cat || !bubble) return;
    const reduced = prefersReducedMotion();

    // Never sit on anything important (QR preview, badges, cookie card…).
    const check = () => {
      const blocks = avoid?.() ?? [];
      const rect = cat.getBoundingClientRect();
      cat.style.visibility = blocks.some((block) => overlaps(rect, block, 8))
        ? "hidden"
        : "";
    };
    check();
    const resize = new ResizeObserver(check);
    resize.observe(stage);
    const recheck = window.setInterval(check, 2000);

    // Pupils ease toward the cursor on the shared frame loop.
    let targetX = 0;
    let targetY = 0;
    let eyeX = 0;
    let eyeY = 0;
    let stopTick: (() => void) | null = null;
    const tick = (dt: number) => {
      const ease = Math.min(1, dt * 14);
      eyeX += (targetX - eyeX) * ease;
      eyeY += (targetY - eyeY) * ease;
      cat.style.setProperty("--px", `${Math.round(eyeX)}px`);
      cat.style.setProperty("--py", `${Math.round(eyeY)}px`);
      if (Math.abs(targetX - eyeX) < 0.05 && Math.abs(targetY - eyeY) < 0.05) {
        stopTick = null;
        return false;
      }
      return undefined;
    };
    const onMove = (event: PointerEvent) => {
      const rect = cat.getBoundingClientRect();
      const dx = event.clientX - (rect.left + rect.width * 0.45);
      const dy = event.clientY - (rect.top + rect.height * 0.25);
      const distance = Math.hypot(dx, dy) || 1;
      const reach = Math.min(1, distance / 140);
      // In the sprite's pixels: one either way, so the slit pupils stay
      // inside their eyes.
      targetX = (dx / distance) * reach;
      targetY = 0;
      if (!stopTick) stopTick = addTick(tick);
    };

    // Random blinks.
    let blinkTimer = 0;
    const blink = () => {
      blinkTimer = window.setTimeout(
        () => {
          cat.dataset.blink = "true";
          window.setTimeout(() => {
            cat.dataset.blink = "false";
          }, 140);
          blink();
        },
        2400 + Math.random() * 4200,
      );
    };
    if (!reduced) blink();

    let moodTimer = 0;
    const say = (mood: "meow" | "purr" | "hiss", text: string, ms: number) => {
      cat.dataset.mood = mood;
      bubble.textContent = text;
      cat.dataset.bubble = "true";
      window.clearTimeout(moodTimer);
      moodTimer = window.setTimeout(() => {
        cat.dataset.mood = "idle";
        cat.dataset.bubble = "false";
      }, ms);
    };

    // Hover for a second: purr (until the pointer leaves).
    let purrTimer = 0;
    const onEnter = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      window.clearTimeout(purrTimer);
      purrTimer = window.setTimeout(() => {
        say("purr", "purr…", 60_000);
      }, 1000);
    };
    const onLeave = () => {
      window.clearTimeout(purrTimer);
      if (cat.dataset.mood === "purr") {
        cat.dataset.mood = "idle";
        cat.dataset.bubble = "false";
      }
    };

    // Click (or Enter / Space): meow. Again right away: it purrs. A third
    // time: it hisses and puffs up.
    let clicks: number[] = [];
    const onClick = () => {
      const now = performance.now();
      clicks = [...clicks.filter((t) => now - t < 1400), now];
      window.clearTimeout(purrTimer);
      if (clicks.length >= 3) {
        clicks = [];
        seasonalCue("hiss");
        say("hiss", "Hss!", 1300);
      } else if (clicks.length === 2) {
        seasonalCue("purr");
        say("purr", "purr…", 1200);
      } else {
        seasonalCue("meow");
        say("meow", "Meow!", 1200);
      }
    };

    if (!reduced)
      window.addEventListener("pointermove", onMove, { passive: true });
    cat.addEventListener("pointerenter", onEnter);
    cat.addEventListener("pointerleave", onLeave);
    cat.addEventListener("click", onClick);
    return () => {
      resize.disconnect();
      window.clearInterval(recheck);
      window.clearTimeout(blinkTimer);
      window.clearTimeout(moodTimer);
      window.clearTimeout(purrTimer);
      stopTick?.();
      window.removeEventListener("pointermove", onMove);
      cat.removeEventListener("pointerenter", onEnter);
      cat.removeEventListener("pointerleave", onLeave);
      cat.removeEventListener("click", onClick);
    };
  }, [stage, avoid]);

  return (
    <button
      ref={catRef}
      type="button"
      aria-label="Black cat"
      className={cn(styles.cat, "block", CHARACTER_BUTTON)}
      data-mood="idle"
      data-blink="false"
      data-bubble="false"
      style={
        at
          ? { left: at.x, top: at.y, bottom: "auto", width: size }
          : { right, width: size }
      }
    >
      <span ref={bubbleRef} className={styles.bubble}>
        Meow!
      </span>
      <span className={cn(styles.catBody, "block")}>
        <Sprite
          name="cat"
          width={size}
          parts={{ p: styles.pupil }}
          className="h-auto w-full"
        >
          <path className={styles.lid} d={LIDS} fill="currentColor" />
        </Sprite>
      </span>
    </button>
  );
}
