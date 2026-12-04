"use client";
import { useTranslations } from "next-intl";

import {
  ImageField,
  TextField,
  UrlField,
} from "@/components/landing/editor/fields";
import type { BlockEditorProps } from "../registry";
import type { AppsProps } from "./apps";
import { APP_STORE_HOSTS, hostIn, PLAY_STORE_HOSTS } from "./apps-platform";

const storeHint = (
  url: string,
  hosts: readonly string[],
  fallback: string,
  wrongHost: (host: string) => string,
) =>
  url && /^https?:\/\//i.test(url) && !hostIn(url, hosts)
    ? wrongHost(hosts[0] as string)
    : fallback;

export function AppsEditor({ value, onChange }: BlockEditorProps<AppsProps>) {
  const t = useTranslations("app.dashboard.pages.blockEditors.appsEditor");
  const set = (patch: Partial<AppsProps>) => onChange({ ...value, ...patch });
  return (
    <div className="space-y-4">
      <TextField
        label={t("appName")}
        maxLength={80}
        onChange={(name) => set({ name })}
        value={value.name}
      />
      <TextField
        label={t("description")}
        maxLength={300}
        multiline
        onChange={(description) => set({ description })}
        rows={2}
        value={value.description}
      />
      <ImageField
        label={t("appIcon")}
        onChange={(icon) => set({ icon })}
        value={value.icon}
      />
      <UrlField
        hint={storeHint(
          value.appStoreUrl,
          APP_STORE_HOSTS,
          t("shownFirstOnIphone"),
          (host) => t("notAStoreLink", { host }),
        )}
        label={t("appStoreLink")}
        onChange={(appStoreUrl) => set({ appStoreUrl })}
        placeholder="https://apps.apple.com/app/…"
        value={value.appStoreUrl}
      />
      <UrlField
        hint={storeHint(
          value.playStoreUrl,
          PLAY_STORE_HOSTS,
          t("shownFirstOnAndroid"),
          (host) => t("notAStoreLink", { host }),
        )}
        label={t("googlePlayLink")}
        onChange={(playStoreUrl) => set({ playStoreUrl })}
        placeholder="https://play.google.com/store/apps/details?id=…"
        value={value.playStoreUrl}
      />
      <UrlField
        hint={t("shownFirstOnComputersAnd")}
        label={t("websiteOrWebApp")}
        onChange={(webUrl) => set({ webUrl })}
        value={value.webUrl}
      />
      {value.webUrl && (
        <TextField
          label={t("websiteButtonLabel")}
          maxLength={40}
          onChange={(webLabel) => set({ webLabel })}
          placeholder={t("openInYourBrowser")}
          value={value.webLabel}
        />
      )}
    </div>
  );
}
