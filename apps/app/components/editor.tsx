/** biome-ignore-all lint/correctness/useExhaustiveDependencies: false positive */
"use client";

import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@repo/design-system/components/ui/resizable";
import { useIsMobile } from "@repo/design-system/hooks/use-mobile";
import { cn } from "@repo/design-system/lib/utils";
import { useTranslations } from "next-intl";
import React, { use, useEffect, useMemo, useState } from "react";
import { defaultThemeState } from "@/config/qr";
import {
  useTrackEditorOpened,
  useTrackQrGenerated,
} from "@/lib/analytics/react";
import { DialogActionsProvider } from "@/lib/hooks/use-dialog-actions";
import { useMounted } from "@/lib/hooks/use-mounted";
import {
  SearchParamsListener,
  usePlaygroundParams,
} from "@/lib/hooks/use-playground-params";
import { useQREditorStore } from "@/store/editor-store";
import type { ThemeStyles } from "@/types/theme";
import type { Theme } from "@/types/theme-row";
import { PlaygroundCodeBuilder } from "./code-builder/playground-host";
import { ActionBar, MobileActionBar } from "./editor/action-bar";
import { AIWorkingGlow } from "./editor/ai/ai-working-glow";
import { CommunitySheet } from "./editor/community-sheet";
import { useCommunitySheetStore } from "./editor/community-sheet-store";
import { EditorSnapshot } from "./editor/editor-snapshot";
import { PhotoScanDialog } from "./editor/photo-scan-dialog";
import { useOpenContent } from "./playground/use-pane";
import ThemeControlPanel, { ControlRail } from "./qr-control-panel";
import QRPreviewPanel from "./qr-preview-panel";
import { ServerSnapshot } from "./server-snapshot";

// Exported so components/lazy-editor.tsx's inferred type can name it (TS4023).
export interface EditorProps {
  themePromise: Promise<Theme | null>;
}

/**
 * The sample code the preview shows until there's content: the default
 * style encoding https://qrdx.dev, drawn with qrdx's QRCodeSVG. An <img> in
 * the server snapshot and the loading shell, so the first HTML paints a real
 * image early (the page's largest paint) instead of waiting for the editor.
 */
const SAMPLE_QR_SRC = "/images/editor/sample-qr.svg";

/**
 * Static placeholder in the editor's layout (top bar, preview, controls),
 * shown when the browser has to draw the editor before it's ready: a
 * client-side navigation to the playground, which has no server snapshot.
 */
function EditorShell() {
  const t = useTranslations("editor.editor");
  return (
    <div aria-busy="true" className="qx-pg-app">
      <div className="qx-pg-topwrap">
        <div className="qx-pg-top" />
      </div>
      <div className="qx-pg-body">
        <div className="qx-pg-rail max-md:hidden" />
        <div className="qx-pg-insp-col max-md:order-2">
          <div className="qx-pg-insp" />
        </div>
        {/* The canvas's padding, so the sample sits where the live
            preview draws it. */}
        <div className="qx-pg-canvas-col max-md:order-1">
          <div className="qx-pg-canvas">
            <div className="qx-pg-ctop" />
            <div className="qx-pg-stage">
              <div className="flex size-full items-center justify-center px-6 py-5 md:px-14 md:py-12">
                <img
                  alt=""
                  className="aspect-square h-full max-w-full object-contain"
                  decoding="async"
                  fetchPriority="high"
                  height={512}
                  src={SAMPLE_QR_SRC}
                  width={512}
                />
              </div>
            </div>
            <div className="qx-pg-scorebar" />
          </div>
        </div>
      </div>
      <span className="sr-only">{t("loadingTheEditor")}</span>
    </div>
  );
}

/**
 * Surfaces over the editor that open from several places (their stores):
 * the photo check, the community sheet, and the code builder with the
 * hosted page gallery (loaded on first use, see PlaygroundCodeBuilder).
 */
function EditorOverlays() {
  return (
    <>
      <PhotoScanDialog />
      <CommunitySheet />
      <PlaygroundCodeBuilder />
    </>
  );
}

/** qr_generated, in its own component so typing doesn't re-render the editor. */
function TrackQrGenerated() {
  const value = useQREditorStore((state) => state.value);
  const contentType = useQREditorStore((state) => state.contentType);
  useTrackQrGenerated("playground", contentType, value);
  return null;
}

