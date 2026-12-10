"use client";

import { CANONICAL_ORIGIN } from "@repo/config";
import { cn } from "@repo/design-system/lib/utils";
import { QRCodeSVG } from "qrdx";
import { type CSSProperties, type RefObject, useEffect, useRef } from "react";
import type { AvoidRects } from "./cat";
import { CHARACTER_BUTTON, seasonalCue } from "./cue";
import { HangingCharacter } from "./rope";
import styles from "./seasonal.module.css";
import { SeasonStage } from "./site-characters";
import { HEADER_ZONE, type SlotSizes, useSiteSlots } from "./site-slots";
import { Sprite, spriteHeight, spriteRatio } from "./sprite";
import { addTick, prefersReducedMotion } from "./ticker";

// Widths at twice the sprites' grids (sprite.tsx), so every pixel is 2×2.
export const TREE_WIDTH = 38;
export const SNOWMAN_WIDTH = 38;
const GIFT_WIDTH = 40;
const BAUBLE_WIDTH = 24;
// The gift's lid is the top 6 of its 17 rows.
const LID_SEAM = 6 / 17;

const overlaps = (a: DOMRect, b: DOMRect, pad = 0) =>
  a.left < b.right + pad &&
  a.right > b.left - pad &&
  a.top < b.bottom + pad &&
  a.bottom > b.top - pad;

/** Hide a character while it would overlap anything in `avoid`. */
export function useKeepClear(
  ref: RefObject<HTMLElement | null>,
  avoid?: AvoidRects,
) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !avoid) return;
    const check = () => {
      const rect = el.getBoundingClientRect();
      el.style.visibility = avoid().some((block) => overlaps(rect, block, 8))
        ? "hidden"
        : "";
    };
    check();
    const timer = window.setInterval(check, 2000);
    window.addEventListener("resize", check);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("resize", check);
    };
  }, [ref, avoid]);
}

/** A small tree on a snow mound; its lights twinkle, a click makes them sparkle. */
export function ChristmasTree({ left, top }: { left: number; top: number }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const tree = ref.current;
    if (!tree) return;
    let timer = 0;
    const onClick = () => {
      seasonalCue("seasonal-tree");
      tree.dataset.sparkle = "true";
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        tree.dataset.sparkle = "false";
      }, 1600);
    };
    tree.addEventListener("click", onClick);
    return () => {
      window.clearTimeout(timer);
      tree.removeEventListener("click", onClick);
    };
  }, []);
  return (
    <button
      ref={ref}
      type="button"
      aria-label="Christmas tree"
      className={cn(styles.tree, CHARACTER_BUTTON)}
      data-sparkle="false"
      style={{ left, top, width: TREE_WIDTH }}
    >
      <span className={styles.mound} />
      <span className="relative block">
        <Sprite
          name="tree"
          width={TREE_WIDTH}
          parts={{ L: styles.lightA, l: styles.lightB }}
          className="h-auto w-full"
        />
      </span>
    </button>
  );
}

