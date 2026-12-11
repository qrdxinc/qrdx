"use client";

import { track } from "@repo/analytics";
import { cn } from "@repo/design-system/lib/utils";
import {
  ArrowDown2,
  ArrowLeft,
  ArrowRight2,
  Element3,
  MagicStar,
  People,
} from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { type ColorConfig, getColorString } from "qrdx";
import type * as React from "react";
import {
  lazy,
  Suspense,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAvailability } from "@/components/availability-provider";
import { AnimatedBot } from "@/components/editor/ai/animated-bot";
import { ChatInterface } from "@/components/editor/ai/chat-interface";
import { ArtPanel } from "@/components/editor/art/art-panel";
import { useCommunitySheetStore } from "@/components/editor/community-sheet-store";
import { FlatSectionsContext } from "@/components/editor/control-section";
import { DesignControls } from "@/components/editor/control-sections/design-controls";
import { frameName } from "@/components/editor/control-sections/frame-controls";
import {
  frameShapeOf,
  useFrameShapeNames,
} from "@/components/editor/control-sections/frame-shapes";
import {
  eyeSummary,
  patternName,
} from "@/components/editor/control-sections/pattern-controls";
import { ThemeGallery } from "@/components/editor/theme-gallery";
import { seasonalPresetsFirst } from "@/components/seasonal/preset-order";
import { storedStyleDefaults } from "@/config/qr";
import { useAIQRGenerationCore } from "@/lib/hooks/use-ai-qr-generation-core";
import { editorCodeProps } from "@/lib/qr-design/props";
import { soundEvent } from "@/lib/sound/emit";
import { resolveArtMode, useArtSessionStore } from "@/store/art-session-store";
import { useQREditorStore } from "@/store/editor-store";
import { useThemePresetStore } from "@/store/theme-preset-store";
import type { QRStyle } from "@/types/theme";
import { getPresetThemeStyles } from "@/utils/qr-presets-helper";
import { SAMPLE_PREVIEW_VALUE } from "../qr-preview-panel";
import { PANE_SECTIONS } from "./panes";
import { usePreviewStyleStore } from "./preview-style-store";
import { StepFooter } from "./step-parts";
import { DESIGN_GROUPS, type DesignGroup, groupOfPane } from "./steps";
import { usePane } from "./use-pane";

const QRCode = lazy(() =>
  import("@/lib/qrdx-lazy/qr-code").then((module) => ({
    default: module.QRCode,
  })),
);

/** The styles shown as tiles, the default look first, the season's next (the rest one click on). */
const LOOKS = 9;

/** Longer than this, a style's name loses its leading word on its tile ("Christmas Candy Cane" → "Candy Cane"). */
const NAME_FIT = 13;

/** The name a tile shows on one line; the full name stays its label and tooltip. */
function shortName(label: string) {
  if (label.length <= NAME_FIT) return label;
  const rest = label.slice(label.indexOf(" ") + 1);
  return label.includes(" ") && rest ? rest : label;
}

/** Hover previews on the stage only where hover is real. */
const finePointer = () =>
  typeof window !== "undefined" &&
  matchMedia("(hover: hover) and (pointer: fine)").matches;

/**
 * The styles as tiles, each drawn with the visitor's own code (the sample's
 * until there is one). Resting the pointer on a tile shows it on the stage;
 * a click uses it. The codes draw one per frame, so opening the step never
 * blocks the page.
 */
