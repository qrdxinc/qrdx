"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { Add, Copy, CopySuccess } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { useAvailability } from "@/components/availability-provider";
import { newItemId } from "@/components/landing/block-kit";
import {
  ListEditor,
  SwitchField,
  TextField,
} from "@/components/landing/editor/fields";
import { digitalLinkUri, gtinProblem } from "@/lib/gs1/digital-link";
import { useCopyToClipboard } from "@/lib/hooks/use-copy-clipboard";
import type { BlockEditorProps } from "../registry";
import { TagToggles, useTagNames } from "./menu-editor";
import { ALLERGENS } from "./menu-schema";
import {
  CERTIFICATION_SUGGESTIONS,
  MAX_CERTIFICATIONS,
  MAX_NUTRITION_ROWS,
  MAX_PRODUCT_SECTIONS,
  type NutritionRow,
  type ProductCertification,
  type ProductProps,
  type ProductSection,
} from "./product-schema";

/** Where the GTIN leads: the Digital Link on a custom domain, or why not. */
function DigitalLinkHint({
  gtin,
  customDomain,
}: {
  gtin: string;
  customDomain: string | null | undefined;
}) {
  const t = useTranslations("app.dashboard.pages.blockEditors.productEditor");
  const domainsAvailable = useAvailability().has("customDomains");
  if (!customDomain) {
    return (
      <p className="text-muted-foreground text-xs">
        {t("hereThisPagesQrCode")}
        {domainsAvailable && t("moveTheCodeToA")}
      </p>
    );
  }
  if (!gtin || gtinProblem(gtin)) {
    return (
      <p className="text-muted-foreground text-xs">
        {t("addTheProductsGtinAnd", { customDomain })}
      </p>
    );
  }
  const uri = digitalLinkUri(customDomain, gtin);
  return <DigitalLinkCopy uri={uri} />;
}

function DigitalLinkCopy({ uri }: { uri: string }) {
  const t = useTranslations("app.dashboard.pages.blockEditors.productEditor");
  const { copyToClipboard, hasCopied } = useCopyToClipboard();
  return (
    <div className="bg-muted/40 space-y-2 rounded-md border p-3">
      <p className="text-xs font-medium">{t("gs1DigitalLink")}</p>
      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 truncate text-xs">{uri}</code>
        <Button
          aria-label={t("copyGs1DigitalLink")}
          className="size-7"
          onClick={() =>
            copyToClipboard(uri, {
              title: t("gs1DigitalLinkCopied"),
              description: uri,
            })
          }
          size="icon"
          type="button"
          variant="ghost"
        >
          {hasCopied ? <CopySuccess /> : <Copy />}
        </Button>
      </div>
      <p className="text-muted-foreground text-xs">
        {t("opensThisPageOncePublished")}
      </p>
    </div>
  );
}

