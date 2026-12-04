"use client";
import { useTranslations } from "next-intl";

import { newItemId } from "@/components/landing/block-kit";
import { TextField } from "@/components/landing/editor/fields";
import { SourceListEditor } from "@/lib/files/components/source-list-editor";
import { FILE_KINDS } from "@/lib/files/types";
import type { BlockEditorProps } from "../registry";
import {
  type DownloadItem,
  type FileDownloadBlockProps,
  MAX_DOWNLOADS,
} from "./file-download";

export function FileDownloadEditor({
  value,
  onChange,
  context,
}: BlockEditorProps<FileDownloadBlockProps>) {
  const t = useTranslations(
    "app.dashboard.pages.blockEditors.fileDownloadEditor",
  );
  const set = (patch: Partial<FileDownloadBlockProps>) =>
    onChange({ ...value, ...patch });
  return (
    <div className="space-y-4">
      <TextField
        label={t("title")}
        maxLength={120}
        onChange={(title) => set({ title })}
        placeholder={t("optionalEGDownloads")}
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
      <div className="space-y-1.5">
        <p className="font-medium text-xs">{t("files")}</p>
        <SourceListEditor<DownloadItem>
          createItem={(source, file) => ({
            id: newItemId(),
            source,
            label: "",
            ...(file && { kind: file.kind }),
          })}
          itemTitle={(item) => item.label}
          items={value.files}
          kinds={FILE_KINDS}
          linkPlaceholder="https://example.com/brochure.pdf"
          max={MAX_DOWNLOADS}
          onChange={(files) => set({ files })}
          renderItem={(item, update) => (
            <TextField
              label={t("label")}
              maxLength={120}
              onChange={(label) => update({ label })}
              placeholder={t("defaultsToTheFileName")}
              value={item.label}
            />
          )}
          storageEnabled={context.storageEnabled}
        />
      </div>
    </div>
  );
}
