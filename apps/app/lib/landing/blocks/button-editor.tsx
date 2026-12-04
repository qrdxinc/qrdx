"use client";
import { useTranslations } from "next-intl";

import {
  ChoiceField,
  TextField,
  UrlField,
} from "@/components/landing/editor/fields";
import type { BlockEditorProps } from "../registry";
import type { ButtonProps } from "./button";

const BUTTON_STYLES = ["filled", "outline", "soft"] as const;

/** The button styles in the person's language (the links editor shares them). */
export function useButtonStyleOptions() {
  const t = useTranslations("app.dashboard.pages.blockEditors.buttonEditor");
  return BUTTON_STYLES.map((value) => ({ value, label: t(`styles.${value}`) }));
}

export function ButtonEditor({
  value,
  onChange,
}: BlockEditorProps<ButtonProps>) {
  const t = useTranslations("app.dashboard.pages.blockEditors.buttonEditor");
  const styleOptions = useButtonStyleOptions();
  const set = (patch: Partial<ButtonProps>) => onChange({ ...value, ...patch });
  return (
    <div className="space-y-4">
      <TextField
        label={t("label")}
        maxLength={80}
        onChange={(label) => set({ label })}
        value={value.label}
      />
      <UrlField
        allowActions
        hint={t("aWebLinkAnEmail")}
        label={t("link")}
        onChange={(url) => set({ url })}
        value={value.url}
      />
      <ChoiceField
        label={t("style")}
        onChange={(style) => set({ style })}
        options={styleOptions}
        value={value.style}
      />
      <TextField
        label={t("noteUnderTheButton")}
        maxLength={160}
        onChange={(note) => set({ note })}
        placeholder={t("optionalEGOpensIn")}
        value={value.note}
      />
    </div>
  );
}
