"use client";

import { useEffect, useRef } from "react";
import { addTick, prefersReducedMotion } from "./ticker";

// Pixel snow on one canvas behind the page: square flakes snapped to whole
// device pixels at three depths (far ones small, faint and slow; nearer ones
// bigger, clearer and a little faster), the nearest as small eight-armed
// pixel snowflakes, and a few six-armed crystals that turn as they fall. The
// snowflake and the crystals are drawn once (the crystals once per angle) as
// crisp frames of pixels (no smoothing) and copied as they are, so a frame
// is a couple of hundred fillRect and drawImage calls. No layout reads per
// frame: the size comes from resize events, the pointer from pointer events.

interface Depth {
  /** Share of the flakes at this depth */
  share: number;
  /** Side in CSS px */
  size: number;
  /** Fall speed range, CSS px/s */
  speed: [number, number];
  /** Sideways sway range, CSS px */
  sway: [number, number];
  alpha: number;
  /** Drawn as the pixel snowflake (FLAKE) rather than a square */
  flake?: boolean;
}

const DEPTHS: Depth[] = [
  { share: 0.44, size: 1, speed: [9, 15], sway: [3, 7], alpha: 0.4 },
  { share: 0.3, size: 2, speed: [16, 24], sway: [5, 10], alpha: 0.5 },
  { share: 0.16, size: 3, speed: [24, 34], sway: [7, 14], alpha: 0.62 },
  {
    share: 0.1,
    size: 7,
    speed: [34, 46],
    sway: [10, 18],
    alpha: 0.72,
    flake: true,
  },
];

/** The nearest snow's flake, in CSS pixels: eight arms, 7 px across. */
const FLAKE = [
  "...#...",
  ".#.#.#.",
  "..###..",
  "#######",
  "..###..",
  ".#.#.#.",
  "...#...",
];

interface Flake {
  depth: number;
  x: number;
  y: number;
  speed: number;
  sway: number;
  /** Sway frequency, rad/s */
  freq: number;
  phase: number;
  push: number;
}

interface Crystal extends Flake {
  /** Which drawn size (CRYSTAL_RADII) */
  form: number;
  angle: number;
  /** Turn speed, rad/s (either way) */
  spin: number;
}

/** Arm length in CSS px: the crystals are about 13 and 17 px across. */
const CRYSTAL_RADII = [6, 8];
/** Frames per sixth of a turn (six arms: the drawing repeats every 60°). */
const FRAMES = 12;
const SIXTH = Math.PI / 3;
/** The pointer nudges flakes within this radius (CSS px); fine pointers only. */
const PUSH_RADIUS = 80;

const between = ([min, max]: [number, number]) =>
  min + Math.random() * (max - min);

/**
 * How much snow a window `width` wide gets: the flakes at each depth (of
 * `count` on a wide window; fewer on narrower ones) and the crystals.
 */
export function snowCounts(count: number, width: number) {
  // A phone shows its few flakes small: it keeps half, not a third.
  const scale = width < 640 ? 0.5 : width < 1280 ? 0.7 : 1;
  const total = Math.round(count * scale);
  return {
    flakes: DEPTHS.map((depth) => Math.round(total * depth.share)),
    crystals: width < 640 ? 4 : width < 1280 ? 6 : 8,
  };
}

/** One crystal at `angle`, as a set of whole pixels on a (2r+1)² grid (r in pixels). */
export function crystalPixels(radius: number, angle: number): Set<number> {
  const side = radius * 2 + 1;
  const pixels = new Set<number>();
  const plot = (x: number, y: number) => {
    const px = Math.round(radius + x);
    const py = Math.round(radius + y);
    if (px >= 0 && py >= 0 && px < side && py < side) {
      pixels.add(py * side + px);
    }
  };
  const line = (fromX: number, fromY: number, a: number, length: number) => {
    for (let t = 0; t <= length; t += 0.25) {
      plot(fromX + t * Math.cos(a), fromY + t * Math.sin(a));
    }
  };
  // Branches: one pair halfway out, and a short pair near the tip once
  // there are pixels enough to keep them apart.
  const branches =
    radius >= 10
      ? [
          [radius * 0.5, radius * 0.32],
          [radius * 0.78, radius * 0.18],
        ]
      : [[radius * 0.58, radius * 0.3]];
  for (let arm = 0; arm < 6; arm++) {
    const a = angle + arm * SIXTH;
    line(0, 0, a, radius);
    for (const [at, length] of branches) {
      const bx = at * Math.cos(a);
      const by = at * Math.sin(a);
      line(bx, by, a + SIXTH, length);
      line(bx, by, a - SIXTH, length);
    }
  }
  return pixels;
}

