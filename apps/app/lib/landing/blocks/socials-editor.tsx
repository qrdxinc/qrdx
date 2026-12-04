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
import {
  getSocialNetwork,
  networkForUrl,
  SOCIAL_NETWORKS,
} from "@/components/landing/social-networks";
import type { BlockEditorProps } from "../registry";
import type { SocialItem, SocialsProps } from "./socials";

const NETWORK_OPTIONS = SOCIAL_NETWORKS.map((network) => ({
  value: network.id,
  label: network.label,
}));

export function SocialsEditor({
  value,
  onChange,
}: BlockEditorProps<SocialsProps>) {
  const t = useTranslations("app.dashboard.pages.blockEditors.socialsEditor");
  const set = (patch: Partial<SocialsProps>) =>
    onChange({ ...value, ...patch });
  return (
    <div className="space-y-4">
      <ListEditor<SocialItem>
        addLabel={t("addProfile")}
        create={() => ({
          id: newItemId(),
          network: "instagram",
          url: "",
          handle: "",
        })}
        itemLabel={(item) => getSocialNetwork(item.network).label}
        items={value.items}
        max={30}
        onChange={(items) => set({ items })}
        renderItem={(item, update) => (
          <>
            <SelectField
              label={t("network")}
              onChange={(network) => update({ network })}
              options={NETWORK_OPTIONS}
              value={item.network}
            />
            <UrlField
              allowActions
              label={t("profileLink")}
              onChange={(url) => {
                // Pick the network automatically when a known link is pasted.
                const detected = networkForUrl(url);
                update(
                  detected && item.url === ""
                    ? { url, network: detected.id }
                    : { url },
                );
              }}
              placeholder={getSocialNetwork(item.network).placeholder}
              value={item.url}
            />
            {value.style === "list" && (
              <TextField
                label={t("handle")}
                maxLength={80}
                onChange={(handle) => update({ handle })}
                placeholder={t("yourname")}
                value={item.handle}
              />
            )}
          </>
        )}
      />
      <ChoiceField
        label={t("style")}
        onChange={(style) => set({ style })}
        options={[
          { value: "icons", label: t("icons") },
          { value: "buttons", label: t("buttons") },
          { value: "list", label: t("list") },
        ]}
        value={value.style}
      />
    </div>
  );
}
