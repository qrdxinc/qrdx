"use client";

import { CANONICAL_ORIGIN } from "@repo/config";
import { cn } from "@repo/design-system/lib/utils";
import { QRCodeSVG } from "qrdx";
import {
  type CSSProperties,
  type RefObject,
  useEffect,
  useMemo,
  useRef,
} from "react";
import {
  type Box,
  EDGE_GAP,
  type Grid,
  HANG_CLEAR,
  hangFrom,
  hangingColumn,
  headerOf,
  SIDE_GAP,
  type Side,
  standingPlacer,
  usePageGrid,
} from "./anchors";
import type { AvoidRects } from "./cat";
import { CHARACTER_BUTTON, seasonalCue } from "./cue";
import { HangingCharacter } from "./rope";
import styles from "./seasonal.module.css";
import { ClearOfHeader, HeaderStage, SeasonStage } from "./site-characters";
import {
  CHRISTMAS_RED,
  SnowLedge,
  Sprite,
  spriteHeight,
  spriteRatio,
} from "./sprite";
import { addTick, prefersReducedMotion } from "./ticker";

// Widths at twice the sprites' grids (sprite.tsx), so every pixel is 2×2.
export const TREE_WIDTH = 38;
export const SNOWMAN_WIDTH = 38;
const GIFT_WIDTH = 40;
const BAUBLE_WIDTH = 24;
const BAUBLE_REST = 56;
/** How far the lights hang under their rule: the bulbs' last row. */
const LIGHTS_DROP = 11;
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

/** A small tree; its lights twinkle, a click makes them sparkle. */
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