/**
 * Snowfall behind the page content. `count` is the number of flakes on a
 * wide window; narrower windows get fewer (snowCounts). One shared frame
 * loop (ticker.ts), stopped while the tab is hidden or the canvas is off
 * screen; a single still frame under reduced motion.
 */
export function Snowfall({ count = 160 }: { count?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const reduced = prefersReducedMotion();
    let width = 0;
    let height = 0;
    let ratio = 1;
    let flakes: Flake[] = [];
    let crystals: Crystal[] = [];
    let colors: string[] = [];
    // frames[form][frame]: a crystal drawn at one angle.
    let frames: HTMLCanvasElement[][] = [];
    // The nearest snow's flake, drawn once.
    let flakeArt: HTMLCanvasElement | null = null;

    const make = (depth: number, anywhere: boolean): Flake => {
      const spec = DEPTHS[depth];
      return {
        depth,
        x: Math.random() * width,
        y: anywhere ? Math.random() * height : -8,
        speed: between(spec.speed),
        sway: between(spec.sway),
        freq: 0.4 + Math.random() * 0.5,
        phase: Math.random() * Math.PI * 2,
        push: 0,
      };
    };
    const makeCrystal = (anywhere: boolean): Crystal => ({
      ...make(2, anywhere),
      y: anywhere ? Math.random() * height : -24,
      speed: 14 + Math.random() * 10,
      sway: 10 + Math.random() * 12,
      freq: 0.25 + Math.random() * 0.25,
      form: Math.random() < 0.5 ? 0 : 1,
      angle: Math.random() * SIXTH,
      spin: (0.25 + Math.random() * 0.3) * (Math.random() < 0.5 ? -1 : 1),
    });

    const drawFrames = (rgb: string, alpha: number) => {
      frames = CRYSTAL_RADII.map((size) => {
        // Drawn in device pixels: one-pixel lines stay thin on any screen.
        const radius = Math.round(size * ratio);
        const side = radius * 2 + 1;
        return Array.from({ length: FRAMES }, (_, frame) => {
          const art = document.createElement("canvas");
          art.width = side;
          art.height = side;
          const pen = art.getContext("2d");
          if (!pen) return art;
          pen.fillStyle = `rgb(${rgb} / ${alpha})`;
          for (const pixel of crystalPixels(radius, (frame / FRAMES) * SIXTH)) {
            pen.fillRect(pixel % side, Math.floor(pixel / side), 1, 1);
          }
          return art;
        });
      });
    };

    const drawFlake = (color: string) => {
      // Whole device pixels per pixel of the drawing, so it stays crisp.
      const pixel = Math.max(1, Math.round(ratio));
      const art = document.createElement("canvas");
      art.width = FLAKE[0].length * pixel;
      art.height = FLAKE.length * pixel;
      const pen = art.getContext("2d");
      if (pen) {
        pen.fillStyle = color;
        for (const [y, row] of FLAKE.entries()) {
          for (const [x, cell] of [...row].entries()) {
            if (cell === "#") pen.fillRect(x * pixel, y * pixel, pixel, pixel);
          }
        }
      }
      flakeArt = art;
    };

    const resize = () => {
      ratio = Math.min(2, window.devicePixelRatio || 1);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.imageSmoothingEnabled = false;
      const counts = snowCounts(count, width);
      flakes = [];
      for (const [depth, n] of counts.flakes.entries()) {
        for (let i = 0; i < n; i++) flakes.push(make(depth, true));
      }
      crystals = Array.from({ length: counts.crystals }, () =>
        makeCrystal(true),
      );
      // The public pages are light: the kit's blue, faint, reads as snow on
      // white without changing the text's contrast. White on a dark page.
      const dark = document.documentElement.classList.contains("dark");
      const rgb = dark ? "255 255 255" : "21 93 252";
      const strength = dark ? 0.75 : 0.85;
      colors = DEPTHS.map(
        (depth) => `rgb(${rgb} / ${(depth.alpha * strength).toFixed(3)})`,
      );
      drawFrames(rgb, 0.62 * strength);
      drawFlake(colors[DEPTHS.length - 1]);
    };

    let pointer: { x: number; y: number } | null = null;
    let time = 0;
    const draw = () => {
      context.clearRect(0, 0, canvas.width, canvas.height);
      // One fill style per depth, flakes snapped to whole device pixels;
      // the nearest copied from their drawing.
      for (const [depth, spec] of DEPTHS.entries()) {
        context.fillStyle = colors[depth];
        const side = Math.max(1, Math.round(spec.size * ratio));
        const art = spec.flake ? flakeArt : null;
        for (const flake of flakes) {
          if (flake.depth !== depth) continue;
          const x = Math.round(
            (flake.x +
              Math.sin(time * flake.freq + flake.phase) * flake.sway +
              flake.push) *
              ratio,
          );
          const y = Math.round(flake.y * ratio);
          if (art) context.drawImage(art, x, y);
          else context.fillRect(x, y, side, side);
        }
      }
      for (const crystal of crystals) {
        const sprites = frames[crystal.form];
        if (!sprites) continue;
        const turn = ((crystal.angle % SIXTH) + SIXTH) % SIXTH;
        const art = sprites[Math.floor((turn / SIXTH) * FRAMES) % FRAMES];
        const x =
          crystal.x +
          Math.sin(time * crystal.freq + crystal.phase) * crystal.sway +
          crystal.push;
        context.drawImage(
          art,
          Math.round(x * ratio - art.width / 2),
          Math.round(crystal.y * ratio - art.height / 2),
        );
      }
    };

    const fall = (flake: Flake, dt: number) => {
      flake.y += flake.speed * dt;
      if (pointer) {
        // Drift away from the cursor.
        const dx = flake.x + flake.push - pointer.x;
        const dy = flake.y - pointer.y;
        const distance = Math.hypot(dx, dy);
        if (distance < PUSH_RADIUS && distance > 0.1) {
          flake.push += (dx / distance) * (PUSH_RADIUS - distance) * dt * 1.6;
        }
      }
      flake.push *= 1 - Math.min(1, dt * 0.6);
    };
    const tick = (dt: number) => {
      time += dt;
      for (const [index, flake] of flakes.entries()) {
        fall(flake, dt);
        if (flake.y > height + 4) flakes[index] = make(flake.depth, false);
      }
      for (const [index, crystal] of crystals.entries()) {
        fall(crystal, dt);
        crystal.angle += crystal.spin * dt;
        if (crystal.y > height + 12) crystals[index] = makeCrystal(false);
      }
      draw();
      return undefined;
    };

    resize();
    draw();
    const onResize = () => {
      resize();
      draw();
    };
    window.addEventListener("resize", onResize);
    const theme = new MutationObserver(onResize);
    theme.observe(document.documentElement, { attributeFilter: ["class"] });
    if (reduced) {
      return () => {
        theme.disconnect();
        window.removeEventListener("resize", onResize);
      };
    }

    // Runs only while the tab shows and the canvas is on screen.
    let stop: (() => void) | null = null;
    let onScreen = true;
    const sync = () => {
      const run = onScreen && document.visibilityState === "visible";
      if (run && !stop) stop = addTick(tick);
      if (!run && stop) {
        stop();
        stop = null;
      }
    };
    const seen = new IntersectionObserver(([entry]) => {
      onScreen = entry?.isIntersecting ?? true;
      sync();
    });
    seen.observe(canvas);
    document.addEventListener("visibilitychange", sync);
    sync();

    const onMove = (event: PointerEvent) => {
      pointer =
        event.pointerType === "mouse"
          ? { x: event.clientX, y: event.clientY }
          : null;
    };
    const onLeave = () => {
      pointer = null;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    return () => {
      stop?.();
      seen.disconnect();
      theme.disconnect();
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
    };
  }, [count]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 h-full w-full"
    />
  );
}
