"use client";

import { Input } from "@repo/design-system/components/ui/input";
import { cn } from "@repo/design-system/lib/utils";
import { useTranslations } from "next-intl";
import { useEffect, useId, useState } from "react";
import {
  ChoiceField,
  FieldRow,
  ImageField,
  ListEditor,
  SelectField,
  SwitchField,
  TextField,
} from "@/components/landing/editor/fields";
import type { BlockEditorProps } from "../registry";
import {
  ALLERGENS,
  type Allergen,
  DIET_TAGS,
  type DietTag,
  MAX_MENU_ITEMS,
  MAX_MENU_SECTIONS,
  type MenuItem,
  type MenuProps,
  type MenuSection,
} from "./menu-schema";

const CURRENCIES = [
  "USD",
  "EUR",
  "GBP",
  "INR",
  "CAD",
  "AUD",
  "NZD",
  "JPY",
  "CNY",
  "KRW",
  "SGD",
  "HKD",
  "AED",
  "SAR",
  "CHF",
  "SEK",
  "NOK",
  "DKK",
  "PLN",
  "CZK",
  "TRY",
  "BRL",
  "MXN",
  "ZAR",
  "NGN",
  "IDR",
  "THB",
  "PHP",
  "MYR",
  "VND",
];

const newId = () => crypto.randomUUID().replace(/-/g, "").slice(0, 12);

const newItem = (): MenuItem => ({
  id: newId(),
  name: "",
  description: "",
  price: null,
  priceNote: "",
  diet: [],
  allergens: [],
  soldOut: false,
  badge: "",
});

const newSection = (): MenuSection => ({
  id: newId(),
  name: "",
  description: "",
  items: [newItem()],
});

const parsePrice = (text: string): number | null | undefined => {
  const trimmed = text.trim().replace(",", ".");
  if (!trimmed) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) && value >= 0 ? value : undefined;
};

/** Decimal price input that keeps what's typed ("12.") until it's a number. */
function PriceField({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (value: number | null) => void;
}) {
  const t = useTranslations("app.dashboard.pages.blockEditors.menuEditor");
  const id = useId();
  const [text, setText] = useState(value === null ? "" : String(value));
  useEffect(() => {
    setText((current) =>
      parsePrice(current) === value
        ? current
        : value === null
          ? ""
          : String(value),
    );
  }, [value]);
  const invalid = parsePrice(text) === undefined;
  return (
    <FieldRow
      hint={invalid ? t("enterANumberLike12") : t("leaveEmptyToHideThe")}
      htmlFor={id}
      label={t("price")}
    >
      <Input
        aria-invalid={invalid || undefined}
        id={id}
        inputMode="decimal"
        maxLength={12}
        onChange={(event) => {
          setText(event.target.value);
          const next = parsePrice(event.target.value);
          if (next !== undefined) onChange(next);
        }}
        placeholder="12.50"
        value={text}
      />
    </FieldRow>
  );
}

/** Diet tags and allergens in the person's language (the menu block's own words). */
export function useTagNames(): {
  diet: Record<DietTag, string>;
  allergens: Record<Allergen, string>;
} {
  const t = useTranslations("scanPages.hosted.menu");
  return {
    diet: Object.fromEntries(
      DIET_TAGS.map((tag) => [tag, t(`diet.${tag}`)]),
    ) as Record<DietTag, string>,
    allergens: Object.fromEntries(
      ALLERGENS.map((allergen) => [allergen, t(`allergens.${allergen}`)]),
    ) as Record<Allergen, string>,
  };
}

