"use client";
import { useTranslations } from "next-intl";

import { newItemId } from "@/components/landing/block-kit";
import {
  ChoiceField,
  ListEditor,
  TextField,
} from "@/components/landing/editor/fields";
import type { BlockEditorProps } from "../registry";
import {
  type DetailItem,
  type DetailsProps,
  MAX_DETAILS,
} from "./details-schema";

export function DetailsEditor({
  value,
  onChange,
}: BlockEditorProps<DetailsProps>) {
  const t = useTranslations("app.dashboard.pages.blockEditors.detailsEditor");
  const set = (patch: Partial<DetailsProps>) =>
    onChange({ ...value, ...patch });
  return (
    <div className="space-y-4">
      <TextField
        label={t("heading")}
        maxLength={120}
        onChange={(title) => set({ title })}
        placeholder={t("optional")}
        value={value.title}
      />
      <ListEditor<DetailItem>
        addLabel={t("addDetail")}
        create={() => ({ id: newItemId(), label: "", value: "" })}
        itemLabel={(item, index) =>
          item.label || t("detailN", { n: String(index + 1) })
        }
        items={value.items}
        max={MAX_DETAILS}
        onChange={(items) => set({ items })}
        renderItem={(item, update) => (
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField
              label={t("label")}
              maxLength={60}
              onChange={(label) => update({ label })}
              placeholder={t("bedrooms")}
              value={item.label}
            />
            <TextField
              hint={item.value ? undefined : t("emptyDetailsAreHidden")}
              label={t("value")}
              maxLength={200}
              onChange={(next) => update({ value: next })}
              placeholder="3"
              value={item.value}
            />
          </div>
        )}
      />
      <ChoiceField
        label={t("layout")}
        onChange={(layout) => set({ layout })}
        options={[
          { value: "rows", label: t("list") },
          { value: "tiles", label: t("tiles") },
        ]}
        value={value.layout}
      />
    </div>
  );
}