const Editor: React.FC<EditorProps> = ({ themePromise }) => {
  const t = useTranslations("editor.editor");
  useTrackEditorOpened("playground");
  const isMobile = useIsMobile();
  const communityOpen = useCommunitySheetStore((state) => state.open);
  const isMounted = useMounted();
  const openContent = useOpenContent();

  const themeState = useQREditorStore((state) => state.themeState);
  const setThemeState = useQREditorStore((state) => state.setThemeState);

  const initialQRPreset = themePromise ? use(themePromise) : null;
  const sharedStyle = initialQRPreset?.style;
  // The query string, reported after mount by SearchParamsListener below
  const [searchKey, setSearchKey] = useState("");

  // The first HTML's editor: the real controls in the default look (or the
  // shared theme's), kept by the browser until the live editor replaces it.
  // Memoized: the browser must not give the kept markup new props.
  const snapshot = useMemo(
    () => (
      <ServerSnapshot fallback={<EditorShell />}>
        <EditorSnapshot
          sampleSrc={sharedStyle ? undefined : SAMPLE_QR_SRC}
          styles={sharedStyle ?? defaultThemeState.styles}
        />
      </ServerSnapshot>
    ),
    [sharedStyle],
  );

  const handleStyleChange = React.useCallback(
    (newStyles: Partial<ThemeStyles>) => {
      const prev = useQREditorStore.getState().themeState;
      setThemeState({ ...prev, styles: newStyles });
    },
    [setThemeState],
  );

  useEffect(() => {
    if (initialQRPreset) {
      const prev = useQREditorStore.getState().themeState;
      setThemeState({
        ...prev,
        styles: initialQRPreset.style,
        preset: initialQRPreset.id,
      });
      // The look the page opened with: Share offers this theme's own link
      // until it changes.
      useQREditorStore.getState().saveThemeCheckpoint();
    }
  }, [initialQRPreset, setThemeState]);

  // Links like /playground?type=wifi or ?style=…, applied once after the
  // saved state and any /playground/<themeId> theme, before the controls
  // mount (their forms read the store once).
  const { settled } = usePlaygroundParams({
    themePath: Boolean(initialQRPreset),
    searchKey,
  });

  if (initialQRPreset && !initialQRPreset.style) {
    return (
      <div className="text-destructive flex h-full items-center justify-center">
        {t("fetchedQrPresetDataIs")}
      </div>
    );
  }

  // The editor store restores from localStorage on the client, so anything
  // rendered from it would differ from the server HTML (hydration errors and
  // shifted Radix ids). Keep the server snapshot until mounted, and until a
  // playground link's parameters are in the store.
  let editor: React.ReactNode;
  const styles = themeState.styles;

  if (!(isMounted && settled)) {
    editor = snapshot;
  } else if (isMobile) {
    // The top bar, then the canvas, which stays in view; the controls sit
    // in a sheet below it under the rail's row of panes, and Share and
    // Download in the bottom bar.
    editor = (
      <DialogActionsProvider>
        <div className="qx-pg-app" data-layout="mobile">
          <ActionBar layout="mobile" />
          <div className="qx-pg-canvas-col">
            <QRPreviewPanel onOpenContent={openContent} style={styles} />
            <AIWorkingGlow />
            <TrackQrGenerated />
          </div>
          <div className="qx-pg-sheet">
            <ControlRail orientation="horizontal" />
            <ThemeControlPanel styles={styles} onChange={handleStyleChange} />
          </div>
          <MobileActionBar />
        </div>
        <EditorOverlays />
      </DialogActionsProvider>
    );
  } else {
    // Desktop: the top bar across the width, then the rail, the inspector
    // (resizable) and the canvas, which gets the rest.
    editor = (
      <DialogActionsProvider>
        <div className="qx-pg-app" data-layout="desktop">
          <ActionBar />
          <div className="qx-pg-body">
            <ControlRail />
            <ResizablePanelGroup className="isolate" direction="horizontal">
              <ResizablePanel
                className="z-1 min-w-[max(20%,22rem)]"
                defaultSize={30}
                maxSize={40}
                minSize={20}
              >
                <div className="qx-pg-insp-col">
                  <ThemeControlPanel
                    onChange={handleStyleChange}
                    styles={styles}
                  />
                </div>
              </ResizablePanel>
              <ResizableHandle className="qx-pg-handle" />
              <ResizablePanel defaultSize={70}>
                {/* Room for the docked community sheet (25rem), so the
                  canvas stays in view beside it. */}
                <div
                  className={cn(
                    "qx-pg-canvas-col",
                    communityOpen && "pe-[25rem]",
                  )}
                >
                  <QRPreviewPanel onOpenContent={openContent} style={styles} />
                  <AIWorkingGlow />
                  <TrackQrGenerated />
                </div>
              </ResizablePanel>
            </ResizablePanelGroup>
          </div>
        </div>
        <EditorOverlays />
      </DialogActionsProvider>
    );
  }

  return (
    <>
      {editor}
      {isMounted && <SearchParamsListener onChange={setSearchKey} />}
    </>
  );
};

export default Editor;
