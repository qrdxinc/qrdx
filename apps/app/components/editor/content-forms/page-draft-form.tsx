"use client";

import { Input } from "@repo/design-system/components/ui/input";
import { Label } from "@repo/design-system/components/ui/label";
import { Textarea } from "@repo/design-system/components/ui/textarea";
import { useTranslations } from "next-intl";
import {
  type PlaygroundPageDraft,
  pageDraftPreview,
} from "@/lib/playground-dynamic";
import { useQREditorStore } from "@/store/editor-store";

type PageDraftFieldKey =
  | "firstName"
  | "lastName"
  | "organization"
  | "phone"
  | "email"
  | "url"
  | "title"
  | "items"
  | "start"
  | "location"
  | "description"
  | "appStoreUrl"
  | "playStoreUrl"
  | "ssid"
  | "password"
  | "headline"
  | "code"
  | "label";

const FIELDS: Record<
  PlaygroundPageDraft["type"],
  { key: PageDraftFieldKey; multiline?: boolean }[]
> = {
  vcard: [
    { key: "firstName" },
    { key: "lastName" },
    { key: "organization" },
    { key: "phone" },
    { key: "email" },
    { key: "url" },
  ],
  menu: [{ key: "title" }, { key: "items", multiline: true }],
  pdf: [{ key: "title" }, { key: "url" }],
  event: [
    { key: "title" },
    { key: "start" },
    { key: "location" },
    { key: "description", multiline: true },
  ],
  apps: [{ key: "title" }, { key: "appStoreUrl" }, { key: "playStoreUrl" }],
  feedback: [{ key: "title" }, { key: "description", multiline: true }],
  form: [{ key: "title" }, { key: "description", multiline: true }],
  wifi: [{ key: "ssid" }, { key: "password" }],
  coupon: [
    { key: "headline" },
    { key: "code" },
    { key: "description", multiline: true },
  ],
  links: [{ key: "title" }, { key: "label" }, { key: "url" }],
  social: [{ key: "title" }, { key: "url" }],
};

/** Compact fields for a hosted page drafted in the Playground. */
export function PageDraftForm() {
  const t = useTranslations("editor.pageDraftForm");
  const draft = useQREditorStore((state) => state.pageDraft);
  const setPageDraft = useQREditorStore((state) => state.setPageDraft);
  const setValue = useQREditorStore((state) => state.setValue);
  if (!draft) return null;

  const setField = (key: string, value: string) => {
    const fields = { ...draft.fields, [key]: value };
    setPageDraft({ type: draft.type, fields });
    setValue(pageDraftPreview({ type: draft.type, fields }));
  };

  return (
    <div className="space-y-4">
      <p className="text-muted-foreground text-xs text-pretty">
        {t("hostedPageHint")}
      </p>
      {FIELDS[draft.type].map((field) => (
        <div className="space-y-2" key={field.key}>
          <Label htmlFor={`page-draft-${field.key}`}>{t(field.key)}</Label>
          {field.multiline ? (
            <Textarea
              id={`page-draft-${field.key}`}
              onChange={(event) => setField(field.key, event.target.value)}
              rows={4}
              value={draft.fields[field.key] ?? ""}
            />
          ) : (
            <Input
              id={`page-draft-${field.key}`}
              onChange={(event) => setField(field.key, event.target.value)}
              value={draft.fields[field.key] ?? ""}
            />
          )}
        </div>
      ))}
    </div>
  );
}
