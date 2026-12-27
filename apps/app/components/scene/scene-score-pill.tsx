"use client";

import { FinderTrace } from "@repo/design-system/components/loaders";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@repo/design-system/components/ui/popover";
import { cn } from "@repo/design-system/lib/utils";
import { Warning2 } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import type { ScanScoreResult } from "qrdx/core";
import {
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  GRADE_COLORS,
  isScanWarning,
  ScanCheckList,
  useGradeLabels,
} from "@/components/editor/scan-score";
import { InfoHint } from "@/components/help/info-hint";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import { soundEvent } from "@/lib/sound/emit";
import { type SceneChoice, sceneDrawKey } from "./catalog";
import type { SceneViewHandle } from "./qr-scenes-view";

// The playground's "Scan score 100 · Great" pill (components/editor/
// scan-score.tsx: its look, wording, grades and checks) for a 3D scene: the
// faced code as the stage draws it, scored from its pixels (scene-score.ts).

/** Quiet after the last change before scoring, as asked: 400 ms. */
const SCORE_DEBOUNCE_MS = 400;

/** Scores by what the faced picture depends on (the sky and backdrop never reach it). */
const scores = new Map<string, ScanScoreResult>();
const keyOf = (choice: SceneChoice, link: string) =>
  [sceneDrawKey(choice), choice.frame, choice.colour, choice.light, link].join(
    "\u0000",
  );

export function SceneScorePill({
  choice,
  className,
  link,
  shown,
  view,
}: {
  choice: SceneChoice;
  className?: string;
  link: string;
  /** Changes each time a scene, frame or link is on the stage */
  shown: number;
  view: RefObject<SceneViewHandle | null>;
}) {
  const gradeLabels = useGradeLabels();
  const t = useTranslations("editor.scanScore");
  const [scored, setScored] = useState<{
    key: string;
    result: ScanScoreResult;
  } | null>(null);
  const [failed, setFailed] = useState(false);
  const passed = useRef<boolean | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const lastWidth = useRef<number | null>(null);
  const labelChanged = useRef(false);
  const key = keyOf(choice, link);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `shown` only signals that the stage has the scene the key names
  useEffect(() => {
    const cached = scores.get(key);
    if (cached) {
      setScored({ key, result: cached });
      return;
    }
    const controller = new AbortController();
    setFailed(false);
    const timer = setTimeout(async () => {
      const pixels = view.current?.codePixels(
        (await import("./scene-score")).SCORE_CODE_WIDTH,
      );
      // The stage may still be building this scene: its shown signal runs this again
      if (
        !pixels ||
        controller.signal.aborted ||
        pixels.drawn.scene !== sceneDrawKey(choice) ||
        pixels.drawn.frame !== choice.frame ||
        pixels.drawn.colour !== choice.colour ||
        pixels.drawn.light !== choice.light ||
        pixels.drawn.link !== link
      ) {
        return;
      }
      try {
        const { scoreScene } = await import("./scene-score");
        const result = await scoreScene(pixels, link, controller.signal);
        if (controller.signal.aborted) return;
        scores.set(key, result);
        setScored({ key, result });
        const pass = result.score >= 75;
        if (passed.current !== null && passed.current !== pass) {
          soundEvent(pass ? "good" : "low");
        }
        passed.current = pass;
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error("qr-scenes: scan score failed", error);
        setFailed(true);
      }
    }, SCORE_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, shown]);

  // A score for another link is never shown; another look keeps the last
  // score (dimmed) until the new one lands, as the playground's does
  const result = scored?.key.endsWith(`\u0000${link}`) ? scored.result : null;
  const checking = !failed && scored?.key !== key;
  const hidden = failed && !result;
  const warned = Boolean(result?.checks.some(isScanWarning));
  const state = result
    ? `${result.score}-${result.grade}${warned ? "-warned" : ""}`
    : "checking";

  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the label changes
  useLayoutEffect(() => {
    const element = button.current;
    if (!element) {
      lastWidth.current = null;
      return;
    }
    const width = element.getBoundingClientRect().width;
    const previous = lastWidth.current;
    lastWidth.current = width;
    labelChanged.current = true;
    if (previous === null) return;
    if (
      Math.abs(previous - width) < 0.5 ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    element.animate([{ width: `${previous}px` }, { width: `${width}px` }], {
      duration: 250,
      easing: "cubic-bezier(.32,.72,0,1)",
    });
  }, [state, hidden]);

  if (hidden) return null;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          aria-busy={checking}
          aria-label={
            result
              ? t(
                  warned
                    ? "scanScoreScoreValueWarningShow"
                    : "scanScoreScoreValueShow",
                  { score: result.score, value: gradeLabels[result.grade] },
                )
              : t("checkingScanScore")
          }
          className={cn(
            "bg-background/90 hover:bg-muted inline-flex h-8 items-center gap-2 overflow-hidden rounded-full border px-3 text-xs font-medium whitespace-nowrap shadow-sm backdrop-blur transition-colors",
            className,
          )}
          data-scan-score-badge=""
          data-scene-score={result ? result.score : undefined}
          ref={button}
          type="button"
        >
          <span className="relative grid size-3.5 shrink-0 place-items-center">
            {checking ? (
              <FinderTrace
                aria-hidden
                className="text-muted-foreground size-3.5"
              />
            ) : result ? (
              <span
                className={cn(
                  "size-2 rounded-full",
                  GRADE_COLORS[result.grade],
                )}
              />
            ) : null}
          </span>
          <span
            className={cn(
              "tabular-nums transition-opacity",
              checking && result && "opacity-60",
              labelChanged.current &&
                "animate-in fade-in-0 slide-in-from-bottom-1 blur-in-2 duration-200 ease-[cubic-bezier(.32,.72,0,1)] motion-reduce:animate-none",
            )}
            key={state}
          >
            {result
              ? t("scanScoreScoreValue", {
                  score: result.score,
                  value: gradeLabels[result.grade],
                })
              : t("checkingScan")}
          </span>
          {warned && (
            <Warning2
              aria-hidden
              className={cn(
                "size-3.5 shrink-0 text-amber-500 transition-opacity",
                checking && "opacity-60",
              )}
              variant="Bold"
            />
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="center"
        className="z-[120] max-h-(--radix-popover-content-available-height) w-80 overflow-y-auto"
        collisionPadding={8}
        side="top"
      >
        <div className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h3 className="text-sm font-semibold">
              {t("willItScan")} <InfoHint id="scan-score" side="right" />
            </h3>
            {result && (
              <span className="text-muted-foreground text-xs tabular-nums">
                {result.score}/100 · {gradeLabels[result.grade]}
              </span>
            )}
          </div>
          {result ? (
            <ScanCheckList checks={result.checks} />
          ) : (
            <p className="text-muted-foreground flex items-center gap-2 text-sm">
              <FinderTrace aria-hidden className="size-4" />
              {t("decodingYourDesignAtA")}
            </p>
          )}
          <p className="text-muted-foreground border-t pt-3 text-xs leading-relaxed">
            {t("simulatedInYourBrowserWith")}{" "}
            <Link
              className="text-foreground font-medium underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground"
              href="/tools/scan-checker"
            >
              {t("checkAPrintedCode")}
            </Link>
          </p>
        </div>
      </PopoverContent>
    </Popover>
  );
}
