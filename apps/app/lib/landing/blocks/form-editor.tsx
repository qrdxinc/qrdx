"use client";

import { Textarea } from "@repo/design-system/components/ui/textarea";
import { useTranslations } from "next-intl";
import { useEffect, useId, useState } from "react";
import {
  FieldRow,
  ListEditor,
  SelectField,
  SliderField,
  SwitchField,
  TextField,
} from "@/components/landing/editor/fields";
import type { BlockEditorProps } from "../registry";
import type { FormProps } from "./form";
import {
  FORM_FIELD_TYPES,
  type FormField,
  type FormFieldType,
  MAX_CHOICE_OPTIONS,
  MAX_FORM_FIELDS,
  newFieldId,
} from "./form-fields";

/** A field of `type`, keeping the question, help text and required flag. */
/** A new field type's starting words, in the person's language. */
interface FieldDefaults {
  lowLabel: string;
  highLabel: string;
  options: [string, string];
}

function withType(
  field: FormField,
  type: FormFieldType,
  defaults: FieldDefaults,
): FormField {
  const base = {
    id: field.id,
    label: field.label,
    help: field.help,
    required: field.required,
  };
  switch (type) {
    case "text":
      return { ...base, type, multiline: false, maxLength: 500 };
    case "email":
    case "phone":
      return { ...base, type };
    case "stars":
      return { ...base, type, max: 5 };
    case "nps":
      return {
        ...base,
        type,
        lowLabel: defaults.lowLabel,
        highLabel: defaults.highLabel,
      };
    case "choice":
      return {
        ...base,
        type,
        multiple: false,
        options:
          field.type === "choice" ? field.options : [...defaults.options],
      };
    case "consent":
      return { ...base, type };
  }
}

const newField = (): FormField => ({
  id: newFieldId(),
  type: "text",
  label: "",
  required: false,
  multiline: false,
  maxLength: 500,
});

const toOptions = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, MAX_CHOICE_OPTIONS);

/** One option per line; keeps the raw text (blank lines) while typing. */
function OptionsField({
  options,
  onChange,
}: {
  options: string[];
  onChange: (options: string[]) => void;
}) {
  const t = useTranslations("app.dashboard.pages.blockEditors.formEditor");
  const id = useId();
  const [text, setText] = useState(options.join("\n"));
  useEffect(() => {
    setText((current) =>
      toOptions(current).join("\n") === options.join("\n")
        ? current
        : options.join("\n"),
    );
  }, [options]);
  const duplicates = new Set(options).size !== options.length;
  return (
    <FieldRow
      hint={
        duplicates
          ? t("twoOptionsAreTheSame")
          : t("oneOptionPerLineUp", { max: String(MAX_CHOICE_OPTIONS) })
      }
      htmlFor={id}
      label={t("options")}
    >
      <Textarea
        className="min-h-0 resize-y"
        id={id}
        onChange={(event) => {
          setText(event.target.value);
          onChange(toOptions(event.target.value));
        }}
        rows={Math.min(8, Math.max(3, options.length + 1))}
        value={text}
      />
    </FieldRow>
  );
}

