"use client";

import { Button } from "@repo/design-system/components/ui/button";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@repo/design-system/components/ui/toggle-group";
import { cn } from "@repo/design-system/lib/utils";
import { Add, Brush2, Shuffle, Trash } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import {
  getNormalizedColor,
  PALETTE_MODES,
  type PaletteMode,
  type PalettePaint,
} from "qrdx/types";
import type { KeyboardEvent } from "react";
import { readingArrow } from "@/lib/i18n/reading-arrow";
import {
  addPaletteColor,
  applyPreset,
  PALETTE_COLORS_MAX,
  PALETTE_COLORS_MIN,
  PALETTE_PRESETS,
  presetOf,
  removePaletteColor,
  setPaletteMode,
  shadesPalette,
  shufflePalette,
} from "@/lib/paint/palette";
import { CHECKER_STYLE } from "./controls";

/**
 * The palette's colors in a row: click one to edit it below, arrow keys
 * move between them, Delete or Backspace removes it (two stay), the plus
 * adds one after the selected (eight at most).
 */
export function PaletteSwatches({
  paint,
  selected,
  onSelect,
  onChange,
}: {
  paint: PalettePaint;
  selected: number;
  onSelect: (index: number) => void;
  onChange: (paint: PalettePaint, selected: number) => void;
}) {
  const t = useTranslations("editor.paintPicker.paletteEditor");
  const canAdd = paint.colors.length < PALETTE_COLORS_MAX;
  const canRemove = paint.colors.length > PALETTE_COLORS_MIN;

  const onKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const key = readingArrow(event.key, event.currentTarget);
    if (key === "ArrowRight" || key === "ArrowDown") {
      event.preventDefault();
      onSelect(Math.min(index + 1, paint.colors.length - 1));
    } else if (key === "ArrowLeft" || key === "ArrowUp") {
      event.preventDefault();
      onSelect(Math.max(index - 1, 0));
    } else if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      const removed = removePaletteColor(paint, index);
      if (removed) onChange(removed.paint, removed.index);
    }
  };

  return (
    <fieldset
      aria-label={t("colors")}
      className="flex min-w-0 flex-wrap items-center gap-1.5"
    >
      {paint.colors.map((color, index) => (
        <button
          aria-label={t("colorValueColor", { value: index + 1, color })}
          aria-pressed={index === selected}
          className={cn(
            "focus-visible:ring-ring/50 relative size-7 shrink-0 overflow-hidden rounded-full outline-none transition-transform hover:scale-105 focus-visible:ring-[3px]",
            index === selected &&
              "ring-foreground ring-offset-background ring-2 ring-offset-1",
          )}
          key={`${index}-${color}`}
          onClick={() => onSelect(index)}
          onKeyDown={(event) => onKeyDown(event, index)}
          style={CHECKER_STYLE}
          title={color.toUpperCase()}
          type="button"
        >
          <span
            className="absolute inset-0 rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.12)]"
            style={{ background: color }}
          />
        </button>
      ))}
      <Button
        aria-label={t("addAColor")}
        className="size-7 rounded-full"
        disabled={!canAdd}
        onClick={() => {
          const added = addPaletteColor(paint, selected);
          if (added) onChange(added.paint, added.index);
        }}
        size="icon"
        title={
          canAdd
            ? t("addAColor")
            : t("upToMaxColors", { max: PALETTE_COLORS_MAX })
        }
        type="button"
        variant="outline"
      >
        <Add className="size-4" />
      </Button>
      <Button
        aria-label={t("removeTheSelectedColor")}
        className="ms-auto size-7"
        disabled={!canRemove}
        onClick={() => {
          const removed = removePaletteColor(paint, selected);
          if (removed) onChange(removed.paint, removed.index);
        }}
        size="icon"
        title={
          canRemove
            ? t("removeColorDelete")
            : t("aPaletteKeepsMinColors", { min: PALETTE_COLORS_MIN })
        }
        type="button"
        variant="ghost"
      >
        <Trash className="size-4" />
      </Button>
    </fieldset>
  );
}

/**
 * Under the colors: how they are handed out (the mode), the shuffle (a
 * new seed moves them around), shades of the selected color (a one-color
 * palette in tones mode), and the presets.
 */
export function PaletteToolbar({
  paint,
  selected,
  onChange,
}: {
  paint: PalettePaint;
  selected: number;
  onChange: (paint: PalettePaint) => void;
}) {
  const t = useTranslations("editor.paintPicker.paletteEditor");
  const mode = paint.mode ?? "groups";
  const current = presetOf(paint);
  return (
    <div className="space-y-2">
      <ToggleGroup
        aria-label={t("howTheColorsAreHandedOut")}
        className="bg-muted grid w-full grid-cols-4 gap-0 rounded-lg p-0.5"
        onValueChange={(next) => {
          if (next && next !== mode) {
            onChange(setPaletteMode(paint, next as PaletteMode));
          }
        }}
        type="single"
        value={mode}
      >
        {PALETTE_MODES.map((item) => (
          <ToggleGroupItem
            className="text-muted-foreground hover:text-foreground data-[state=on]:bg-background data-[state=on]:text-foreground dark:data-[state=on]:bg-input/40 h-7 min-w-0 rounded-md px-1 text-xs font-medium hover:bg-transparent data-[state=on]:shadow-sm"
            key={item}
            title={t(`modeHints.${item}`)}
            value={item}
          >
            {t(`modes.${item}`)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <div className="flex items-center gap-1.5">
        <Button
          className="h-7 gap-1 px-2 text-xs"
          onClick={() => onChange(shufflePalette(paint))}
          size="sm"
          title={t("shuffleHint")}
          type="button"
          variant="outline"
        >
          <Shuffle className="size-3.5" />
          {t("shuffle")}
        </Button>
        <Button
          className="h-7 gap-1 px-2 text-xs"
          onClick={() => {
            const shades = shadesPalette(paint, selected);
            if (shades) onChange(shades);
          }}
          size="sm"
          title={t("shadesHint")}
          type="button"
          variant="outline"
        >
          <Brush2 className="size-3.5" />
          {t("shadesOfThisColor")}
        </Button>
      </div>
      <fieldset
        aria-label={t("presets")}
        className="flex min-w-0 flex-wrap items-center gap-1.5"
      >
        {PALETTE_PRESETS.map((preset) => (
          <button
            aria-label={preset.name}
            aria-pressed={preset.id === current}
            className={cn(
              "focus-visible:ring-ring/50 relative h-5 w-9 shrink-0 overflow-hidden rounded-[6px] outline-none transition-transform hover:scale-105 focus-visible:ring-[3px]",
              preset.id === current &&
                "ring-foreground ring-offset-background ring-2 ring-offset-1",
            )}
            key={preset.id}
            onClick={() => onChange(applyPreset(paint, preset.id))}
            title={preset.name}
            type="button"
          >
            <span
              className="absolute inset-0 shadow-[inset_0_0_0_1px_rgb(0_0_0/0.12)]"
              style={{
                background: getNormalizedColor({
                  type: "palette",
                  colors: [...preset.colors],
                }),
              }}
            />
          </button>
        ))}
      </fieldset>
    </div>
  );
}
