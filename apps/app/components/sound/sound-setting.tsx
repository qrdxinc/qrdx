"use client";

import { Label } from "@repo/design-system/components/ui/label";
import { Switch } from "@repo/design-system/components/ui/switch";
import { useTranslations } from "next-intl";
import { PageSection } from "@/components/app-shell/page-section";
import { useSound } from "@/lib/sound";

/** Settings row for sound cues; applies at once and is remembered per browser. */
export function SoundSetting() {
  const t = useTranslations("app.settings.general.soundSetting");
  const { muted, setMuted } = useSound();

  return (
    <PageSection description={t("description")} id="sounds" title={t("title")}>
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-0.5">
          <Label htmlFor="sound-cues">{t("label")}</Label>
          <p className="text-muted-foreground text-sm">{t("detail")}</p>
        </div>
        <Switch
          id="sound-cues"
          checked={!muted}
          onCheckedChange={(on) => setMuted(!on)}
        />
      </div>
    </PageSection>
  );
}
