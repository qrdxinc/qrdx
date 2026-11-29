"use client";

import { cn } from "@repo/design-system/lib/utils";
import { useCallback, useEffect, useRef, useState } from "react";
import { mountAscii } from "./ascii";
import { isInteractive, observeVisibility } from "./engine";
import {
  createFramePlayer,
  type FramePlayer,
  type FrameSet,
  type FrameStill,
} from "./frames";

/** A lazy import of a generated set: `() => import("@/generated/ascii/<name>").then((m) => m.default)`. */
export type FrameSource = () => Promise<FrameSet>;

export interface AsciiFramesProps {
  className?: string;
  /** The set to play, loaded when the field comes within 200 px of the viewport. */
  source: FrameSource;
  /**
   * The set's still frame (`@/generated/ascii/<name>.still`): it fixes the
   * box and is rendered on the server as a <pre>, so nothing moves when the
   * canvas takes over.
   */
  still: FrameStill;
  /** "view" starts when the field scrolls into view (default); "event" waits for playKey, hover or replayOn. */
  start?: "view" | "event";
  /** Overrides the set's loop flag. */
  loop?: boolean;
  /** Starts this far into the cycle, ms: two copies of a loop can run out of step. */
  phase?: number;
  /** Replays from the first frame whenever this changes. */
  playKey?: string | number;
  /** Replays when a fine pointer enters the field. */
  replayOnHover?: boolean;
  /** Replays on every "replay" event this target dispatches. */
  replayOn?: EventTarget | null;
  /** Pointer reach, CSS px. */
  radius?: number;
}

const NEAR = "200px";

/**
 * Plays a pre-authored frame set (generated/ascii) on a canvas the size of
 * its grid. Server-rendered as a <pre> of the still frame, replaced by the
 * canvas once it has painted; pauses off screen and in hidden tabs; holds
 * the still frame under reduced motion; the pointer's lens lifts the ink.
 */
export function AsciiFrames({
  className,
  source,
  still,
  start = "view",
  loop,
  phase,
  playKey,
  replayOnHover = false,
  replayOn = null,
  radius,
}: AsciiFramesProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playerRef = useRef<FramePlayer | null>(null);
  const sourceRef = useRef(source);
  sourceRef.current = source;
  // A replay asked for before the set has loaded is honoured once it has.
  const pendingReplay = useRef(false);
  const [painted, setPainted] = useState(false);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    let disposed = false;
    let loading = false;
    let unmount: (() => void) | null = null;
    // Without IntersectionObserver the callback runs before observeVisibility
    // returns, so `stop` has to exist (as a no-op) by then.
    let stop: () => void = () => undefined;
    stop = observeVisibility(
      wrap,
      (near) => {
        if (!near || loading) return;
        loading = true;
        stop();
        sourceRef
          .current()
          .then((set) => {
            if (disposed) return;
            let first = true;
            const player = createFramePlayer(set, {
              autoplay: start === "view",
              loop,
              phase,
              radius,
              onPaint: () => {
                if (!first) return;
                first = false;
                setPainted(true);
              },
            });
            playerRef.current = player;
            unmount = mountAscii(canvas, wrap, player.spec);
            if (pendingReplay.current) {
              pendingReplay.current = false;
              player.replay();
            }
          })
          .catch(() => {
            // A set that fails to load leaves the still <pre> in place.
          });
      },
      NEAR,
    );
    return () => {
      disposed = true;
      stop();
      unmount?.();
      playerRef.current = null;
    };
  }, [start, loop, phase, radius]);

  const replay = useCallback(() => {
    const player = playerRef.current;
    if (player) player.replay();
    else pendingReplay.current = true;
  }, []);

  // The first value plays nothing on its own; later values replay.
  const firstKey = useRef(playKey);
  useEffect(() => {
    if (playKey === undefined || playKey === firstKey.current) return;
    firstKey.current = playKey;
    replay();
  }, [playKey, replay]);

  useEffect(() => {
    if (!replayOn) return;
    const handler = () => replay();
    replayOn.addEventListener("replay", handler);
    return () => replayOn.removeEventListener("replay", handler);
  }, [replayOn, replay]);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!(wrap && replayOnHover) || !isInteractive()) return;
    const handler = () => replay();
    wrap.addEventListener("pointerenter", handler);
    return () => wrap.removeEventListener("pointerenter", handler);
  }, [replayOnHover, replay]);

  const width = still.cols * still.cellW;
  const height = still.rows * still.cellH;
  return (
    <div
      ref={wrapRef}
      aria-hidden="true"
      className={cn("relative select-none text-foreground", className)}
      style={{ width, height }}
    >
      <pre
        className="absolute inset-0 m-0 overflow-hidden whitespace-pre font-medium font-mono"
        style={{
          // The atlas draws glyphs at cellW / 0.62 px, one per cell; the
          // letter spacing stretches the font's own advance to the cell.
          fontSize: `${(still.cellW / 0.62).toFixed(2)}px`,
          lineHeight: `${still.cellH}px`,
          letterSpacing: `calc(${still.cellW}px - 1ch)`,
          opacity: still.ink,
          visibility: painted ? "hidden" : undefined,
        }}
      >
        {still.lines.join("\n")}
      </pre>
      <canvas ref={canvasRef} className="absolute inset-0 size-full" />
    </div>
  );
}