export function TagToggles<T extends string>({
  label,
  options,
  labels,
  value,
  onChange,
}: {
  label: string;
  options: readonly T[];
  labels: Record<T, string>;
  value: T[];
  onChange: (value: T[]) => void;
}) {
  return (
    <fieldset className="min-w-0 space-y-1.5">
      <legend className="text-xs font-medium">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const selected = value.includes(option);
          return (
            <button
              aria-pressed={selected}
              className={cn(
                "rounded-full border px-2.5 py-1 text-xs transition-colors",
                selected
                  ? "border-primary bg-primary text-primary-foreground"
                  : "hover:bg-muted",
              )}
              key={option}
              onClick={() =>
                onChange(
                  selected
                    ? value.filter((current) => current !== option)
                    : options.filter(
                        (candidate) =>
                          candidate === option || value.includes(candidate),
                      ),
                )
              }
              type="button"
            >
              {labels[option]}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function ItemFields({
  item,
  update,
}: {
  item: MenuItem;
  update: (patch: Partial<MenuItem>) => void;
}) {
  const t = useTranslations("app.dashboard.pages.blockEditors.menuEditor");
  const names = useTagNames();
  return (
    <div className="space-y-3">
      <TextField
        label={t("name")}
        maxLength={120}
        onChange={(name) => update({ name })}
        placeholder={t("margheritaPizza")}
        value={item.name}
      />
      <TextField
        label={t("description")}
        maxLength={500}
        multiline
        onChange={(description) => update({ description })}
        rows={2}
        value={item.description}
      />
      <div className="grid grid-cols-2 gap-3">
        <PriceField
          onChange={(price) => update({ price })}
          value={item.price}
        />
        <TextField
          hint={t("afterThePrice")}
          label={t("priceNote")}
          maxLength={40}
          onChange={(priceNote) => update({ priceNote })}
          placeholder={t("perGlass")}
          value={item.priceNote}
        />
      </div>
      <SwitchField
        checked={item.soldOut}
        hint={t("staysOnTheMenuMarked")}
        label={t("soldOut")}
        onChange={(soldOut) => update({ soldOut })}
      />
      <details className="group space-y-3">
        <summary className="text-muted-foreground cursor-pointer text-xs font-medium select-none">
          {t("photoBadgeDietaryInfoAnd")}
        </summary>
        <div className="space-y-3 pt-3">
          <ImageField
            label={t("photo")}
            onChange={(image) => update({ image })}
            value={item.image}
          />
          <TextField
            label={t("badge")}
            maxLength={30}
            onChange={(badge) => update({ badge })}
            placeholder={t("chefsPick")}
            value={item.badge}
          />
          <TagToggles<DietTag>
            label={t("dietary")}
            labels={names.diet}
            onChange={(diet) => update({ diet })}
            options={DIET_TAGS}
            value={item.diet}
          />
          <TagToggles<Allergen>
            label={t("allergens")}
            labels={names.allergens}
            onChange={(allergens) => update({ allergens })}
            options={ALLERGENS}
            value={item.allergens}
          />
        </div>
      </details>
    </div>
  );
}

export function MenuEditor({ value, onChange }: BlockEditorProps<MenuProps>) {
  const t = useTranslations("app.dashboard.pages.blockEditors.menuEditor");
  const set = (patch: Partial<MenuProps>) => onChange({ ...value, ...patch });
  const totalItems = value.sections.reduce(
    (total, section) => total + section.items.length,
    0,
  );
  const currencies = CURRENCIES.includes(value.currency)
    ? CURRENCIES
    : [value.currency, ...CURRENCIES];

  return (
    <div className="space-y-4">
      <TextField
        label={t("title")}
        maxLength={80}
        onChange={(title) => set({ title })}
        placeholder={t("menu")}
        value={value.title}
      />
      <SelectField
        label={t("currency")}
        onChange={(currency) => set({ currency })}
        options={currencies.map((code) => ({ value: code, label: code }))}
        value={value.currency}
      />
      <ChoiceField
        label={t("style")}
        onChange={(style) => set({ style })}
        options={[
          { value: "cards", label: t("cards") },
          {
            value: "classic",
            label: t("classic"),
            title: t("likeAPrintedMenuWith"),
          },
        ]}
        value={value.style}
      />
      <SwitchField
        checked={value.showNav}
        hint={t("shortcutChipsAtTheTop")}
        label={t("sectionShortcuts")}
        onChange={(showNav) => set({ showNav })}
      />
      <ListEditor<MenuSection>
        addLabel={t("addSection")}
        create={newSection}
        itemLabel={(section, index) =>
          section.name || t("sectionN", { n: String(index + 1) })
        }
        items={value.sections}
        label={t("sections")}
        max={MAX_MENU_SECTIONS}
        onChange={(sections) => set({ sections })}
        renderItem={(section, updateSection) => (
          <div className="space-y-3">
            <TextField
              label={t("sectionName")}
              maxLength={80}
              onChange={(name) => updateSection({ name })}
              placeholder={t("mains")}
              value={section.name}
            />
            <TextField
              label={t("sectionDescription")}
              maxLength={300}
              multiline
              onChange={(description) => updateSection({ description })}
              rows={2}
              value={section.description}
            />
            <ListEditor<MenuItem>
              addLabel={t("addItem")}
              create={newItem}
              itemLabel={(item, index) =>
                item.name || t("itemN", { n: String(index + 1) })
              }
              items={section.items}
              label={t("items")}
              max={Math.max(
                section.items.length,
                MAX_MENU_ITEMS - totalItems + section.items.length,
              )}
              onChange={(items) => updateSection({ items })}
              renderItem={(item, update) => (
                <ItemFields item={item} update={update} />
              )}
            />
          </div>
        )}
      />
      <TextField
        hint={t("allergenNoticeServiceChargeOpening")}
        label={t("footnote")}
        maxLength={500}
        multiline
        onChange={(footnote) => set({ footnote })}
        rows={2}
        value={value.footnote}
      />
    </div>
  );
}
