"use client";
import { useTranslations } from "next-intl";

import { ChoiceField, TextField } from "@/components/landing/editor/fields";
import type { BlockEditorProps } from "../registry";
import type { DividerProps } from "./divider";

export function DividerEditor({
  value,
  onChange,
}: BlockEditorProps<DividerProps>) {
  const t = useTranslations("app.dashboard.pages.blockEditors.dividerEditor");
  return (
    <div className="space-y-4">
      <ChoiceField
        label={t("line")}
        onChange={(style) => onChange({ ...value, style })}
        options={[
          { value: "solid", label: t("solid") },
          { value: "dashed", label: t("dashed") },
          { value: "dotted", label: t("dotted") },
          { value: "ornament", label: t("ornament") },
        ]}
        value={value.style}
      />
      <TextField
        label={t("label")}
        maxLength={40}
        onChange={(label) => onChange({ ...value, label })}
        placeholder={t("optionalEGFollowUs")}
        value={value.label}
      />
    </div>
  );
}