function StylePresets() {
  const t = useTranslations("editor.playground.design");
  const tc = useTranslations("editor.controlSections.contentControls");
  const community = useTranslations("editor.communitySheet");
  const presets = useThemePresetStore((store) => store.presets);
  const activePreset = useQREditorStore((state) => state.themeState.preset);
  const applyThemePreset = useQREditorStore((state) => state.applyThemePreset);
  const stored = useQREditorStore((state) => state.value);
  const showPreview = usePreviewStyleStore((state) => state.show);
  const clearPreview = usePreviewStyleStore((state) => state.clear);
  const setCommunityOpen = useCommunitySheetStore((state) => state.setOpen);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [drawn, setDrawn] = useState(0);
  const value = stored.trim() ? stored : SAMPLE_PREVIEW_VALUE;

  const builtIn = useMemo(
    () =>
      Object.entries(presets)
        .filter(([, preset]) => preset.source !== "SAVED")
        .map(([id]) => id),
    [presets],
  );
  const ids = useMemo(
    () => ["default", ...seasonalPresetsFirst(builtIn)].slice(0, LOOKS),
    [builtIn],
  );

  // One more code per frame until every tile has its own
  useEffect(() => {
    if (drawn >= ids.length) return;
    const frame = requestAnimationFrame(() => setDrawn((n) => n + 1));
    return () => cancelAnimationFrame(frame);
  }, [drawn, ids.length]);

  // Leaving the step never leaves a preview on the stage
  useEffect(() => () => clearPreview(), [clearPreview]);

  return (
    <div className="qx-pg-looks-wrap">
      <div className="qx-pg-h-row">
        <h2 className="qx-pg-h">{t("heading")}</h2>
        <button
          className="qx-pg-link"
          onClick={() => setGalleryOpen(true)}
          type="button"
        >
          <Element3 aria-hidden />
          {tc("browseAllLength", { length: builtIn.length })}
        </button>
        <ThemeGallery onOpenChange={setGalleryOpen} open={galleryOpen} />
      </div>
      <div aria-label={t("styles")} className="qx-pg-looks" role="group">
        {ids.map((id, index) => {
          const style = getPresetThemeStyles(id);
          const label =
            id === "default" ? t("default") : (presets[id]?.label ?? id);
          const name = shortName(label);
          const selected = (activePreset ?? "default") === id;
          return (
            <button
              aria-label={tc("applyTheLabelStyle", { label })}
              aria-pressed={selected}
              className="qx-pg-look"
              key={id}
              onClick={() => {
                clearPreview();
                if (selected) return;
                applyThemePreset(id);
                track("theme_applied", { method: "preset", preset: id });
                soundEvent("apply");
              }}
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse" && finePointer())
                  showPreview(id, style);
              }}
              onPointerLeave={() => clearPreview(id)}
              title={name === label ? undefined : label}
              type="button"
            >
              <span className="qx-pg-look-code">
                {index < drawn && (
                  <Suspense fallback={null}>
                    <QRCode {...editorCodeProps(style, value)} />
                  </Suspense>
                )}
              </span>
              <span className="qx-pg-look-name">{name}</span>
            </button>
          );
        })}
      </div>
      <div className="qx-pg-looks-more">
        <button
          className="qx-pg-link"
          onClick={() => setCommunityOpen(true)}
          type="button"
        >
          <People aria-hidden />
          {community("communityThemes")}
        </button>
      </div>
    </div>
  );
}

function Swatches({ colors }: { colors: (ColorConfig | undefined)[] }) {
  return (
    <span className="qx-pg-swatches">
      {colors.map((color, index) => (
        <i
          key={index}
          style={{ background: color ? getColorString(color) : undefined }}
        />
      ))}
    </span>
  );
}

/** Each group's name and its current value, for the closed row. */
function useGroupRows(styles: QRStyle) {
  const t = useTranslations("editor.playground.design");
  const design = useTranslations("editor.controlSections.designControls");
  const logo = useTranslations("editor.controlSections.logoControls");
  const corners = useTranslations("editor.controlSections.cornersSection");
  const halo = useTranslations("editor.controlSections.haloSection");
  const shadow = useTranslations("editor.controlSections.shadowSection");
  const art = useTranslations("editor.art.artPanel");
  const frameShapeNames = useFrameShapeNames();
  const configured = useArtSessionStore((state) => state.configured);
  const picked = useArtSessionStore((state) => state.picked);
  const aiArt = useAvailability().has("aiArt") && configured;
  const current = { ...storedStyleDefaults, ...styles };

  const frameStyle = current.frame?.style ?? "none";
  const shape = frameShapeOf(current);
  const effects = [
    (current.bgRadius ?? 0) > 0 && corners("roundedCorners"),
    current.halo !== undefined && halo("halo"),
    current.shadow !== undefined && shadow("shadow"),
  ].filter(Boolean);
  const artMode = resolveArtMode(
    picked === "ai" && !aiArt ? null : picked,
    current.art,
  );
  const artNames = {
    off: art("off"),
    logo: art("logoQr"),
    halftone: art("imageQr"),
    ai: art("aiArt"),
  } as const;

  const rows: Record<DesignGroup, { title: string; summary: React.ReactNode }> =
    {
      "dots-eyes": {
        title: t("groups.dotsEyes"),
        summary: `${patternName(current.bodyPattern)} · ${eyeSummary(
          current.cornerEyePattern,
          current.cornerEyeDotPattern,
        )}`,
      },
      colors: {
        title: design("colors"),
        summary: (
          <Swatches
            colors={[
              current.bgColor,
              current.fgColor,
              current.eyeColor,
              current.dotColor,
            ]}
          />
        ),
      },
      logo: {
        title: logo("logo"),
        summary: current.showLogo ? t("on") : t("off"),
      },
      frame: {
        title: t("groups.frame"),
        summary:
          frameStyle !== "none"
            ? frameName(current.frame, design("none"))
            : shape
              ? frameShapeNames[shape]
              : design("none"),
      },
      effects: {
        title: t("groups.effects"),
        summary: effects.length > 0 ? effects.join(", ") : t("off"),
      },
      art: {
        title: t("groups.art"),
        summary: artNames[artMode as keyof typeof artNames] ?? art("off"),
      },
    };
  return rows;
}

