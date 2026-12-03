"use client";

import { Label } from "@repo/design-system/components/ui/label";
import { Slider } from "@repo/design-system/components/ui/slider";
import { Switch } from "@repo/design-system/components/ui/switch";
import { cn } from "@repo/design-system/lib/utils";
import { ArrowRight } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { getSolidColor, resolveShadow } from "qrdx";
import {
  type QRShadow,
  SHADOW_BLOCKS_OFFSET_MAX,
  SHADOW_COLOR_DEFAULT,
  SHADOW_OFFSET_DEFAULT,
  SHADOW_OFFSET_MAX,
  SHADOW_OPACITY_DEFAULT,
  SHADOW_OPACITY_MAX,
  SHADOW_OPACITY_MIN,
} from "qrdx/types";
import { useId } from "react";
import ControlSection from "@/components/editor/control-section";
import { GradientPicker } from "@/components/editor/gradient-picker";
import { SwatchDot } from "@/components/editor/paint-picker/controls";
import type { QRStyle } from "@/types/theme";
import { NewLookTag } from "./new-look-tag";
import {
  SHADOW_PRESETS,
  type ShadowPreset,
  shadowDrawnAt,
  shadowPresetOf,
  shadowRefusal,
} from "./shadow-rules";

const percent = (share: number) => Math.round(share * 100);

const finite = (value: number | undefined, fallback: number) =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;

/**
 * The shadow's controls as shown: the style's values with the defaults
 * filled in. A shadow that is on stays on at a shift of 0 (the engine then
 * draws nothing), so dragging a slider through 0 keeps the controls and
 * the other values.
 */
export function shadowValues(shadow: QRShadow): {
  color: string;
  opacity: number;
  dx: number;
  dy: number;
} {
  return {
    color: shadow.color || SHADOW_COLOR_DEFAULT,
    opacity: finite(shadow.opacity, SHADOW_OPACITY_DEFAULT),
    dx: finite(shadow.dx, SHADOW_OFFSET_DEFAULT),
    dy: finite(shadow.dy, SHADOW_OFFSET_DEFAULT),
  };
}

/**
 * The collapsed section's summary: the opacity the engine draws (on
 * `code`'s colors, finish and dots, where a dark ink is drawn lower than
 * picked), or `off` when it draws nothing (no shadow, a shift of 0 both
 * ways, or a code the blocks finish draws none on).
 */
export function shadowSummary(
  shadow: QRShadow | undefined,
  off: string,
  code?: Pick<
    QRStyle,
    | "bgColor"
    | "fgColor"
    | "eyeColor"
    | "dotColor"
    | "eyeColors"
    | "finish"
    | "bodyPattern"
  >,
): string {
  const drawn = resolveShadow(shadow, code);
  return drawn ? `${percent(drawn.opacity)}%` : off;
}

interface ShadowSectionProps {
  /** The style with defaults filled in */
  style: QRStyle;
  onChange: (shadow: QRStyle["shadow"]) => void;
  /** Open it (a link asked for this section) */
  expanded?: boolean;
}

/** A labelled slider row: name on the left, value on the right. */
function SliderRow({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="tabular-nums">{value}%</span>
      </div>
      <Slider
        aria-label={label}
        max={max}
        min={min}
        onValueChange={([next]) => onChange(next ?? value)}
        step={step}
        value={[value]}
      />
    </div>
  );
}

/**
 * A shadow: a copy of the dots and eyes shifted under them (qrdx
 * `shadow`), see-through at a low opacity or a second ink at full
 * opacity. Shifts stay in the engine's range, where every dot shape still
 * decodes; an ink too dark for the dots next to it is drawn more
 * see-through (qrdx getShadowRisk), and the section says so.
 */
export function ShadowSection({
  style,
  onChange,
  expanded,
}: ShadowSectionProps) {
  const t = useTranslations("editor.controlSections.shadowSection");

  return (
    <ControlSection
      badge={<NewLookTag id="shadow" />}
      expanded={expanded}
      section="shadow"
      summary={shadowSummary(style.shadow, t("off"), style)}
      title={t("shadow")}
    >
      <ShadowControl onChange={onChange} style={style} />
    </ControlSection>
  );
}

/** One of the two looks, as a small chip: soft shadow or offset print. */
function PresetChip({
  label,
  selected,
  onSelect,
}: {
  label: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      aria-pressed={selected}
      className={cn(
        "focus-visible:ring-ring/40 rounded-[8px] border px-2.5 py-1 text-xs font-medium outline-none transition-colors focus-visible:ring-[3px]",
        selected
          ? "bg-foreground text-background border-foreground"
          : "hover:bg-foreground/5 text-foreground",
      )}
      onClick={onSelect}
      type="button"
    >
      {label}
    </button>
  );
}

/**
 * The shadow's switch, the two looks, shifts, opacity and color, with the
 * opacity drawn when the engine lowered it and the closest ink that would
 * print as picked: the Shadow section, and the preview's dots toolbar.
 */
