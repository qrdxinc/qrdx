"use client";

import { useTranslations } from "next-intl";
import {
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";
import { defaultChoice, RELEASED_SCENES, type SceneChoice } from "./catalog";
import { generatedDefinition } from "./generate/generated-scenes";
import type { SceneDefinition } from "./scenes/types";
import type { CodePixels, FrameRect, Stage } from "./stage";

// The 3D scenes' view (qr-scenes-tool.tsx, qr-scenes-embed.tsx): one canvas
// filling the stage and one stage on it for as long as it's on the page
// (stage.ts): a new scene, frame or link swaps in with a cross-fade, and the
// colour, light, sky and backdrop change in place, so nothing reloads. The
// turn runs between the scene at an angle (0) and the code facing you (1).
// three.js and the scenes load here only, through dynamic imports, so no
// other page's bundle carries them. A generated scene (`choice.gen`) is
// built from its spec (generate/generated-scenes.ts): while it loads the
// scene on screen stays, and if it can't be drawn nothing changes here (the
// page says so and picks another).

/** A full turn, in seconds, on a cubic in-out ease. */
const TURN_SECONDS = 1.1;
/** A calm scene's full turn (stage.ts `calm`): a little slower. */
const CALM_TURN_SECONDS = 1.2;
/** The shortest tween, for a nudge that's nearly there. */
const MIN_TURN_SECONDS = 0.3;
/** Pointer travel (px) before a press counts as a drag, not a click. */
const DRAG_SLOP = 6;
/** Wheel travel (px) for a full turn. */
const WHEEL_SPAN = 800;
/** After the wheel stops (ms), the scene settles at the nearer end. */
const WHEEL_SETTLE_MS = 350;

/**
 * The definition a choice draws: a built-in scene, or a generated one at its
 * safety level (null when that can't be loaded or drawn; logged).
 */
async function definitionFor(
  choice: SceneChoice,
  scenes: typeof import("./scenes")["SCENES"],
): Promise<SceneDefinition | null> {
  if (!choice.gen) return scenes[choice.scene];
  try {
    return await generatedDefinition(choice.gen, choice.safety ?? 0);
  } catch (error) {
    console.error("qr-scenes: the generated scene can't be drawn", error);
    return null;
  }
}

/** The look that applies in place, carried to the other scenes as they're built. */
const pickLook = ({ backdrop, light, sky }: SceneChoice) => ({
  backdrop,
  light,
  sky,
});

const ease = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

export type TurnPhase = "angle" | "turning" | "facing";
const phaseOf = (turn: number): TurnPhase =>
  turn <= 0.001 ? "angle" : turn >= 0.999 ? "facing" : "turning";

export interface SceneViewHandle {
  /** The faced code and its quiet zone as pixels (the scan score); null before the scene is drawn */
  codePixels: (width: number) => CodePixels | null;
  /** GPU memory in use and the scenes cached (for checks); null before the scene is drawn */
  info: () => ReturnType<Stage["info"]> | null;
  /**
   * The view as a PNG data URL, `size` px square, at the current turn or at
   * `turn` (0 at an angle, 1 facing you); null before the scene is drawn.
   */
  snapshot: (size: number, turn?: number) => string | null;
  /** The canvas the scene is drawn on (for recording the turn), or null. */
  stage: () => import("./stage").Stage | null;
  /** Turns the scene to face you, or back. */
  toggle: () => void;
}

interface Tween {
  duration: number;
  from: number;
  start: number;
  to: number;
}

/**
 * The turn and the drawing loop, outside React: frames run only while
 * something moves (a tween, snow, smoke, the lights' twinkle) and the
 * canvas is on screen in a visible tab; otherwise a frame is drawn on demand.
 */
function createTurnControl(report: {
  heading: (facing: boolean) => void;
  phase: (phase: TurnPhase) => void;
}) {
  let stage: Stage | null = null;
  let turn = 0;
  let tween: Tween | null = null;
  let raf = 0;
  let shown = true;
  let reduced = false;

  const apply = () => {
    stage?.setTurn(turn);
    report.phase(phaseOf(turn));
  };
  const frame = (now: number) => {
    raf = 0;
    if (!stage) return;
    if (tween) {
      const progress = Math.min(1, (now - tween.start) / tween.duration);
      turn = tween.from + (tween.to - tween.from) * ease(progress);
      if (progress >= 1) tween = null;
      apply();
    }
    stage.render(now / 1000);
    // Snow, smoke and the glow settle as the scene faces you (stage.ts):
    // no frames to draw then, unless a change is still fading in.
    const moving =
      tween !== null || stage.busy || (stage.animated && turn < 0.98);
    if (moving) request();
  };
  const request = () => {
    if (!raf && shown && stage) raf = requestAnimationFrame(frame);
  };
  const cancel = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  };
  const jump = (to: number) => {
    tween = null;
    turn = clamp01(to);
    apply();
    request();
  };
  const turnTo = (to: 0 | 1) => {
    report.heading(to === 1);
    const distance = Math.abs(to - turn);
    if (reduced || distance < 0.001) {
      jump(to);
      return;
    }
    tween = {
      from: turn,
      to,
      start: performance.now(),
      duration:
        Math.max(
          MIN_TURN_SECONDS,
          (stage?.turnSeconds ??
            (stage?.calm ? CALM_TURN_SECONDS : TURN_SECONDS)) * distance,
        ) * 1000,
    };
    request();
  };

  return {
    get turn() {
      return turn;
    },
    attach(next: Stage | null) {
      cancel();
      stage = next;
      if (stage) {
        stage.setTurn(turn);
        apply();
        request();
      }
    },
    setShown(next: boolean) {
      shown = next;
      if (shown) request();
      else cancel();
    },
    setReduced(next: boolean) {
      reduced = next;
    },
    toggle() {
      const facing = tween ? tween.to === 1 : turn >= 0.5;
      turnTo(facing ? 0 : 1);
    },
    /** Follows a drag or the wheel, then settle() picks the nearer end. */
    scrub(to: number) {
      tween = null;
      turn = clamp01(to);
      report.heading(turn >= 0.5);
      apply();
      request();
    },
    settle() {
      turnTo(turn >= 0.5 ? 1 : 0);
    },
    resize() {
      stage?.resize();
      request();
    },
    redraw: request,
    stop: cancel,
  };
}

