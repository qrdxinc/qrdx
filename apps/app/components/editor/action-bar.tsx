"use client";

import { QrdxLogo } from "@repo/design-system/components/brand/qrdx-logo";
import { cn } from "@repo/design-system/lib/utils";
import { ActionBarButtons } from "@/components/editor/action-bar/action-bar-buttons";
import { useCodeDialogStore } from "@/components/editor/action-bar/code-dialog-store";
import { DownloadButton } from "@/components/editor/action-bar/download-button";
import { DownloadDialog } from "@/components/editor/action-bar/download-dialog";
import { useDownloadDialogStore } from "@/components/editor/action-bar/download-dialog-store";
import { KeepDesignsNudge } from "@/components/editor/action-bar/keep-designs-nudge";
import { QRCodeDialog } from "@/components/editor/action-bar/qr-code-dialog";
import { ShareButton } from "@/components/editor/action-bar/share-button";
import { useCommunitySheetStore } from "@/components/editor/community-sheet-store";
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

/** The way back to the site: the mark and the name, linking home. */
function BrandLink() {
  return (
    <Link
      className="focus-visible:ring-ring/50 flex shrink-0 items-center gap-2 rounded-full outline-none focus-visible:ring-[3px]"
      href="/"
    >
      <QrdxLogo className="fill-secondary-foreground size-6" />
      <span className="text-secondary-foreground text-base font-semibold">
        QRdx
      </span>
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

  usePlaygroundShortcuts({
    onSave: () => handleSaveClick(),
    onShare: () => handleShareClick(),
    // Nothing to download while the preview is a sample.
    onDownload: () => {
      if (useQREditorStore.getState().value.trim()) setDownloadOpen(true);
    },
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

  return (
    <div className="border-b">
      {layout === "mobile" ? (
        <div className="flex h-14 items-center gap-2 px-3">
          <HeaderMobileMenu />
          <BrandLink />
          <div className="ml-auto flex items-center gap-1">
            {buttons}
            <UserProfileDropdown />
          </div>
        </div>
      ) : (
        <div
          className={cn(
            "flex h-14 items-center gap-3 pr-4 pl-5",
            communityOpen && "md:pr-[26rem]",
          )}
        >
          <BrandLink />
          <div className="min-w-0 flex-1">
            <HorizontalScrollArea className="flex h-14 w-full items-center justify-end gap-2 px-2">
              {buttons}
            </HorizontalScrollArea>
          </div>
          <span aria-hidden className="bg-border h-7 w-px shrink-0" />
          <div className="flex shrink-0 items-center gap-3">
            <GetProCTA className="h-8" />
            <UserProfileDropdown />
          </div>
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
    <div className="bg-background flex shrink-0 items-center gap-2 border-t px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]">
      <ShareButton
        className="h-10 px-4"
        disabled={isGenerating}
        labelled
        onClick={() => handleShareClick()}
        variant="outline"
      />
      <DownloadButton className="h-10 flex-1" tooltip={false} />
    </div>
  );
}
