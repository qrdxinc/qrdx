"use client";

import { CANONICAL_ORIGIN } from "@repo/config";
import { Button } from "@repo/design-system/components/ui/button";
import { Input } from "@repo/design-system/components/ui/input";
import { Label } from "@repo/design-system/components/ui/label";
import { cn } from "@repo/design-system/lib/utils";
import { ArrowRight } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { QRCode } from "qrdx";
import { useEffect, useRef, useState } from "react";
import { ScanScoreBadge } from "@/components/editor/scan-score";
import {
  observeVisibility,
  prefersReducedMotion,
} from "@/components/fx/engine";
import { LocaleLink } from "@/components/i18n/locale-link";
import { EASE_CLASS } from "@/components/mockups/motion";
import { SegmentedControl } from "@/components/mockups/segmented-control";
import { CELL_PAD, RAIL_INSET } from "@/components/sections/frame";
import { SHOWCASE_LOGO } from "@/lib/landing/showcase-styles";
import { PRODUCT_FACTS } from "@/lib/product-facts";
import type { QRStyle } from "@/types/theme";
import {
  HERO_FRAMES as FRAMES,
  type HeroFrameKey as FrameKey,
  heroLook,
  heroPlaygroundHref,
  HERO_STYLES as STYLES,
  type HeroStyleKey as StyleKey,
} from "./hero-looks";

const STYLE_KEYS = Object.keys(STYLES) as StyleKey[];
const FRAME_KEYS = Object.keys(FRAMES) as FrameKey[];

type LogoKey = "none" | "mark";
const LOGO_KEYS: LogoKey[] = ["none", "mark"];

/** The example logo's share of the code, as the showcase "logo" style draws it. */
const LOGO_SCALE = 0.22;
const PREVIEW_SIZE = 256;

/** What the field types when nobody is touching the editor. */
const SCRIPTS = [
  `${CANONICAL_ORIGIN}/menu`,
  "WIFI:T:WPA;S:Cafe Luna;P:espresso;;",
] as const;
const TYPE_MS = 40;
const DELETE_MS = 20;

interface EditorPicks {
  value: string;
  styleKey: StyleKey;
  logoKey: LogoKey;
  frameKey: FrameKey;
}

const START: EditorPicks = {
  value: CANONICAL_ORIGIN,
  styleKey: "rounded",
  logoKey: "none",
  frameKey: "banner",
};

type Action = { wait: number; apply?: (set: Setter) => void };
type Setter = (picks: Partial<EditorPicks>) => void;

/**
 * The idle loop, spec 7.1 to 7.4 in one real component: the link is typed
 * and the code redraws on every character, the styles step, the logo drops
 * in, the frame wraps the code, then the field is cleared and a Wi-Fi card
 * is typed. Each step is a real pick, the same ones the chips make.
 */
function buildTimeline(): Action[] {
  const actions: Action[] = [];
  const type = (from: string, to: string) => {
    // Delete back to the common prefix, then type the rest.
    let common = 0;
    while (common < from.length && from[common] === to[common]) common++;
    for (let n = from.length - 1; n >= common; n--) {
      const value = from.slice(0, n);
      actions.push({ wait: DELETE_MS, apply: (set) => set({ value }) });
    }
    for (let n = common + 1; n <= to.length; n++) {
      const value = to.slice(0, n);
      actions.push({ wait: TYPE_MS, apply: (set) => set({ value }) });
    }
  };
  const hold = (ms: number) => actions.push({ wait: ms });
  const pick = (picks: Partial<EditorPicks>, ms: number) =>
    actions.push({ wait: ms, apply: (set) => set(picks) });

  hold(1600);
  type(START.value, SCRIPTS[0]);
  hold(1400);
  pick({ styleKey: "dots" }, 1600);
  pick({ styleKey: "gradient" }, 1600);
  pick({ styleKey: "classic" }, 1600);
  pick({ styleKey: "rounded" }, 1600);
  pick({ logoKey: "mark" }, 2400);
  pick({ frameKey: "none" }, 1600);
  pick({ frameKey: "border" }, 1600);
  pick({ frameKey: "banner" }, 3000);
  pick({ logoKey: "none" }, 1200);
  type(SCRIPTS[0], SCRIPTS[1]);
  hold(4000);
  type(SCRIPTS[1], START.value);
  hold(1200);
  return actions;
}

