"use client";

import { CANONICAL_ORIGIN } from "@repo/config";
import { useTranslations } from "next-intl";
import { getFinishRisk, getSolidColor, QRCodeSVG } from "qrdx";
import { MODULE_FINISHES, type ModuleFinish } from "qrdx/types";
import { useSyncExternalStore } from "react";
import { useEditableStyle } from "@/components/editor/style-scope";
import { NewTag } from "@/components/new-tag";
import { soundEvent } from "@/lib/sound/emit";
import { isNewIn } from "@/lib/whats-new";
import { NEW_FINISHES } from "@/lib/whats-new/finishes";
import { CompactTile, OptionGrid } from "./option-tiles";

/**
 * A close-up of two or three data modules drawn by the real renderer with
 * the finish, in the design's own dot shape and colour, so a tile shows
 * what the finish does to this design and the finishes tell apart at a
 * glance.
 */
function FinishSwatch({
  finish,
  bodyPattern,
  fgColor,
}: {
  finish: ModuleFinish;
  bodyPattern: string | undefined;
  fgColor: string;
}) {
  return (
    <svg
      aria-hidden="true"
      className="size-full"
      // The code is 21 modules at 10 px each: a 2.6-module window on a
      // block of dark modules with a light cell beside them, away from the
      // eyes (rows 9 to 11, columns 13 to 15 of this value's symbol)
      viewBox="129 89 26 26"
      xmlns="http://www.w3.org/2000/svg"
    >
      <QRCodeSVG
        bgColor="transparent"
        bodyPattern={(bodyPattern ?? "circle") as never}
        fgColor={fgColor}
        finish={finish}
        level="L"
        margin={0}
        size={210}
        value={CANONICAL_ORIGIN}
      />
    </svg>
  );
}

const subscribe = () => () => {};

/**
 * Whether the Finish row is still new (NEW_FINISHES), decided in the
 * browser after hydration like the Design sections' tags (new-look-tag.tsx).
 */
function useIsNewFinishRow(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => isNewIn(NEW_FINISHES, "finish"),
    () => false,
  );
}

/**
 * How the dots and eyes are surfaced (qrdx `finish`): flat, or one of the
 * finishes drawn in shades of their colours. One compact row under the dot shape;
 * a tile shows the current design's dots with that finish. The engine
 * keeps every finish scannable (its shades stop at the scan score's
 * contrast line), so no tile is blocked: a design whose dots are too light
 * for any shade gets the engine's note as the tile's hint, and one whose
 * eyes, dot shape or palette a finish isn't drawn with (qrdx
 * FLAT_FINISH_EYE_PAIRS, FLAT_FINISH_BODIES, finishDrawnOnPaint) says so
 * under the row.
 */
export function FinishControl() {
  const t = useTranslations("editor.controlSections.finishControl");
  const { style, setStyle } = useEditableStyle();
  const selected: ModuleFinish = style.finish ?? "flat";
  const fgColor = getSolidColor(style.fgColor, "#000000");
  const isNew = useIsNewFinishRow();
  const names: Record<ModuleFinish, string> = {
    flat: t("flat"),
    gloss: t("gloss"),
    clay: t("clay"),
    keycap: t("keycap"),
    studs: t("studs"),
    blocks: t("blocks"),
  };
  const finishRisk = (finish: ModuleFinish) =>
    getFinishRisk({
      finish,
      fgColor: style.fgColor,
      bgColor: style.bgColor,
      bodyPattern: style.bodyPattern,
      cornerEyePattern: style.cornerEyePattern,
      cornerEyeDotPattern: style.cornerEyeDotPattern,
      eyeShapes: style.eyeShapes,
    });
  const riskOf = (finish: ModuleFinish) => {
    const risk = finishRisk(finish);
    if (!risk) {
      return null;
    }
    if (risk.reason === "eyes") {
      return t("notDrawnWithTheseEyes", { finish: names[finish] });
    }
    if (risk.reason === "body") {
      return t("notDrawnOnTheseDots", { finish: names[finish] });
    }
    return risk.reason === "palette"
      ? t("notDrawnOnThisPalette", { finish: names[finish] })
      : `${risk.message}. ${risk.fix}.`;
  };
  const currentRisk = riskOf(selected);
  const notDrawnReason = finishRisk(selected)?.reason;
  const notDrawn =
    notDrawnReason === "eyes" ||
    notDrawnReason === "body" ||
    notDrawnReason === "palette";

  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-3 text-xs">
        <span className="flex items-center gap-2">
          <span className="text-muted-foreground font-medium">
            {t("finish")}
          </span>
          {/* One tag for the row, as the Design sections carry theirs */}
          {isNew && <NewTag />}
        </span>
        <span className="flex min-w-0 items-baseline gap-1.5 truncate">
          <span className="text-foreground font-medium">{names[selected]}</span>
          {currentRisk && (
            <span
              className="size-1.5 shrink-0 self-center rounded-full bg-amber-500"
              title={currentRisk}
            >
              <span className="sr-only">{t("notVisibleHere")}</span>
            </span>
          )}
        </span>
      </div>
      <OptionGrid columns={6} label={t("finish")}>
        {MODULE_FINISHES.map((finish) => (
          <CompactTile
            key={finish}
            name={names[finish]}
            onSelect={() => {
              // Flat is the default: it leaves the style, so it saves and
              // links as before
              const { finish: _finish, ...rest } = style;
              setStyle(finish === "flat" ? rest : { ...rest, finish });
              soundEvent("tick");
            }}
            risk={riskOf(finish)}
            selected={selected === finish}
          >
            <FinishSwatch
              bodyPattern={style.bodyPattern}
              fgColor={fgColor}
              finish={finish}
            />
          </CompactTile>
        ))}
      </OptionGrid>
      <p className="text-muted-foreground mt-2 text-xs text-pretty">
        {notDrawn && currentRisk ? currentRisk : t("shadesOfTheDotColor")}
      </p>
    </div>
  );
}