export function ShadowControl({
  style,
  onChange,
}: Omit<ShadowSectionProps, "expanded">) {
  const t = useTranslations("editor.controlSections.shadowSection");
  const tiles = useTranslations("editor.controlSections.optionTiles");
  const switchId = useId();
  // Why the engine draws no shadow here (under blocks, with these dots or colors)
  const refusal = shadowRefusal(style);
  const shadow = style.shadow && !refusal ? shadowValues(style.shadow) : null;
  const on = shadow !== null;
  const set = (change: NonNullable<QRStyle["shadow"]>) =>
    onChange({ ...style.shadow, ...change });
  const preset = shadowPresetOf(style.shadow);
  // The opacity drawn where the engine lowered a dark ink, and a lighter
  // one; under blocks, whether it drew the copy closer than picked
  const drawn = on ? shadowDrawnAt(style) : null;
  const lowered =
    drawn !== null && shadow !== null && drawn.opacity < shadow.opacity;
  const presets: { id: ShadowPreset; label: string }[] = [
    { id: "soft", label: t("softShadow") },
    { id: "print", label: t("offsetPrint") },
  ];

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <Label className="text-sm" htmlFor={switchId}>
          {t("showAShadow")}
        </Label>
        {/* Off is always one click away; on only where it can be drawn */}
        <Switch
          checked={style.shadow !== undefined}
          disabled={style.shadow === undefined && refusal !== null}
          id={switchId}
          onCheckedChange={(next) => onChange(next ? {} : undefined)}
        />
      </div>
      {refusal ? (
        <p className="text-xs text-pretty">
          <span className="font-medium">{tiles("wontScanHere")}</span>{" "}
          <span className="text-muted-foreground">
            {t(refusal.cause === "dots" ? "blocksDots" : "blocksColors")}
          </span>
        </p>
      ) : (
        <p className="text-muted-foreground text-xs text-pretty">
          {t("aSeeThroughCopy")} {t("atFullOpacity")}
        </p>
      )}
      {on && (
        <>
          <div className="flex flex-wrap gap-1.5" data-shadow-presets>
            {presets.map((item) => (
              <PresetChip
                key={item.id}
                label={item.label}
                onSelect={() => onChange({ ...SHADOW_PRESETS[item.id] })}
                selected={preset === item.id}
              />
            ))}
          </div>
          <SliderRow
            label={t("across")}
            max={percent(SHADOW_OFFSET_MAX)}
            min={-percent(SHADOW_OFFSET_MAX)}
            onChange={(next) => set({ dx: next / 100 })}
            step={5}
            value={percent(shadow.dx)}
          />
          <SliderRow
            label={t("down")}
            max={percent(SHADOW_OFFSET_MAX)}
            min={-percent(SHADOW_OFFSET_MAX)}
            onChange={(next) => set({ dy: next / 100 })}
            step={5}
            value={percent(shadow.dy)}
          />
          <SliderRow
            label={t("opacity")}
            max={percent(SHADOW_OPACITY_MAX)}
            min={percent(SHADOW_OPACITY_MIN)}
            onChange={(next) => set({ opacity: next / 100 })}
            step={5}
            value={percent(shadow.opacity)}
          />
          <div className="space-y-2">
            <GradientPicker
              kinds={["solid"]}
              label={t("color")}
              name="shadow.color"
              onChange={(color) =>
                set({ color: getSolidColor(color, SHADOW_COLOR_DEFAULT) })
              }
              value={shadow.color}
            />
            {drawn?.shift && (
              <p
                className="text-muted-foreground text-xs text-pretty"
                data-shadow-shift={SHADOW_BLOCKS_OFFSET_MAX}
              >
                {t("blocksCloser", {
                  max: `${percent(SHADOW_BLOCKS_OFFSET_MAX)}%`,
                })}
              </p>
            )}
            {drawn && lowered && (
              <p
                className="flex flex-wrap items-center gap-2 text-xs"
                data-shadow-drawn={drawn.opacity}
              >
                <span className="text-muted-foreground text-pretty">
                  {t("drawnAt", {
                    opacity: `${percent(drawn.opacity)}%`,
                    picked: `${percent(shadow.opacity)}%`,
                  })}
                </span>
                {drawn.ink && (
                  <button
                    aria-label={t("useLighterInk", {
                      color: drawn.ink.toUpperCase(),
                    })}
                    className="hover:bg-foreground/5 focus-visible:ring-ring/40 flex items-center gap-1 rounded-[6px] px-1 py-0.5 outline-none focus-visible:ring-[3px]"
                    onClick={() => set({ color: drawn.ink ?? shadow.color })}
                    type="button"
                  >
                    <SwatchDot background={shadow.color} className="size-4" />
                    <ArrowRight
                      aria-hidden="true"
                      className="text-muted-foreground size-3 rtl:-scale-x-100"
                    />
                    <SwatchDot background={drawn.ink} className="size-4" />
                    <span className="text-muted-foreground">
                      {drawn.ink.toUpperCase()}
                    </span>
                  </button>
                )}
              </p>
            )}
          </div>
        </>
      )}
    </>
  );
}
