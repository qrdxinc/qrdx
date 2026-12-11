"use client";
import { useTranslations } from "next-intl";

import { type ColorConfig, getColorString } from "qrdx";
import * as React from "react";
import ContrastChecker from "@/components/editor/contrast-checker";
import ControlSection, {
  sectionAnchorId,
} from "@/components/editor/control-section";
import {
  GradientPicker,
  QR_BODY_KINDS,
  QR_IMAGE_KINDS,
} from "@/components/editor/gradient-picker";
import { storedStyleDefaults } from "@/config/qr";
import { useFrameLibrary } from "@/lib/frames/use-frame-library";
import { useMounted } from "@/lib/hooks/use-mounted";
import type { DesignSection } from "@/lib/playground-links";
import type { QRStyle } from "@/types/theme";
import { ColorPresets } from "./color-presets";
import { CustomizationSections } from "./customization-sections";
import { FinishControl } from "./finish-control";
import { FrameControls, frameName } from "./frame-controls";
import { frameShapeOf, useFrameShapeNames } from "./frame-shapes";
import { backgroundPickerFor } from "./halo-rules";
import { LogoControls } from "./logo-controls";
import { PaddingControls } from "./padding-controls";
import {
  DotPatternControl,
  ERROR_LEVELS,
  ErrorLevelControl,
  EyeControls,
  eyeSummary,
  patternName,
} from "./pattern-controls";

/**
 * On phones, opening a section closes the others so the panel never grows
 * into a long scroll. Section headers are `h3 > button[aria-expanded]`.
 */
function closeOtherSections(event: React.MouseEvent<HTMLElement>) {
  if (!window.matchMedia("(max-width: 767px)").matches) return;
  const header = (event.target as HTMLElement).closest<HTMLButtonElement>(
    "section > div > h3 > button[aria-expanded]",
  );
  if (!header || header.getAttribute("aria-expanded") === "true") return;
  for (const other of event.currentTarget.querySelectorAll<HTMLButtonElement>(
    'section > div > h3 > button[aria-expanded="true"]',
  )) {
    if (other !== header) other.click();
  }
}

function Swatches({ colors }: { colors: (ColorConfig | undefined)[] }) {
  return (
    <span className="flex -space-x-1">
      {colors.map((color, index) => (
        <span
          className="ring-background size-3.5 rounded-full border ring-2"
          key={index}
          style={{ background: color ? getColorString(color) : undefined }}
        />
      ))}
    </span>
  );
}

interface DesignControlsProps {
  styles: QRStyle;
  onChange: (styles: QRStyle) => void;
  /**
   * Open and scroll to a section: a link's ?section=, or the old "Settings"
   * tab (Logo). Vector art moved to the Art tab (components/editor/art).
   */
  focus?: DesignSection;
  /**
   * Only these sections, in the usual order: one of the playground's panes
   * (components/playground/panes.ts). All of them when left out.
   */
  only?: readonly DesignSection[];
}

/**
 * The Design tab: every style control, top to bottom, as one accordion.
 *
 * Each section passes `section={id}` (its anchor, `section-<id>`) and
 * `expanded={open(id)}`, so a link can open it. To add one: add its id to
 * DESIGN_SECTIONS (lib/playground-links.ts), in this order, then a
 * <ControlSection section="<id>" expanded={open("<id>")} …> below.
 */
