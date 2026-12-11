"use client";

import { MAX_IMAGE_FILES } from "@repo/config";
import { useTranslations } from "next-intl";
import { AIChatFormBody } from "@/components/editor/ai/ai-chat-form-body";
import { AISendButton } from "@/components/editor/ai/ai-send-button";
import { AlertBanner } from "@/components/editor/ai/alert-banner";
import { EnhancePromptButton } from "@/components/editor/ai/enhance-prompt-button";
import { ImageUploader } from "@/components/editor/ai/image-uploader";
import { useComposerPlaceholders } from "@/components/editor/ai/use-composer-placeholders";
import ThemePresetSelect from "@/components/editor/qr-preset-select";
import { useAIChatForm } from "@/lib/hooks/use-ai-chat-form";
import { useAIEnhancePrompt } from "@/lib/hooks/use-ai-enhance-prompt";
import { useGuards } from "@/lib/hooks/use-gaurds";
import { useSubscription } from "@/lib/hooks/use-subscription";
import type { AIPromptData } from "@/types/ai";

export function AIChatForm({
  onThemeGeneration,
  isGeneratingTheme,
  onCancelThemeGeneration,
}: {
  onThemeGeneration: (promptData: AIPromptData) => void;
  isGeneratingTheme: boolean;
  onCancelThemeGeneration: () => void;
}) {
  const t = useTranslations("ai.chat.aiChatForm");
  const placeholders = useComposerPlaceholders();
  const {
    editorContentDraft,
    handleContentChange,
    promptData,
    isEmptyPrompt,
    clearLocalDraft,
    uploadedImages,
    fileInputRef,
    handleImagesUpload,
    handleImageRemove,
    isSomeImageUploading,
    isUserDragging,
    isInitializing,
  } = useAIChatForm();

  const { checkValidSession, checkValidSubscription } = useGuards();
  const { subscriptionStatus } = useSubscription();
  const isPro = subscriptionStatus?.isSubscribed ?? false;
  const hasFreeRequestsLeft = (subscriptionStatus?.requestsRemaining ?? 0) > 0;

  const {
    startEnhance,
    stopEnhance,
    enhancedPromptAsJsonContent,
    isEnhancingPrompt,
  } = useAIEnhancePrompt();

  const handleEnhancePrompt = () => {
    if (!checkValidSession("ai_chat") || !checkValidSubscription()) return;

    // Only send images that are not loading, and strip loading property
    const images = uploadedImages
      .filter((img) => !img.loading)
      .map(({ url }) => ({ url }));
    startEnhance({ ...promptData, images });
  };

  const handleGenerate = async () => {
    if (!checkValidSession("ai_chat") || !checkValidSubscription()) return; // Act as an early return

    // Only send images that are not loading, and strip loading property
    const images = uploadedImages
      .filter((img) => !img.loading)
      .map(({ url }) => ({ url }));

    // Proceed only if there is text, or at least one image
    if (isEmptyPrompt && images.length === 0) return;

    onThemeGeneration({
      ...promptData,
      content: promptData?.content ?? "",
      mentions: promptData?.mentions ?? [],
      images,
    });

    clearLocalDraft();
  };

  return (
    <div className="@container/form relative transition-all contain-layout">
      <AlertBanner />

      {/* A square hairline box that turns blue while it has focus or works
          (styles/clean-pages.css .qx-prompt). */}
      <div
        className="qx-prompt relative isolate z-10 flex size-full min-h-[100px] flex-1 flex-col gap-2 p-2"
        data-working={isGeneratingTheme ? "" : undefined}
      >
        <AIChatFormBody
          isUserDragging={isUserDragging}
          disabled={isEnhancingPrompt}
          canSubmit={
            !isGeneratingTheme &&
            !isEnhancingPrompt &&
            !isEmptyPrompt &&
            !isSomeImageUploading &&
            !isInitializing
          }
          uploadedImages={uploadedImages}
          handleImagesUpload={handleImagesUpload}
          handleImageRemove={handleImageRemove}
          handleContentChange={handleContentChange}
          handleGenerate={handleGenerate}
          initialEditorContent={editorContentDraft ?? undefined}
          textareaKey={editorContentDraft ? "with-draft" : "no-draft"}
          externalEditorContent={enhancedPromptAsJsonContent}
          isStreamingContent={isEnhancingPrompt}
          placeholders={placeholders}
          typePlaceholders
        />

        <div className="flex items-center justify-between gap-2">
          <div className="flex w-full max-w-64 items-center gap-2 overflow-hidden">
            <ThemePresetSelect
              disabled={
                isGeneratingTheme || isEnhancingPrompt || isInitializing
              }
              withCycleThemes={false}
              variant="outline"
              size="sm"
              className="shadow-none"
            />
          </div>

          <div className="flex items-center gap-2">
            {(isPro || hasFreeRequestsLeft) && promptData?.content ? (
              <EnhancePromptButton
                isEnhancing={isEnhancingPrompt}
                onStart={handleEnhancePrompt}
                onStop={stopEnhance}
                disabled={isGeneratingTheme || isInitializing}
              />
            ) : null}

            <ImageUploader
              fileInputRef={fileInputRef}
              onImagesUpload={handleImagesUpload}
              onClick={() => fileInputRef.current?.click()}
              disabled={
                isGeneratingTheme ||
                isEnhancingPrompt ||
                isInitializing ||
                uploadedImages.some((img) => img.loading) ||
                uploadedImages.length >= MAX_IMAGE_FILES
              }
            />

            <AISendButton
              disabled={
                isEmptyPrompt ||
                isSomeImageUploading ||
                isEnhancingPrompt ||
                isInitializing
              }
              generating={isGeneratingTheme}
              label={t("generate")}
              onClick={handleGenerate}
              onStop={onCancelThemeGeneration}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
