"use client";
import { useTranslations } from "next-intl";

import {
  ChoiceField,
  SwitchField,
  TextField,
} from "@/components/landing/editor/fields";
import { parseVideoUrl } from "@/components/landing/video";
import { FileSourceField } from "@/lib/files/components/file-source-field";
import type { BlockEditorProps } from "../registry";
import type { VideoFileBlockProps } from "./video-file";

export function VideoFileEditor({
  value,
  onChange,
  context,
}: BlockEditorProps<VideoFileBlockProps>) {
  const t = useTranslations("app.dashboard.pages.blockEditors.videoFileEditor");
  const rejectStreamingLinks = (url: string) =>
    parseVideoUrl(url) ? t("notAVideoFile") : null;
  const set = (patch: Partial<VideoFileBlockProps>) =>
    onChange({ ...value, ...patch });
  return (
    <div className="space-y-4">
      <FileSourceField
        kind="video"
        label={t("video")}
        linkHint={t("uploadsPlayEverywhereAsMp4")}
        linkPlaceholder="https://example.com/clip.mp4"
        onChange={(source) => set({ source })}
        storageEnabled={context.storageEnabled}
        validateLink={rejectStreamingLinks}
        value={value.source}
      />
      <FileSourceField
        kind="image"
        label={t("posterImage")}
        linkPlaceholder="https://example.com/poster.jpg"
        onChange={(poster) => set({ poster })}
        storageEnabled={context.storageEnabled}
        value={value.poster}
      />
      <TextField
        label={t("title")}
        maxLength={120}
        onChange={(title) => set({ title })}
        placeholder={t("optional")}
        value={value.title}
      />
      <TextField
        label={t("description")}
        maxLength={500}
        multiline
        onChange={(description) => set({ description })}
        placeholder={t("optional")}
        rows={2}
        value={value.description}
      />
      <ChoiceField
        label={t("shape")}
        onChange={(aspect) => set({ aspect })}
        options={[
          { value: "landscape", label: "16:9" },
          { value: "portrait", label: "9:16" },
          { value: "square", label: "1:1" },
        ]}
        value={value.aspect}
      />
      <SwitchField
        checked={value.autoplay}
        hint={t("playsMutedOnALoop")}
        label={t("autoplay")}
        onChange={(autoplay) => set({ autoplay })}
      />
    </div>
  );
}
