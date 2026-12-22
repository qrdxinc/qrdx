"use client";

import { track } from "@repo/analytics";
import { I3Dcube as Cube } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import type { ColorConfig } from "qrdx/types";
import {
  type CSSProperties,
  type Ref,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { LocaleLink } from "@/components/i18n/locale-link";
import { NewTag } from "@/components/new-tag";
import { encodeSceneHash, parseSceneLink } from "@/lib/scene-link";
import type { Season } from "@/lib/seasonal";
import { useQREditorStore } from "@/store/editor-store";
import type { ThemePreset } from "@/types/theme";
import { type AvoidRects, SittingCat } from "./cat";
import { Snowman } from "./christmas";
import { christmasPresets } from "./christmas-presets";
import { FloatGhost, type GhostPlacement } from "./ghost";
import { SpiderWeb } from "./glyphs";
import { halloweenPresets } from "./halloween-presets";
import { HalloweenHeaderChrome } from "./header-chrome";
import { Champagne } from "./new-year";
import { newYearPresets } from "./new-year-presets";
import styles from "./seasonal.module.css";
import { clearRight, reservedRects, type Size } from "./site-slots";
import {
  Sprite,
  type SpriteName,
  spriteGrid,
  spriteHeight,
  spriteRatio,
} from "./sprite";
import { useActiveSeason } from "./use-season";

const GHOST_SIZE = 36;

type CanvasSeason = "halloween" | "christmas" | "new-year";

/**
 * The character standing on the canvas's bottom edge, right corner: its size
 * (a whole multiple of its pixel grid) and preferred `right`.
 */
const CORNER: Record<CanvasSeason, Size & { right: number }> = {
  // The cat at 2× (32 px): at 3× it would come too close to the code.
  halloween: { width: 32, height: spriteHeight("cat", 32), right: 14 },
  christmas: { width: 38, height: spriteHeight("snowman", 38), right: 18 },
  "new-year": { width: 22, height: spriteHeight("champagne", 22), right: 20 },
};

/**
 * `right` for the corner character: clear of the fixed widgets in the window's
 * bottom-right corner (the feedback launcher), which the canvas's corner sits under.
 */
function useCornerRight(layer: HTMLElement, season: CanvasSeason) {
  const corner = CORNER[season];
  const [right, setRight] = useState(corner.right);
  useEffect(() => {
    const update = () => {
      const next = clearRight(
        layer.getBoundingClientRect(),
        corner,
        corner.right,
        reservedRects(),
      );
      setRight(next ?? corner.right);
    };
    update();
    window.addEventListener("resize", update);
    // The launcher loads late and the editor's panels resize.
    const recheck = window.setInterval(update, 1500);
    return () => {
      window.removeEventListener("resize", update);
      window.clearInterval(recheck);
    };
  }, [layer, corner]);
  return right;
}

/** The drawn line a corner piece stands on, and where along it. */
export interface Floor {
  /** The piece's `bottom` in the layer: its base on the line's top. */
  bottom: number;
  /** The piece's `right` in the layer. */
  right: number;
  /** The element that draws the line; null for the layer's own bottom edge. */
  line: Element | null;
}

/** How far a piece standing on a line keeps from the line's end. */
const LINE_END_GAP = 12;

/**
 * Where a corner piece stands. A standing piece's base sits on a drawn
 * horizontal line: the canvas's lines are the elements marked
 * `data-season-floor` ("top" or "bottom": which border), the canvas itself
 * included (the playground: the score box's top border, the phone canvas's
 * bottom rule over the tabs). The topmost one that's drawn (a visible
 * border) and runs under the piece at its corner wins; the piece's end then
 * lines up with the line's end, at least LINE_END_GAP in. With no drawn line
 * under it, the piece stands on the layer's own bottom edge (on desktop the
 * window's), as before.
 */
export function cornerFloor(
  canvas: HTMLElement,
  layer: DOMRect,
  piece: { width: number; right: number },
): Floor {
  const start = layer.right - piece.right - piece.width;
  const end = layer.right - piece.right;
  const marked = [
    canvas,
    ...canvas.querySelectorAll<HTMLElement>("[data-season-floor]"),
  ].filter((el) => el.hasAttribute("data-season-floor"));
  const lines = marked
    .flatMap((el) => {
      const side = el.dataset.seasonFloor === "bottom" ? "bottom" : "top";
      const style = getComputedStyle(el);
      const thickness =
        Number.parseFloat(style.getPropertyValue(`border-${side}-width`)) || 0;
      if (
        thickness <= 0 ||
        style.getPropertyValue(`border-${side}-style`) === "none"
      ) {
        return [];
      }
      const box = el.getBoundingClientRect();
      if (box.left > start || box.right < end) return [];
      const y = side === "top" ? box.top : box.bottom - thickness;
      return [{ el, y, box }];
    })
    .sort((a, b) => a.y - b.y);
  const first = lines[0];
  if (!first) return { bottom: 0, right: piece.right, line: null };
  return {
    bottom: Math.round(layer.bottom - first.y),
    right: Math.max(LINE_END_GAP, Math.round(layer.right - first.box.right)),
    line: first.el,
  };
}

/** cornerFloor, kept up to date (a code typed in brings the score box). */
function useCornerFloor(
  canvas: HTMLElement,
  layer: HTMLElement,
  season: CanvasSeason,
  right: number,
) {
  const width = CORNER[season].width;
  const [floor, setFloor] = useState<Floor>({ bottom: 0, right, line: null });
  useEffect(() => {
    const update = () => {
      const next = cornerFloor(canvas, layer.getBoundingClientRect(), {
        width,
        right,
      });
      setFloor((prev) =>
        prev.bottom === next.bottom &&
        prev.right === next.right &&
        prev.line === next.line
          ? prev
          : next,
      );
    };
    update();
    window.addEventListener("resize", update);
    const recheck = window.setInterval(update, 1000);
    return () => {
      window.removeEventListener("resize", update);
      window.clearInterval(recheck);
    };
  }, [canvas, layer, width, right]);
  return floor;
}

const CHIPS: Record<
  CanvasSeason,
  {
    title: string;
    icon: SpriteName;
    presets: Record<string, ThemePreset>;
    chips: { id: string; label: string }[];
  }
> = {
  halloween: {
    title: "Try a spooky style",
    icon: "pumpkin",
    presets: halloweenPresets,
    chips: [
      { id: "halloweenPumpkin", label: "Pumpkin" },
      { id: "halloweenGhost", label: "Ghost" },
      { id: "halloweenPotion", label: "Potion" },
      { id: "halloweenBatNight", label: "Bat night" },
    ],
  },
  christmas: {
    title: "Try a festive style",
    icon: "treeMini",
    presets: christmasPresets,
    chips: [
      { id: "christmasCandyCane", label: "Candy Cane" },
      { id: "christmasPine", label: "Pine" },
      { id: "christmasSnowfall", label: "Snowfall" },
      { id: "christmasGoldStar", label: "Gold Star" },
    ],
  },
  "new-year": {
    title: "Try a New Year style",
    icon: "star",
    presets: newYearPresets,
    chips: [
      { id: "newYearChampagne", label: "Champagne" },
      { id: "newYearMidnight", label: "Midnight" },
      { id: "newYearStarlight", label: "Starlight" },
      { id: "newYearSparklerGold", label: "Sparkler Gold" },
    ],
  },
};

function solid(color: ColorConfig | string | undefined, fallback: string) {
  if (!color) return fallback;
  if (typeof color === "string") return color;
  if ("stops" in color) return color.stops[0]?.color ?? fallback;
  return "color" in color ? color.color : fallback;
}

/**
 * The preview canvas. The playground marks it with `data-season-canvas`
 * (components/editor.tsx: desktop's canvas column; components/qr-preview-panel.tsx:
 * the phone's stage, which holds the code); the markup it had before (the
 * last resizable panel, or the phone's active Preview tab) stays as a
 * fallback, taking the first positioned element down it. Never a canvas in
 * an inert copy (the server's snapshot of the editor).
 */
export function findCanvas(main: ParentNode): HTMLElement | null {
  const marked = [
    ...main.querySelectorAll<HTMLElement>("[data-season-canvas]"),
  ].find((el) => !el.closest("[inert]"));
  if (marked) return marked;
  const panel =
    main.querySelector<HTMLElement>(
      '[data-slot="resizable-panel-group"] > [data-slot="resizable-panel"]:last-child',
    ) ??
    main.querySelector<HTMLElement>(
      '[data-slot="tabs-content"][data-state="active"][id$="-content-preview"]',
    );
  let el = panel?.lastElementChild as HTMLElement | null | undefined;
  for (let depth = 0; el && depth < 6; depth++) {
    if (getComputedStyle(el).position === "relative") return el;
    el = el.lastElementChild as HTMLElement | null;
  }
  return null;
}

function useLayerIn(
  canvas: HTMLElement,
  where: "first" | "last",
  className: string,
) {
  const [layer] = useState(() => document.createElement("div"));
  useLayoutEffect(() => {
    layer.className = className;
    // Lets the canvas make room for what the layer shows (the playground
    // moves its code down under the chips on phones).
    layer.setAttribute(
      "data-season-layer",
      where === "first" ? "back" : "front",
    );
    // The front layer holds buttons (preset chips, characters); only the
    // back one (fog) is purely decorative.
    if (where === "first") layer.setAttribute("aria-hidden", "true");
    if (where === "first") canvas.insertBefore(layer, canvas.firstChild);
    else canvas.appendChild(layer);
    return () => layer.remove();
  }, [canvas, layer, where, className]);
  return layer;
}

/**
 * Halloween's fog on the canvas: a dither of single pixels in the page's
 * ink, faint, fading up from the canvas's foot.
 */
function PixelMist({
  offset = false,
  style,
}: {
  offset?: boolean;
  style: CSSProperties;
}) {
  const id = useId();
  return (
    <svg
      aria-hidden
      shapeRendering="crispEdges"
      className={styles.fog}
      style={style}
    >
      <defs>
        <pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse">
          <rect
            x={offset ? 3 : 0}
            y="0"
            width="1"
            height="1"
            fill="currentColor"
          />
          <rect
            x={offset ? 0 : 3}
            y="3"
            width="1"
            height="1"
            fill="currentColor"
          />
          <rect
            x={offset ? 4 : 1}
            y={offset ? 5 : 2}
            width="1"
            height="1"
            fill="currentColor"
          />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

/**
 * The way to QR Sekai, the 3D scenes (/sekai), with the New tag: at the
 * end of the season's chips, or alone in their place the rest of the year.
 * A code that's a plain web link goes with it (#link=…, kept in the browser).
 */
function ScenesChip() {
  const t = useTranslations("playground");
  const value = useQREditorStore((state) => state.value);
  const parsed = parseSceneLink(value);
  const href = `/sekai${parsed.ok ? encodeSceneHash({ link: parsed.link }) : ""}`;
  return (
    <LocaleLink className={styles.chip} data-try-scenes="" href={href}>
      <Cube aria-hidden className="size-3.5" />
      {t("tryScenes")}
      <NewTag />
    </LocaleLink>
  );
}

/** The 3D scenes' chip alone where the season's chips go, outside the seasons. */
function ScenesStrip({ canvas }: { canvas: HTMLElement }) {
  const front = useLayerIn(
    canvas,
    "last",
    "pointer-events-none absolute inset-0 z-[5] overflow-hidden select-none",
  );
  return createPortal(
    <div
      className="pointer-events-auto absolute inset-s-2 flex max-w-[calc(100%-1rem)] items-center gap-1.5"
      style={{ top: "calc(var(--season-chips-top, 0px) + 0.5rem)" }}
    >
      <ScenesChip />
    </div>,
    front,
  );
}

function SeasonChips({
  season,
  chipsRef,
}: {
  season: CanvasSeason;
  chipsRef: Ref<HTMLDivElement>;
}) {
  const preset = useQREditorStore((state) => state.themeState.preset);
  const applyThemePreset = useQREditorStore((state) => state.applyThemePreset);
  const config = CHIPS[season];

  return (
    <div
      ref={chipsRef}
      className={`pointer-events-auto absolute inset-s-2 flex items-center gap-1.5 overflow-x-auto [mask-image:linear-gradient(to_right,black_calc(100%-24px),transparent)] rtl:[mask-image:linear-gradient(to_left,black_calc(100%-24px),transparent)] [scrollbar-width:none] ${
        // Halloween's web hangs in the top-end corner: the row stops short of it.
        season === "halloween"
          ? "max-w-[calc(100%-3.75rem)]"
          : "max-w-[calc(100%-1rem)]"
      }`}
      // Under whatever the canvas keeps along its top (the playground's
      // content row sets --season-chips-top).
      style={{ top: "calc(var(--season-chips-top, 0px) + 0.5rem)" }}
    >
      <span className="flex shrink-0 items-center gap-2 pe-1 ps-1 text-xs text-muted-foreground">
        {/* At 1×: one pixel of art per pixel, beside 12 px text */}
        <Sprite name={config.icon} width={spriteGrid(config.icon).columns} />
        <span className="hidden sm:inline">{config.title}</span>
      </span>
      {config.chips.map((chip) => {
        const look = config.presets[chip.id].styles;
        const active = preset === chip.id;
        return (
          <button
            key={chip.id}
            type="button"
            className={styles.chip}
            aria-pressed={active}
            onClick={() => {
              applyThemePreset(chip.id);
              track("theme_applied", { method: "preset", preset: chip.id });
            }}
          >
            <span
              aria-hidden
              className={styles.swatch}
              style={{
                background: `linear-gradient(135deg, ${solid(look.fgColor, "#000")} 50%, ${solid(look.bgColor, "#fff")} 50%)`,
              }}
            />
            {chip.label}
          </button>
        );
      })}
      <ScenesChip />
    </div>
  );
}

function CanvasLayers({
  canvas,
  season,
  chips = true,
}: {
  canvas: HTMLElement;
  season: CanvasSeason;
  /** The season's preset chips (the playground's; other editors go without) */
  chips?: boolean;
}) {
  const back = useLayerIn(
    canvas,
    "first",
    "pointer-events-none absolute inset-0 overflow-hidden",
  );
  const front = useLayerIn(
    canvas,
    "last",
    "pointer-events-none absolute inset-0 z-[5] overflow-hidden select-none",
  );
  const chipsRef = useRef<HTMLDivElement>(null);

  // Everything the characters must stay off: the QR (or empty-state message), the scan badge, the chips.
  const avoid: AvoidRects = useCallback(() => {
    const box = canvas.getBoundingClientRect();
    const rects: DOMRect[] = [];
    for (const child of canvas.children) {
      if (child === back || child === front) continue;
      const rect = child.getBoundingClientRect();
      if (rect.width * rect.height < box.width * box.height * 0.8) {
        rects.push(rect);
        continue;
      }
      // Full-size wrapper: each thing it actually shows (the code, the
      // empty-state text, the badges), so a character can stand in the gap
      // between them on the canvas's bottom edge.
      // `data-season-keep-clear` marks a part the editor keeps for itself.
      for (const el of child.querySelectorAll(
        "svg, canvas, img, h3, p, [data-season-keep-clear]",
      )) {
        rects.push(el.getBoundingClientRect());
      }
    }
    const chips = chipsRef.current?.getBoundingClientRect();
    if (chips) rects.push(chips);
    // And the fixed corner widgets (feedback launcher, cookie card, dialogs).
    rects.push(...reservedRects());
    return rects.filter((rect) => rect.width > 0 && rect.height > 0);
  }, [canvas, back, front]);
  const cornerRight = useCornerRight(front, season);
  const floor = useCornerFloor(canvas, front, season, cornerRight);
  // The corner piece keeps clear of everything but the line it stands on.
  const cornerAvoid: AvoidRects = useCallback(() => {
    const line = floor.line?.getBoundingClientRect();
    return avoid().filter(
      (rect) =>
        !line ||
        rect.left !== line.left ||
        rect.top !== line.top ||
        rect.width !== line.width ||
        rect.height !== line.height,
    );
  }, [avoid, floor.line]);
  const [floorStage, setFloorStage] = useState<HTMLDivElement | null>(null);

  // Ghost floats in a free corner of the canvas (bottom-left, else top-right).
  const ghostPlacement: GhostPlacement = useCallback(
    (size) => {
      const box = front.getBoundingClientRect();
      const height = size * spriteRatio("ghost");
      const blocks = avoid();
      const spots = [
        { x: 28, y: box.height - height - 64 },
        { x: box.width - size - 36, y: 72 },
      ];
      return (
        spots.find((spot) => {
          // Room for the figure-8 and a little flee distance.
          const area = new DOMRect(
            box.left + spot.x - 30,
            box.top + spot.y - 24,
            size + 60,
            height + 48,
          );
          return (
            spot.y > 48 &&
            !blocks.some(
              (block) =>
                area.left < block.right &&
                area.right > block.left &&
                area.top < block.bottom &&
                area.bottom > block.top,
            )
          );
        }) ?? null
      );
    },
    [front, avoid],
  );

  return (
    <>
      {season === "halloween" &&
        createPortal(
          <>
            <PixelMist style={{ left: "-10%" }} />
            <PixelMist
              offset
              style={{ left: "30%", "--delay": "-9s" } as CSSProperties}
            />
          </>,
          back,
        )}
      {createPortal(
        <>
          {chips && <SeasonChips season={season} chipsRef={chipsRef} />}
          {season === "halloween" && (
            <>
              <SpiderWeb className="absolute top-0 inset-e-0 size-11 -scale-x-100 text-foreground/15 rtl:scale-x-100" />
              <FloatGhost placement={ghostPlacement} size={GHOST_SIZE} />
            </>
          )}
          {/* The corner piece's ground: its bottom edge is the line it stands on. */}
          <div
            className="pointer-events-none absolute inset-x-0 top-0"
            ref={setFloorStage}
            style={{ bottom: floor.bottom }}
          >
            {floorStage && season === "halloween" && (
              <SittingCat
                avoid={cornerAvoid}
                right={floor.right}
                size={CORNER.halloween.width}
                stage={floorStage}
              />
            )}
            {season === "christmas" && (
              <Snowman
                avoid={cornerAvoid}
                style={{ right: floor.right, bottom: 0 }}
                width={CORNER.christmas.width}
              />
            )}
            {season === "new-year" && (
              <Champagne
                avoid={cornerAvoid}
                style={{ right: floor.right, bottom: 0 }}
                width={CORNER["new-year"].width}
              />
            )}
          </div>
        </>,
        front,
      )}
    </>
  );
}

/** The editor's live canvas (it swaps panels: desktop/mobile, tabs), or null. */
function useEditorCanvas(within: "main" | "body") {
  const [canvas, setCanvas] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const main =
      within === "main" ? document.querySelector("main") : document.body;
    if (!main) return;
    // The editor swaps panels (desktop/mobile, tabs); follow the live canvas.
    let frame = 0;
    const update = () => {
      frame = 0;
      setCanvas(findCanvas(main));
    };
    update();
    const observer = new MutationObserver(() => {
      if (!frame) frame = requestAnimationFrame(update);
    });
    observer.observe(main, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-state"],
    });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [within]);
  return canvas;
}

function SeasonCanvas({
  season,
  chips = true,
  within = "main",
}: {
  season: CanvasSeason;
  chips?: boolean;
  /** Where the canvas is looked for: the playground's main, or a page's body */
  within?: "main" | "body";
}) {
  const canvas = useEditorCanvas(within);
  if (!canvas) return null;
  return <CanvasLayers canvas={canvas} chips={chips} season={season} />;
}

/** Outside the seasons: the 3D scenes' chip alone in the chips' place. */
function ScenesCanvas() {
  const canvas = useEditorCanvas("main");
  if (!canvas) return null;
  return <ScenesStrip canvas={canvas} />;
}

const isCanvasSeason = (season: Season | null): season is CanvasSeason =>
  season === "halloween" || season === "christmas" || season === "new-year";

/**
 * Playground: the season's preset chips and a character or two at the edges
 * of the preview canvas (Halloween also gets its header spider and fog).
 * Winter adds nothing here.
 */
export function SeasonalPlayground() {
  const season = useActiveSeason();
  if (!isCanvasSeason(season)) return <ScenesCanvas />;
  return (
    <>
      {season === "halloween" && <HalloweenHeaderChrome spider />}
      <SeasonCanvas season={season} />
    </>
  );
}

/**
 * Another editor on a public page (the 3D scenes): the playground's
 * treatment of its canvas (marked `data-season-canvas`), a character
 * standing in its corner clear of what it shows, without the preset chips.
 * The page's own hanging and standing pieces and its snow give way to it
 * (components/seasonal/season-characters.tsx).
 */
export function SeasonalEditorCanvas() {
  const season = useActiveSeason();
  if (!isCanvasSeason(season)) return null;
  return <SeasonCanvas chips={false} season={season} within="body" />;
}
