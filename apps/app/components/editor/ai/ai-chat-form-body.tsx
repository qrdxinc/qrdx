/** biome-ignore-all lint/a11y/noLabelWithoutControl: false positive */
/** biome-ignore-all lint/suspicious/noArrayIndexKey: false positive */
"use client";

import { AI_PROMPT_CHARACTER_LIMIT } from "@repo/config";
import { cn } from "@repo/design-system/lib/utils";
import type { JSONContent } from "@tiptap/react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { SkeletonBox } from "@/components/clean/skeleton";
import { HorizontalScrollArea } from "@/components/horizontal-scroll-area";
import { DragAndDropImageUploader } from "./drag-and-drop-image-uploader";
import { UploadedImagePreview } from "./uploaded-image-preview";

const CustomTextarea = dynamic(
  () => import("@/components/editor/custom-textarea"),
  {
    ssr: false,
    // The empty field's room, its placeholder line as a bar
    loading: () => (
      <div className="min-h-[50px] w-full p-1">
        <SkeletonBox
          height={14}
          radius={0}
          style={{ marginBlock: 3 }}
          width="70%"
        />
      </div>
    ),
  },
);

interface AIChatFormBodyProps {
  isUserDragging: boolean;
  disabled: boolean;
  canSubmit: boolean;
  uploadedImages: { url: string; loading: boolean }[];
  handleImagesUpload: (files: File[]) => void;
  handleImageRemove: (index: number) => void;
  handleContentChange: (jsonContent: JSONContent) => void;
  handleGenerate: () => void;
  initialEditorContent: JSONContent | undefined;
  externalEditorContent?: JSONContent;
  textareaKey?: string | number;
  isStreamingContent?: boolean;
  /** Rotating placeholder ideas while the prompt is empty */
  placeholders?: string[];
  /** Type the placeholders in (the public /ai page). */
  typePlaceholders?: boolean;
}

export function AIChatFormBody({
  isUserDragging,
  disabled,
  canSubmit,
  uploadedImages,
  handleImagesUpload,
  handleImageRemove,
  handleContentChange,
  handleGenerate,
  initialEditorContent,
  externalEditorContent,
  textareaKey,
  isStreamingContent = false,
  placeholders,
  typePlaceholders,
}: AIChatFormBodyProps) {
  const t = useTranslations("editor.ai.aiChatFormBody");
  return (
    <>
      {isUserDragging && (
        <div className={cn("flex h-16 items-center rounded-lg")}>
          <DragAndDropImageUploader
            onDrop={handleImagesUpload}
            disabled={disabled || uploadedImages.some((img) => img.loading)}
          />
        </div>
      )}
      {uploadedImages.length > 0 && !isUserDragging && (
        <div
          className={cn(
            "relative flex h-16 items-center rounded-lg",
            disabled && "pointer-events-none opacity-75",
          )}
        >
          <HorizontalScrollArea className="w-full">
            {uploadedImages.map((img, idx) => (
              <UploadedImagePreview
                key={idx}
                src={img.url}
                isImageLoading={img.loading}
                handleImageRemove={() => handleImageRemove(idx)}
              />
            ))}
          </HorizontalScrollArea>
        </div>
      )}
      <div>
        <label className="sr-only">{t("chatInput")}</label>
        <div
          className="relative isolate min-h-[50px] overflow-hidden"
          aria-disabled={disabled}
        >
          <CustomTextarea
            key={textareaKey}
            onContentChange={handleContentChange}
            onSubmit={handleGenerate}
            disabled={disabled}
            canSubmit={canSubmit}
            characterLimit={AI_PROMPT_CHARACTER_LIMIT}
            onImagesPaste={handleImagesUpload}
            initialEditorContent={initialEditorContent}
            externalEditorContent={externalEditorContent}
            isStreamingContent={isStreamingContent}
            placeholders={placeholders}
            typePlaceholders={typePlaceholders}
          />
        </div>
      </div>
    </>
  );
}
