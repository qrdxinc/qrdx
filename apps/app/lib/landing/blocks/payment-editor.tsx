"use client";
import { useTranslations } from "next-intl";

import { newItemId } from "@/components/landing/block-kit";
import {
  ChoiceField,
  ListEditor,
  SelectField,
  TextField,
  UrlField,
} from "@/components/landing/editor/fields";
import type { BlockEditorProps } from "../registry";
import {
  MAX_PAYMENT_METHODS,
  PAYMENT_ACTIONS,
  PAYMENT_TYPE_HINTS,
  PAYMENT_TYPE_LABELS,
  PAYMENT_TYPES,
  type PaymentMethod,
  type PaymentProps,
} from "./payment-schema";

export function PaymentEditor({
  value,
  onChange,
}: BlockEditorProps<PaymentProps>) {
  const t = useTranslations("app.dashboard.pages.blockEditors.paymentEditor");
  // Brand names stay as they are; "Bank transfer" and "Other" are QRdx's.
  const typeName = (type: PaymentMethod["type"]) =>
    type === "bank" || type === "other"
      ? t(`typeNames.${type}`)
      : PAYMENT_TYPE_LABELS[type];
  const typeOptions = PAYMENT_TYPES.map((type) => ({
    value: type,
    label: typeName(type),
  }));
  const set = (patch: Partial<PaymentProps>) =>
    onChange({ ...value, ...patch });
  return (
    <div className="space-y-4">
      <TextField
        label={t("heading")}
        maxLength={120}
        onChange={(title) => set({ title })}
        placeholder={t("optionalEGWaysTo")}
        value={value.title}
      />
      <ChoiceField
        label={t("buttonsSay")}
        onChange={(action) => set({ action })}
        options={PAYMENT_ACTIONS.map((action) => ({
          value: action,
          label: t(`actionOptions.${action}`),
        }))}
        value={value.action}
      />
      <ListEditor<PaymentMethod>
        addLabel={t("addPaymentMethod")}
        create={() => ({
          id: newItemId(),
          type: "paypal",
          label: "",
          url: "",
          details: "",
          note: "",
        })}
        itemLabel={(item) => item.label || typeName(item.type)}
        items={value.methods}
        max={MAX_PAYMENT_METHODS}
        onChange={(methods) => set({ methods })}
        renderItem={(item, update) => {
          const hints = PAYMENT_TYPE_HINTS[item.type];
          return (
            <>
              <SelectField
                label={t("method")}
                onChange={(type) => update({ type })}
                options={typeOptions}
                value={item.type}
              />
              <UrlField
                hint={t("yourPageInThePayment")}
                label={t("paymentLink")}
                onChange={(url) => update({ url })}
                placeholder={hints.url || "https://"}
                value={item.url}
              />
              <TextField
                hint={t("onePerLineLabelValue")}
                label={t("detailsToCopy")}
                maxLength={600}
                multiline
                onChange={(details) => update({ details })}
                placeholder={hints.details}
                rows={3}
                value={item.details}
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <TextField
                  label={t("nameShown")}
                  maxLength={60}
                  onChange={(label) => update({ label })}
                  placeholder={typeName(item.type)}
                  value={item.label}
                />
                <TextField
                  label={t("note")}
                  maxLength={160}
                  onChange={(note) => update({ note })}
                  placeholder={t("optional")}
                  value={item.note}
                />
              </div>
            </>
          );
        }}
      />
      <TextField
        hint={t("shownUnderTheMethodsFor")}
        label={t("note")}
        maxLength={500}
        multiline
        onChange={(note) => set({ note })}
        rows={2}
        value={value.note}
      />
    </div>
  );
}
