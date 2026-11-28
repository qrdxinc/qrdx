"use client";

import { useMemo } from "react";
import { useThemesData } from "@/lib/hooks/themes/use-themes-data";
import { useAIQRGenerationCore } from "@/lib/hooks/use-ai-qr-generation-core";
import { useMounted } from "@/lib/hooks/use-mounted";
import { useQREditorStore } from "@/store/editor-store";
import { useThemePresetStore } from "@/store/theme-preset-store";
import { DownloadButton } from "./download-button";
import { EditButton } from "./edit-button";
import { MoreMenu } from "./more-menu";
import { PublishButton } from "./publish-button";
import { ResetButton } from "./reset-button";
import { SaveButton } from "./save-button";
import { ShareButton } from "./share-button";
import { UndoRedoButtons } from "./undo-redo-buttons";

interface ActionBarButtonsProps {
  onSaveClick: () => void;
  onShareClick: (id?: string) => void;
  isSaving: boolean;
  /**
   * "mobile": Undo, Redo and More only; Share and Download live in the
   * bottom bar, and Save, Reset and the rest open from More (a drawer).
   */
  layout?: "desktop" | "mobile";
}

/**
 * The design actions: history on the left, then the labelled actions
 * (Save or Publish, Share), More with everything else, and Download, the
 * one thing everyone came for, last and in the primary colour.
 */
export function ActionBarButtons({
  onSaveClick,
  onShareClick,
  isSaving,
  layout = "desktop",
}: ActionBarButtonsProps) {
  const { themeState, resetToCurrentPreset, hasUnsavedChanges } =
    useQREditorStore();
  const { isGenerating } = useAIQRGenerationCore();
  const { getPreset } = useThemePresetStore();
  const { data: themes } = useThemesData();
  const currentPreset = themeState?.preset
    ? getPreset(themeState?.preset)
    : undefined;
  const isSavedPreset = !!currentPreset && currentPreset.source === "SAVED";
  const desktop = layout === "desktop";

  const isMounted = useMounted();

  const handleReset = () => {
    resetToCurrentPreset();
  };

  const savedTheme = useMemo(() => {
    if (!isSavedPreset || !themes || !themeState.preset) return undefined;
    return themes.find((t) => t.id === themeState.preset);
  }, [isSavedPreset, themes, themeState.preset]);
  const isPublished = savedTheme?.isPublished ?? false;

  // During SSR and initial render, use safe default values to avoid hydration mismatch
  const resetDisabled = !isMounted || !hasUnsavedChanges() || isGenerating;
  const editDisabled = !isMounted || isGenerating;
  const shareDisabled = !isMounted || isGenerating;
  const saveDisabled = !isMounted || isGenerating;
  const undoRedoDisabled = !isMounted || isGenerating;

  if (!desktop) {
    return (
      <div className="flex items-center gap-0.5">
        <UndoRedoButtons disabled={undoRedoDisabled} />
        <MoreMenu
          isSaving={isSaving}
          layout="mobile"
          onReset={handleReset}
          onSave={onSaveClick}
          resetDisabled={resetDisabled}
          saveDisabled={saveDisabled}
        />
      </div>
    );
  }

  return (
    <div className="flex w-full items-center justify-between gap-2">
      <div className="flex items-center gap-0.5">
        <UndoRedoButtons disabled={undoRedoDisabled} />
        <ResetButton disabled={resetDisabled} onClick={handleReset} />
      </div>

      <div className="flex items-center gap-1">
        {isSavedPreset && (
          <EditButton
            disabled={editDisabled}
            themeId={themeState.preset as string}
          />
        )}
        {isSavedPreset && !hasUnsavedChanges() ? (
          <PublishButton
            disabled={isGenerating}
            isPublished={isPublished}
            themeId={themeState.preset as string}
            themeName={savedTheme?.name}
            themeStyle={savedTheme?.style}
          />
        ) : (
          <SaveButton
            disabled={saveDisabled}
            isSaving={isSaving}
            labelled
            onClick={onSaveClick}
          />
        )}
        <ShareButton
          disabled={shareDisabled}
          labelled
          onClick={() => onShareClick()}
        />
        <MoreMenu />
        <DownloadButton className="ml-1" size="default" />
      </div>
    </div>
  );
}
