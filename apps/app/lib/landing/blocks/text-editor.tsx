"use client";
import { useTranslations } from "next-intl";

import {
  ChoiceField,
  SwitchField,
  TextField,
} from "@/components/landing/editor/fields";
import type { BlockEditorProps } from "../registry";
import type { TextProps } from "./text";

export function TextEditor({ value, onChange }: BlockEditorProps<TextProps>) {
  const t = useTranslations("app.dashboard.pages.blockEditors.textEditor");
  const set = (patch: Partial<TextProps>) => onChange({ ...value, ...patch });
  return (
    <div className="space-y-4">
      <TextField
        label={t("heading")}
        maxLength={120}
        onChange={(heading) => set({ heading })}
        value={value.heading}
      />
      <TextField
        hint={t("lineBreaksAreKept")}
        label={t("text")}
        maxLength={5000}
        multiline
        onChange={(body) => set({ body })}
        rows={5}
        value={value.body}
      />
      <div className="grid grid-cols-2 gap-3">
        <ChoiceField
          label={t("alignment")}
          onChange={(align) => set({ align })}
          options={[
            { value: "left", label: t("left") },
            { value: "center", label: t("center") },
          ]}
          value={value.align}
        />
        <ChoiceField
          label={t("size")}
          onChange={(size) => set({ size })}
          options={[
            { value: "sm", label: "S" },
            { value: "md", label: "M" },
            { value: "lg", label: "L" },
          ]}
          value={value.size}
        />
      </div>
      <SwitchField
        checked={value.card}
        label={t("showOnACard")}
        onChange={(card) => set({ card })}
      />
    </div>
  );
}
