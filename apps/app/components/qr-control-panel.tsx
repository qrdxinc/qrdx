"use client";

import { ScrollArea } from "@repo/design-system/components/ui/scroll-area";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@repo/design-system/components/ui/tabs";
import { Brush2, Edit2, MagicStar } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import type * as React from "react";
import { useDownloadDialogStore } from "@/components/editor/action-bar/download-dialog-store";
import { AnimatedBot } from "@/components/editor/ai/animated-bot";
import { ChatInterface } from "@/components/editor/ai/chat-interface";
import { ShineText } from "@/components/editor/ai/shine-border";
import { ArtPanel } from "@/components/editor/art/art-panel";
import { ContentControls } from "@/components/editor/control-sections/content-controls";
import { DesignControls } from "@/components/editor/control-sections/design-controls";
import { NextStep } from "@/components/editor/next-step";
import QrPresetSelect from "@/components/editor/qr-preset-select";
import { useSavedThemes } from "@/components/editor/use-saved-themes";
import { useAIQRGenerationCore } from "@/lib/hooks/use-ai-qr-generation-core";
import {
  type ControlTab,
  useControlsTabFromUrl,
} from "@/lib/hooks/use-controls-tab-from-url";
import { useQREditorStore } from "@/store/editor-store";
import { usePlaygroundFocusStore } from "@/store/playground-focus-store";
import type { QRStyle } from "@/types/theme";

interface ThemeControlPanelProps {
  styles: QRStyle;
  onChange: (styles: QRStyle) => void;
}

// Radix renders the viewport child as a table, which lets long rows widen it.
const scrollAreaClass =
  "h-full [&_[data-slot=scroll-area-viewport]>div]:!block";

// A flat strip on the panel's hairline, not a filled box: each tab is its
// label with a 2px line under the open one. Below about 340px across, the
// icons drop so the labels still fit.
const listClass = "flex h-11 w-full gap-0 rounded-none bg-transparent p-0";
const triggerClass =
  "text-muted-foreground hover:text-foreground data-[state=active]:border-foreground data-[state=active]:text-foreground dark:data-[state=active]:border-foreground h-full flex-auto gap-1.5 rounded-none border-0 border-b-2 border-transparent bg-transparent px-1 text-[13px] shadow-none transition-colors data-[state=active]:bg-transparent data-[state=active]:shadow-none dark:data-[state=active]:bg-transparent [&>svg]:@max-[19.5rem]:hidden";

function GenerateTrigger({ thinking }: { thinking: boolean }) {
  const t = useTranslations("editor.qrControlPanel");
  // Same tab as its siblings (no coloured border); the only accent is a
  // colour shine passing through the label every few seconds.
  return (
    <TabsTrigger className={triggerClass} value="ai">
      <AnimatedBot thinking={thinking} />
      <ShineText className="font-medium" tone="color">
        {t("generate")}
      </ShineText>
    </TabsTrigger>
  );
}

/** Step 3, under the Design and Art tabs on wide screens (phones have the bottom bar). */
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
 * The editor's left panel, read as steps: Content (what it opens) → Design
 * (how it looks; Art puts a picture in the code and Generate, only where
 * this deployment has AI, designs from a description) → Download. The old
 * "Settings" tab URL opens Design at the Logo section, and a link's
 * ?section= at its section.
 */
const ThemeControlPanel = ({ styles, onChange }: ThemeControlPanelProps) => {
  const t = useTranslations("editor.qrControlPanel");
  const { tab, handleSetTab, aiAvailable } = useControlsTabFromUrl();
  const { isGenerating } = useAIQRGenerationCore();
  const focusSection = usePlaygroundFocusStore((state) => state.section);
  const setFocusSection = usePlaygroundFocusStore((state) => state.setSection);
  const view: ControlTab = tab === "settings" ? "customisations" : tab;
  const focus =
    tab === "settings"
      ? "logo"
      : view === "customisations"
        ? (focusSection ?? undefined)
        : undefined;
  // The style picker lives in the Design tab; a signed-in person's saved
  // themes load whichever tab is open.
  useSavedThemes();

  const changeTab = (next: ControlTab) => {
    setFocusSection(null);
    handleSetTab(next);
  };

  const panelContent = (value: ControlTab, children: React.ReactNode) => (
    <TabsContent
      className="mt-0 min-h-0 overflow-hidden data-[state=inactive]:hidden"
      value={value}
    >
      {children}
    </TabsContent>
  );

  return (
    <Tabs
      className="flex min-h-0 w-full flex-1 flex-col gap-0"
      onValueChange={(next) => changeTab(next as ControlTab)}
      value={view}
    >
      <div className="@container border-b px-3">
        <TabsList className={listClass}>
          <TabsTrigger className={triggerClass} value="content">
            <Edit2 className="size-4" />
            {t("content")}
          </TabsTrigger>
          <TabsTrigger className={triggerClass} value="customisations">
            <Brush2 className="size-4" />
            {t("design")}
          </TabsTrigger>
          <TabsTrigger className={triggerClass} value="art">
            <MagicStar className="size-4" />
            {t("art")}
          </TabsTrigger>
          {aiAvailable && <GenerateTrigger thinking={isGenerating} />}
        </TabsList>
      </div>
      {/* Where this tab sits in the work, in plain words. */}
      <p className="text-muted-foreground shrink-0 px-4 pt-2.5 text-xs">
        {t(`steps.${view}`)}
      </p>

      {panelContent(
        "content",
        <ScrollArea className={scrollAreaClass}>
          <ContentControls onNext={() => changeTab("customisations")} />
        </ScrollArea>,
      )}

      {panelContent(
        "customisations",
        <ScrollArea className={scrollAreaClass}>
          <div className="flex items-center gap-2 border-b py-2 pe-2 ps-4">
            <span className="text-muted-foreground w-9 shrink-0 text-xs font-medium">
              {t("style")}
            </span>
            <QrPresetSelect
              className="h-9 md:min-w-0"
              disabled={isGenerating}
              withSavedThemes={false}
            />
          </div>
          <DesignControls focus={focus} onChange={onChange} styles={styles} />
          <DownloadStep />
        </ScrollArea>,
      )}

      {panelContent(
        "art",
        <ScrollArea className={scrollAreaClass}>
          <ArtPanel onChange={onChange} styles={styles} />
          <DownloadStep />
        </ScrollArea>,
      )}

      {aiAvailable && panelContent("ai", <ChatInterface />)}
    </Tabs>
  );
};

export default ThemeControlPanel;
