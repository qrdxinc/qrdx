"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { Moon, Pause, Play, Refresh, Sun1 } from "iconsax-reactjs";
import { useTheme } from "next-themes";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { mountAscii } from "@/components/fx/ascii";
import { AsciiFrames } from "@/components/fx/ascii-frames";
import { observeVisibility } from "@/components/fx/engine";
import {
  createFramePlayer,
  type FramePlayer,
  type FrameSet,
} from "@/components/fx/frames";
import { SectionStrip } from "@/components/sections/section-strip";
import { cellClass, ruledGridClass } from "@/components/sections/tools/cards";
import { SECTION_LEDE, SECTION_TITLE } from "@/components/sections/type-scale";
import { ASCII_SETS, type AsciiSetInfo } from "@/generated/ascii";
import heroStill from "@/generated/ascii/hero-resolve.still";
import { SHEET_GROUPS } from "./groups";

const SheetContext = createContext({ reduced: false });

/** Players by set name, for the review script (window.__fxSheet). */
const players = new Map<string, FramePlayer>();

declare global {
  interface Window {
    __fxSheet?: {
      names: string[];
      /** The manifest, without its loaders. */
      sets: Omit<AsciiSetInfo, "load" | "loadStill">[];
      seek: (name: string, frame: number) => boolean;
      play: (name: string) => boolean;
      pause: (name: string) => boolean;
      loaded: () => string[];
    };
  }
}

const kb = (n: number) => `${(n / 1024).toFixed(1)} KB`;
const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

/** A card is wide when its box would not fit beside another one. */
const isWide = (info: AsciiSetInfo) => info.cols * info.cellW > 560;

function Readout({ children }: { children: React.ReactNode }) {
  return (
    <p className="font-mono text-[11px] text-muted-foreground uppercase tracking-wider">
      {children}
    </p>
  );
}

function FrameCard({ info }: { info: AsciiSetInfo }) {
  const { reduced } = useContext(SheetContext);
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playerRef = useRef<FramePlayer | null>(null);
  const paintRef = useRef({ last: 0, max: 0 });
  const frameRef = useRef(info.still);
  const [set, setSet] = useState<FrameSet | null>(null);
  const [frame, setFrame] = useState(info.still);
  const [playing, setPlaying] = useState(false);
  const [paint, setPaint] = useState({ last: 0, max: 0 });

  // Load the set when the card nears the viewport, as a page would.
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    let loading = false;
    let disposed = false;
    const stop = observeVisibility(
      wrap,
      (near) => {
        if (!near || loading) return;
        loading = true;
        stop();
        info.load().then((loaded) => {
          if (!disposed) setSet(loaded);
        });
      },
      "200px",
    );
    return () => {
      disposed = true;
      stop();
    };
  }, [info]);

  // `reduced` is applied by the effect below; changing it must not remount.
  // biome-ignore lint/correctness/useExhaustiveDependencies: see above
  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!(set && wrap && canvas)) return;
    const player = createFramePlayer(set, {
      autoplay: !reduced,
      onFrame: (i) => {
        frameRef.current = i;
      },
      onPaint: (ms) => {
        paintRef.current = {
          last: ms,
          max: Math.max(paintRef.current.max, ms),
        };
      },
    });
    playerRef.current = player;
    players.set(info.name, player);
    const unmount = mountAscii(canvas, wrap, player.spec);
    if (reduced) player.seek(set.still);
    // The readouts refresh four times a second, not on every paint.
    const tick = window.setInterval(() => {
      setFrame(frameRef.current);
      setPlaying(player.playing());
      setPaint({ ...paintRef.current });
    }, 250);
    return () => {
      window.clearInterval(tick);
      unmount();
      players.delete(info.name);
      playerRef.current = null;
    };
  }, [set, info.name]);

  useEffect(() => {
    const player = playerRef.current;
    if (!(player && set)) return;
    if (reduced) player.seek(set.still);
    else player.play();
  }, [reduced, set]);

  const count = info.frames;
  const dur = set?.dur?.[frame] ?? info.step;
  const width = info.cols * info.cellW;
  const height = info.rows * info.cellH;

  return (
    <article
      className={cn(cellClass, "flex flex-col gap-6 p-8")}
      data-set={info.name}
    >
      <header className="flex flex-col gap-1">
        <h3 className="font-medium text-foreground tracking-tight">
          {info.name}
        </h3>
        <p className="text-muted-foreground text-sm">{info.depicts}</p>
      </header>
      <div className="overflow-x-auto">
        <div
          ref={wrapRef}
          aria-hidden="true"
          className="relative shrink-0 select-none text-foreground"
          style={{ width, height }}
          data-canvas
        >
          <canvas ref={canvasRef} className="absolute inset-0 size-full" />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Button
          aria-label={playing ? "Pause" : "Play"}
          disabled={!set}
          onClick={() => {
            const player = playerRef.current;
            if (!player) return;
            if (player.playing()) player.pause();
            else player.play();
            setPlaying(player.playing());
          }}
          size="icon"
          variant="ghost"
        >
          {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
        </Button>
        <Button
          aria-label="Replay from the first frame"
          disabled={!set}
          onClick={() => playerRef.current?.replay()}
          size="icon"
          variant="ghost"
        >
          <Refresh className="size-4" />
        </Button>
        <input
          aria-label="Frame"
          className="h-1 flex-1 cursor-pointer accent-primary"
          disabled={!set}
          max={count - 1}
          min={0}
          onChange={(e) => {
            const i = Number(e.target.value);
            frameRef.current = i;
            setFrame(i);
            playerRef.current?.seek(i);
            setPlaying(false);
          }}
          type="range"
          value={frame}
        />
        <Readout>
          {frame + 1} / {count} · {dur} ms
          {frame === info.still ? " · still" : ""}
        </Readout>
      </div>
      <Readout>
        {info.cols} × {info.rows} cells · {info.cellW} × {info.cellH} px ·{" "}
        {width} × {height} px · {count} frames{info.loop ? ", loop" : ", once"}{" "}
        · {seconds(info.cycle)} cycle · {kb(info.raw)} raw · {kb(info.gzip)}{" "}
        gzip · paint {paint.last.toFixed(2)} ms (max {paint.max.toFixed(2)})
      </Readout>
    </article>
  );
}

