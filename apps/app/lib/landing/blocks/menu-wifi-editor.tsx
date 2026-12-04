"use client";
import { useTranslations } from "next-intl";

import {
  ChoiceField,
  SwitchField,
  TextField,
} from "@/components/landing/editor/fields";
import type { BlockEditorProps } from "../registry";
import type { WifiProps } from "./menu-wifi";

export function WifiEditor({ value, onChange }: BlockEditorProps<WifiProps>) {
  const t = useTranslations("app.dashboard.pages.blockEditors.menuWifiEditor");
  const set = (patch: Partial<WifiProps>) => onChange({ ...value, ...patch });
  return (
    <div className="space-y-4">
      <TextField
        label={t("title")}
        maxLength={60}
        onChange={(title) => set({ title })}
        placeholder={t("wiFi")}
        value={value.title}
      />
      <TextField
        label={t("networkNameSsid")}
        maxLength={32}
        onChange={(ssid) => set({ ssid })}
        value={value.ssid}
      />
      <ChoiceField
        label={t("security")}
        onChange={(security) => set({ security })}
        options={[
          { value: "WPA", label: t("wpaWpa2Wpa3") },
          { value: "WEP", label: "WEP" },
          { value: "nopass", label: t("none") },
        ]}
        value={value.security}
      />
      {value.security !== "nopass" && (
        <TextField
          hint={t("anyoneWhoOpensThisPage")}
          label={t("password")}
          maxLength={63}
          onChange={(password) => set({ password })}
          value={value.password}
        />
      )}
      <SwitchField
        checked={value.hidden}
        hint={t("theNetworkDoesntBroadcastIts")}
        label={t("hiddenNetwork")}
        onChange={(hidden) => set({ hidden })}
      />
      <TextField
        label={t("note")}
        maxLength={160}
        onChange={(note) => set({ note })}
        placeholder={t("askStaffIfYouCant")}
        value={value.note}
      />
      <SwitchField
        checked={value.showSecurity}
        hint={t("showsWpaOrWepFor")}
        label={t("showTheSecurityType")}
        onChange={(showSecurity) => set({ showSecurity })}
      />
      <SwitchField
        checked={value.showSteps}
        hint={t("shortStepsForIphoneAnd")}
        label={t("showHowToJoin")}
        onChange={(showSteps) => set({ showSteps })}
      />
    </div>
  );
}