/**
 * A group of controls: a row with its name and current value that opens in
 * place (its controls mount when it opens; a link's ?section= opens the
 * group that holds the section).
 */
function Group({
  id,
  title,
  summary,
  open,
  onToggle,
  children,
}: {
  id: DesignGroup;
  title: string;
  summary: React.ReactNode;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  const bodyId = useId();
  const ref = useRef<HTMLElement>(null);
  const wasOpen = useRef(open);
  // Opened from its row: bring the row to the top so its controls show
  useEffect(() => {
    if (open && !wasOpen.current) {
      ref.current?.scrollIntoView({
        block: "start",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
      });
    }
    wasOpen.current = open;
  }, [open]);
  return (
    <section
      className="qx-pg-g"
      data-group={id}
      data-open={open || null}
      ref={ref}
    >
      <h3>
        <button
          aria-controls={bodyId}
          aria-expanded={open}
          className="qx-pg-g-hd"
          onClick={onToggle}
          type="button"
        >
          <span className="qx-pg-g-title">{title}</span>
          <span className="qx-pg-g-sum">{summary}</span>
          <ArrowDown2 aria-hidden className="qx-pg-g-chev" />
        </button>
      </h3>
      <div className="qx-pg-g-body" hidden={!open} id={bodyId}>
        {open && children}
      </div>
    </section>
  );
}

/** Generate, where this deployment has AI: a look from a sentence, in its own view. */
function GenerateEntry({ onOpen }: { onOpen: () => void }) {
  const t = useTranslations("editor.playground.design");
  const { isGenerating } = useAIQRGenerationCore();
  return (
    <button className="qx-pg-ai" onClick={onOpen} type="button">
      <span aria-hidden className="qx-pg-ai-mark">
        {isGenerating ? <AnimatedBot thinking /> : <MagicStar variant="Bold" />}
      </span>
      <span className="qx-pg-ai-tx">
        <b>{t("describe")}</b>
        <span>{t("describeHint")}</span>
      </span>
      <ArrowRight2 aria-hidden className="qx-pg-ai-go rtl:-scale-x-100" />
    </button>
  );
}

/**
 * Step 2: how it looks. The styles first (drawn with the visitor's own
 * code), Generate where AI is on, then the groups of controls, each with
 * its value while closed: dots and eyes, colors, logo, frame and label,
 * corners/halo/shadow, and a picture in the code (Art).
 */
export function DesignStep({
  styles,
  onChange,
  onNext,
}: {
  styles: QRStyle;
  onChange: (styles: QRStyle) => void;
  onNext: () => void;
}) {
  const t = useTranslations("editor.playground.design");
  const { pane, go, aiAvailable, focusSection } = usePane();
  const { isGenerating } = useAIQRGenerationCore();
  const rows = useGroupRows(styles);
  const openGroup = groupOfPane(pane);

  if (pane === "ai") {
    return (
      <div className="qx-pg-step qx-pg-step-ai">
        <button
          className="qx-pg-back"
          onClick={() => go("style")}
          type="button"
        >
          <ArrowLeft aria-hidden className="rtl:-scale-x-100" />
          {t("backToStyles")}
        </button>
        <div className="qx-pg-chat">
          <ChatInterface />
        </div>
      </div>
    );
  }

  return (
    <div className="qx-pg-step">
      <div className="qx-pg-step-body">
        <StylePresets />
        {aiAvailable && <GenerateEntry onOpen={() => go("ai")} />}
        <div className="qx-pg-groups">
          <p className="qx-pg-sub">{t("fineTune")}</p>
          <FlatSectionsContext.Provider value={true}>
            {DESIGN_GROUPS.map((group) => {
              const open = openGroup === group.id;
              return (
                <Group
                  id={group.id}
                  key={group.id}
                  onToggle={() => go(open ? "style" : group.panes[0])}
                  open={open}
                  summary={rows[group.id].summary}
                  title={rows[group.id].title}
                >
                  {group.id === "art" ? (
                    <ArtPanel onChange={onChange} styles={styles} />
                  ) : (
                    <DesignControls
                      focus={focusSection ?? undefined}
                      onChange={onChange}
                      only={group.panes.flatMap(
                        (id) => PANE_SECTIONS[id as keyof typeof PANE_SECTIONS],
                      )}
                      styles={styles}
                    />
                  )}
                </Group>
              );
            })}
          </FlatSectionsContext.Provider>
        </div>
      </div>
      <StepFooter
        className={cn(isGenerating && "pointer-events-none opacity-60")}
        label={t("continue")}
        onClick={onNext}
      />
    </div>
  );
}