export function DesignControls({
  styles,
  onChange,
  focus,
  only,
}: DesignControlsProps) {
  const frameShapeNames = useFrameShapeNames();
  const t = useTranslations("editor.controlSections.designControls");
  // The contrast check's dialog is a drawer on phones, which only renders in
  // a browser: it joins the live panel, not the server snapshot.
  const mounted = useMounted();
  const current = React.useMemo(
    () => ({ ...storedStyleDefaults, ...styles }),
    [styles],
  );

  const updateStyle = <K extends keyof QRStyle>(key: K, value: QRStyle[K]) => {
    onChange({ ...styles, [key]: value });
  };

  const show = (id: DesignSection) => !only || only.includes(id);

  /** Expanded on its own (Colors, Dots), or the section a link asked for. */
  const open = (id: DesignSection, byDefault = false) =>
    byDefault || focus === id;

  React.useEffect(() => {
    if (!focus) return;
    const frame = requestAnimationFrame(() => {
      document
        .getElementById(sectionAnchorId(focus))
        ?.scrollIntoView({ block: "start" });
    });
    return () => cancelAnimationFrame(frame);
  }, [focus]);

  // Names an official frame in the collapsed header once the library's
  // index has loaded (a small chunk, only when a custom frame is on)
  useFrameLibrary({ withIndex: current.frame?.style === "custom" });
  const level = ERROR_LEVELS.find((item) => item.id === (current.level || "L"));
  const frameStyle = current.frame?.style ?? "none";
  const shape = frameShapeOf(current);
  const frameSummary =
    frameStyle !== "none"
      ? frameName(current.frame, t("none"))
      : shape
        ? frameShapeNames[shape]
        : t("none");
  const margin = current.margin ?? 0;

  return (
    <div className="@container" onClickCapture={closeOtherSections}>
      {show("colors") && (
        <ControlSection
          expanded={open("colors", true)}
          hint="colors"
          section="colors"
          summary={
            <Swatches
              colors={[
                current.bgColor,
                current.fgColor,
                current.eyeColor,
                current.dotColor,
              ]}
            />
          }
          title={t("colors")}
        >
          <div className="grid grid-cols-2 gap-2">
            {/* While a halo is on, no see-through or picture background (they
              always refuse it, halo-rules.ts) */}
            <GradientPicker
              {...backgroundPickerFor(current, QR_IMAGE_KINDS)}
              label={t("background")}
              name="bgColor"
              onChange={(color) => updateStyle("bgColor", color)}
              value={current.bgColor}
            />
            <GradientPicker
              kinds={QR_BODY_KINDS}
              label={t("foreground")}
              name="fgColor"
              onChange={(color) => updateStyle("fgColor", color)}
              value={current.fgColor}
            />
            <GradientPicker
              kinds={QR_IMAGE_KINDS}
              label={t("eyes")}
              name="eyeColor"
              onChange={(color) => updateStyle("eyeColor", color)}
              value={current.eyeColor}
            />
            <GradientPicker
              kinds={QR_IMAGE_KINDS}
              label={t("dots")}
              name="dotColor"
              onChange={(color) => updateStyle("dotColor", color)}
              value={current.dotColor}
            />
          </div>
          {/* Palettes sit right under the four colors they set, and the
            contrast check under them (it used to be a toolbar icon). */}
          <ColorPresets
            onApply={(colors) => onChange({ ...styles, ...colors })}
            style={current}
          />
          {mounted && <ContrastChecker currentStyles={current} labelled />}
        </ControlSection>
      )}

      {show("dots") && (
        <ControlSection
          expanded={open("dots", true)}
          hint="dots"
          section="dots"
          summary={patternName(current.bodyPattern)}
          title={t("dots")}
        >
          <div className="space-y-4">
            <DotPatternControl />
            {/* Module finishes (qrdx module-finish.ts): one row under the shape */}
            <FinishControl />
          </div>
        </ControlSection>
      )}

      {show("eyes") && (
        <ControlSection
          expanded={open("eyes")}
          hint="eyes"
          popover
          section="eyes"
          summary={eyeSummary(
            current.cornerEyePattern,
            current.cornerEyeDotPattern,
          )}
          title={t("eyes")}
        >
          <EyeControls />
        </ControlSection>
      )}

      {/* Its own section, anchored as section-logo (logo-controls.tsx). */}
      {show("logo") && (
        <LogoControls
          expanded={open("logo")}
          onStyleChange={(next) =>
            onChange({
              ...styles,
              customLogo: next.customLogo,
              showLogo: next.showLogo,
              logoOptions: next.logoOptions,
            })
          }
          style={current}
        />
      )}

      {/* ── Engine options (feat/customization-gaps): logo options, eye
          colors, dot size, code shape. Sections live in
          customization-sections.tsx. ── */}
      <CustomizationSections
        focus={focus}
        onChange={onChange}
        only={only}
        styles={styles}
      />
      {/* ── end engine options ── */}

      {show("frame") && (
        <ControlSection
          expanded={open("frame")}
          hint="frame"
          popover
          section="frame"
          summary={frameSummary}
          title={t("frame")}
        >
          <FrameControls />
        </ControlSection>
      )}

      {show("padding") && (
        <ControlSection
          expanded={open("padding")}
          hint="quiet-zone"
          section="padding"
          summary={`${margin} ${margin === 1 ? "module" : "modules"}`}
          title={t("padding")}
        >
          <PaddingControls
            onChange={(value) => updateStyle("margin", value)}
            value={current.margin}
          />
        </ControlSection>
      )}

      {show("error-correction") && (
        <ControlSection
          expanded={open("error-correction")}
          hint="error-correction"
          section="error-correction"
          summary={level ? `${level.name} · ${level.recovery}` : undefined}
          title={t("errorCorrection")}
        >
          <ErrorLevelControl />
        </ControlSection>
      )}
    </div>
  );
}