function FieldSettings({
  field,
  update,
}: {
  field: FormField;
  update: (next: FormField) => void;
}) {
  const t = useTranslations("app.dashboard.pages.blockEditors.formEditor");
  const patch = (changes: Partial<FormField>) =>
    update({ ...field, ...changes } as FormField);
  return (
    <div className="space-y-3">
      <SelectField<FormFieldType>
        label={t("type")}
        onChange={(type) =>
          update(
            withType(field, type, {
              lowLabel: t("npsLowDefault"),
              highLabel: t("npsHighDefault"),
              options: [t("optionN", { n: "1" }), t("optionN", { n: "2" })],
            }),
          )
        }
        options={FORM_FIELD_TYPES.map((type) => ({
          value: type,
          label: t(`fieldTypes.${type}`),
        }))}
        value={field.type}
      />
      <TextField
        label={field.type === "consent" ? t("checkboxText") : t("question")}
        maxLength={200}
        onChange={(label) => patch({ label })}
        placeholder={
          field.type === "consent"
            ? t("iAgreeToBeContacted")
            : t("whatDidYouThink")
        }
        value={field.label}
      />
      <TextField
        label={t("helpText")}
        maxLength={300}
        onChange={(help) => patch({ help: help || undefined })}
        value={field.help}
      />
      {field.type === "text" && (
        <>
          <SwitchField
            checked={field.multiline}
            label={t("longAnswer")}
            onChange={(multiline) => patch({ multiline })}
          />
          <SliderField
            label={t("maxLength")}
            max={5000}
            min={50}
            onChange={(maxLength) => patch({ maxLength })}
            step={50}
            unit=" chars"
            value={field.maxLength}
          />
        </>
      )}
      {(field.type === "text" ||
        field.type === "email" ||
        field.type === "phone") && (
        <TextField
          label={t("placeholder")}
          maxLength={120}
          onChange={(placeholder) =>
            patch({ placeholder: placeholder || undefined })
          }
          value={field.placeholder}
        />
      )}
      {field.type === "stars" && (
        <SliderField
          label={t("stars")}
          max={10}
          min={3}
          onChange={(max) => patch({ max })}
          value={field.max}
        />
      )}
      {field.type === "nps" && (
        <div className="grid grid-cols-2 gap-3">
          <TextField
            label={t("labelAt0")}
            maxLength={40}
            onChange={(lowLabel) => patch({ lowLabel })}
            value={field.lowLabel}
          />
          <TextField
            label={t("labelAt10")}
            maxLength={40}
            onChange={(highLabel) => patch({ highLabel })}
            value={field.highLabel}
          />
        </div>
      )}
      {field.type === "choice" && (
        <>
          <SwitchField
            checked={field.multiple}
            hint={t("checkboxesInsteadOfASingle")}
            label={t("allowSeveralAnswers")}
            onChange={(multiple) => patch({ multiple })}
          />
          <OptionsField
            onChange={(options) => patch({ options })}
            options={field.options}
          />
        </>
      )}
      <SwitchField
        checked={field.required}
        label={t("required")}
        onChange={(required) => patch({ required })}
      />
    </div>
  );
}

export function FormEditor({ value, onChange }: BlockEditorProps<FormProps>) {
  const t = useTranslations("app.dashboard.pages.blockEditors.formEditor");
  const set = (patch: Partial<FormProps>) => onChange({ ...value, ...patch });
  return (
    <div className="space-y-4">
      <TextField
        label={t("title")}
        maxLength={120}
        onChange={(title) => set({ title })}
        value={value.title}
      />
      <TextField
        label={t("intro")}
        maxLength={1000}
        multiline
        onChange={(description) => set({ description })}
        rows={2}
        value={value.description}
      />
      <ListEditor<FormField>
        addLabel={t("addQuestion")}
        create={newField}
        itemLabel={(field, index) =>
          `${index + 1}. ${field.label || t(`fieldTypes.${field.type}`)}`
        }
        items={value.fields}
        label={t("questions")}
        max={MAX_FORM_FIELDS}
        onChange={(fields) => set({ fields })}
        renderItem={(field, update) => (
          <FieldSettings
            field={field}
            update={(next) => update(next as Partial<FormField>)}
          />
        )}
      />
      <TextField
        label={t("buttonLabel")}
        maxLength={40}
        onChange={(submitLabel) => set({ submitLabel })}
        value={value.submitLabel}
      />
      <TextField
        label={t("thankYouMessage")}
        maxLength={500}
        multiline
        onChange={(successMessage) => set({ successMessage })}
        rows={2}
        value={value.successMessage}
      />
      <p className="text-muted-foreground text-xs">
        {t("responsesAppearOnThisPages")}
      </p>
    </div>
  );
}
