"use client";

import { useMemo } from "react";
import { useThemesData } from "@/lib/hooks/themes/use-themes-data";
import { useAIQRGenerationCore } from "@/lib/hooks/use-ai-qr-generation-core";
import { useMounted } from "@/lib/hooks/use-mounted";
import { useQREditorStore } from "@/store/editor-store";
import { useThemePresetStore } from "@/store/theme-preset-store";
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
 * (Save or Publish, Share) and More with everything else. Download, the
 * one thing everyone came for, comes last in the bar, in the primary
 * colour (components/editor/action-bar.tsx).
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

  // Each action is a cell of the top bar (styles/clean-playground.css);
  // Download, the one blue block, closes the bar (components/editor/action-bar.tsx).
  return (
    <div className="qx-pg-top-acts">
      <div className="qx-pg-top-hist">
        <UndoRedoButtons disabled={undoRedoDisabled} />
        <ResetButton disabled={resetDisabled} onClick={handleReset} />
      </div>

      <div className="qx-pg-top-main">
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
      </div>
    </div>
  );
}
