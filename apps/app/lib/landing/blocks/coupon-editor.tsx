"use client";

import { Input } from "@repo/design-system/components/ui/input";
import { useTranslations } from "next-intl";
import { useId } from "react";
import {
  ChoiceField,
  FieldRow,
  SwitchField,
  TextField,
  UrlField,
} from "@/components/landing/editor/fields";
import type { BlockEditorProps } from "../registry";
import { barcodeError } from "./coupon-barcode";
import type { CouponProps } from "./coupon-schema";

function DateField({
  label,
  value,
  onChange,
  min,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
}) {
  const id = useId();
  return (
    <FieldRow htmlFor={id} label={label}>
      <Input
        id={id}
        min={min || undefined}
        onChange={(event) => onChange(event.target.value)}
        type="date"
        value={value}
      />
    </FieldRow>
  );
}

export function CouponEditor({
  value,
  onChange,
}: BlockEditorProps<CouponProps>) {
  const t = useTranslations("app.dashboard.pages.blockEditors.couponEditor");
  const set = (patch: Partial<CouponProps>) => onChange({ ...value, ...patch });
  const barcodeIssue =
    value.barcode === "none"
      ? null
      : barcodeError(value.barcode, (value.barcodeValue || value.code).trim());

  return (
    <div className="space-y-4">
      <TextField
        label={t("headline")}
        maxLength={80}
        onChange={(headline) => set({ headline })}
        placeholder={t("n20OffYourNextOrder")}
        value={value.headline}
      />
      <TextField
        label={t("description")}
        maxLength={500}
        multiline
        onChange={(description) => set({ description })}
        rows={2}
        value={value.description}
      />
      <TextField
        label={t("couponCode")}
        maxLength={48}
        onChange={(code) => set({ code })}
        placeholder={t("welcome20")}
        value={value.code}
      />
      <ChoiceField
        label={t("barcode")}
        onChange={(barcode) => set({ barcode })}
        options={[
          { value: "none", label: t("none") },
          { value: "code128", label: t("code128") },
          { value: "ean13", label: t("ean13") },
        ]}
        value={value.barcode}
      />
      {value.barcode !== "none" && (
        <TextField
          hint={
            barcodeIssue ??
            (value.barcode === "ean13"
              ? t("n12DigitsTheCheckDigit")
              : t("leaveEmptyToEncodeThe"))
          }
          label={t("barcodeValue")}
          maxLength={48}
          onChange={(barcodeValue) => set({ barcodeValue })}
          placeholder={value.code}
          value={value.barcodeValue}
        />
      )}
      <div className="grid grid-cols-2 gap-3">
        <DateField
          label={t("validFrom")}
          onChange={(validFrom) => set({ validFrom })}
          value={value.validFrom}
        />
        <DateField
          label={t("validUntil")}
          min={value.validFrom}
          onChange={(validUntil) => set({ validUntil })}
          value={value.validUntil}
        />
      </div>
      <TextField
        label={t("termsAndConditions")}
        maxLength={2000}
        multiline
        onChange={(terms) => set({ terms })}
        rows={3}
        value={value.terms}
      />
      <SwitchField
        checked={value.redeemable}
        hint={t("visitorsTapRedeemAtThe")}
        label={t("redeemButton")}
        onChange={(redeemable) => set({ redeemable })}
      />
      <div className="space-y-3 rounded-md border p-3">
        <p className="text-xs font-medium">{t("buttonOptional")}</p>
        <TextField
          label={t("label")}
          maxLength={40}
          onChange={(label) =>
            set({
              cta:
                label || value.cta?.url
                  ? { label, url: value.cta?.url ?? "" }
                  : undefined,
            })
          }
          placeholder={t("shopOnline")}
          value={value.cta?.label}
        />
        <UrlField
          label={t("link")}
          onChange={(url) =>
            set({
              cta:
                url || value.cta?.label
                  ? { label: value.cta?.label ?? "", url }
                  : undefined,
            })
          }
          value={value.cta?.url}
        />
      </div>
    </div>
  );
}