/** Snowman on a snow mound: its eyes follow the cursor, a click makes it hop. */
export function Snowman({
  style,
  width = SNOWMAN_WIDTH,
  avoid,
}: {
  style: CSSProperties;
  width?: number;
  avoid?: AvoidRects;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  useKeepClear(ref, avoid);

  useEffect(() => {
    const snowman = ref.current;
    if (!snowman) return;
    const reduced = prefersReducedMotion();
    let targetX = 0;
    let targetY = 0;
    let eyeX = 0;
    let eyeY = 0;
    let stop: (() => void) | null = null;
    const tick = (dt: number) => {
      const ease = Math.min(1, dt * 14);
      eyeX += (targetX - eyeX) * ease;
      eyeY += (targetY - eyeY) * ease;
      snowman.style.setProperty("--px", `${Math.round(eyeX)}px`);
      snowman.style.setProperty("--py", `${Math.round(eyeY)}px`);
      if (Math.abs(targetX - eyeX) < 0.05 && Math.abs(targetY - eyeY) < 0.05) {
        stop = null;
        return false;
      }
      return undefined;
    };
    const onMove = (event: PointerEvent) => {
      const rect = snowman.getBoundingClientRect();
      const dx = event.clientX - (rect.left + rect.width / 2);
      const dy = event.clientY - (rect.top + rect.height * 0.3);
      const distance = Math.hypot(dx, dy) || 1;
      const reach = Math.min(1, distance / 140);
      // In the sprite's pixels: a pixel either way.
      targetX = (dx / distance) * reach;
      targetY = (dy / distance) * 0.6 * reach;
      if (!stop) stop = addTick(tick);
    };
    let hopTimer = 0;
    const onClick = () => {
      seasonalCue("seasonal-snowman");
      snowman.dataset.hop = "false";
      requestAnimationFrame(() => {
        snowman.dataset.hop = "true";
      });
      window.clearTimeout(hopTimer);
      hopTimer = window.setTimeout(() => {
        snowman.dataset.hop = "false";
      }, 700);
    };
    if (!reduced)
      window.addEventListener("pointermove", onMove, { passive: true });
    snowman.addEventListener("click", onClick);
    return () => {
      stop?.();
      window.clearTimeout(hopTimer);
      window.removeEventListener("pointermove", onMove);
      snowman.removeEventListener("click", onClick);
    };
  }, []);

  return (
    <button
      ref={ref}
      type="button"
      aria-label="Snowman"
      className={cn(styles.snowman, CHARACTER_BUTTON)}
      data-hop="false"
      style={{ width, ...style }}
    >
      <span className={styles.mound} />
      <span className={cn(styles.snowmanBody, "block")}>
        <Sprite
          name="snowman"
          width={width}
          parts={{ p: styles.pupil }}
          className="h-auto w-full"
        />
      </span>
    </button>
  );
}

/** A gift on the bottom edge; a click lifts its lid to show a tiny real QR card. */
export function Gift({ right }: { right: number }) {
  const ref = useRef<HTMLButtonElement>(null);
  const height = spriteHeight("gift", GIFT_WIDTH);
  useEffect(() => {
    const gift = ref.current;
    if (!gift) return;
    let timer = 0;
    const onClick = () => {
      seasonalCue("seasonal-gift");
      const open = gift.dataset.open !== "true";
      gift.dataset.open = String(open);
      window.clearTimeout(timer);
      if (open) {
        timer = window.setTimeout(() => {
          gift.dataset.open = "false";
        }, 3200);
      }
    };
    gift.addEventListener("click", onClick);
    return () => {
      window.clearTimeout(timer);
      gift.removeEventListener("click", onClick);
    };
  }, []);
  const sprite = (
    <Sprite
      name="gift"
      width={GIFT_WIDTH}
      height={height}
      className="h-auto w-full"
    />
  );
  return (
    <button
      ref={ref}
      type="button"
      aria-label="Gift"
      className={cn(styles.gift, "bottom-0", CHARACTER_BUTTON)}
      data-open="false"
      style={{ right, width: GIFT_WIDTH, height }}
    >
      {/* The box: the sprite below its lid seam */}
      <span
        className="absolute inset-0 block"
        style={{ clipPath: `inset(${LID_SEAM * 100}% 0 0 0)` }}
      >
        {sprite}
      </span>
      {/* The lid: the sprite above the seam, hinged on its left */}
      <span
        className={cn(styles.giftLid, "block")}
        style={{ clipPath: `inset(0 0 ${(1 - LID_SEAM) * 100}% 0)` }}
      >
        {sprite}
      </span>
      {/* In front of the lid, big enough to scan */}
      <span className={styles.giftCard}>
        <span className="grid size-full place-items-center bg-white p-[3px] ring-1 ring-black/10">
          <QRCodeSVG value={CANONICAL_ORIGIN} size={64} className="size-full" />
        </span>
      </span>
    </button>
  );
}

const SIZES: SlotSizes = {
  top: { width: TREE_WIDTH, height: spriteHeight("tree", TREE_WIDTH) },
  mid: { width: SNOWMAN_WIDTH, height: spriteHeight("snowman", SNOWMAN_WIDTH) },
  bottom: { width: GIFT_WIDTH, height: spriteHeight("gift", GIFT_WIDTH) },
  // Hangs below the bar and the header, whose glass would blur it.
  rest: HEADER_ZONE,
};

function ChristmasScene({ stage }: { stage: HTMLDivElement }) {
  const slots = useSiteSlots(stage, SIZES);
  if (!slots) return null;
  return (
    <>
      {slots.hang && (
        // Hangs from the top edge above the corner of the content rail.
        <HangingCharacter
          stage={stage}
          anchor={{ x: slots.hang.anchor.x, y: 0 }}
          rest={slots.hang.rest + slots.hang.anchor.y}
          sprite="bauble"
          width={BAUBLE_WIDTH}
          ratio={spriteRatio("bauble")}
          onNear="nudge"
          onClick="swing"
          label="Bauble"
          cue="seasonal-bauble"
        />
      )}
      {slots.top && (
        <ChristmasTree left={slots.top.x - TREE_WIDTH} top={slots.top.y} />
      )}
      {slots.mid && <Snowman style={{ left: slots.mid.x, top: slots.mid.y }} />}
      {slots.bottom && <Gift right={slots.bottom.right} />}
    </>
  );
}

/**
 * Christmas on marketing pages, at the page edges only: a bauble on a thread
 * above the corner of the content rail, a small tree in the right margin, a snowman in the left
 * margin and a gift on a free bottom corner.
 */
export function ChristmasCharacters() {
  return (
    <SeasonStage>{(stage) => <ChristmasScene stage={stage} />}</SeasonStage>
  );
}
