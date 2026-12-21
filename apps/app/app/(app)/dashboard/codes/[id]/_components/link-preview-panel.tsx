"use client";

import { toast } from "@repo/design-system";
import { Button } from "@repo/design-system/components/ui/button";
import { Input } from "@repo/design-system/components/ui/input";
import { Label } from "@repo/design-system/components/ui/label";
import { Textarea } from "@repo/design-system/components/ui/textarea";
import { useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import {
  type CodeMarketingSettings,
  saveCodeLinkPreview,
} from "@/actions/code-marketing";
import { useAvailability } from "@/components/availability-provider";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import { UploadButton } from "@/lib/files/components/upload-button";
import {
  isPreviewImageUrl,
  LINK_PREVIEW_DESCRIPTION_MAX,
  LINK_PREVIEW_IMAGE_URL_MAX,
  LINK_PREVIEW_TITLE_MAX,
} from "@/lib/link-preview/shared";
import {
  MarketingSettingsGate,
  type MarketingSettingsPromise,
  PanelCard,
  PanelError,
  PanelSuspense,
} from "./routing-panel";

interface Draft {
  title: string;
  description: string;
  image: string;
}

const toDraft = (settings: CodeMarketingSettings): Draft => ({
  title: settings.linkPreview?.title ?? "",
  description: settings.linkPreview?.description ?? "",
  image: settings.linkPreview?.image ?? "",
});

const hostOf = (url: string): string | null => {
  try {
    return new URL(url).hostname.replace(/^www\./, "") || null;
  } catch {
    return null;
  }
};

/** "12/70" under a field. */
function Count({ value, max }: { value: string; max: number }) {
  return (
    <span className="text-muted-foreground text-xs tabular-nums">
      {value.trim().length}/{max}
    </span>
  );
}

/**
 * How a chat app shows the link: a generic card in the app's own look
 * (image, site, title, description), not any one app's.
 */
function PreviewCard({ draft, site }: { draft: Draft; site: string }) {
  const t = useTranslations("app.dashboard.codes.linkPreviewPanel");
  const image = isPreviewImageUrl(draft.image.trim()) ? draft.image.trim() : "";
  const title = draft.title.trim();
  const description = draft.description.trim();
  const empty = !(title || description || image);
  return (
    <figure className="space-y-2">
      <figcaption className="text-muted-foreground text-xs font-medium">
        {t("howItLooks")}
      </figcaption>
      <div className="bg-background max-w-sm overflow-hidden border">
        {image && (
          <img
            alt=""
            className="bg-muted aspect-[1200/630] w-full border-b object-cover"
            src={image}
          />
        )}
        <div className="space-y-1 p-3">
          <p className="text-muted-foreground truncate text-xs">{site}</p>
          <p className="line-clamp-2 text-sm font-semibold break-words">
            {title || (empty ? t("noPreviewTitle") : site)}
          </p>
          {(description || empty) && (
            <p className="text-muted-foreground line-clamp-3 text-xs break-words">
              {description || t("noPreviewDescription")}
            </p>
          )}
        </div>
      </div>
    </figure>
  );
}

function LinkPreviewEditor({ initial }: { initial: CodeMarketingSettings }) {
  const t = useTranslations("app.dashboard.codes.linkPreviewPanel");
  const id = useId();
  const { has } = useAvailability();
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState<Draft>(() => toDraft(initial));
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const set = (patch: Partial<Draft>) => {
    setError(null);
    setDraft((current) => ({ ...current, ...patch }));
  };
  const changed = JSON.stringify(draft) !== JSON.stringify(toDraft(saved));
  const site =
    (saved.kind === "redirect" && hostOf(saved.destinationUrl)) ||
    t("yourShortLink");
  const imageProblem =
    draft.image.trim() && !isPreviewImageUrl(draft.image.trim())
      ? t("imageNeedsHttps")
      : null;

  const save = (next: Draft | null) => {
    setError(null);
    startTransition(async () => {
      const result = await saveCodeLinkPreview({
        id: saved.codeId,
        linkPreview: next,
      });
      if (result.success) {
        setSaved(result.data);
        setDraft(toDraft(result.data));
        toast.success(
          result.data.linkPreview ? t("previewSaved") : t("previewRemoved"),
        );
      } else {
        setError(result.error.message);
      }
    });
  };

  return (
    <PanelCard
      description={t.rich("chooseTheCardChatApps", {
        link: (chunks) => (
          <Link className="underline" href="/docs/link-previews">
            {chunks}
          </Link>
        ),
      })}
      title={t("linkPreview")}
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
        <div className="min-w-0 space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <Label htmlFor={`${id}-title`}>{t("title")}</Label>
              <Count max={LINK_PREVIEW_TITLE_MAX} value={draft.title} />
            </div>
            <Input
              disabled={isPending}
              id={`${id}-title`}
              maxLength={LINK_PREVIEW_TITLE_MAX}
              onChange={(event) => set({ title: event.target.value })}
              value={draft.title}
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <Label htmlFor={`${id}-description`}>{t("description")}</Label>
              <Count
                max={LINK_PREVIEW_DESCRIPTION_MAX}
                value={draft.description}
              />
            </div>
            <Textarea
              disabled={isPending}
              id={`${id}-description`}
              maxLength={LINK_PREVIEW_DESCRIPTION_MAX}
              onChange={(event) => set({ description: event.target.value })}
              rows={3}
              value={draft.description}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-image`}>{t("image")}</Label>
            <div className="flex gap-2">
              <Input
                aria-describedby={`${id}-image-hint`}
                autoCapitalize="off"
                className="min-w-0 flex-1"
                disabled={isPending}
                id={`${id}-image`}
                inputMode="url"
                maxLength={LINK_PREVIEW_IMAGE_URL_MAX}
                onChange={(event) => set({ image: event.target.value })}
                placeholder="https://"
                spellCheck={false}
                value={draft.image}
              />
              {has("fileStorage") && (
                <UploadButton
                  disabled={isPending}
                  kinds={["image"]}
                  onUploaded={([file]) => {
                    if (file) set({ image: file.url });
                  }}
                  variant="outline"
                >
                  {t("upload")}
                </UploadButton>
              )}
            </div>
            <p
              className="text-muted-foreground text-xs"
              id={`${id}-image-hint`}
            >
              {imageProblem ?? t("imageHint")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              disabled={isPending || !changed || Boolean(imageProblem)}
              onClick={() => save(draft)}
              size="sm"
              type="button"
            >
              {t("save")}
            </Button>
            {saved.linkPreview && (
              <Button
                disabled={isPending}
                onClick={() => save(null)}
                size="sm"
                type="button"
                variant="ghost"
              >
                {t("remove")}
              </Button>
            )}
          </div>
          {error && <PanelError message={error} />}
        </div>
        <PreviewCard draft={draft} site={site} />
      </div>
      <ul className="text-muted-foreground list-disc space-y-1 ps-5 text-xs">
        <li>{t("peopleStillGoStraight")}</li>
        <li>{t("appsKeepCards")}</li>
      </ul>
    </PanelCard>
  );
}

/** "Link preview": the card chat and social apps show for the short link. */
export function LinkPreviewPanel({
  settings,
}: {
  settings: MarketingSettingsPromise;
}) {
  const t = useTranslations("app.dashboard.codes.linkPreviewPanel");
  return (
    <PanelSuspense title={t("linkPreview")}>
      <MarketingSettingsGate settings={settings} title={t("linkPreview")}>
        {(data) => <LinkPreviewEditor initial={data} />}
      </MarketingSettingsGate>
    </PanelSuspense>
  );
}