/** Snowman: its eyes follow the cursor, a click makes it hop. */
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
export function Gift({ left, top }: { left: number; top: number }) {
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
      className={cn(styles.gift, CHARACTER_BUTTON)}
      data-open="false"
      style={{ left, top, width: GIFT_WIDTH, height }}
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

/**
 * Snow settled on the rule a piece stands on, in the season bar's pixels:
 * under the piece and a little either side, lying on the line. Toward the
 * column (`side`: the piece's gutter) it stops short of the corner mark; the
 * other way it reaches as far as the window's edge gap.
 */
export function RuleSnow({
  x,
  y,
  width,
  side,
}: {
  x: number;
  y: number;
  width: number;
  side?: Side;
}) {
  const before = side === "right" ? SIDE_GAP - 5 : side ? EDGE_GAP : 5;
  const after = side === "left" ? SIDE_GAP - 5 : side ? EDGE_GAP : 5;
  return (
    <SnowLedge
      width={width + before + after}
      className="absolute"
      style={{ left: x - before, top: y - 3 }}
    />
  );
}

/** Where the lights run along the header's rule: two bulbs at least. */
function lightsSpan(grid: Grid) {
  const top = grid.rules[0];
  const from = grid.right + SIDE_GAP;
  const to = grid.width - EDGE_GAP;
  const span = 28;
  const count = Math.floor((to - from) / span);
  if (top === undefined || count < 2) return null;
  return { top, from, span, count, width: count * span };
}

/**
 * What hangs from the header's rule in `grid` (the header's, or the page's
 * seen as the header's): the bauble and the lights, and the columns they
 * take, which nothing on the page may stand in.
 */
function christmasHangs(grid: Grid) {
  const top = grid.rules[0];
  const x = hangFrom(grid, "left", BAUBLE_WIDTH);
  const bauble = x === null || top === undefined ? null : { x, y: top };
  const lights = lightsSpan(grid);
  const columns: Box[] = [];
  if (bauble) {
    columns.push(
      hangingColumn(
        bauble.x,
        bauble.y,
        BAUBLE_WIDTH,
        BAUBLE_REST + spriteHeight("bauble", BAUBLE_WIDTH),
      ),
    );
  }
  if (lights) {
    columns.push({
      left: lights.from,
      top: lights.top,
      right: lights.from + lights.width,
      bottom: lights.top + LIGHTS_DROP + HANG_CLEAR,
    });
  }
  return { bauble, lights, columns };
}

/**
 * A string of lights along the header's rule in the right gutter: the wire
 * dips between pins on the rule, a bulb at each dip, blinking in two groups.
 */
function Lights({ grid }: { grid: Grid }) {
  const lights = lightsSpan(grid);
  if (!lights) return null;
  const { top, from, span, count, width } = lights;
  const bulbs = Array.from({ length: count }, (_, i) => ({
    id: `bulb-${i}`,
    x: i * span + span / 2,
    group: i % 2 ? styles.lightB : styles.lightA,
  }));
  const wire = bulbs.map((b) => `Q${b.x} 9 ${b.x + span / 2} 0`).join("");
  return (
    <svg
      aria-hidden
      width={width}
      height={16}
      viewBox={`0 0 ${width} 16`}
      shapeRendering="crispEdges"
      className={cn(styles.pixel, "absolute overflow-visible")}
      style={{ left: from, top }}
    >
      <path
        d={`M0 0${wire}`}
        fill="none"
        stroke="currentColor"
        strokeOpacity={0.5}
        strokeWidth={1}
        shapeRendering="geometricPrecision"
      />
      {bulbs.map((bulb) => (
        <g key={bulb.id} className={bulb.group}>
          <rect x={bulb.x - 1} y={5} width={2} height={1} fill="currentColor" />
          <rect
            x={bulb.x - 2}
            y={6}
            width={4}
            height={4}
            fill={CHRISTMAS_RED}
          />
          <rect
            x={bulb.x - 1}
            y={10}
            width={2}
            height={1}
            fill={CHRISTMAS_RED}
          />
        </g>
      ))}
    </svg>
  );
}

/** What hangs from the header's rule: the bauble (left), the lights (right). */
function ChristmasHeader({ layer, grid }: { layer: HTMLElement; grid: Grid }) {
  const { bauble } = christmasHangs(grid);
  return (
    <>
      {bauble && (
        <HangingCharacter
          stage={layer}
          anchor={bauble}
          rest={BAUBLE_REST}
          sprite="bauble"
          width={BAUBLE_WIDTH}
          ratio={spriteRatio("bauble")}
          onNear="nudge"
          onClick="swing"
          label="Bauble"
          cue="seasonal-bauble"
        />
      )}
      <Lights grid={grid} />
    </>
  );
}

/**
 * What stands on the page's rules, beside the corner marks, in the snow,
 * clear of what hangs from the header: a piece whose rule is taken moves
 * down its gutter, or across, or isn't shown, and it hides while the page
 * scrolls it through what hangs from the stuck header.
 */
function ChristmasPage({ stage }: { stage: HTMLDivElement }) {
  const grid = usePageGrid(stage);
  const columns = useMemo(() => {
    const header = grid && headerOf(grid);
    return header ? christmasHangs(header).columns : [];
  }, [grid]);
  if (!grid) return null;
  const place = standingPlacer(grid, columns);
  const tree = place(
    { side: "right", rule: 0 },
    { width: TREE_WIDTH, height: spriteHeight("tree", TREE_WIDTH) },
  );
  const snowman = place(
    { side: "left", rule: 0 },
    { width: SNOWMAN_WIDTH, height: spriteHeight("snowman", SNOWMAN_WIDTH) },
  );
  const gift = place(
    { side: "right", rule: 1 },
    { width: GIFT_WIDTH, height: spriteHeight("gift", GIFT_WIDTH) },
  );
  return (
    <>
      {tree && (
        <ClearOfHeader stage={stage} grid={grid} columns={columns}>
          <RuleSnow
            x={tree.x}
            y={tree.rule}
            width={TREE_WIDTH}
            side={tree.side}
          />
          <ChristmasTree left={tree.x} top={tree.y} />
        </ClearOfHeader>
      )}
      {snowman && (
        <ClearOfHeader stage={stage} grid={grid} columns={columns}>
          <RuleSnow
            x={snowman.x}
            y={snowman.rule}
            width={SNOWMAN_WIDTH}
            side={snowman.side}
          />
          <Snowman style={{ left: snowman.x, top: snowman.y }} />
        </ClearOfHeader>
      )}
      {gift && (
        <ClearOfHeader stage={stage} grid={grid} columns={columns}>
          <RuleSnow
            x={gift.x}
            y={gift.rule}
            width={GIFT_WIDTH}
            side={gift.side}
          />
          <Gift left={gift.x} top={gift.y} />
        </ClearOfHeader>
      )}
    </>
  );
}

/**
 * Christmas on marketing pages, every piece on the page's lines: a bauble
 * hanging from the header's rule and a string of lights along it, a tree
 * and a snowman standing on the first row's rule beside its corner marks, a
 * gift on the next one, snow settled on the rules under them. A piece whose
 * gutter is too narrow isn't shown.
 */
export function ChristmasCharacters() {
  return (
    <SeasonStage>
      {(stage) => (
        <>
          <HeaderStage page={stage}>
            {(layer, grid) => <ChristmasHeader layer={layer} grid={grid} />}
          </HeaderStage>
          <ChristmasPage stage={stage} />
        </>
      )}
    </SeasonStage>
  );
}
