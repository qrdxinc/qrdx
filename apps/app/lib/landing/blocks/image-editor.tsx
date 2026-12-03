"use client";
import { useTranslations } from "next-intl";

import {
  ChoiceField,
  ImageField,
  SwitchField,
  TextField,
  UrlField,
} from "@/components/landing/editor/fields";
import type { BlockEditorProps } from "../registry";
import type { ImageBlockProps } from "./image";

export function ImageEditor({
  value,
  onChange,
}: BlockEditorProps<ImageBlockProps>) {
  const t = useTranslations("app.dashboard.pages.blockEditors.imageEditor");
  const set = (patch: Partial<ImageBlockProps>) =>
    onChange({ ...value, ...patch });
  return (
    <div className="space-y-4">
      <ImageField
        label={t("image")}
        onChange={(image) => set({ image })}
        value={value.image}
      />
      <TextField
        label={t("caption")}
        maxLength={200}
        onChange={(caption) => set({ caption })}
        placeholder={t("optional")}
        value={value.caption}
      />
      <UrlField
        allowActions
        hint={t("optionalOpenAPageWhen")}
        label={t("link")}
        onChange={(link) => set({ link })}
        value={value.link}
      />
      <ChoiceField
        label={t("shape")}
        onChange={(aspect) => set({ aspect })}
        options={[
          { value: "auto", label: t("original") },
          { value: "square", label: "1:1" },
          { value: "landscape", label: "16:9" },
          { value: "portrait", label: "4:5" },
        ]}
        value={value.aspect}
      />
      <SwitchField
        checked={value.rounded}
        label={t("roundedCorners")}
        onChange={(rounded) => set({ rounded })}
      />
    </div>
  );
}
