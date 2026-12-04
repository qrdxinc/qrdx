"use client";
import { useTranslations } from "next-intl";

import { SliderField } from "@/components/landing/editor/fields";
import type { BlockEditorProps } from "../registry";
import type { SpacerProps } from "./spacer";

export function SpacerEditor({
  value,
  onChange,
}: BlockEditorProps<SpacerProps>) {
  const t = useTranslations("app.dashboard.pages.blockEditors.spacerEditor");
  return (
    <SliderField
      label={t("height")}
      max={160}
      min={4}
      onChange={(size) => onChange({ ...value, size })}
      step={4}
      unit="px"
      value={value.size}
    />
  );
}
