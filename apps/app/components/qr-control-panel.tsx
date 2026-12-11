"use client";

import { ScrollArea } from "@repo/design-system/components/ui/scroll-area";
import { cn } from "@repo/design-system/lib/utils";
import {
  Brush2,
  Colorfilter,
  DocumentDownload,
  Edit2,
  Eye,
  Grid1,
  type Icon,
  Image,
  Keyboard,
  MagicStar,
  People,
  PictureFrame,
} from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import type * as React from "react";
import { useEffect, useRef } from "react";
import { useDownloadDialogStore } from "@/components/editor/action-bar/download-dialog-store";
import { AnimatedBot } from "@/components/editor/ai/animated-bot";
import { ChatInterface } from "@/components/editor/ai/chat-interface";
import { ArtPanel } from "@/components/editor/art/art-panel";
import { useCommunitySheetStore } from "@/components/editor/community-sheet-store";
import { FlatSectionsContext } from "@/components/editor/control-section";
import {
  ContentControls,
  QuickStyles,
} from "@/components/editor/control-sections/content-controls";
import { DesignControls } from "@/components/editor/control-sections/design-controls";
import { NextStep } from "@/components/editor/next-step";
import QrPresetSelect from "@/components/editor/qr-preset-select";
import { useSavedThemes } from "@/components/editor/use-saved-themes";
import { useKeyboardShortcutsModal } from "@/components/keyboard-shortcuts-trigger";
import { PANE_SECTIONS, PANES, type Pane } from "@/components/playground/panes";
import { usePane } from "@/components/playground/use-pane";
import { TooltipWrapper } from "@/components/tooltip-wrapper";
import { useAIQRGenerationCore } from "@/lib/hooks/use-ai-qr-generation-core";
import { useUserSettings } from "@/lib/hooks/use-user-settings";
import { useQREditorStore } from "@/store/editor-store";
import type { QRStyle } from "@/types/theme";

interface ThemeControlPanelProps {
  styles: QRStyle;
  onChange: (styles: QRStyle) => void;
}

/** The inspector's body, the rail's tab panel. */
export const INSPECTOR_ID = "qx-pg-inspector";

// Radix renders the viewport child as a table, which lets long rows widen it.
const scrollAreaClass =
  "qx-pg-scroll h-full [&_[data-slot=scroll-area-viewport]>div]:!block";

const PANE_ICONS: Record<Exclude<Pane, "ai">, Icon> = {
  content: Edit2,
  style: Brush2,
  dots: Grid1,
  eyes: Eye,
  colors: Colorfilter,
  logo: Image,
  frame: PictureFrame,
  art: MagicStar,
  export: DocumentDownload,
};

/** The quick looks the Style pane opens with (the full gallery is one click on). */
const STYLE_PANE_LOOKS = 12;

/** Each pane's name, from the keys the tabs and sections already had. */
function usePaneLabels(): Record<Pane, string> {
  const panel = useTranslations("editor.qrControlPanel");
  const design = useTranslations("editor.controlSections.designControls");
  const logo = useTranslations("editor.controlSections.logoControls");
  return {
    content: panel("content"),
    style: panel("style"),
    dots: design("dots"),
    eyes: design("eyes"),
    colors: design("colors"),
    logo: logo("logo"),
    frame: design("frame"),
    art: panel("art"),
    ai: panel("generate"),
    export: panel("export"),
  };
}

/** The panes this deployment has: Generate only where AI is on. */
function usePanes(aiAvailable: boolean): readonly Pane[] {
  return aiAvailable ? PANES : PANES.filter((pane) => pane !== "ai");
}

/**
 * The rail: one tab per pane, in the order the work goes (what it opens,
 * each part of the look, Art, Generate, export), then the community themes
 * and the keyboard shortcuts. A column of icon cells beside the inspector;
 * on phones a row over the controls sheet that scrolls sideways.
 */