function ThemeSwitch() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const dark = mounted && resolvedTheme === "dark";
  return (
    <Button
      aria-label={dark ? "Switch to light" : "Switch to dark"}
      onClick={() => setTheme(dark ? "light" : "dark")}
      size="sm"
      variant="outline"
    >
      {dark ? <Sun1 className="size-4" /> : <Moon className="size-4" />}
      {dark ? "Light" : "Dark"}
    </Button>
  );
}

/** The hero editor's card: max-w-5xl minus its px-10, about this tall. */
const EDITOR_BOX = { width: 938, height: 540 };

export function Gallery() {
  const [reduced, setReduced] = useState(false);
  const [playAll, setPlayAll] = useState(false);
  const byName = new Map(ASCII_SETS.map((s) => [s.name, s]));

  // Replays every loaded set from its first frame together, to see the
  // page-level calm; off pauses them all. Sets that load later start on
  // their own as they come into view.
  const togglePlayAll = () => {
    const next = !playAll;
    setPlayAll(next);
    for (const player of players.values()) {
      if (next) player.replay();
      else player.pause();
    }
  };

  useEffect(() => {
    window.__fxSheet = {
      names: ASCII_SETS.map((s) => s.name),
      sets: ASCII_SETS.map(({ load: _l, loadStill: _s, ...rest }) => rest),
      seek: (name, frame) => {
        const player = players.get(name);
        if (!player) return false;
        player.seek(frame);
        return true;
      },
      play: (name) => {
        const player = players.get(name);
        if (!player) return false;
        player.play();
        return true;
      },
      pause: (name) => {
        const player = players.get(name);
        if (!player) return false;
        player.pause();
        return true;
      },
      loaded: () => Array.from(players.keys()),
    };
    return () => {
      window.__fxSheet = undefined;
    };
  }, []);

  return (
    <SheetContext.Provider value={{ reduced }}>
      <div className="flex flex-wrap items-center gap-2 px-10 pb-8">
        <ThemeSwitch />
        <Button
          aria-pressed={reduced}
          onClick={() => setReduced((v) => !v)}
          size="sm"
          variant={reduced ? "default" : "outline"}
        >
          Reduced motion{reduced ? ": still frames" : ""}
        </Button>
        <Button
          aria-pressed={playAll}
          disabled={reduced}
          onClick={togglePlayAll}
          size="sm"
          variant={playAll ? "default" : "outline"}
        >
          {playAll ? "Playing every set" : "Play every set at once"}
        </Button>
        <Readout>
          {ASCII_SETS.length} sets ·{" "}
          {kb(ASCII_SETS.reduce((a, s) => a + s.gzip, 0))} gzipped in total
        </Readout>
      </div>
      <section>
        <div className="h-8 border-b md:h-14" />
        <SectionStrip label="In context" />
        <div className="h-8 md:h-14" />
        <div className="grid gap-px border-y bg-border">
          <article className={cn(cellClass, "flex flex-col gap-6 p-8")}>
            <header className="flex flex-col gap-1">
              <h3 className="font-medium text-foreground tracking-tight">
                hero-resolve under the editor's box
              </h3>
              <p className="text-muted-foreground text-sm">
                The field at full width with a plain ruled box the size of the
                hero editor's card ({EDITOR_BOX.width} × {EDITOR_BOX.height},
                max-w-5xl minus its padding) centred over it, as the hero lays
                them out today. Nothing in the box is real; it is there to judge
                the composition.
              </p>
            </header>
            <div className="overflow-x-auto">
              <div
                className="relative"
                style={{
                  width: heroStill.cols * heroStill.cellW,
                  height: heroStill.rows * heroStill.cellH,
                }}
              >
                <AsciiFrames
                  className="absolute inset-0"
                  source={() =>
                    import("@/generated/ascii/hero-resolve").then(
                      (m) => m.default,
                    )
                  }
                  still={heroStill}
                />
                <div
                  className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-end rounded-xl border bg-background p-8"
                  style={EDITOR_BOX}
                >
                  <Readout>
                    hero editor · {EDITOR_BOX.width} × {EDITOR_BOX.height}
                  </Readout>
                </div>
              </div>
            </div>
          </article>
        </div>
      </section>
      {SHEET_GROUPS.map((group) => {
        const sets = group.names
          .map((n) => byName.get(n))
          .filter((s): s is AsciiSetInfo => Boolean(s));
        let wide = sets.filter(isWide);
        let small = sets.filter((s) => !isWide(s));
        // A lone small card would leave the grid's background beside it.
        if (small.length === 1) {
          wide = [...wide, ...small];
          small = [];
        }
        return (
          <section key={group.label}>
            <div className="h-8 border-b md:h-14" />
            <SectionStrip label={group.label} />
            <div className="h-8 md:h-14" />
            {wide.map((info) => (
              <div className="grid gap-px border-y bg-border" key={info.name}>
                <FrameCard info={info} />
              </div>
            ))}
            {small.length > 0 ? (
              <div
                className={cn(
                  ruledGridClass(small.length, small.length === 4 ? 2 : 3),
                  "border-y",
                )}
              >
                {small.map((info) => (
                  <FrameCard info={info} key={info.name} />
                ))}
              </div>
            ) : null}
          </section>
        );
      })}
      <section>
        <div className="h-8 border-b md:h-14" />
        <SectionStrip label="Component" />
        <div className="h-8 md:h-14" />
        <div className="grid gap-px border-y bg-border">
          <article className={cn(cellClass, "flex flex-col gap-6 p-8")}>
            <header className="flex flex-col gap-1">
              <h3 className={cn(SECTION_TITLE, "text-xl md:text-xl")}>
                AsciiField variant="frames"
              </h3>
              <p className={cn(SECTION_LEDE, "text-sm")}>
                The component a page uses: the still frame is server-rendered as
                text in the same box, the set loads when it nears the viewport,
                then the canvas takes over with no shift. Hover replays it.
              </p>
            </header>
            <div className="overflow-x-auto">
              <AsciiFrames
                replayOnHover
                source={() =>
                  import("@/generated/ascii/hero-resolve").then(
                    (m) => m.default,
                  )
                }
                still={heroStill}
              />
            </div>
          </article>
        </div>
      </section>
    </SheetContext.Provider>
  );
}