export function ProductEditor({
  value,
  onChange,
  context,
}: BlockEditorProps<ProductProps>) {
  const t = useTranslations("app.dashboard.pages.blockEditors.productEditor");
  const tagNames = useTagNames();
  const set = (patch: Partial<ProductProps>) =>
    onChange({ ...value, ...patch });
  const setNutrition = (patch: Partial<ProductProps["nutrition"]>) =>
    set({ nutrition: { ...value.nutrition, ...patch } });
  const certified = new Set(
    value.certifications.map((item) => item.label.toLowerCase()),
  );
  const suggestions = CERTIFICATION_SUGGESTIONS.filter(
    (label) => !certified.has(label.toLowerCase()),
  );

  return (
    <div className="space-y-5">
      <TextField
        label={t("heading")}
        maxLength={120}
        onChange={(title) => set({ title })}
        placeholder={t("optionalEGAboutThis")}
        value={value.title}
      />

      <div className="space-y-2">
        <TextField
          hint={t("theNumberUnderTheProducts")}
          inputMode="numeric"
          label={t("gtinBarcodeNumber")}
          maxLength={32}
          onChange={(gtin) => set({ gtin })}
          placeholder={t("optional")}
          value={value.gtin}
        />
        <DigitalLinkHint
          customDomain={context.customDomain}
          gtin={value.gtin}
        />
        <SwitchField
          checked={value.showGtin}
          label={t("showTheGtinOnThe")}
          onChange={(showGtin) => set({ showGtin })}
        />
      </div>

      <div className="space-y-2">
        <ListEditor<ProductCertification>
          addLabel={t("addCertification")}
          create={() => ({ id: newItemId(), label: "" })}
          itemLabel={(item, index) =>
            item.label || t("certificationN", { n: String(index + 1) })
          }
          items={value.certifications}
          label={t("certificationsAndLabels")}
          max={MAX_CERTIFICATIONS}
          onChange={(certifications) => set({ certifications })}
          renderItem={(item, update) => (
            <TextField
              label={t("label")}
              maxLength={60}
              onChange={(label) => update({ label })}
              placeholder={t("certifiedOrganic")}
              value={item.label}
            />
          )}
        />
        {suggestions.length > 0 &&
          value.certifications.length < MAX_CERTIFICATIONS && (
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((label) => (
                <Button
                  className="h-7 rounded-full px-2.5 text-xs"
                  key={label}
                  onClick={() =>
                    set({
                      certifications: [
                        ...value.certifications,
                        { id: newItemId(), label },
                      ],
                    })
                  }
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  <Add className="size-3.5" />
                  {label}
                </Button>
              ))}
            </div>
          )}
      </div>

      <TextField
        hint={t("lineBreaksAreKept")}
        label={t("ingredientsOrMaterials")}
        maxLength={3000}
        multiline
        onChange={(ingredients) => set({ ingredients })}
        rows={4}
        value={value.ingredients}
      />
      <TagToggles
        label={t("containsAllergens")}
        labels={tagNames.allergens}
        onChange={(allergens) => set({ allergens })}
        options={ALLERGENS}
        value={value.allergens}
      />
      <TextField
        label={t("allergenNote")}
        maxLength={200}
        onChange={(allergenNote) => set({ allergenNote })}
        placeholder={t("mayContainTracesOfPeanuts")}
        value={value.allergenNote}
      />

      <div className="space-y-2">
        <p className="text-xs font-medium">{t("nutrition")}</p>
        <TextField
          label={t("valuesAre")}
          maxLength={60}
          onChange={(basis) => setNutrition({ basis })}
          placeholder={t("per100G")}
          value={value.nutrition.basis}
        />
        <ListEditor<NutritionRow>
          addLabel={t("addNutrient")}
          create={() => ({ id: newItemId(), name: "", value: "", sub: false })}
          itemLabel={(row, index) =>
            row.name || t("nutrientN", { n: String(index + 1) })
          }
          items={value.nutrition.rows}
          max={MAX_NUTRITION_ROWS}
          onChange={(rows) => setNutrition({ rows })}
          renderItem={(row, update) => (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <TextField
                  label={t("nutrient")}
                  maxLength={60}
                  onChange={(name) => update({ name })}
                  placeholder={t("protein")}
                  value={row.name}
                />
                <TextField
                  label={t("amount")}
                  maxLength={60}
                  onChange={(next) => update({ value: next })}
                  placeholder="11 g"
                  value={row.value}
                />
              </div>
              <SwitchField
                checked={row.sub}
                label={t("indentUnderTheRowAbove")}
                onChange={(sub) => update({ sub })}
              />
            </div>
          )}
        />
      </div>

      <ListEditor<ProductSection>
        addLabel={t("addSection")}
        create={() => ({ id: newItemId(), title: "", body: "" })}
        itemLabel={(section, index) =>
          section.title || t("sectionN", { n: String(index + 1) })
        }
        items={value.sections}
        label={t("moreInformationOpensOnTap")}
        max={MAX_PRODUCT_SECTIONS}
        onChange={(sections) => set({ sections })}
        renderItem={(section, update) => (
          <>
            <TextField
              label={t("title")}
              maxLength={80}
              onChange={(title) => update({ title })}
              placeholder={t("careRecyclingOrigin")}
              value={section.title}
            />
            <TextField
              label={t("text")}
              maxLength={3000}
              multiline
              onChange={(body) => update({ body })}
              rows={3}
              value={section.body}
            />
          </>
        )}
      />
    </div>
  );
}
