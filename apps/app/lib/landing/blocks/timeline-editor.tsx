"use client";
import { useTranslations } from "next-intl";

import { newItemId } from "@/components/landing/block-kit";
import { ListEditor, TextField } from "@/components/landing/editor/fields";
import type { BlockEditorProps } from "../registry";
import {
  MAX_TIMELINE_ITEMS,
  type TimelineItem,
  type TimelineProps,
} from "./timeline-schema";

export function TimelineEditor({
  value,
  onChange,
}: BlockEditorProps<TimelineProps>) {
  const t = useTranslations("app.dashboard.pages.blockEditors.timelineEditor");
  const set = (patch: Partial<TimelineProps>) =>
    onChange({ ...value, ...patch });
  return (
    <div className="space-y-4">
      <TextField
        label={t("heading")}
        maxLength={120}
        onChange={(title) => set({ title })}
        placeholder={t("optionalEGExperience")}
        value={value.title}
      />
      <ListEditor<TimelineItem>
        addLabel={t("addEntry")}
        create={() => ({
          id: newItemId(),
          when: "",
          title: "",
          place: "",
          note: "",
        })}
        itemLabel={(item, index) =>
          item.title || t("entryN", { n: String(index + 1) })
        }
        items={value.items}
        max={MAX_TIMELINE_ITEMS}
        onChange={(items) => set({ items })}
        renderItem={(item, update) => (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField
                label={t("when")}
                maxLength={40}
                onChange={(when) => update({ when })}
                placeholder={t("n2021NowOr400")}
                value={item.when}
              />
              <TextField
                label={t("title")}
                maxLength={120}
                onChange={(title) => update({ title })}
                placeholder={t("seniorDesignerOrCeremony")}
                value={item.title}
              />
            </div>
            <TextField
              label={t("where")}
              maxLength={120}
              onChange={(place) => update({ place })}
              placeholder={t("optionalACompanyASchool")}
              value={item.place}
            />
            <TextField
              label={t("note")}
              maxLength={500}
              multiline
              onChange={(note) => update({ note })}
              placeholder={t("optional")}
              rows={2}
              value={item.note}
            />
          </div>
        )}
      />
    </div>
  );
}
