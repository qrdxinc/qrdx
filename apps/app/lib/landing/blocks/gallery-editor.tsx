"use client";
import { useTranslations } from "next-intl";

import { newItemId } from "@/components/landing/block-kit";
import { ChoiceField, TextField } from "@/components/landing/editor/fields";
import { SourceListEditor } from "@/lib/files/components/source-list-editor";
import type { BlockEditorProps } from "../registry";
import {
  type GalleryBlockProps,
  type GalleryImage,
  MAX_GALLERY_IMAGES,
} from "./gallery";

export function GalleryEditor({
  value,
  onChange,
  context,
}: BlockEditorProps<GalleryBlockProps>) {
  const t = useTranslations("app.dashboard.pages.blockEditors.galleryEditor");
  const set = (patch: Partial<GalleryBlockProps>) =>
    onChange({ ...value, ...patch });
  return (
    <div className="space-y-4">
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
      <div className="space-y-1.5">
        <p className="font-medium text-xs">{t("photos")}</p>
        <SourceListEditor<GalleryImage>
          createItem={(source) => ({
            id: newItemId(),
            source,
            alt: "",
            caption: "",
          })}
          itemTitle={(image) => image.alt}
          items={value.images}
          kinds={["image"]}
          linkPlaceholder="https://example.com/photo.jpg"
          max={MAX_GALLERY_IMAGES}
          onChange={(images) => set({ images })}
          renderItem={(image, update) => (
            <div className="grid gap-3">
              <TextField
                hint={t("describeThePhotoForPeople")}
                label={t("altText")}
                maxLength={200}
                onChange={(alt) => update({ alt })}
                value={image.alt}
              />
              <TextField
                label={t("caption")}
                maxLength={200}
                onChange={(caption) => update({ caption })}
                placeholder={t("optionalShownFullScreen")}
                value={image.caption}
              />
            </div>
          )}
          storageEnabled={context.storageEnabled}
        />
      </div>
      <ChoiceField
        label={t("columns")}
        onChange={(columns) => set({ columns })}
        options={[
          { value: "1", label: "1" },
          { value: "2", label: "2" },
          { value: "3", label: "3" },
        ]}
        value={value.columns}
      />
      <ChoiceField
        label={t("shape")}
        onChange={(shape) => set({ shape })}
        options={[
          { value: "square", label: t("squareTiles") },
          { value: "original", label: t("original") },
        ]}
        value={value.shape}
      />
    </div>
  );
}
