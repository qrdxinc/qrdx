"use client";
import { useTranslations } from "next-intl";

import { SwitchField, TextField } from "@/components/landing/editor/fields";
import type { BlockEditorProps } from "../registry";
import type { AddressMapProps } from "./address-map";

export function AddressMapEditor({
  value,
  onChange,
}: BlockEditorProps<AddressMapProps>) {
  const t = useTranslations(
    "app.dashboard.pages.blockEditors.addressMapEditor",
  );
  const set = (patch: Partial<AddressMapProps>) =>
    onChange({ ...value, ...patch });
  const setAddress = (patch: Partial<AddressMapProps["address"]>) =>
    set({ address: { ...value.address, ...patch } });
  return (
    <div className="space-y-4">
      <TextField
        label={t("sectionTitle")}
        maxLength={80}
        onChange={(title) => set({ title })}
        placeholder={t("optionalEGVisitUs")}
        value={value.title}
      />
      <TextField
        label={t("placeName")}
        maxLength={100}
        onChange={(name) => set({ name })}
        placeholder={t("optionalEGCaféLuna")}
        value={value.name}
      />
      <TextField
        label={t("street")}
        maxLength={200}
        onChange={(street) => setAddress({ street })}
        value={value.address.street}
      />
      <div className="grid grid-cols-2 gap-3">
        <TextField
          label={t("city")}
          maxLength={100}
          onChange={(city) => setAddress({ city })}
          value={value.address.city}
        />
        <TextField
          label={t("postalCode")}
          maxLength={20}
          onChange={(postalCode) => setAddress({ postalCode })}
          value={value.address.postalCode}
        />
        <TextField
          label={t("stateRegion")}
          maxLength={100}
          onChange={(region) => setAddress({ region })}
          value={value.address.region}
        />
        <TextField
          label={t("country")}
          maxLength={100}
          onChange={(country) => setAddress({ country })}
          value={value.address.country}
        />
      </div>
      <TextField
        label={t("note")}
        maxLength={200}
        onChange={(note) => set({ note })}
        placeholder={t("optionalEGEntranceOn")}
        value={value.note}
      />
      <SwitchField
        checked={value.showMap}
        hint={t("embedsGoogleMapsWhichLoads")}
        label={t("showAMap")}
        onChange={(showMap) => set({ showMap })}
      />
      <SwitchField
        checked={value.showWaze}
        hint={t("addsAWazeButtonNext")}
        label={t("wazeButton")}
        onChange={(showWaze) => set({ showWaze })}
      />
    </div>
  );
}