export function ControlRail({
  orientation = "vertical",
}: {
  orientation?: "vertical" | "horizontal";
}) {
  const t = useTranslations("editor.qrControlPanel");
  const more = useTranslations("editor.actionBar.moreMenu");
  const community = useTranslations("editor.communitySheet");
  const { pane, go, aiAvailable } = usePane();
  const { isGenerating } = useAIQRGenerationCore();
  const labels = usePaneLabels();
  const panes = usePanes(aiAvailable);
  const listRef = useRef<HTMLDivElement>(null);
  const setCommunityOpen = useCommunitySheetStore((state) => state.setOpen);
  const { setOpen: openShortcuts } = useKeyboardShortcutsModal();
  const { settings } = useUserSettings();
  const shortcutsOn = settings?.keyboardShortcuts ?? true;
  const vertical = orientation === "vertical";

  // On phones the row scrolls sideways: keep the open pane in view (a
  // link's section or a number key can open one off screen).
  useEffect(() => {
    if (vertical) return;
    listRef.current
      ?.querySelector(`[data-pane="${pane}"]`)
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [pane, vertical]);

  // Arrow keys move along the rail (a tab list); Home and End jump to its ends.
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const back = vertical ? "ArrowUp" : "ArrowLeft";
    const forward = vertical ? "ArrowDown" : "ArrowRight";
    const index = panes.indexOf(pane);
    let next: number | null = null;
    if (event.key === forward) next = (index + 1) % panes.length;
    else if (event.key === back)
      next = (index - 1 + panes.length) % panes.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = panes.length - 1;
    if (next === null) return;
    event.preventDefault();
    go(panes[next]);
    listRef.current
      ?.querySelector<HTMLButtonElement>(`[data-pane="${panes[next]}"]`)
      ?.focus();
  };

  return (
    <nav
      aria-label={t("panes")}
      className={cn("qx-pg-rail", !vertical && "qx-pg-rail-row")}
      data-orientation={orientation}
    >
      <div
        aria-orientation={orientation}
        className="qx-pg-rail-list"
        onKeyDown={onKeyDown}
        ref={listRef}
        role="tablist"
      >
        {panes.map((id) => {
          const selected = id === pane;
          const PaneIcon = id === "ai" ? null : PANE_ICONS[id];
          return (
            <button
              aria-controls={INSPECTOR_ID}
              aria-selected={selected}
              className="qx-pg-rail-item"
              data-pane={id}
              id={`qx-pg-tab-${id}`}
              key={id}
              onClick={() => go(id)}
              role="tab"
              tabIndex={selected ? 0 : -1}
              type="button"
            >
              {PaneIcon ? (
                <PaneIcon
                  aria-hidden
                  className="qx-pg-rail-icon"
                  variant={selected ? "Bold" : "Linear"}
                />
              ) : (
                <span aria-hidden className="qx-pg-rail-icon">
                  <AnimatedBot thinking={isGenerating} />
                </span>
              )}
              <span className="qx-pg-rail-label">{labels[id]}</span>
            </button>
          );
        })}
      </div>
      {vertical && (
        <div className="qx-pg-rail-extra">
          <TooltipWrapper label={community("communityThemes")} side="right">
            <button
              aria-label={community("communityThemes")}
              className="qx-pg-rail-item"
              onClick={() => setCommunityOpen(true)}
              type="button"
            >
              <People aria-hidden className="qx-pg-rail-icon" />
            </button>
          </TooltipWrapper>
          {shortcutsOn && (
            <TooltipWrapper
              kbd="?"
              label={more("keyboardShortcuts")}
              side="right"
            >
              <button
                aria-label={more("keyboardShortcuts")}
                className="qx-pg-rail-item"
                onClick={() => openShortcuts(true)}
                type="button"
              >
                <Keyboard aria-hidden className="qx-pg-rail-icon" />
              </button>
            </TooltipWrapper>
          )}
        </div>
      )}
    </nav>
  );
}

/** Step 3, at the end of the Export and Art panes on wide screens (phones have the bottom bar). */
function DownloadStep() {
  const t = useTranslations("editor.qrControlPanel");
  const hasContent = useQREditorStore((state) => state.value.trim() !== "");
  const setOpen = useDownloadDialogStore((state) => state.setOpen);
  return (
    <NextStep
      className="hidden md:block"
      disabled={!hasContent}
      label={t("downloadYourCode")}
      onClick={() => setOpen(true)}
      step={3}
    />
  );
}

/**
 * The inspector: the pane the rail picked, under its name and the step it
 * belongs to. Content (what the code opens) → the look, one part per pane
 * (Style, Dots, Eyes, Colors, Logo, Frame; Art puts a picture in the code
 * and Generate, only where this deployment has AI, designs from a
 * description) → Export, with Download. The old "Settings" tab URL opens
 * the Logo pane, and a link's ?section= the pane that holds the section.
 */
const ThemeControlPanel = ({ styles, onChange }: ThemeControlPanelProps) => {
  const t = useTranslations("editor.qrControlPanel");
  const { pane, go, focusSection } = usePane();
  const { isGenerating } = useAIQRGenerationCore();
  const labels = usePaneLabels();
  // A signed-in person's saved themes load whichever pane is open.
  useSavedThemes();

  const step =
    pane === "content" || pane === "art" || pane === "ai"
      ? t(`steps.${pane}`)
      : t("steps.customisations");

  let body: React.ReactNode;
  if (pane === "content") {
    body = (
      <ScrollArea className={scrollAreaClass}>
        <ContentControls onNext={() => go("style")} />
      </ScrollArea>
    );
  } else if (pane === "art") {
    body = (
      <ScrollArea className={scrollAreaClass}>
        <ArtPanel onChange={onChange} styles={styles} />
        <DownloadStep />
      </ScrollArea>
    );
  } else if (pane === "ai") {
    body = <ChatInterface />;
  } else {
    body = (
      <ScrollArea className={scrollAreaClass}>
        <FlatSectionsContext.Provider value={true}>
          {pane === "style" && (
            <div className="qx-pg-grp space-y-4">
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground w-9 shrink-0 text-xs font-medium">
                  {t("style")}
                </span>
                <QrPresetSelect
                  className="h-9 md:min-w-0"
                  disabled={isGenerating}
                  withSavedThemes={false}
                />
              </div>
              <QuickStyles count={STYLE_PANE_LOOKS} />
            </div>
          )}
          <DesignControls
            focus={focusSection ?? undefined}
            key={pane}
            onChange={onChange}
            only={PANE_SECTIONS[pane]}
            styles={styles}
          />
        </FlatSectionsContext.Provider>
        {pane === "export" && <DownloadStep />}
      </ScrollArea>
    );
  }

  return (
    <section
      aria-labelledby={`qx-pg-tab-${pane}`}
      className="qx-pg-insp"
      id={INSPECTOR_ID}
      role="tabpanel"
    >
      <header className="qx-pg-ihd">
        <h2>{labels[pane]}</h2>
        {/* Where this pane sits in the work, in plain words. */}
        <p>{step}</p>
      </header>
      <div className="qx-pg-ibd">{body}</div>
    </section>
  );
};

export default ThemeControlPanel;
