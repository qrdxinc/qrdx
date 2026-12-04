"use client";
import { useTranslations } from "next-intl";

import { newItemId } from "@/components/landing/block-kit";
import {
  ChoiceField,
  ImageField,
  ListEditor,
  SwitchField,
  TextField,
  UrlField,
} from "@/components/landing/editor/fields";
import type { BlockEditorProps } from "../registry";
import { useButtonStyleOptions } from "./button-editor";
import type { LinkItem, LinksProps } from "./links";

// Mirrors MAX_LINKS in ./links (kept out of this client module's imports).
const MAX_LINKS = 50;

export function LinksEditor({ value, onChange }: BlockEditorProps<LinksProps>) {
  const t = useTranslations("app.dashboard.pages.blockEditors.linksEditor");
  const buttonStyles = useButtonStyleOptions();
  const set = (patch: Partial<LinksProps>) => onChange({ ...value, ...patch });
  return (
    <div className="space-y-4">
      <TextField
        label={t("sectionTitle")}
        maxLength={80}
        onChange={(title) => set({ title })}
        placeholder={t("optional")}
        value={value.title}
      />
      <ListEditor<LinkItem>
        addLabel={t("addLink")}
        create={() => ({
          id: newItemId(),
          label: "",
          url: "",
          description: "",
          featured: false,
        })}
        itemLabel={(item, index) =>
          item.label || t("linkN", { n: String(index + 1) })
        }
        items={value.items}
        max={MAX_LINKS}
        onChange={(items) => set({ items })}
        renderItem={(item, update) => (
          <>
            <TextField
              label={t("label")}
              maxLength={80}
              onChange={(label) => update({ label })}
              value={item.label}
            />
            <UrlField
              allowActions
              label={t("link")}
              onChange={(url) => update({ url })}
              value={item.url}
            />
            <TextField
              label={t("description")}
              maxLength={140}
              onChange={(description) => update({ description })}
              placeholder={t("optional")}
              value={item.description}
            />
            <ImageField
              hint={
                value.layout === "grid"
                  ? t("theTilesPicturePortrait4")
                  : t("optionalSquareImageShownAt")
              }
              label={t("thumbnail")}
              onChange={(thumbnail) => update({ thumbnail })}
              value={item.thumbnail}
            />
            <SwitchField
              checked={item.featured}
              label={t("highlightThisLink")}
              onChange={(featured) => update({ featured })}
            />
          </>
        )}
      />
      <ChoiceField
        label={t("layout")}
        onChange={(layout) => set({ layout })}
        options={[
          { value: "list", label: t("list") },
          { value: "grid", label: t("gridOfTiles") },
        ]}
        value={value.layout}
      />
      <ChoiceField
        label={value.layout === "grid" ? t("tileStyle") : t("buttonStyle")}
        onChange={(style) => set({ style })}
        options={[
          ...buttonStyles,
          {
            value: "rows",
            label: value.layout === "grid" ? t("plain") : t("rows"),
            title:
              value.layout === "grid"
                ? t("imageAndLabelNoCard")
                : t("thinLinesBetweenLinksNo"),
          },
        ]}
        value={value.style}
      />
      <SwitchField
        checked={value.icons}
        hint={t("instagramYoutubeWhatsappAndOther")}
        label={t("showSiteIcons")}
        onChange={(icons) => set({ icons })}
      />
    </div>
  );
}