/**
 * Hero mini-editor: the real qrdx renderer and scan score, live as you
 * type, in a ruled two-cell block rail to rail (controls, then the
 * preview). It plays the idle loop while on screen and nobody is touching
 * it; a hover pauses it, a click, a key or a focus stops it for good, and
 * under reduced motion it never starts.
 */
export function HeroEditor() {
  const t = useTranslations("home.editor");
  const styleOptions = STYLE_KEYS.map((key) => ({
    value: key,
    label: t(`styles.${key}`),
  }));
  // The banner's label is the text it prints ("Scan me"), which the code
  // itself carries in English.
  const frameOptions = FRAME_KEYS.map((key) => ({
    value: key,
    label: key === "banner" ? FRAMES.banner.label : t(`frames.${key}`),
  }));
  const logoOptions = LOGO_KEYS.map((key) => ({
    value: key,
    label: t(`logos.${key}`),
  }));
  const [picks, setPicks] = useState<EditorPicks>(START);
  // The preview is announced only once the visitor drives it: the idle
  // loop's keystrokes and picks would otherwise be read out one by one.
  const [touched, setTouched] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  // "running" while the loop may play; "stopped" once the visitor touched it.
  const loop = useRef({
    stopped: false,
    hovered: false,
    visible: false,
    index: 0,
    timer: 0,
  });

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    // No loop under reduced motion, so the preview is the visitor's from the start.
    if (prefersReducedMotion()) {
      setTouched(true);
      return;
    }
    const state = loop.current;
    const actions = buildTimeline();
    const set: Setter = (next) => setPicks((prev) => ({ ...prev, ...next }));

    const clear = () => {
      window.clearTimeout(state.timer);
      state.timer = 0;
    };
    const step = () => {
      const action = actions[state.index];
      if (!action) {
        state.index = 0;
        step();
        return;
      }
      state.timer = window.setTimeout(() => {
        if (state.stopped || state.hovered || !state.visible) return;
        action.apply?.(set);
        state.index += 1;
        step();
      }, action.wait);
    };
    const update = () => {
      clear();
      if (state.stopped) return;
      if (state.visible && !state.hovered && !document.hidden) step();
    };
    const stop = () => {
      setTouched(true);
      if (state.stopped) return;
      state.stopped = true;
      clear();
    };
    const enter = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      state.hovered = true;
      update();
    };
    const leave = () => {
      state.hovered = false;
      update();
    };

    const unobserve = observeVisibility(
      root,
      (visible) => {
        state.visible = visible;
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
  }, []);

  const { value, styleKey, logoKey, frameKey } = picks;
  const logo = logoKey === "mark";
  // A centre logo needs the room error correction H leaves; the link to the
  // playground keeps the look without it (a link can't carry a logo).
  const style: QRStyle = {
    ...heroLook(styleKey, frameKey),
    ...(logo && { level: "H", showLogo: true, customLogo: SHOWCASE_LOGO }),
  };
  const trimmed = value.trim();
  const logoPx = Math.round(PREVIEW_SIZE * LOGO_SCALE);

  return (
    <div ref={rootRef} className={cn(RAIL_INSET, "border-y")}>
      <div className="grid gap-px bg-border md:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div
          className={cn(
            CELL_PAD,
            "order-last flex flex-col gap-5 bg-background md:order-first",
          )}
        >
          <div className="flex flex-col gap-1">
            <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
              {t("eyebrow")}
            </p>
            <p className="text-sm text-muted-foreground">{t("description")}</p>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="hero-qr-value">{t("valueLabel")}</Label>
            <Input
              id="hero-qr-value"
              value={value}
              maxLength={500}
              autoComplete="off"
              spellCheck={false}
              placeholder="https://example.com"
              onChange={(event) =>
                setPicks((prev) => ({ ...prev, value: event.target.value }))
              }
            />
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">{t("style")}</span>
            <SegmentedControl
              label={t("style")}
              options={styleOptions}
              value={styleKey}
              onChange={(next) =>
                setPicks((prev) => ({ ...prev, styleKey: next }))
              }
              className="w-fit"
            />
          </div>
          <div className="flex flex-wrap gap-x-8 gap-y-5">
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">{t("logo")}</span>
              <SegmentedControl
                label={t("logo")}
                options={logoOptions}
                value={logoKey}
                onChange={(next) =>
                  setPicks((prev) => ({ ...prev, logoKey: next }))
                }
                className="w-fit"
              />
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">{t("frame")}</span>
              <SegmentedControl
                label={t("frame")}
                options={frameOptions}
                value={frameKey}
                onChange={(next) =>
                  setPicks((prev) => ({ ...prev, frameKey: next }))
                }
                className="w-fit"
              />
            </div>
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {t("more", {
              bodyPatterns: PRODUCT_FACTS.bodyPatterns,
              eyeShapes: PRODUCT_FACTS.eyeShapes,
              eyeCentres: PRODUCT_FACTS.eyeCentres,
            })}
          </p>
          <Button asChild className="w-fit">
            {/* The look and the link carry over; other text is typed again. */}
            <LocaleLink href={heroPlaygroundHref(styleKey, frameKey, trimmed)}>
              {t("customize")}
              <ArrowRight className="size-4" />
            </LocaleLink>
          </Button>
        </div>
        <div
          className={cn(
            CELL_PAD,
            "relative flex flex-col items-center justify-center gap-4 bg-background",
          )}
        >
          <div
            aria-live={touched ? "polite" : "off"}
            className="relative flex aspect-square w-full max-w-64 items-center justify-center [&_svg]:size-full"
          >
            {trimmed ? (
              <div
                key={`${styleKey}-${logoKey}-${frameKey}`}
                // Each new style settles in (CSS, so it plays before
                // hydration too); none with reduced motion. The paper is an
                // object, so it keeps its corners.
                className={cn(
                  "size-full rounded-2xl bg-white p-2 shadow-[0_1px_2px_rgba(0,0,0,0.06),0_16px_32px_-16px_rgba(0,0,0,0.3)] ring-1 ring-black/5 animate-in fade-in-40 zoom-in-97 duration-220 motion-reduce:animate-none",
                  EASE_CLASS,
                )}
                role="img"
                aria-label={t("qrLabel", { value: trimmed })}
              >
                <QRCode
                  value={trimmed}
                  size={PREVIEW_SIZE}
                  level={style.level}
                  hideLogo={!logo}
                  imageSettings={
                    logo
                      ? {
                          src: SHOWCASE_LOGO,
                          width: logoPx,
                          height: logoPx,
                          excavate: true,
                        }
                      : undefined
                  }
                  bgColor={style.bgColor}
                  fgColor={style.fgColor}
                  eyeColor={style.eyeColor}
                  dotColor={style.dotColor}
                  bodyPattern={style.bodyPattern}
                  cornerEyePattern={style.cornerEyePattern}
                  cornerEyeDotPattern={style.cornerEyeDotPattern}
                  frame={style.frame}
                />
              </div>
            ) : (
              <p className="px-6 text-center text-sm text-muted-foreground">
                {t("empty")}
              </p>
            )}
          </div>
          {trimmed && (
            <ScanScoreBadge
              className="relative"
              style={style}
              value={trimmed}
            />
          )}
        </div>
      </div>
    </div>
  );
}
