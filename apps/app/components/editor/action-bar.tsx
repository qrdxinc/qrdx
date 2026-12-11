"use client";

import { QrdxLogo } from "@repo/design-system/components/brand/qrdx-logo";
import { cn } from "@repo/design-system/lib/utils";
import { ActionBarButtons } from "@/components/editor/action-bar/action-bar-buttons";
import { useCodeDialogStore } from "@/components/editor/action-bar/code-dialog-store";
import {
  DownloadButton,
  useDownloadAction,
} from "@/components/editor/action-bar/download-button";
import { DownloadDialog } from "@/components/editor/action-bar/download-dialog";
import { useDownloadDialogStore } from "@/components/editor/action-bar/download-dialog-store";
import { KeepDesignsNudge } from "@/components/editor/action-bar/keep-designs-nudge";
import { QRCodeDialog } from "@/components/editor/action-bar/qr-code-dialog";
import { ShareButton } from "@/components/editor/action-bar/share-button";
import { useCommunitySheetStore } from "@/components/editor/community-sheet-store";
import { stepOfPane } from "@/components/playground/steps";
import { usePane } from "@/components/playground/use-pane";
import { GetProCTA } from "@/components/get-pro-cta";
import { HeaderMobileMenu } from "@/components/header-mobile-nav";
import { HorizontalScrollArea } from "@/components/horizontal-scroll-area";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import { UserProfileDropdown } from "@/components/user-profile-dropdown";
import { useAIQRGenerationCore } from "@/lib/hooks/use-ai-qr-generation-core";
import { useDialogActions } from "@/lib/hooks/use-dialog-actions";
import { usePlaygroundShortcuts } from "@/lib/hooks/use-playground-shortcuts";
import { useQREditorStore } from "@/store/editor-store";

interface ActionBarProps {
  /** On phones Share and Download move to the bottom bar (MobileActionBar). */
  layout?: "desktop" | "mobile";
}

/** The way back to the site: the mark in the bar's first cell, linking home. */
function BrandLink() {
  return (
    <Link className="qx-pg-brand" href="/">
      <QrdxLogo aria-hidden className="size-6" />
      <span className="qx-pg-brand-name">QRdx</span>
    </Link>
  );
}

/**
 * The editor's top bar, in place of the site header: the brand (the way
 * back to the site), the design actions, Download and the account. Needs
 * the editor's DialogActionsProvider, so it shares the save and share
 * dialogs with the phone's bottom bar.
 */
export function ActionBar({ layout = "desktop" }: ActionBarProps) {
  const { isCreatingTheme, handleSaveClick, handleShareClick } =
    useDialogActions();
  const { resetToCurrentPreset } = useQREditorStore();
  const downloadOpen = useDownloadDialogStore((state) => state.open);
  const setDownloadOpen = useDownloadDialogStore((state) => state.setOpen);
  const codeDialogOpen = useCodeDialogStore((state) => state.open);
  const setCodeDialogOpen = useCodeDialogStore((state) => state.setOpen);
  // Docked at the right (25rem): the actions stay in view beside it.
  const communityOpen = useCommunitySheetStore((state) => state.open);
  const download = useDownloadAction();
  // The Download step has its own blue Download: the bar's goes quiet there
  const onDownloadStep = stepOfPane(usePane().pane) === "download";

  usePlaygroundShortcuts({
    onSave: () => handleSaveClick(),
    onShare: () => handleShareClick(),
    // On the sample it asks for the content first, as the button does.
    onDownload: download.run,
    onCode: () => setCodeDialogOpen(true),
    onReset: () => resetToCurrentPreset(),
  });

  const buttons = (
    <ActionBarButtons
      isSaving={isCreatingTheme}
      layout={layout}
      onSaveClick={() => handleSaveClick()}
      onShareClick={handleShareClick}
    />
  );

  // One quiet row: the brand and the history at the start, the design's
  // actions, Get Pro and the account at the end, then Download, the one
  // blue button (styles/clean-playground.css).
  return (
    <div className="qx-pg-topwrap">
      {layout === "mobile" ? (
        <div className="qx-pg-top" data-layout="mobile">
          <HeaderMobileMenu />
          <BrandLink />
          <div className="qx-pg-top-end">
            {buttons}
            <UserProfileDropdown />
          </div>
        </div>
      ) : (
        <div
          className={cn("qx-pg-top", communityOpen && "md:pe-[25rem]")}
          data-layout="desktop"
        >
          <BrandLink />
          <div className="qx-pg-top-midwrap">
            <HorizontalScrollArea className="qx-pg-top-mid">
              {buttons}
            </HorizontalScrollArea>
          </div>
          <div className="qx-pg-top-end">
            <GetProCTA className="qx-pg-pro" />
            <UserProfileDropdown />
          </div>
          <DownloadButton
            className={cn("qx-pg-dl", onDownloadStep && "qx-pg-dl-quiet")}
            size="default"
          />
        </div>
      )}
      <KeepDesignsNudge />
      <DownloadDialog onOpenChange={setDownloadOpen} open={downloadOpen} />
      <QRCodeDialog onOpenChange={setCodeDialogOpen} open={codeDialogOpen} />
    </div>
  );
}

/** The phone's sticky bottom bar: Share, and Download as the main action. */
export function MobileActionBar() {
  const { handleShareClick } = useDialogActions();
  const { isGenerating } = useAIQRGenerationCore();

  return (
    <div className="qx-pg-bottom">
      <ShareButton
        disabled={isGenerating}
        labelled
        onClick={() => handleShareClick()}
        variant="outline"
      />
      <DownloadButton className="qx-pg-dl" tooltip={false} />
    </div>
  );
}
