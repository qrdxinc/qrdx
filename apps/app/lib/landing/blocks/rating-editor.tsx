"use client";
import { useTranslations } from "next-intl";

import {
  ListEditor,
  SelectField,
  TextField,
  UrlField,
} from "@/components/landing/editor/fields";
import type { BlockEditorProps } from "../registry";
import type { ReviewLinksProps, ReviewPlatform } from "./rating";

type ReviewLink = ReviewLinksProps["links"][number];

// Runtime values duplicated from ./rating on purpose: importing them would
// make the block and its editor import each other.
const PLATFORMS: Array<{ value: ReviewPlatform; label: string }> = [
  { value: "google", label: "Google" },
  { value: "tripadvisor", label: "Tripadvisor" },
  { value: "yelp", label: "Yelp" },
  { value: "facebook", label: "Facebook" },
  { value: "trustpilot", label: "Trustpilot" },
  { value: "other", label: "Other" },
];

const newLink = (): ReviewLink => ({
  id: crypto.randomUUID().replace(/-/g, "").slice(0, 12),
  platform: "google",
  url: "",
  label: "",
});

export function ReviewLinksEditor({
  value,
  onChange,
}: BlockEditorProps<ReviewLinksProps>) {
  const t = useTranslations("app.dashboard.pages.blockEditors.ratingEditor");
  // Brand names stay as they are; "Other" is QRdx's.
  const platforms = PLATFORMS.map((platform) =>
    platform.value === "other"
      ? { ...platform, label: t("platformOther") }
      : platform,
  );
  const set = (patch: Partial<ReviewLinksProps>) =>
    onChange({ ...value, ...patch });
  return (
    <div className="space-y-4">
      <TextField
        label={t("title")}
        maxLength={100}
        onChange={(title) => set({ title })}
        value={value.title}
      />
      <TextField
        label={t("text")}
        maxLength={300}
        multiline
        onChange={(description) => set({ description })}
        rows={2}
        value={value.description}
      />
      <ListEditor<ReviewLink>
        addLabel={t("addReviewSite")}
        create={newLink}
        itemLabel={(link) =>
          platforms.find((platform) => platform.value === link.platform)
            ?.label ?? t("reviewSite")
        }
        items={value.links}
        label={t("reviewSites")}
        max={6}
        onChange={(links) => set({ links })}
        renderItem={(link, update) => (
          <div className="space-y-3">
            <SelectField<ReviewPlatform>
              label={t("site")}
              onChange={(platform) => update({ platform })}
              options={platforms}
              value={link.platform}
            />
            <UrlField
              hint={t(`platformHints.${link.platform}`)}
              label={t("reviewLink")}
              onChange={(url) => update({ url })}
              value={link.url}
            />
            <TextField
              label={t("buttonText")}
              maxLength={60}
              onChange={(label) => update({ label })}
              placeholder={t("reviewUsOnGoogle")}
              value={link.label}
            />
          </div>
        )}
      />
      <p className="text-muted-foreground text-xs">
        {t("shownToEveryVisitorReview")}
      </p>
    </div>
  );
}
