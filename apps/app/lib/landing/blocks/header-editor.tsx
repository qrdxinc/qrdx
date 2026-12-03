"use client";
import { useTranslations } from "next-intl";

import {
  ChoiceField,
  ImageField,
  SelectField,
  TextField,
} from "@/components/landing/editor/fields";
import type { BlockEditorProps } from "../registry";
import type { HeaderProps } from "./header";

const LAYOUTS: HeaderProps["layout"][] = ["stack", "hero", "banner", "split"];

export function HeaderEditor({
  value,
  onChange,
}: BlockEditorProps<HeaderProps>) {
  const t = useTranslations("app.dashboard.pages.blockEditors.headerEditor");
  const set = (patch: Partial<HeaderProps>) => onChange({ ...value, ...patch });
  const needsCover =
    (value.layout === "hero" || value.layout === "banner") && !value.cover;
  return (
    <div className="space-y-4">
      <SelectField
        hint={needsCover ? t("addACoverImageTo") : undefined}
        label={t("layout")}
        onChange={(layout) => set({ layout })}
        options={LAYOUTS.map((layout) => ({
          value: layout,
          label: t(`layouts.${layout}`),
        }))}
        value={value.layout}
      />
      <TextField
        hint={t("optionalLikeEst2014Brooklyn")}
        label={t("smallLineAboveTheTitle")}
        maxLength={60}
        onChange={(eyebrow) => set({ eyebrow })}
        value={value.eyebrow}
      />
      <TextField
        label={t("nameOrTitle")}
        maxLength={80}
        onChange={(title) => set({ title })}
        value={value.title}
      />
      <ChoiceField
        label={t("titleSize")}
        onChange={(size) => set({ size })}
        options={[
          { value: "md", label: t("regular") },
          { value: "lg", label: t("large") },
          { value: "xl", label: t("extraLarge") },
        ]}
        value={value.size}
      />
      <TextField
        label={t("bio")}
        maxLength={300}
        multiline
        onChange={(subtitle) => set({ subtitle })}
        value={value.subtitle}
      />
      <ImageField
        label={t("photoOrLogo")}
        onChange={(avatar) => set({ avatar })}
        value={value.avatar}
      />
      {value.avatar && (
        <ChoiceField
          label={t("photoShape")}
          onChange={(avatarShape) => set({ avatarShape })}
          options={[
            { value: "circle", label: t("circle") },
            { value: "rounded", label: t("rounded") },
            { value: "square", label: t("square") },
          ]}
          value={value.avatarShape}
        />
      )}
      <ImageField
        hint={t(`coverHints.${value.layout}`)}
        label={t("coverImage")}
        onChange={(cover) => set({ cover })}
        value={value.cover}
      />
      <ChoiceField
        label={t("alignment")}
        onChange={(align) => set({ align })}
        options={[
          { value: "center", label: t("center") },
          { value: "left", label: t("left") },
        ]}
        value={value.align}
      />
    </div>
  );
}
