"use client";
import { useTranslations } from "next-intl";

import {
  ChoiceField,
  TextField,
  UrlField,
} from "@/components/landing/editor/fields";
import type { BlockEditorProps } from "../registry";
import type { VideoEmbedProps } from "./video-embed";

export function VideoEmbedEditor({
  value,
  onChange,
}: BlockEditorProps<VideoEmbedProps>) {
  const t = useTranslations(
    "app.dashboard.pages.blockEditors.videoEmbedEditor",
  );
  const set = (patch: Partial<VideoEmbedProps>) =>
    onChange({ ...value, ...patch });
  return (
    <div className="space-y-4">
      <UrlField
        hint={t("pasteTheLinkFromYoutube")}
        label={t("videoLink")}
        onChange={(url) => set({ url })}
        placeholder="https://youtu.be/..."
        value={value.url}
      />
      <TextField
        label={t("title")}
        maxLength={120}
        onChange={(title) => set({ title })}
        placeholder={t("optional")}
        value={value.title}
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
    </div>
  );
}
