"use client";
import { useTranslations } from "next-intl";

import { SwitchField, TextField } from "@/components/landing/editor/fields";
import { FileSourceField } from "@/lib/files/components/file-source-field";
import { canFramePdf } from "@/lib/files/pdf-frame";
import type { BlockEditorProps } from "../registry";
import type { PdfBlockProps } from "./pdf";

export function PdfEditor({
  value,
  onChange,
  context,
}: BlockEditorProps<PdfBlockProps>) {
  const t = useTranslations("app.dashboard.pages.blockEditors.pdfEditor");
  const set = (patch: Partial<PdfBlockProps>) =>
    onChange({ ...value, ...patch });
  return (
    <div className="space-y-4">
      <FileSourceField
        kind="pdf"
        label="PDF"
        linkPlaceholder="https://example.com/menu.pdf"
        onChange={(source) => set({ source })}
        storageEnabled={context.storageEnabled}
        value={value.source}
      />
      <TextField
        label={t("title")}
        maxLength={120}
        onChange={(title) => set({ title })}
        placeholder={t("optionalEGOurMenu")}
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
      <TextField
        label={t("buttonText")}
        maxLength={40}
        onChange={(openLabel) => set({ openLabel })}
        placeholder={t("openPdf")}
        value={value.openLabel}
      />
      <SwitchField
        checked={value.inline}
        hint={
          value.source?.type === "url" && !canFramePdf(value.source)
            ? t("onlyPdfsUploadedToQrdx")
            : t("shownOnTabletsAndComputers")
        }
        label={t("showThePdfOnThe")}
        onChange={(inline) => set({ inline })}
      />
      <SwitchField
        checked={value.allowDownload}
        label={t("downloadButton")}
        onChange={(allowDownload) => set({ allowDownload })}
      />
    </div>
  );
}