type TurnControl = ReturnType<typeof createTurnControl>;

export function SceneView({
  choice,
  faced,
  frame,
  handleRef,
  hintId,
  link,
  onPhase,
  onShown,
  onUnavailable,
  prebuild = false,
  reduced,
  sceneName,
}: {
  /** The scene, colour, frame, light and sky (scene and frame rebuild; the rest apply in place) */
  choice: SceneChoice;
  /** Where the code goes when it faces you (clear of the cookie banner too) */
  faced: FrameRect | null;
  /** Where on the canvas the scene sits, clear of the controls (CSS px) */
  frame: FrameRect | null;
  handleRef: RefObject<SceneViewHandle | null>;
  /** The hint line that describes the canvas (Click the scene…) */
  hintId: string;
  link: string;
  onPhase: (phase: TurnPhase) => void;
  /** A scene, frame or link is on the stage (the first one, then each change) */
  onShown?: () => void;
  /** WebGL failed after all, or the scene didn't load: show the still fallback. */
  onUnavailable: () => void;
  /** Builds the other scenes for this link in idle time, so switching to one is quick */
  prebuild?: boolean;
  reduced: boolean;
  sceneName: string;
}) {
  const t = useTranslations("qrScenes.tool");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<Stage | null>(null);
  const [drawn, setDrawn] = useState(false);
  const [phase, setPhase] = useState<TurnPhase>("angle");
  const [facing, setFacing] = useState(false);
  const report = useRef({ onPhase, onShown });
  useEffect(() => {
    report.current = { onPhase, onShown };
  }, [onPhase, onShown]);
  const scenesRef = useRef<typeof import("./scenes")["SCENES"] | null>(null);
  const linkRef = useRef(link);
  useEffect(() => {
    linkRef.current = link;
  }, [link]);
  const [control] = useState<TurnControl>(() =>
    createTurnControl({
      phase: (next) => {
        setPhase(next);
        report.current.onPhase(next);
      },
      heading: setFacing,
    }),
  );
  const unavailableRef = useRef(onUnavailable);
  const frameRef = useRef({ frame, faced });
  const choiceRef = useRef(choice);
  useEffect(() => {
    choiceRef.current = choice;
  }, [choice]);
  const drag = useRef<{
    from: number;
    id: number;
    moved: boolean;
    x: number;
    y: number;
  } | null>(null);
  /** A drag ends in a click event too; that click mustn't also turn the scene. */
  const swallowClick = useRef(false);

  useEffect(() => {
    unavailableRef.current = onUnavailable;
  }, [onUnavailable]);

  useEffect(() => {
    control.setReduced(reduced);
  }, [control, reduced]);

  useEffect(() => {
    frameRef.current = { frame, faced };
    stageRef.current?.setFrame(frame, faced);
    control.redraw();
  }, [control, frame, faced]);

  /** Builds the page's other scenes for the link on screen, one at a time when idle */
  const prebuildOthers = (stage: Stage) => {
    const scenes = scenesRef.current;
    if (!(prebuild && scenes)) return;
    for (const id of RELEASED_SCENES) {
      if (id === choiceRef.current.scene) continue;
      stage.prebuild({
        scene: scenes[id],
        link: linkRef.current,
        choice: { ...defaultChoice(id), ...pickLook(choiceRef.current) },
      });
    }
  };

  // One stage for the canvas's whole life on the page; only reduced motion
  // (which changes the post chain) makes a new one. Scenes, frames and
  // links swap in on it (below).
  // biome-ignore lint/correctness/useExhaustiveDependencies: the first scene and link are read from refs; later ones go to stage.show
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    let stage: Stage | null = null;
    Promise.all([import("./stage"), import("./scenes")]).then(
      async ([{ createStage }, { SCENES }]) => {
        if (cancelled) return;
        scenesRef.current = SCENES;
        // A generated scene that can't be drawn: the built-in scene its
        // choice falls back to, until the page picks one
        const first =
          (await definitionFor(choiceRef.current, SCENES)) ??
          SCENES[choiceRef.current.scene];
        if (cancelled) return;
        try {
          stage = createStage(canvas, {
            choice: choiceRef.current,
            link: linkRef.current,
            scene: first,
            motion: !reduced,
          });
        } catch (error) {
          console.error("qr-scenes: the scene couldn't be drawn", error);
          unavailableRef.current();
          return;
        }
        stage.setFrame(frameRef.current.frame, frameRef.current.faced);
        stageRef.current = stage;
        control.attach(stage);
        setDrawn(true);
        report.current.onShown?.();
        prebuildOthers(stage);
      },
      (error: unknown) => {
        console.error("qr-scenes: the scene didn't load", error);
        if (!cancelled) unavailableRef.current();
      },
    );
    return () => {
      cancelled = true;
      control.attach(null);
      stageRef.current = null;
      stage?.dispose();
    };
  }, [control, reduced]);

  // A new scene, frame or link (or a generated scene's safety level): built
  // while the old one stays on screen, then cross-faded in, keeping the turn
  // biome-ignore lint/correctness/useExhaustiveDependencies: the look is read from a ref (it applies in place below)
  useEffect(() => {
    const stage = stageRef.current;
    const scenes = scenesRef.current;
    if (!(stage && scenes)) return;
    let cancelled = false;
    definitionFor(choiceRef.current, scenes)
      .then((scene) => {
        if (cancelled || !scene) return false;
        return stage.show({ scene, link, choice: choiceRef.current });
      })
      .then((shown) => {
        control.redraw();
        if (cancelled || !shown) return;
        report.current.onShown?.();
        prebuildOthers(stage);
      });
    control.redraw();
    return () => {
      cancelled = true;
    };
  }, [control, link, choice.scene, choice.frame, choice.gen, choice.safety]);

  // Colour, light, sky and backdrop change the scene in place
  useEffect(() => {
    stageRef.current?.setOptions({
      backdrop: choice.backdrop,
      colour: choice.colour,
      light: choice.light,
      sky: choice.sky,
    });
    control.redraw();
  }, [control, choice.colour, choice.light, choice.sky, choice.backdrop]);

  // Draw only while the canvas is on screen and the tab is visible.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let onScreen = true;
    const update = () =>
      control.setShown(onScreen && document.visibilityState === "visible");
    const seen = new IntersectionObserver(([entry]) => {
      onScreen = entry?.isIntersecting ?? true;
      update();
    });
    seen.observe(canvas);
    const sized = new ResizeObserver(() => control.resize());
    sized.observe(canvas);
    document.addEventListener("visibilitychange", update);
    return () => {
      seen.disconnect();
      sized.disconnect();
      document.removeEventListener("visibilitychange", update);
      control.stop();
    };
  }, [control]);

  // The wheel turns the scene while the pointer is over it, until the turn
  // reaches its end in that direction; then the page scrolls as usual.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || !stageRef.current) return;
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1;
      const raw =
        Math.abs(event.deltaY) >= Math.abs(event.deltaX)
          ? event.deltaY
          : event.deltaX;
      const delta = raw * unit;
      const turn = control.turn;
      if (delta === 0 || (delta > 0 && turn >= 1) || (delta < 0 && turn <= 0))
        return;
      event.preventDefault();
      control.scrub(turn + delta / WHEEL_SPAN);
      clearTimeout(timer);
      timer = setTimeout(() => control.settle(), WHEEL_SETTLE_MS);
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      clearTimeout(timer);
      canvas.removeEventListener("wheel", onWheel);
    };
  }, [control]);

  useEffect(() => {
    handleRef.current = {
      codePixels: (width) => stageRef.current?.codePixels(width) ?? null,
      info: () => stageRef.current?.info() ?? null,
      snapshot: (size, turn) =>
        stageRef.current?.snapshot(
          size,
          size,
          performance.now() / 1000,
          turn,
        ) ?? null,
      stage: () => stageRef.current,
      toggle: () => {
        if (stageRef.current) control.toggle();
      },
    };
    return () => {
      handleRef.current = null;
    };
  }, [control, handleRef]);

  const onPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0 || !stageRef.current) return;
    drag.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      from: control.turn,
      moved: false,
    };
    swallowClick.current = false;
  };
  const onPointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    if (!current.moved) {
      if (Math.hypot(dx, dy) < DRAG_SLOP) return;
      current.moved = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    // Right or down turns it to face you; a phone keeps vertical swipes
    // for the page (touch-action: pan-y), so it turns with a sideways drag.
    const span = Math.max(1, event.currentTarget.clientWidth * 0.5);
    control.scrub(current.from + (dx + dy) / span);
  };
  const onPointerEnd = (event: PointerEvent<HTMLCanvasElement>) => {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    drag.current = null;
    if (current.moved) {
      swallowClick.current = event.type === "pointerup";
      control.settle();
    }
  };
  const onClick = () => {
    if (swallowClick.current) {
      swallowClick.current = false;
      return;
    }
    if (stageRef.current) control.toggle();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLCanvasElement>) => {
    if (event.key !== " " && event.key !== "Enter") return;
    event.preventDefault();
    if (stageRef.current) control.toggle();
  };

  return (
    <>
      {/* biome-ignore lint/a11y/useSemanticElements: the canvas itself is the control (focus, Space and Enter, pointer drags); a wrapping <button> would take the drags' pointer events */}
      <canvas
        aria-describedby={hintId}
        aria-label={t("canvasLabel", { scene: sceneName })}
        aria-pressed={facing}
        className="absolute inset-0 block size-full cursor-pointer touch-pan-y select-none outline-none focus-visible:outline-2 focus-visible:outline-[var(--hc-blue)] focus-visible:outline-offset-[-4px]"
        data-scene-canvas=""
        data-turn-phase={phase}
        onClick={onClick}
        onKeyDown={onKeyDown}
        onPointerCancel={onPointerEnd}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        ref={canvasRef}
        role="button"
        tabIndex={0}
      />
      {!drawn && (
        <p
          aria-hidden
          data-scene-loading=""
          className="pointer-events-none absolute inset-0 grid place-items-center text-[13.5px] text-[var(--hc-dim)]"
        >
          {t("loading")}
        </p>
      )}
    </>
  );
}
